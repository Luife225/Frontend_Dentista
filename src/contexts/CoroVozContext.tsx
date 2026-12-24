import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { CoroVozAgendaContext, CoroVozAppointmentDraft, DentalProposal } from '../services/coroVozService'
import { updateAppointmentSession } from '../utils/coroVozAppointment'
import type { PatientQuestion } from '../utils/coroVozConversation'
import type { DentalDialog, DentalDraft } from '../utils/coroVozDentalDialog'
import { findCoroVozElement } from '../utils/coroVozDomRegistry'
import type { CoroVozStageState } from '../components/features/CoroVozStageOverlay'

interface GeneralMemory {
  patientId: string | null
  patientName: string
  question: PatientQuestion | null
  appointment: string
  turns: { question: string; answer: string }[]
  agendaContext?: CoroVozAgendaContext | null
}

export interface DentalMemory {
  targetKey: string
  piece: number | null
  fragment: string
  pending: { finding: DentalProposal; targetKey: string } | null
  options: { value: string; label: string }[]
  lastPrompt: string
  input: string
  message: string
  dialog?: DentalDialog | null
  draft?: DentalDraft | null
}

export interface OdontogramTarget {
  key: string
  patientId?: string
  patientName: string
  selectedPiece: number | null
  editable: boolean
  describe: (proposal: DentalProposal) => string
  query?: (text: string) => string | null
  select: (piece: number) => boolean
  apply: (proposal: DentalProposal) => boolean
  save: () => Promise<boolean>
}

interface CoroVozContextValue {
  target: OdontogramTarget | null
  register: (target: OdontogramTarget) => () => void
  memory: RefObject<GeneralMemory>
  dentalMemory: RefObject<DentalMemory | null>
  patient: { id: string; name: string } | null
  registerPatient: (patient: { id: string; name: string }) => () => void
  appointmentDraft: CoroVozAppointmentDraft | null
  appointmentRevision: RefObject<number>
  applyAppointment: (draft: unknown, expectedRevision: number) => boolean
  editAppointment: (patch: Partial<CoroVozAppointmentDraft>) => void
  openAssistedAppointment: (initial?: Partial<CoroVozAppointmentDraft>) => void
  closeAppointment: () => void
  pointToTarget: (targetId: string, caption?: string) => Promise<boolean>
  clickTarget: (targetId: string, caption?: string, triggerDomClick?: boolean) => Promise<boolean>
  clearStage: () => void
}

interface CoroVozStageContextValue {
  stage: CoroVozStageState
  clearStage: () => void
}

const CoroVozContext = createContext<CoroVozContextValue | null>(null)
const CoroVozStageContext = createContext<CoroVozStageContextValue | null>(null)

export function CoroVozProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<OdontogramTarget | null>(null)
  const currentRef = useRef<OdontogramTarget | null>(null)
  // In-memory only: survives closing the panel; destroyed with the authenticated layout.
  const memory = useRef<GeneralMemory>({ patientId: null, patientName: '', question: null, appointment: '', turns: [] })
  const dentalMemory = useRef<DentalMemory | null>(null)
  const [patient, setPatient] = useState<{ id: string; name: string } | null>(null)
  const registerPatient = useCallback((next: { id: string; name: string }) => {
    setPatient(prev => (prev && prev.id === next.id && prev.name === next.name ? prev : next))
    return () => setPatient(current => (current && current.id === next.id ? null : current))
  }, [])
  const [appointmentDraft, setAppointmentDraft] = useState<CoroVozAppointmentDraft | null>(null)
  const appointmentRef = useRef<CoroVozAppointmentDraft | null>(null)
  const appointmentRevision = useRef(0)
  const [stage, setStage] = useState<CoroVozStageState>({ active: false, targetId: null, caption: '', clickSeq: 0 })

  const openAssistedAppointment = useCallback((initial?: Partial<CoroVozAppointmentDraft>) => {
    const base: CoroVozAppointmentDraft = {
      patientId: null,
      dentistId: null,
      date: null,
      time: null,
      modality: 'PRESENCIAL',
      reason: '',
      ...(appointmentRef.current || {}),
      ...(initial || {}),
    }
    appointmentRevision.current += 1
    appointmentRef.current = base
    setAppointmentDraft(base)
  }, [])

  const pointToTarget = useCallback(async (targetId: string, caption = '') => {
    setStage(prev => ({ active: true, targetId, caption, clickSeq: prev.clickSeq }))
    for (let i = 0; i < 12; i++) {
      if (findCoroVozElement(targetId)) {
        await new Promise(resolve => window.setTimeout(resolve, 420))
        return true
      }
      await new Promise(resolve => window.setTimeout(resolve, 75))
    }
    return false
  }, [])

  const clickTarget = useCallback(async (targetId: string, caption = '', triggerDomClick = false) => {
    const found = await pointToTarget(targetId, caption)
    setStage(prev => ({ ...prev, active: true, targetId, caption, clickSeq: prev.clickSeq + 1 }))
    await new Promise(resolve => window.setTimeout(resolve, 240))
    if (triggerDomClick) {
      const el = findCoroVozElement(targetId)
      el?.click()
    }
    return found
  }, [pointToTarget])

  const clearStage = useCallback(() => {
    setStage({ active: false, targetId: null, caption: '', clickSeq: 0 })
  }, [])
  const applyAppointment = useCallback((value: unknown, expectedRevision: number) => {
    const current = { draft: appointmentRef.current, revision: appointmentRevision.current }
    const next = updateAppointmentSession(current, { type: 'response', value, expectedRevision })
    if (next === current) return false
    appointmentRevision.current = next.revision
    appointmentRef.current = next.draft
    setAppointmentDraft(appointmentRef.current)
    return true
  }, [])
  const editAppointment = useCallback((patch: Partial<CoroVozAppointmentDraft>) => {
    const next = updateAppointmentSession({ draft: appointmentRef.current, revision: appointmentRevision.current }, { type: 'edit', patch })
    appointmentRevision.current = next.revision
    appointmentRef.current = next.draft
    setAppointmentDraft(appointmentRef.current)
  }, [])
  const closeAppointment = useCallback(() => {
    // Invalidates even a response already in flight, preventing a cancelled form reopening.
    const next = updateAppointmentSession({ draft: appointmentRef.current, revision: appointmentRevision.current }, { type: 'close' })
    appointmentRevision.current = next.revision
    appointmentRef.current = next.draft
    setAppointmentDraft(null)
  }, [])
  const register = useCallback((next: OdontogramTarget) => {
    currentRef.current = next
    setTarget(next)
    return () => {
      if (currentRef.current === next) {
        currentRef.current = null
        setTarget(null)
      }
    }
  }, [])
  const value = useMemo(() => ({ target, register, memory, dentalMemory, patient, registerPatient,
    appointmentDraft, appointmentRevision, applyAppointment, editAppointment, openAssistedAppointment, closeAppointment,
    pointToTarget, clickTarget, clearStage }),
  [target, register, patient, registerPatient, appointmentDraft, applyAppointment, editAppointment, openAssistedAppointment, closeAppointment, pointToTarget, clickTarget, clearStage])

  const stageValue = useMemo(() => ({ stage, clearStage }), [stage, clearStage])

  return (
    <CoroVozContext.Provider value={value}>
      <CoroVozStageContext.Provider value={stageValue}>
        {children}
      </CoroVozStageContext.Provider>
    </CoroVozContext.Provider>
  )
}

export function useCoroVoz() {
  const context = useContext(CoroVozContext)
  if (!context) throw new Error('CoroVoz requiere su proveedor')
  return context
}

export function useCoroVozStage() {
  const context = useContext(CoroVozStageContext)
  if (!context) throw new Error('CoroVozStage requiere su proveedor')
  return context
}

// El odontograma también puede renderizarse fuera del panel con CoroVoz.
export function useOptionalCoroVoz() { return useContext(CoroVozContext) }
