import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useCoroVoz } from '../contexts/CoroVozContext'
import {
  COROVOZ_TARGETS,
  ROLE_ONBOARDING_TOURS,
  isTargetAllowedForRole,
  type CoroVozTargetId,
} from '../utils/coroVozDomRegistry'
import {
  captureScreenSnapshot,
  fillDomControlValue,
  matchAutonomousScreenAction,
} from '../utils/coroVozScreenAgent'
import {
  createCoroVozLiveSession,
  lookupLiveAppointmentOptions,
  reasonOverScreen,
  synthesizeCoroVozSpeech,
  type CoroVozLiveSession,
  type PlannedUiAction,
} from '../services/coroVozLiveService'
import { askCoroVoz, transcribeCoroVoz } from '../services/coroVozService'
import { coroVozDestination } from '../utils/coroVozNavigation'
import { encodeCoroVozWav, prepareCoroVozAudio } from '../utils/coroVozAudio'

export type LiveCallStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'thinking' | 'error'

interface GuidedLocalState {
  tourActive: boolean
  tourStep: number
  apptActive: boolean
  pendingPatientChoices: { id: string; name: string }[]
  pendingDoctorChoices: { id: string; name: string }[]
  availableSlots: string[]
  history: { role: string; text: string }[]
  fallbackVariant: number
}

function downsampleBuffer(input: Float32Array, inputRate: number, targetRate: number): Float32Array {
  if (inputRate === targetRate) return input
  const ratio = inputRate / targetRate
  const newLength = Math.round(input.length / ratio)
  const result = new Float32Array(newLength)
  for (let i = 0; i < newLength; i++) {
    const idx = Math.min(input.length - 1, Math.floor(i * ratio))
    result[i] = input[idx]
  }
  return result
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer()
  const bytes = new Uint8Array(buf)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return window.btoa(binary)
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^a-z0-9: ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const SPANISH_MONTHS: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days))
  return dt.toISOString().slice(0, 10)
}

function parseAppointmentUtterance(rawText: string, todayLima?: string) {
  const norm = normalizeText(rawText)
  const baseToday = todayLima || new Date().toISOString().slice(0, 10)

  let date: string | undefined
  if (/\bpasado manana\b/.test(norm)) {
    date = addDaysIso(baseToday, 2)
  } else if (/\bmanana\b/.test(norm)) {
    date = addDaysIso(baseToday, 1)
  } else if (/\bhoy\b/.test(norm)) {
    date = baseToday
  } else {
    const isoMatch = norm.match(/\b(202\d-\d{2}-\d{2})\b/)
    if (isoMatch) {
      date = isoMatch[1]
    } else {
      const dmMatch = norm.match(/\b(\d{1,2})\s+de\s+([a-z]+)(?:\s+de\s+(\d{4}))?\b/)
      if (dmMatch && SPANISH_MONTHS[dmMatch[2]]) {
        const day = Number(dmMatch[1])
        const month = SPANISH_MONTHS[dmMatch[2]]
        const year = dmMatch[3] ? Number(dmMatch[3]) : Number(baseToday.slice(0, 4))
        date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      }
    }
  }

  let time: string | undefined
  const timeMatch =
    norm.match(/\b(?:a\s+las?\s+|hora\s+)(\d{1,2})(?::(\d{2}))?(?:\s*(am|pm|de la manana|de la tarde|de la noche))?\b/) ||
    norm.match(/\b(\d{1,2}):(\d{2})\b/)
  if (timeMatch) {
    let hour = Number(timeMatch[1])
    const min = timeMatch[2] ? Number(timeMatch[2]) : 0
    const meridiem = timeMatch[3] || ''
    if ((meridiem.includes('tarde') || meridiem.includes('noche') || meridiem === 'pm') && hour < 12) {
      hour += 12
    } else if (meridiem === 'am' && hour === 12) {
      hour = 0
    }
    if (hour >= 0 && hour <= 23 && min >= 0 && min <= 59) {
      time = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`
    }
  }

  let modality: 'PRESENCIAL' | 'VIRTUAL' | undefined
  if (/\b(virtual|meet|teleconsulta|videollamada|online)\b/.test(norm)) modality = 'VIRTUAL'
  else if (/\b(presencial|clinica|sillon)\b/.test(norm)) modality = 'PRESENCIAL'

  let reason: string | undefined
  const reasonMatch = rawText.match(/\b(?:por|motivo(?:\s+de)?)\s+([a-záéíóúñ0-9 ,.-]{3,60})$/i)
  if (reasonMatch) reason = reasonMatch[1].trim()

  let patientQuery = norm
    .replace(/\b(agendar|agendale|crear|nueva|programar|reservar|la|una|cita|citas|sera|es|para|el|paciente|y|con|por|motivo|virtual|presencial|meet|pasado manana|manana|hoy)\b/g, ' ')
    .replace(/\b\d{1,2}\s+de\s+[a-z]+(?:\s+de\s+\d{4})?\b/g, ' ')
    .replace(/\b(?:a\s+las?\s+|hora\s+)?\d{1,2}(?::\d{2})?(?:\s*(?:am|pm|de la manana|de la tarde|de la noche))?\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (reason) {
    patientQuery = patientQuery.replace(normalizeText(reason), '').trim()
  }

  return { date, time, modality, reason, patientQuery }
}

function pickConsistentFemaleSpanishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith('es'))
  if (!voices.length) return null
  const preferred = ['camila', 'sabina', 'dalia', 'helena', 'paulina', 'laura', 'paloma', 'natural', 'google espanol']
  for (const hint of preferred) {
    const match = voices.find(v => normalizeText(v.name).includes(hint))
    if (match) return match
  }
  return voices[0]
}

export function useCoroVozLiveCall() {
  const { role } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const {
    patient: activePatient,
    appointmentDraft,
    editAppointment,
    openAssistedAppointment,
    pointToTarget,
    clickTarget,
    clearStage,
  } = useCoroVoz()

  const [active, setActive] = useState(false)
  const [provider, setProvider] = useState<'gemini' | 'local-guided' | null>(null)
  const [status, setStatus] = useState<LiveCallStatus>('idle')
  const [isMuted, setIsMuted] = useState(false)
  const [isCapturingSpeech, setIsCapturingSpeech] = useState(false)
  const [lastUserText, setLastUserText] = useState('')
  const [lastAgentText, setLastAgentText] = useState('')
  const [error, setError] = useState('')
  const [micLevel, setMicLevel] = useState(0)

  const sessionRef = useRef<CoroVozLiveSession | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  // Persistent refs prevent Chromium/Brave GC from collecting active Web Audio nodes mid-call
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const silentGainRef = useRef<GainNode | null>(null)
  const flushSpeechFnRef = useRef<(() => void) | null>(null)
  const resetCaptureFnRef = useRef<(() => void) | null>(null)

  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set())
  const activeRef = useRef(false)
  const isMutedRef = useRef(false)
  const isReasoningRef = useRef(false)
  const turnSeqRef = useRef(0)
  const statusRef = useRef<LiveCallStatus>('idle')
  const draftShadowRef = useRef(appointmentDraft)
  draftShadowRef.current = appointmentDraft
  const activePatientRef = useRef(activePatient)
  activePatientRef.current = activePatient
  const pathRef = useRef(location.pathname)
  pathRef.current = location.pathname

  const localStateRef = useRef<GuidedLocalState>({
    tourActive: false,
    tourStep: 0,
    apptActive: false,
    pendingPatientChoices: [],
    pendingDoctorChoices: [],
    availableSlots: [],
    history: [],
    fallbackVariant: 0,
  })

  const setCallStatus = useCallback((next: LiveCallStatus) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const stopAllPlayback = useCallback(() => {
    activeSourcesRef.current.forEach(src => {
      try {
        src.onended = null
        src.stop()
      } catch {
        // ignore already stopped source
      }
    })
    activeSourcesRef.current.clear()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }, [])

  const toggleMute = useCallback(() => {
    const next = !isMutedRef.current
    isMutedRef.current = next
    setIsMuted(next)
    mediaStreamRef.current?.getAudioTracks().forEach(track => {
      track.enabled = !next
    })
    if (next) {
      resetCaptureFnRef.current?.()
      setMicLevel(0)
    } else if (audioCtxRef.current?.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {})
    }
  }, [])

  // Explicit user-controlled interruption: cancels ongoing speech cleanly and opens immediate mic listening
  const interruptAndListen = useCallback(() => {
    turnSeqRef.current += 1
    isReasoningRef.current = false
    stopAllPlayback()
    resetCaptureFnRef.current?.()
    if (isMutedRef.current) {
      isMutedRef.current = false
      setIsMuted(false)
      mediaStreamRef.current?.getAudioTracks().forEach(track => {
        track.enabled = true
      })
    }
    if (audioCtxRef.current?.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {})
    }
    if (activeRef.current) {
      setCallStatus('listening')
    }
  }, [stopAllPlayback, setCallStatus])

  const flushSpeechNow = useCallback(() => {
    flushSpeechFnRef.current?.()
  }, [])

  const determineNextAppointmentFieldTarget = useCallback((draft: typeof appointmentDraft): CoroVozTargetId => {
    if (!draft?.patientId) return 'appt-field-patient'
    if (!draft?.dentistId) return 'appt-field-doctor'
    if (!draft?.date) return 'appt-field-date'
    if (!draft?.time) return 'appt-field-time'
    if (!draft?.reason) return 'appt-field-reason'
    return 'appt-btn-submit'
  }, [])

  const executeTool = useCallback(
    async (name: string, args: Record<string, any>): Promise<Record<string, any>> => {
      const currentRole = sessionRef.current?.role || role

      if (name === 'click_screen_element') {
        const targetId = String(args.targetId || '')
        captureScreenSnapshot(pathRef.current)
        const ok = await clickTarget(targetId, String(args.caption || 'Seleccionando en pantalla'), true)
        await new Promise(r => window.setTimeout(r, 240))
        return { ok }
      }

      if (name === 'highlight_section' || name === 'click_and_navigate') {
        const targetId = String(args.targetId || '')
        const meta = COROVOZ_TARGETS[targetId as CoroVozTargetId]
        if (meta && !isTargetAllowedForRole(currentRole, meta.id)) {
          return { ok: false, error: 'Apartado no disponible para el rol actual.' }
        }
        const caption = String(args.caption || meta?.label || 'Señalando en pantalla')
        if (meta?.route && pathRef.current !== meta.route) {
          const navId = `nav-${meta.route.replace('/app/', '')}` as CoroVozTargetId
          if (COROVOZ_TARGETS[navId]) {
            await clickTarget(navId, `Abriendo ${meta.label}`, false)
          }
          navigate(meta.route)
          await new Promise(r => window.setTimeout(r, 280))
        }
        captureScreenSnapshot(pathRef.current)
        if (name === 'click_and_navigate') {
          const triggerClick = !meta?.route || targetId.startsWith('consultorio-') || targetId.startsWith('auto-')
          await clickTarget(targetId, caption, triggerClick)
        } else {
          await pointToTarget(targetId, caption)
        }
        return { ok: true, targetId }
      }

      if (name === 'open_appointment_assistant') {
        const screenPatient = activePatientRef.current
        if (pathRef.current !== '/app/agenda') {
          await clickTarget('nav-agenda', 'Yendo a Agenda', false)
          navigate('/app/agenda')
          await new Promise(r => window.setTimeout(r, 280))
        }
        await clickTarget('agenda-btn-new-appointment', 'Abriendo + Nueva cita', false)
        const lookup = await lookupLiveAppointmentOptions({
          patientQuery: args.patientQuery || screenPatient?.name,
          doctorQuery: args.doctorQuery,
          date: args.date || sessionRef.current?.todayLima,
        })
        const initialPatch: Record<string, any> = {
          modality: args.modality === 'VIRTUAL' ? 'VIRTUAL' : 'PRESENCIAL',
        }
        if (screenPatient?.id && !args.patientQuery) {
          initialPatch.patientId = screenPatient.id
        } else if (lookup.patients.length === 1 && args.patientQuery) {
          initialPatch.patientId = lookup.patients[0].id
        }
        if (lookup.doctors.length === 1) initialPatch.dentistId = lookup.doctors[0].id
        if (lookup.resolvedDate) initialPatch.date = lookup.resolvedDate
        if (args.time) initialPatch.time = String(args.time)
        if (args.reason) initialPatch.reason = String(args.reason)

        openAssistedAppointment(initialPatch)
        await new Promise(r => window.setTimeout(r, 260))

        const merged = { ...(draftShadowRef.current || {}), ...initialPatch }
        const nextTarget = determineNextAppointmentFieldTarget(merged as any)
        await pointToTarget(nextTarget, COROVOZ_TARGETS[nextTarget].label)

        return {
          ok: true,
          filled: initialPatch,
          preselectedPatientName: initialPatch.patientId ? screenPatient?.name || lookup.patients[0]?.name : null,
          candidatePatients: lookup.patients.slice(0, 5),
          availableDoctors: lookup.doctors,
          availableSlots: lookup.availableSlots.slice(0, 8),
        }
      }

      if (name === 'update_appointment_draft') {
        const patch: Record<string, any> = {}
        if (args.patientId) patch.patientId = String(args.patientId)
        if (args.dentistId) patch.dentistId = String(args.dentistId)
        if (args.date) patch.date = String(args.date)
        if (args.time) patch.time = String(args.time)
        if (args.modality === 'PRESENCIAL' || args.modality === 'VIRTUAL') patch.modality = args.modality
        if (typeof args.reason === 'string') patch.reason = args.reason

        if (!draftShadowRef.current) {
          openAssistedAppointment(patch)
        } else {
          editAppointment(patch)
        }
        await new Promise(r => window.setTimeout(r, 180))
        const updated = { ...(draftShadowRef.current || {}), ...patch }
        const nextTarget = determineNextAppointmentFieldTarget(updated as any)
        await pointToTarget(nextTarget, COROVOZ_TARGETS[nextTarget].label)

        let slotsInfo: { time: string; endTime: string }[] = []
        if (updated.dentistId && updated.date && !updated.time) {
          const slotLookup = await lookupLiveAppointmentOptions({
            dentistId: updated.dentistId,
            date: updated.date,
          })
          slotsInfo = slotLookup.availableSlots.slice(0, 8)
        }
        return {
          ok: true,
          availableSlotsForSelection: slotsInfo,
        }
      }

      return { ok: false }
    },
    [role, navigate, clickTarget, pointToTarget, openAssistedAppointment, editAppointment, determineNextAppointmentFieldTarget],
  )

  const runPlannedActions = useCallback(
    async (actions: PlannedUiAction[], expectedSeq: number) => {
      for (const act of actions || []) {
        if (!activeRef.current || turnSeqRef.current !== expectedSeq) break
        if (act.type === 'open_appointment') {
          localStateRef.current.apptActive = true
          await executeTool('open_appointment_assistant', {})
        } else if (act.type === 'click' && act.targetId) {
          await executeTool('click_screen_element', { targetId: act.targetId, caption: act.caption })
        } else if (act.type === 'highlight' && act.targetId) {
          await executeTool('highlight_section', { targetId: act.targetId, caption: act.caption })
        } else if (act.type === 'fill_input' && act.targetId && act.value) {
          await pointToTarget(act.targetId, act.caption || 'Completando campo')
          fillDomControlValue(act.targetId, act.value)
        }
      }
    },
    [executeTool, pointToTarget],
  )

  const speakResponse = useCallback(
    async (text: string, expectedSeq: number, preGeneratedWavBase64?: string): Promise<void> => {
      if (!activeRef.current || turnSeqRef.current !== expectedSeq || !text.trim()) return
      setLastAgentText(text)
      localStateRef.current.history = [...localStateRef.current.history, { role: 'CoroVoz', text }].slice(-8)

      let wavBase64 = preGeneratedWavBase64 || ''
      if (!wavBase64 && sessionRef.current?.provider === 'gemini') {
        try {
          const tts = await synthesizeCoroVozSpeech(text)
          wavBase64 = tts.audioWavBase64 || ''
        } catch {
          wavBase64 = ''
        }
      }

      if (!activeRef.current || turnSeqRef.current !== expectedSeq) return

      if (wavBase64 && audioCtxRef.current) {
        try {
          stopAllPlayback()
          if (audioCtxRef.current.state === 'suspended') {
            await audioCtxRef.current.resume()
          }
          const decoded = await audioCtxRef.current.decodeAudioData(base64ToArrayBuffer(wavBase64))
          if (!activeRef.current || turnSeqRef.current !== expectedSeq) return
          await new Promise<void>(resolve => {
            const source = audioCtxRef.current!.createBufferSource()
            source.buffer = decoded
            source.connect(audioCtxRef.current!.destination)
            activeSourcesRef.current.add(source)
            setCallStatus('speaking')
            source.onended = () => {
              activeSourcesRef.current.delete(source)
              if (activeRef.current && turnSeqRef.current === expectedSeq && activeSourcesRef.current.size === 0) {
                setCallStatus('listening')
              }
              resolve()
            }
            source.start(0)
          })
          return
        } catch {
          // Fall back to consistent female Spanish voice only if audio decode fails
        }
      }

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (activeRef.current && turnSeqRef.current === expectedSeq) setCallStatus('listening')
        return
      }
      window.speechSynthesis.cancel()
      await new Promise<void>(resolve => {
        const utter = new SpeechSynthesisUtterance(text)
        const voice = pickConsistentFemaleSpanishVoice()
        if (voice) utter.voice = voice
        utter.lang = voice?.lang || 'es-PE'
        utter.rate = 1.02
        setCallStatus('speaking')
        utter.onend = () => {
          if (activeRef.current && turnSeqRef.current === expectedSeq) setCallStatus('listening')
          resolve()
        }
        utter.onerror = () => {
          if (activeRef.current && turnSeqRef.current === expectedSeq) setCallStatus('listening')
          resolve()
        }
        window.speechSynthesis.speak(utter)
      })
    },
    [setCallStatus, stopAllPlayback],
  )

  const handleAutonomousTurn = useCallback(
    async (rawText: string, audioWavBase64?: string) => {
      if (!activeRef.current) return
      const mySeq = ++turnSeqRef.current
      isReasoningRef.current = true

      try {
        if (audioCtxRef.current?.state === 'suspended') {
          await audioCtxRef.current.resume().catch(() => {})
        }

        const snapshot = captureScreenSnapshot(pathRef.current)
        const st = localStateRef.current
        const session = sessionRef.current
        const roleKey =
          session?.role === 'ADMIN_CLINICA' || session?.role === 'ODONTOLOGO' || session?.role === 'RECEPCIONISTA'
            ? session.role
            : 'ADMIN_CLINICA'
        const currentPatient = activePatientRef.current

        setCallStatus('thinking')
        if (rawText.trim()) {
          setLastUserText(rawText.trim())
        }

        const preNorm = normalizeText(rawText)
        const isAppointmentModalOpen = snapshot.controls.some((c) => c.targetId === 'appt-field-patient')
        const looksLikeAppointmentPhrase =
          /\b(agendar|agendale|crear cita|nueva cita|programar cita|reservar cita|la cita sera|cita para|para el paciente)\b/.test(preNorm) ||
          (isAppointmentModalOpen && /\b(para|manana|hoy|pasado manana|\d{1,2}\s+de\s+[a-z]+|\d{1,2}:\d{2}|a las \d|limpieza|dolor|consulta|virtual|presencial)\b/.test(preNorm))

        if (rawText.trim() && (st.apptActive || looksLikeAppointmentPhrase) && !/\b(cancelar|cerrar|salir)\b/.test(preNorm)) {
          st.apptActive = true
          const parsed = parseAppointmentUtterance(rawText, session?.todayLima)
          const hasAnySlotData = Boolean(parsed.patientQuery || parsed.date || parsed.time || parsed.modality || parsed.reason)
          if (hasAnySlotData) {
            isReasoningRef.current = false
            setLastUserText(rawText.trim())
            st.history = [...st.history, { role: 'Usuario', text: rawText.trim() }].slice(-8)

            const lookup = await lookupLiveAppointmentOptions({
              patientQuery: parsed.patientQuery || undefined,
              date: parsed.date || draftShadowRef.current?.date || session?.todayLima,
            })

            const patch: Record<string, any> = {}
            let chosenPatientName: string | null = null
            if (parsed.patientQuery && lookup.patients.length === 1) {
              patch.patientId = lookup.patients[0].id
              chosenPatientName = lookup.patients[0].name
            }
            if (parsed.date) patch.date = parsed.date
            else if (lookup.resolvedDate && !draftShadowRef.current?.date) patch.date = lookup.resolvedDate
            if (parsed.time) patch.time = parsed.time
            if (parsed.modality) patch.modality = parsed.modality
            if (parsed.reason) patch.reason = parsed.reason
            if (lookup.doctors.length === 1 && !draftShadowRef.current?.dentistId) {
              patch.dentistId = lookup.doctors[0].id
            }

            if (Object.keys(patch).length > 0) {
              if (isAppointmentModalOpen) {
                if (patch.patientId) fillDomControlValue('appt-field-patient', String(patch.patientId))
                if (patch.dentistId) fillDomControlValue('appt-field-doctor', String(patch.dentistId))
                if (patch.date) fillDomControlValue('appt-field-date', String(patch.date))
                if (patch.time) fillDomControlValue('appt-field-time', String(patch.time))
                if (patch.reason) fillDomControlValue('appt-field-reason', String(patch.reason))
              } else {
                await executeTool('update_appointment_draft', patch)
              }

              const partsMsg: string[] = []
              if (chosenPatientName) partsMsg.push(`paciente ${chosenPatientName}`)
              if (patch.date) partsMsg.push(`fecha ${patch.date}`)
              if (patch.time) partsMsg.push(`hora ${patch.time}`)
              if (patch.reason) partsMsg.push(`motivo "${patch.reason}"`)

              const slots = (lookup.availableSlots || []).slice(0, 4).map((s) => s.time).join(', ')
              const nextQuestion = !patch.time && !draftShadowRef.current?.time
                ? slots
                  ? ` ¿Qué hora prefieres? Tengo libre: ${slots}.`
                  : ' ¿A qué hora deseas programarla?'
                : !patch.reason && !draftShadowRef.current?.reason
                ? ' ¿Cuál es el motivo de la consulta?'
                : ' Revisa los datos y pulsa Agendar Cita para confirmar.'

              await speakResponse(
                `¡Listo! Seleccioné ${partsMsg.join(', ')}.${nextQuestion}`,
                mySeq,
              )
              return
            }

            if (parsed.patientQuery && lookup.patients.length > 1) {
              await speakResponse(
                `Encontré ${lookup.patients.length} pacientes parecidos (${lookup.patients.slice(0, 3).map((p) => p.name).join(', ')}). ¿Cuál eliges?`,
                mySeq,
              )
              return
            }
          }
        }

        // 1. Primary Brain: Gemini 3.5 Flash-Lite multimodal + Domain Guardrail + 4-Model Aoede TTS Pool
        if (!st.apptActive && (session?.provider === 'gemini' || audioWavBase64)) {
          try {
            const llmPlan = await reasonOverScreen({
              message: rawText.trim() || undefined,
              audioWavBase64,
              currentRoute: snapshot.route,
              activePatientName: currentPatient?.name,
              screenHeadings: snapshot.headings,
              screenControls: snapshot.controls,
              screenFacts: snapshot.visibleFacts,
              history: st.history.slice(-6),
            })
            if (turnSeqRef.current !== mySeq) return

            if (llmPlan.usedLlm) {
              isReasoningRef.current = false
              if (!llmPlan.reply && !llmPlan.userTranscript) {
                if (activeRef.current) setCallStatus('listening')
                return
              }
              if (llmPlan.userTranscript) {
                setLastUserText(llmPlan.userTranscript)
                st.history = [...st.history, { role: 'Usuario', text: llmPlan.userTranscript }].slice(-8)
              }
              await runPlannedActions(llmPlan.actions || [], mySeq)
              if (llmPlan.reply) {
                await speakResponse(llmPlan.reply, mySeq, llmPlan.audioWavBase64)
              }
              return
            }
          } catch {
            // Fall through cleanly if network hiccups
          }
        }

        let text = rawText.trim()
        if (!text && audioWavBase64) {
          try {
            const binary = base64ToArrayBuffer(audioWavBase64)
            const tr = await transcribeCoroVoz(new Blob([binary], { type: 'audio/wav' }))
            text = tr.text?.trim() || ''
          } catch {
            isReasoningRef.current = false
            if (activeRef.current && turnSeqRef.current === mySeq) setCallStatus('listening')
            return
          }
        }
        isReasoningRef.current = false
        if (!text || turnSeqRef.current !== mySeq) {
          if (activeRef.current && turnSeqRef.current === mySeq) setCallStatus('listening')
          return
        }

        setLastUserText(text)
        st.history = [...st.history, { role: 'Usuario', text }].slice(-8)
        const norm = normalizeText(text)
        const steps = ROLE_ONBOARDING_TOURS[roleKey]

        // Local Domain Guardrail (blocks off-topic food/sports/jokes even offline)
        if (
          !/\b(coronyx|cita|agenda|paciente|odontograma|diente|caries|alergia|clinica|doctor|inventario|caja|horario|usuario|radiografia|teleconsulta|soporte|ticket|pantalla|modulo|pestana)\b/.test(
            norm,
          ) &&
          /\b(comida|ceviche|lomo saltado|cocina|futbol|mundial|messi|politica|presidente|pelicula|netflix|anime|bitcoin|chiste)\b/.test(
            norm,
          )
        ) {
          await speakResponse(
            'Solo estoy entrenada para asistirte dentro del sistema CORONYX Dental; dime qué pantalla revisamos o si deseas agendar una cita.',
            mySeq,
          )
          return
        }

        // 2. Interactive Appointment Co-Pilot
        if (/\b(agendar|agendale|crear cita|nueva cita|programar cita|reservar cita)\b/.test(norm)) {
          st.tourActive = false
          st.apptActive = true
          const openRes = await executeTool('open_appointment_assistant', { date: session?.todayLima })
          st.pendingPatientChoices = openRes.candidatePatients || []
          st.pendingDoctorChoices = openRes.availableDoctors || []

          if (openRes.preselectedPatientName) {
            if (openRes.filled?.dentistId) {
              const slots = (openRes.availableSlots || []).slice(0, 4).map((s: any) => s.time).join(', ')
              await speakResponse(
                `¡Listo! Ya abrí Nueva Cita con ${openRes.preselectedPatientName} seleccionado. ¿A qué hora la agendamos hoy?${slots ? ` Tengo libre: ${slots}.` : ' Dime otra fecha como mañana si prefieres.'}`,
                mySeq,
              )
            } else {
              const docs = st.pendingDoctorChoices.slice(0, 3).map(d => d.name).join(' o ')
              await speakResponse(
                `¡Perfecto! Dejé seleccionado a ${openRes.preselectedPatientName}. ¿Con qué odontólogo programamos? (${docs}).`,
                mySeq,
              )
            }
            return
          }

          const samplePatients = st.pendingPatientChoices.slice(0, 3).map(p => p.name).join(', ')
          await speakResponse(
            `¡Claro! Ya fui a Agenda y abrí el formulario. Primero dime para qué paciente es la cita${samplePatients ? `, por ejemplo: ${samplePatients}` : ''}.`,
            mySeq,
          )
          return
        }

        if (st.apptActive) {
          if (/\b(cancelar|cerrar|salir|detener)\b/.test(norm)) {
            st.apptActive = false
            clearStage()
            await speakResponse('Listo, salimos del asistente de cita. ¿Qué más revisamos?', mySeq)
            return
          }
          const draft = draftShadowRef.current
          if (!draft?.patientId) {
            const lookup = await lookupLiveAppointmentOptions({ patientQuery: text })
            if (lookup.patients.length === 1) {
              const p = lookup.patients[0]
              const upd = await executeTool('update_appointment_draft', {
                patientId: p.id,
                ...(lookup.doctors.length === 1 ? { dentistId: lookup.doctors[0].id } : {}),
                date: draft?.date || lookup.todayLima,
              })
              if (lookup.doctors.length === 1) {
                const slots = (upd.availableSlotsForSelection || []).slice(0, 4).map((s: any) => s.time).join(', ')
                await speakResponse(
                  `Seleccioné a ${p.name} con ${lookup.doctors[0].name}. ¿Qué hora prefieres?${slots ? ` Libres: ${slots}.` : ''}`,
                  mySeq,
                )
              } else {
                const docs = lookup.doctors.slice(0, 3).map(d => d.name).join(' o ')
                await speakResponse(`Seleccioné a ${p.name}. ¿Con qué doctor agendamos? (${docs}).`, mySeq)
              }
              return
            }
            if (lookup.patients.length > 1) {
              await speakResponse(
                `Encontré ${lookup.patients.length} coincidencias: ${lookup.patients.slice(0, 3).map(p => p.name).join(', ')}. ¿Cuál eliges?`,
                mySeq,
              )
              return
            }
          } else if (!draft.dentistId) {
            const lookup = await lookupLiveAppointmentOptions({ doctorQuery: text, date: draft.date || session?.todayLima })
            if (lookup.doctors.length >= 1) {
              const doc = lookup.doctors[0]
              const upd = await executeTool('update_appointment_draft', {
                dentistId: doc.id,
                date: draft.date || lookup.todayLima,
              })
              const slots = (upd.availableSlotsForSelection || []).slice(0, 4).map((s: any) => s.time).join(', ')
              await speakResponse(
                `Asignado ${doc.name}.${slots ? ` Horarios libres: ${slots}. ¿Cuál elegimos?` : ' No quedan turnos hoy; dime otra fecha como mañana.'}`,
                mySeq,
              )
              return
            }
          } else if (/\b(manana|pasado manana|hoy|202\d-\d{2}-\d{2})\b/.test(norm) && !/\b\d{1,2}:\d{2}\b/.test(norm)) {
            const lookup = await lookupLiveAppointmentOptions({ dentistId: draft.dentistId, date: text })
            if (lookup.resolvedDate) {
              const upd = await executeTool('update_appointment_draft', { date: lookup.resolvedDate })
              const slots = (upd.availableSlotsForSelection || []).slice(0, 4).map((s: any) => s.time).join(', ')
              await speakResponse(
                `Fecha cambiada al ${lookup.resolvedDate}.${slots ? ` Turnos disponibles: ${slots}.` : ' Sin turnos ese día.'}`,
                mySeq,
              )
              return
            }
          } else if (!draft.time && /\b(\d{1,2})(?::(\d{2}))?\b/.test(norm)) {
            const m = norm.match(/\b(\d{1,2})(?::(\d{2}))?\b/)!
            const candidateTime = `${String(Number(m[1])).padStart(2, '0')}:${m[2] || '00'}`
            await executeTool('update_appointment_draft', { time: candidateTime })
            await speakResponse(`Anotadas las ${candidateTime}. ¿Cuál es el motivo de la consulta?`, mySeq)
            return
          } else if (!draft.reason) {
            await executeTool('update_appointment_draft', { reason: text })
            st.apptActive = false
            await speakResponse(
              `¡Formulario completo con motivo "${text}"! Revisa y pulsa Agendar Cita para confirmar.`,
              mySeq,
            )
            return
          }
        }

        // 3. Role Onboarding Tour
        if (
          /\b(no tengo idea|soy nuevo|soy nueva|explicame el sistema|enseñame el sistema|ensenarme|que funcionalidades tiene|tour|recorrido guiado)\b/.test(
            norm,
          )
        ) {
          st.tourActive = true
          st.tourStep = 0
          const step = steps[0]
          await executeTool('highlight_section', { targetId: step.targetId, caption: `1/${steps.length} · ${step.title}` })
          await speakResponse(`${step.speech} ¿Tienes alguna consulta sobre este apartado o pasamos al siguiente?`, mySeq)
          return
        }

        if (st.tourActive && /^(siguiente|continua|continuar|sigamos|dale|pasa al siguiente|otro)$/.test(norm)) {
          const nextIdx = st.tourStep + 1
          if (nextIdx >= steps.length) {
            st.tourActive = false
            await speakResponse('¡Con eso terminamos el recorrido de tu rol! Pídeme abrir cualquier pestaña o agendar una cita.', mySeq)
            return
          }
          st.tourStep = nextIdx
          const step = steps[nextIdx]
          await executeTool('highlight_section', {
            targetId: step.targetId,
            caption: `${nextIdx + 1}/${steps.length} · ${step.title}`,
          })
          await speakResponse(`${step.speech} ¿Vemos el siguiente o tienes alguna pregunta aquí?`, mySeq)
          return
        }

        // 4. Live DOM Autonomous Matcher
        const domAction = matchAutonomousScreenAction(text, snapshot, roleKey, currentPatient?.name)
        if (domAction) {
          if (domAction.kind === 'click' && domAction.targetId) {
            await executeTool('click_screen_element', { targetId: domAction.targetId, caption: domAction.label })
          } else if (domAction.kind === 'navigate' && domAction.route && domAction.targetId) {
            await clickTarget(domAction.targetId, `Abriendo ${domAction.label}`, false)
            navigate(domAction.route)
          } else if (domAction.kind === 'describe_screen' && domAction.targetId) {
            await pointToTarget(domAction.targetId, 'Vista activa')
          }
          await speakResponse(domAction.explanation, mySeq)
          return
        }

        // 5. Real Backend Database & Clinical Knowledge (/api/v1/corovoz/general)
        try {
          const backendAnswer = await askCoroVoz(
            text,
            undefined,
            currentPatient?.id || null,
            undefined,
            Boolean(currentPatient?.id),
            draftShadowRef.current,
            null,
          )
          if (backendAnswer.understood || backendAnswer.patients?.length || backendAnswer.appointmentDraft) {
            if (backendAnswer.appointmentDraft) {
              openAssistedAppointment(backendAnswer.appointmentDraft)
              st.apptActive = true
            } else {
              const dest = coroVozDestination(roleKey, backendAnswer, currentPatient?.id || null)
              if (dest && dest.split('?')[0] !== pathRef.current) {
                const seg = dest.split('?')[0].replace('/app/', '')
                const navTarget = `nav-${seg}` as CoroVozTargetId
                if (COROVOZ_TARGETS[navTarget]) {
                  await clickTarget(navTarget, backendAnswer.targetLabel || `Ir a ${seg}`, false)
                }
                navigate(dest)
              }
            }
            await speakResponse(backendAnswer.answer, mySeq)
            return
          }
        } catch {
          // continue
        }

        // 6. Contextual Screen-Aware Guidance
        const pageTitle = snapshot.headings[0] || 'esta vista'
        const interactiveLabels = snapshot.controls
          .filter(c => (c.kind === 'tab' || c.kind === 'button') && !c.disabled)
          .slice(0, 4)
          .map(c => `"${c.label}"`)
        const variant = st.fallbackVariant++ % 2
        if (variant === 0 && interactiveLabels.length > 0) {
          await speakResponse(
            `Estamos en ${pageTitle}${currentPatient ? ` con ${currentPatient.name}` : ''}. Puedo pulsar por ti opciones como ${interactiveLabels.join(', ')}, o consultar datos clínicos reales.`,
            mySeq,
          )
        } else {
          await speakResponse(
            `Desde ${pageTitle} dime a qué pestaña o módulo quieres que mueva el cursor, o dime "agendar una cita" para completarla juntos.`,
            mySeq,
          )
        }
      } finally {
        if (turnSeqRef.current === mySeq) {
          isReasoningRef.current = false
        }
      }
    },
    [executeTool, runPlannedActions, speakResponse, clearStage, clickTarget, navigate, pointToTarget, openAssistedAppointment],
  )

  const stopCall = useCallback(() => {
    activeRef.current = false
    isReasoningRef.current = false
    isMutedRef.current = false
    turnSeqRef.current += 1
    setActive(false)
    setIsMuted(false)
    setIsCapturingSpeech(false)
    stopAllPlayback()
    clearStage()

    flushSpeechFnRef.current = null
    resetCaptureFnRef.current = null

    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null
        processorRef.current.disconnect()
      } catch {
        // ignore
      }
      processorRef.current = null
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect()
      } catch {
        // ignore
      }
      sourceNodeRef.current = null
    }
    if (silentGainRef.current) {
      try {
        silentGainRef.current.disconnect()
      } catch {
        // ignore
      }
      silentGainRef.current = null
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop())
      mediaStreamRef.current = null
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    setMicLevel(0)
    setCallStatus('idle')
  }, [stopAllPlayback, clearStage, setCallStatus])

  const startMicCaptureLoop = useCallback(
    async (ctx: AudioContext, stream: MediaStream) => {
      const source = ctx.createMediaStreamSource(stream)
      const processor = ctx.createScriptProcessor(4096, 1, 1)
      const silentGain = ctx.createGain()
      silentGain.gain.value = 0

      sourceNodeRef.current = source
      processorRef.current = processor
      silentGainRef.current = silentGain

      let speechChunks: Float32Array[] = []
      let speakingNow = false
      let silenceMs = 0
      let speechMs = 0
      let noiseFloor = 0.006

      const resetBuffers = () => {
        speechChunks = []
        speakingNow = false
        silenceMs = 0
        speechMs = 0
        setIsCapturingSpeech(false)
      }

      const submitCapturedSpeech = () => {
        if (!speakingNow || speechChunks.length === 0) return
        const captured = speechChunks
        const totalDuration = speechMs
        const capturedSilenceSamples = Math.round((silenceMs / 1000) * 16000)
        resetBuffers()

        if (totalDuration < 260 || !activeRef.current) return
        const wav = encodeCoroVozWav(prepareCoroVozAudio(captured, capturedSilenceSamples), 16000)
        void blobToBase64(wav).then(b64 => handleAutonomousTurn('', b64))
      }

      resetCaptureFnRef.current = resetBuffers
      flushSpeechFnRef.current = submitCapturedSpeech

      processor.onaudioprocess = ev => {
        if (!activeRef.current) return

        // Protected playback & Mute: never cut CoroVoz while she is explaining or while user muted mic
        if (isMutedRef.current || statusRef.current === 'speaking' || isReasoningRef.current) {
          if (speakingNow) resetBuffers()
          if (isMutedRef.current) setMicLevel(0)
          return
        }

        const input = ev.inputBuffer.getChannelData(0)
        const pcm16k = downsampleBuffer(input, ctx.sampleRate, 16000)

        let sum = 0
        for (let i = 0; i < pcm16k.length; i++) sum += pcm16k[i] * pcm16k[i]
        const rms = Math.sqrt(sum / Math.max(1, pcm16k.length))
        setMicLevel(Math.min(1, rms * 8))

        const frameMs = (pcm16k.length / 16000) * 1000
        const adaptiveThreshold = Math.max(0.015, Math.min(0.045, noiseFloor * 2.5))

        if (rms >= adaptiveThreshold) {
          if (!speakingNow) {
            speakingNow = true
            setIsCapturingSpeech(true)
          }
          silenceMs = 0
          speechMs += frameMs
          speechChunks.push(new Float32Array(pcm16k))
          // Safety cap so ambient noise never traps an utterance forever
          if (speechMs >= 16_000) {
            submitCapturedSpeech()
          }
        } else if (speakingNow) {
          silenceMs += frameMs
          speechChunks.push(new Float32Array(pcm16k))
          if (silenceMs >= 850) {
            submitCapturedSpeech()
          }
        } else {
          // Adapt ambient noise floor during silence
          noiseFloor = noiseFloor * 0.96 + rms * 0.04
        }
      }

      source.connect(processor)
      processor.connect(silentGain)
      silentGain.connect(ctx.destination)
    },
    [handleAutonomousTurn],
  )

  const startCall = useCallback(async () => {
    if (activeRef.current) return
    setError('')
    setLastUserText('')
    setLastAgentText('')
    setIsMuted(false)
    isMutedRef.current = false
    setIsCapturingSpeech(false)
    setCallStatus('connecting')
    activeRef.current = true
    setActive(true)
    const initSeq = ++turnSeqRef.current
    localStateRef.current = {
      tourActive: false,
      tourStep: 0,
      apptActive: false,
      pendingPatientChoices: [],
      pendingDoctorChoices: [],
      availableSlots: [],
      history: [],
      fallbackVariant: 0,
    }

    try {
      const session = await createCoroVozLiveSession()
      if (!activeRef.current) return
      sessionRef.current = session
      setProvider(session.provider)

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
      const ctx: AudioContext = new AudioCtx()
      audioCtxRef.current = ctx

      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
              channelCount: 1,
            },
          })
          mediaStreamRef.current = stream
          await startMicCaptureLoop(ctx, stream)
        } catch {
          setError('Micrófono sin permiso; puedes conversar escribiendo abajo.')
        }
      }

      setCallStatus('listening')
      const pat = activePatientRef.current
      await speakResponse(
        `Hola ${session.userFirstName}, soy CoroVoz, tu asistente virtual.${pat ? ` Veo que estás en la ficha de ${pat.name}.` : ''} ¿En qué te puedo ayudar?`,
        initSeq,
      )
    } catch (err: any) {
      activeRef.current = false
      setActive(false)
      setCallStatus('error')
      setError(err?.message || 'No se pudo iniciar la llamada con CoroVoz.')
    }
  }, [setCallStatus, speakResponse, startMicCaptureLoop])

  const sendTextInCall = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || !activeRef.current) return
      stopAllPlayback()
      await handleAutonomousTurn(trimmed)
    },
    [handleAutonomousTurn, stopAllPlayback],
  )

  useEffect(() => {
    return () => {
      stopCall()
    }
  }, [stopCall])

  return {
    active,
    provider,
    status,
    isMuted,
    isCapturingSpeech,
    lastUserText,
    lastAgentText,
    error,
    micLevel,
    startCall,
    stopCall,
    toggleMute,
    flushSpeechNow,
    sendTextInCall,
    interruptSpeech: interruptAndListen,
  }
}
