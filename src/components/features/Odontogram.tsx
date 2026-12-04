import { lazy, Suspense, useState, useEffect, useCallback, useRef, useMemo } from 'react'
import {
  Camera,
  FileText,
  Mic,
  AlertTriangle,
  Clock,
  Crosshair,
  Check,
  RotateCcw,
  X,
} from 'lucide-react'
import {
  getCurrentOdontogram,
  getOdontogramHistory,
  saveOdontogramDraft,
  confirmOdontogramVersion,
  createCorrectionVersion,
  type OdontogramaVersionDto,
  type HallazgoDto,
} from '../../services/odontogramService'
import { useAuth } from '../../contexts/AuthContext'
import { useOptionalCoroVoz } from '../../contexts/CoroVozContext'
import type { DentalProposal } from '../../services/coroVozService'
import { applyDentalFinding } from '../../utils/coroVozDental'
import { normalizeCoroVoz } from '../../utils/coroVozConversation'
import {
  ALL_TEETH,
  CONDITIONS_MAP,
  FACE_LABELS,
  TOOTH_METADATA_MAP,
  computeClinicalInsights,
  getToothSummary,
  type FaceCode,
  type ToothConditionInfo,
  type ToothFindingEntry,
} from './odontogram/odontogramMetadata'
import type { Odontogram3DHandle } from './odontogram/Odontogram3DCanvas'
import Odontogram2DChart, {
  FiveFaceEditorSVG,
  openPrintableOdontogramReport,
} from './odontogram/Odontogram2DChart'

export { CONDITIONS_MAP }
export type { FaceCode, ToothConditionInfo }

const Odontogram3DCanvas = lazy(() => import('./odontogram/Odontogram3DCanvas'))

interface OdontogramProps {
  patientId: string
  patientName?: string
  readOnly?: boolean
  active?: boolean
}

export default function Odontogram({
  patientId,
  patientName,
  readOnly: propReadOnly = false,
  active = true,
}: OdontogramProps) {
  const { role } = useAuth()
  const isOdontologo = role === 'ODONTOLOGO'

  const [version, setVersion] = useState<OdontogramaVersionDto | null>(null)
  const [history, setHistory] = useState<OdontogramaVersionDto[]>([])
  const [selectedHistoricalVersion, setSelectedHistoricalVersion] = useState<OdontogramaVersionDto | null>(null)
  const [draftBackupMap, setDraftBackupMap] = useState<Map<string, ToothFindingEntry> | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // View mode: 3D 360° hero stage or 2D Anatomical Clinical Chart
  const [viewMode, setViewMode] = useState<'3D' | '2D'>('3D')
  const threeRef = useRef<Odontogram3DHandle | null>(null)

  // Local draft findings: map "pieceId:face" -> { condition, note }
  const [findingsMap, setFindingsMap] = useState<Map<string, ToothFindingEntry>>(new Map())
  const [selectedTooth, setSelectedTooth] = useState<number | null>(16)
  const [selectedFace, setSelectedFace] = useState<FaceCode | null>('OCLUSAL')
  const [activeCondition, setActiveCondition] = useState<string>('CARIES')
  const [toothNote, setToothNote] = useState<string>('')

  const displayedVersion = selectedHistoricalVersion || version
  const isViewingHistorical = Boolean(selectedHistoricalVersion && selectedHistoricalVersion.id !== version?.id)
  const isConfirmed = displayedVersion?.estado === 'CONFIRMADO'
  const isReadOnly = propReadOnly || !isOdontologo || isConfirmed || isViewingHistorical

  // Real-time clinical analytics derived from PostgreSQL findings
  const insights = useMemo(() => computeClinicalInsights(findingsMap), [findingsMap])
  const inspectedPiece = selectedTooth ?? insights.affectedTeeth[0]?.piece ?? 16
  const inspectedSummary = useMemo(
    () => getToothSummary(inspectedPiece, findingsMap),
    [inspectedPiece, findingsMap]
  )

  // Sync note input when user switches selected tooth/face
  useEffect(() => {
    const faceKey = `${inspectedPiece}:${selectedFace || 'OCLUSAL'}`
    const generalKey = `${inspectedPiece}:GENERAL`
    const existing = findingsMap.get(faceKey) || findingsMap.get(generalKey)
    setToothNote(existing?.note || '')
  }, [inspectedPiece, selectedFace, findingsMap])

  // CoroVoz 2.0 Voice Dictation Integration
  const coroVoz = useOptionalCoroVoz()
  const registerCoroVoz = coroVoz?.register
  const [voiceChanges, setVoiceChanges] = useState(false)
  const findingsRef = useRef(findingsMap)
  findingsRef.current = findingsMap
  const canDictate =
    active && !isReadOnly && !isLoading && !isSaving && !errorMessage && version?.pacienteId === patientId
  const canDictateRef = useRef(false)
  canDictateRef.current = canDictate
  const saveDraftRef = useRef<(() => Promise<boolean>) | null>(null)

  const saveVoiceDraft = useCallback(async () => {
    if (!canDictateRef.current) return false
    return (await saveDraftRef.current?.()) ?? false
  }, [])

  const describeVoiceChange = useCallback((proposal: DentalProposal) => {
    const map = findingsRef.current
    const affected =
      proposal.surface === 'GENERAL'
        ? [...map.keys()].some(key => key.startsWith(`${proposal.piece}:`))
        : map.has(`${proposal.piece}:${proposal.surface}`) || map.has(`${proposal.piece}:GENERAL`)
    if (proposal.condition === 'SANO')
      return affected
        ? 'Marcar sano quitará los hallazgos de esa pieza o cara al confirmar. En modo automático también se guardará el borrador.'
        : 'Esta pieza o cara ya aparece sana. No hay hallazgos que quitar.'
    return affected
      ? 'Esta propuesta sustituirá marcas existentes de esa pieza o cara. Revisa la condición antes de confirmar.'
      : 'Se agregará al borrador. En modo automático se guardará al decir confirmar; en modo manual usa Guardar borrador.'
  }, [])

  const applyVoiceFinding = useCallback((proposal: DentalProposal) => {
    const validPiece = ALL_TEETH.includes(proposal.piece)
    const validFace = ['GENERAL', 'OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL'].includes(
      proposal.surface
    )
    const validCondition = Object.prototype.hasOwnProperty.call(CONDITIONS_MAP, proposal.condition)
    if (!canDictateRef.current || !validPiece || !validFace || !validCondition) return false
    if (proposal.condition === 'EXTRAIDO' && proposal.surface !== 'GENERAL') return false
    const next = applyDentalFinding(findingsRef.current, proposal)
    findingsRef.current = next
    setFindingsMap(next)
    setSelectedTooth(proposal.piece)
    setSelectedFace(proposal.surface)
    setVoiceChanges(true)
    threeRef.current?.focusTooth(proposal.piece)
    return true
  }, [])

  useEffect(() => {
    if (!active || !registerCoroVoz || !isOdontologo || version?.pacienteId !== patientId) return
    return registerCoroVoz({
      key: `${patientId}:${version?.id || 'new'}`,
      patientId,
      patientName: patientName || 'Paciente seleccionado',
      selectedPiece: selectedTooth,
      editable: Boolean(canDictate),
      describe: describeVoiceChange,
      query: text => {
        const normalized = normalizeCoroVoz(text)
        if (!/\b(que|cuales|muestra|muestrame|abre|ver|observaciones|informacion)\b/.test(normalized)) return null
        if (isLoading || errorMessage || version?.pacienteId !== patientId)
          return 'Espera a que se cargue el odontograma autorizado del paciente.'
        if (/\b(ausentes|extraidos|faltan)\b/.test(normalized)) {
          const pieces = [
            ...new Set(
              [...findingsRef.current.entries()]
                .filter(([, finding]) => finding.condition === 'EXTRAIDO')
                .map(([key]) => key.split(':')[0])
            ),
          ]
          return pieces.length
            ? `Piezas registradas como extraídas en la versión en pantalla: ${pieces.join(', ')}.`
            : 'No hay piezas registradas como extraídas en esta versión. Esto no confirma que todas estén presentes.'
        }
        const match = normalized.match(/\b(?:pieza|diente)\s+(\d{2})\b/)
        if (!match) return null
        const pieceNum = Number(match[1])
        if (!ALL_TEETH.includes(pieceNum)) return 'Indica una pieza válida del odontograma abierto.'
        const entries = [...findingsRef.current.entries()].filter(([key]) => key.startsWith(`${match[1]}:`))
        setSelectedTooth(pieceNum)
        threeRef.current?.focusTooth(pieceNum)
        return entries.length
          ? `Pieza ${match[1]} en la versión en pantalla: ${entries
              .map(
                ([key, finding]) =>
                  `${key.split(':')[1].toLowerCase()}, ${CONDITIONS_MAP[finding.condition]?.label || finding.condition}${
                    finding.note ? `. Observación: ${finding.note}` : ', sin observaciones registradas'
                  }`
              )
              .join('; ')}.`
          : `No hay hallazgos ni observaciones registrados para la pieza ${match[1]} en esta versión.`
      },
      select: piece => {
        if (!ALL_TEETH.includes(piece)) return false
        setSelectedTooth(piece)
        setSelectedFace(null)
        threeRef.current?.focusTooth(piece)
        return true
      },
      apply: applyVoiceFinding,
      save: saveVoiceDraft,
    })
  }, [
    active,
    registerCoroVoz,
    patientId,
    patientName,
    version?.id,
    version?.pacienteId,
    selectedTooth,
    canDictate,
    describeVoiceChange,
    applyVoiceFinding,
    saveVoiceDraft,
    isOdontologo,
    isLoading,
    errorMessage,
  ])

  const showToast = (msg: string, isErr = false) => {
    if (isErr) {
      setErrorMessage(msg)
      setTimeout(() => setErrorMessage(null), 5000)
    } else {
      setSuccessMessage(msg)
      setTimeout(() => setSuccessMessage(null), 4000)
    }
  }

  const populateFindingsFromVersion = (target: OdontogramaVersionDto) => {
    const map = new Map<string, ToothFindingEntry>()
    if (target.hallazgos) {
      for (const h of target.hallazgos) {
        const key = `${h.codigoPiezaDental}:${h.codigoSuperficieCara.toUpperCase()}`
        map.set(key, { condition: h.codigoCondicion.toUpperCase(), note: h.notaObservacion })
      }
    }
    setFindingsMap(map)
    const firstPiece = target.hallazgos?.[0]?.codigoPiezaDental ?? 16
    setSelectedTooth(firstPiece)
    setSelectedFace('OCLUSAL')
  }

  const handleSelectVersion = (target: OdontogramaVersionDto) => {
    if (target.id === version?.id) {
      handleReturnToCurrent()
      return
    }
    if (!isViewingHistorical && version?.estado === 'BORRADOR') {
      setDraftBackupMap(new Map(findingsMap))
    }
    setSelectedHistoricalVersion(target)
    populateFindingsFromVersion(target)
    showToast(`Visualizando Versión ${target.numeroVersion} (${target.estado})`)
  }

  const handleReturnToCurrent = () => {
    setSelectedHistoricalVersion(null)
    if (draftBackupMap && version?.estado === 'BORRADOR') {
      setFindingsMap(new Map(draftBackupMap))
    } else if (version) {
      populateFindingsFromVersion(version)
    }
    showToast(`Regresaste a la Versión actual ${version?.numeroVersion ? `(v${version.numeroVersion})` : ''}`)
  }

  const loadOdontogram = useCallback(async () => {
    if (!patientId) return
    setIsLoading(true)
    setErrorMessage(null)
    setSelectedHistoricalVersion(null)
    setDraftBackupMap(null)
    try {
      const [current, hist] = await Promise.all([
        getCurrentOdontogram(patientId),
        getOdontogramHistory(patientId),
      ])
      setVersion(current)
      setHistory(hist)
      populateFindingsFromVersion(current)
      setVoiceChanges(false)
    } catch (err: unknown) {
      console.error('Error al cargar odontograma:', err)
      const message = err instanceof Error ? err.message : 'Error al cargar odontograma del paciente'
      setErrorMessage(message)
    } finally {
      setIsLoading(false)
    }
  }, [patientId])

  const loadedPatient = useRef<string | null>(null)
  useEffect(() => {
    if (active && loadedPatient.current !== patientId) {
      loadedPatient.current = patientId
      void loadOdontogram()
    }
  }, [active, patientId, loadOdontogram])

  useEffect(() => {
    const handleExternalUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ patientId?: string }>).detail
      if (!detail?.patientId || String(detail.patientId) === String(patientId)) {
        void loadOdontogram()
      }
    }
    window.addEventListener('coronyx:odontogram-updated', handleExternalUpdate)
    return () => window.removeEventListener('coronyx:odontogram-updated', handleExternalUpdate)
  }, [patientId, loadOdontogram])

  const handleFaceClick = useCallback(
    (piece: number, face: FaceCode) => {
      setSelectedTooth(piece)
      setSelectedFace(face)
      if (isReadOnly) return

      setFindingsMap(prev => {
        const next = new Map(prev)
        // If tooth had a GENERAL condition, clear it when editing an individual face
        if (face !== 'GENERAL' && next.has(`${piece}:GENERAL`)) {
          next.delete(`${piece}:GENERAL`)
        }
        const key = `${piece}:${face}`
        if (activeCondition === 'SANO') {
          next.delete(key)
        } else if (activeCondition === 'EXTRAIDO') {
          for (const f of ['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL']) {
            next.delete(`${piece}:${f}`)
          }
          next.set(`${piece}:GENERAL`, { condition: 'EXTRAIDO', note: next.get(key)?.note })
        } else {
          next.set(key, { condition: activeCondition, note: next.get(key)?.note })
        }
        return next
      })
    },
    [activeCondition, isReadOnly]
  )

  const handleApplyGeneral = () => {
    if (!inspectedPiece || isReadOnly) return
    setFindingsMap(prev => {
      const next = new Map(prev)
      for (const f of ['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL']) {
        next.delete(`${inspectedPiece}:${f}`)
      }
      const generalKey = `${inspectedPiece}:GENERAL`
      if (activeCondition === 'SANO') {
        next.delete(generalKey)
      } else {
        next.set(generalKey, { condition: activeCondition, note: toothNote.trim() || undefined })
      }
      return next
    })
    setSelectedFace('GENERAL')
  }

  const handleClearTooth = () => {
    if (!inspectedPiece || isReadOnly) return
    setFindingsMap(prev => {
      const next = new Map(prev)
      for (const f of ['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL', 'GENERAL']) {
        next.delete(`${inspectedPiece}:${f}`)
      }
      return next
    })
    setToothNote('')
  }

  const handleSaveNoteForSelected = (noteVal: string) => {
    setToothNote(noteVal)
    if (isReadOnly) return
    const targetFace = selectedFace || 'OCLUSAL'
    const generalKey = `${inspectedPiece}:GENERAL`
    const faceKey = `${inspectedPiece}:${targetFace}`

    setFindingsMap(prev => {
      const next = new Map(prev)
      if (next.has(faceKey)) {
        const cur = next.get(faceKey)!
        next.set(faceKey, { ...cur, note: noteVal.trim() || undefined })
      } else if (next.has(generalKey)) {
        const cur = next.get(generalKey)!
        next.set(generalKey, { ...cur, note: noteVal.trim() || undefined })
      }
      return next
    })
  }

  const buildHallazgosPayload = (sourceMap: Map<string, ToothFindingEntry>): HallazgoDto[] => {
    const payload: HallazgoDto[] = []
    sourceMap.forEach((val, key) => {
      const [pieceStr, face] = key.split(':')
      payload.push({
        codigoPiezaDental: parseInt(pieceStr, 10),
        codigoSuperficieCara: face,
        codigoCondicion: val.condition,
        notaObservacion: val.note,
      })
    })
    return payload
  }

  const handleSaveDraft = async () => {
    if (!version || isReadOnly || isSaving) return false
    setIsSaving(true)
    try {
      const updated = await saveOdontogramDraft(patientId, {
        hallazgos: buildHallazgosPayload(findingsRef.current),
      })
      setVersion(updated)
      setVoiceChanges(false)
      showToast('✓ Borrador de odontograma guardado correctamente')
      return true
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al guardar borrador'
      showToast(msg, true)
      return false
    } finally {
      setIsSaving(false)
    }
  }
  saveDraftRef.current = handleSaveDraft

  const handleConfirmVersion = async () => {
    if (!version?.id || isReadOnly) return
    if (
      !window.confirm(
        `¿Confirmar definitivamente la Versión ${version.numeroVersion}? Una vez confirmada, será INMUTABLE.`
      )
    ) {
      return
    }
    setIsSaving(true)
    try {
      await saveOdontogramDraft(patientId, { hallazgos: buildHallazgosPayload(findingsMap) })
      const confirmed = await confirmOdontogramVersion(version.id)
      setVersion(confirmed)
      await loadOdontogram()
      showToast(`✓ Versión ${confirmed.numeroVersion} confirmada con éxito. Registro inmutable cerrado.`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al confirmar versión'
      showToast(msg, true)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCreateNewVersion = async () => {
    if (!version?.id) return
    if (
      !window.confirm(
        `¿Crear una nueva versión a partir de la Versión ${version.numeroVersion}? Se iniciará el borrador v${
          version.numeroVersion + 1
        } copiando el estado actual.`
      )
    ) {
      return
    }
    setIsSaving(true)
    try {
      const newVer = await createCorrectionVersion(version.id, {
        hallazgos: buildHallazgosPayload(findingsMap),
      })
      setVersion(newVer)
      await loadOdontogram()
      showToast(`✓ Nueva versión ${newVer.numeroVersion} en borrador creada con éxito.`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al generar nueva versión'
      showToast(msg, true)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDownload3DPng = () => {
    const dataUrl = threeRef.current?.captureSnapshot()
    if (!dataUrl) {
      showToast('Cambia a Vista 3D 360° para capturar la imagen HD.', true)
      return
    }
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = `odontograma-3d-${(patientName || 'paciente').replace(/\s+/g, '-').toLowerCase()}.png`
    link.click()
    showToast('✓ Captura HD 3D descargada en PNG')
  }

  const handleExportPdfReport = () => {
    const snapshot = threeRef.current?.captureSnapshot()
    openPrintableOdontogramReport({
      patientName: patientName || 'Paciente',
      versionLabel: `Versión ${displayedVersion?.numeroVersion ?? 1}`,
      statusLabel: displayedVersion?.estado || 'BORRADOR',
      signedBy: displayedVersion?.firmadoPorNombre,
      overallScore: insights.overallScore,
      findingsMap,
      snapshot3DDataUrl: snapshot,
    })
  }

  if (isLoading) {
    return (
      <div className="p-14 text-center rounded-[28px] bg-[radial-gradient(ellipse_at_top_right,#DCF6EA_0%,#F4FAF7_46%,#F8FAFC_100%)] space-y-3">
        <div className="w-9 h-9 border-[3px] border-[#0B3D3A] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs font-semibold text-emerald-950/60 tracking-wide">
          Preparando estudio dental 3D del paciente...
        </p>
      </div>
    )
  }

  const scorePillStyle = (score: number, primaryCond: string) => {
    if (primaryCond === 'EXTRAIDO') return 'bg-slate-100 text-slate-600'
    if (score >= 85) return 'bg-[#B8F2C2] text-[#0D3B2E]'
    if (score >= 68) return 'bg-[#FEF3C7] text-[#92400E]'
    return 'bg-[#FFE4E6] text-[#9F1239]'
  }

  const riskPillStyle =
    insights.riskLevel === 'Atención Prioritaria'
      ? 'bg-[#FFE4E6] text-[#9F1239]'
      : insights.riskLevel === 'Riesgo Moderado'
        ? 'bg-[#FEF3C7] text-[#92400E]'
        : 'bg-[#B8F2C2] text-[#0D3B2E]'

  return (
    <div className="rounded-[28px] p-4 sm:p-6 space-y-5 bg-[radial-gradient(ellipse_at_top_right,#DCF6EA_0%,#F4FAF7_46%,#F8FAFC_100%)] border border-emerald-950/[0.06]">
      {/* Notifications */}
      {voiceChanges && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 flex items-center gap-2.5"
        >
          <Mic className="w-4 h-4 text-amber-700 shrink-0" strokeWidth={1.75} />
          <span>
            <strong>CoroVoz</strong> aplicó cambios en el borrador. Pulsa <strong>Guardar borrador</strong> para
            conservarlos.
          </span>
        </div>
      )}
      {errorMessage && (
        <div className="px-4 py-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            {errorMessage}
          </span>
          <button onClick={() => setErrorMessage(null)} className="p-1 hover:bg-rose-100 rounded-lg cursor-pointer">
            <X className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        </div>
      )}
      {successMessage && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 text-[#0D3B2E] text-xs font-medium rounded-xl flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-700 shrink-0" strokeWidth={2} />
            {successMessage.replace(/^✓\s*/, '')}
          </span>
          <button onClick={() => setSuccessMessage(null)} className="p-1 hover:bg-emerald-100 rounded-lg cursor-pointer">
            <X className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        </div>
      )}

      {/* Historical Inspection Banner */}
      {isViewingHistorical && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-950">
          <div className="flex items-start gap-2.5 text-xs">
            <Clock className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" strokeWidth={1.75} />
            <div>
              <p className="font-semibold">
                Visualizando Versión Histórica v{displayedVersion?.numeroVersion} · Solo Lectura
              </p>
              <p className="text-amber-800 text-xs mt-0.5 tabular-nums">
                {displayedVersion?.fechaConfirmacion
                  ? `Confirmado: ${new Date(displayedVersion.fechaConfirmacion).toLocaleString('es-PE')}`
                  : 'Registro archivado'}{' '}
                · {displayedVersion?.hallazgos?.length || 0} hallazgo(s)
              </p>
            </div>
          </div>
          <button
            onClick={handleReturnToCurrent}
            className="h-8 px-3.5 bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Volver a v{version?.numeroVersion} (Actual)</span>
          </button>
        </div>
      )}

      {/* Editorial Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight"
              style={{ fontFamily: 'Outfit, sans-serif' }}
            >
              Odontograma {patientName ? `· ${patientName}` : 'Clínico'}
            </h2>
            {displayedVersion && (
              <span
                className={`text-[11px] px-3 py-1 rounded-full font-bold uppercase tracking-wide ${
                  isViewingHistorical
                    ? 'bg-amber-100 text-amber-900'
                    : displayedVersion.estado === 'CONFIRMADO'
                      ? 'bg-[#B8F2C2] text-[#0D3B2E]'
                      : 'bg-white text-amber-800 border border-amber-200'
                }`}
              >
                v{displayedVersion.numeroVersion} · {displayedVersion.estado}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {isViewingHistorical
              ? `Registro histórico inmutable · Firmado por ${displayedVersion?.firmadoPorNombre || 'Odontólogo'}`
              : displayedVersion?.estado === 'CONFIRMADO'
                ? `Versión confirmada e inmutable · Firmado por ${displayedVersion.firmadoPorNombre || 'Odontólogo'}`
                : 'Arrastra para rotar 360°, haz clic en cualquier pieza o usa CoroVoz para dictar hallazgos.'}
          </p>
        </div>

        {/* Action Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === '3D' && (
            <button
              type="button"
              onClick={handleDownload3DPng}
              className="h-9 px-3.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Descargar captura HD del modelo 3D"
            >
              <Camera className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
              <span>PNG 3D</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportPdfReport}
            className="h-9 px-3.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Generar informe clínico imprimible / PDF"
          >
            <FileText className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
            <span>Exportar PDF</span>
          </button>

          {!isViewingHistorical && isOdontologo && !isConfirmed && (
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveDraft}
                className="h-9 px-4 text-xs font-semibold text-[#0D3B2E] bg-[#B8F2C2] hover:bg-[#a3ebb0] rounded-full transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? 'Guardando...' : 'Guardar borrador'}
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleConfirmVersion}
                className="h-9 px-4 text-xs font-semibold text-white bg-[#111827] hover:bg-slate-800 rounded-full transition-colors disabled:opacity-50 cursor-pointer"
              >
                Confirmar versión
              </button>
            </>
          )}

          {!isViewingHistorical && isOdontologo && isConfirmed && (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleCreateNewVersion}
              className="h-9 px-4 text-xs font-semibold text-[#0D3B2E] bg-[#B8F2C2] hover:bg-[#a3ebb0] rounded-full transition-colors disabled:opacity-50 cursor-pointer"
            >
              + Nueva versión evolución
            </button>
          )}
        </div>
      </div>

      {/* Condition Brush Palette (Editable mode) */}
      {!isReadOnly && (
        <div className="flex flex-wrap items-center gap-1.5 bg-white/85 backdrop-blur-sm px-3.5 py-2.5 rounded-2xl border border-emerald-950/[0.06] shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mr-2">
            Hallazgo activo:
          </span>
          {Object.entries(CONDITIONS_MAP).map(([key, info]) => {
            const isActive = activeCondition === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveCondition(key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-[#111827] text-white shadow-xs'
                    : 'bg-slate-50/90 text-slate-600 hover:bg-emerald-50 hover:text-[#0B3D3A]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
                  style={{ backgroundColor: key === 'SANO' ? '#10b981' : info.dotColor }}
                />
                <span>{info.label}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* MAIN BENTO GRID — ROW 1: 3D/2D Hero Stage (8 cols) + Analysis & Recommendations (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Hero Stage (8 cols) */}
        <div className="xl:col-span-8 relative flex flex-col justify-between rounded-[28px] bg-white/75 backdrop-blur-md border border-emerald-950/[0.06] shadow-[0_14px_38px_-22px_rgba(11,61,58,0.16)] overflow-hidden">
          {/* Floating Top Mode Switcher (ORISYNC Signature Mint Pill) */}
          <div className="flex items-center justify-center pt-4 pb-1 px-4 z-10">
            <div className="inline-flex items-center gap-1 bg-white/90 border border-emerald-950/[0.07] rounded-full p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode('3D')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                  viewMode === '3D'
                    ? 'bg-[#B8F2C2] text-[#0D3B2E] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Vista 3D 360°
              </button>
              <button
                type="button"
                onClick={() => setViewMode('2D')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                  viewMode === '2D'
                    ? 'bg-[#B8F2C2] text-[#0D3B2E] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Carta 2D Clínica
              </button>
            </div>
          </div>

          {viewMode === '3D' ? (
            <Suspense
              fallback={
                <div className="h-[440px] flex flex-col items-center justify-center gap-2 text-slate-400">
                  <div className="w-7 h-7 border-2 border-[#0B3D3A] border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-medium">Inicializando arcada dental 3D...</span>
                </div>
              }
            >
              <Odontogram3DCanvas
                ref={threeRef}
                findingsMap={findingsMap}
                selectedTooth={inspectedPiece}
                selectedFace={selectedFace}
                activeCondition={activeCondition}
                isReadOnly={isReadOnly}
                onSelectTooth={(piece, face) => {
                  setSelectedTooth(piece)
                  setSelectedFace(face)
                }}
                onPaintFace={handleFaceClick}
              />
            </Suspense>
          ) : (
            <div className="flex-1 flex items-center justify-center px-2 py-4">
              <Odontogram2DChart
                findingsMap={findingsMap}
                selectedTooth={inspectedPiece}
                selectedFace={selectedFace}
                onSelectTooth={piece => setSelectedTooth(piece)}
                onFaceClick={handleFaceClick}
              />
            </div>
          )}
        </div>

        {/* Right Editorial Column (4 cols) */}
        <div className="xl:col-span-4 flex flex-col gap-5">
          {/* Card: Análisis por Pieza (ORISYNC Tooth Analysis) */}
          <div className="flex-1 bg-white/95 rounded-[26px] border border-emerald-950/[0.06] shadow-[0_12px_32px_-18px_rgba(11,61,58,0.14)] p-5 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div>
                <h3
                  className="text-base font-bold text-[#0F172A]"
                  style={{ fontFamily: 'Outfit, sans-serif' }}
                >
                  Análisis por Pieza
                </h3>
                <p className="text-[11px] text-slate-400">
                  {insights.affectedCount === 0
                    ? '32 piezas permanentes sin lesiones'
                    : `${insights.affectedCount} pieza(s) con hallazgos registrados`}
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#B8F2C2] text-[#0D3B2E]">
                Salud {insights.overallScore}%
              </span>
            </div>

            {insights.affectedTeeth.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-6 px-3 rounded-2xl bg-[#F4FAF7] border border-dashed border-emerald-900/10">
                <div className="w-10 h-10 rounded-full bg-[#B8F2C2]/70 text-[#0D3B2E] flex items-center justify-center font-bold text-base mb-2">
                  ✓
                </div>
                <p className="text-xs font-semibold text-slate-700">Dentición íntegra registrada</p>
                <p className="text-[11px] text-slate-400 mt-1 max-w-[220px]">
                  Selecciona una pieza en el modelo 3D o usa la Carta 2D para registrar hallazgos.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1">
                {insights.affectedTeeth.map(item => {
                  const isSel = inspectedPiece === item.piece
                  const condInfo = CONDITIONS_MAP[item.primaryCondition]
                  return (
                    <button
                      key={item.piece}
                      type="button"
                      onClick={() => {
                        setSelectedTooth(item.piece)
                        setSelectedFace(item.faces[0]?.face || 'OCLUSAL')
                        threeRef.current?.focusTooth(item.piece)
                      }}
                      className={`w-full text-left p-3 rounded-2xl border transition-all ${
                        isSel
                          ? 'bg-[#F2FBF6] border-emerald-400/60 shadow-2xs'
                          : 'bg-slate-50/60 border-transparent hover:bg-slate-50 hover:border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0 border border-black/5"
                            style={{
                              backgroundColor: condInfo?.badgeBg || '#f1f5f9',
                              color: condInfo?.badgeText || '#334155',
                            }}
                          >
                            #{item.piece}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 truncate">
                              {item.meta.shortName} ·{' '}
                              <span className="font-semibold text-slate-500">{item.meta.quadrantShort}</span>
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {condInfo?.label || item.primaryCondition}
                              {item.faces.length > 1 ? ` (+${item.faces.length - 1} caras)` : ''}
                            </p>
                          </div>
                        </div>

                        <div
                          className={`px-2.5 py-1 rounded-xl text-center shrink-0 ${scorePillStyle(
                            item.healthScore,
                            item.primaryCondition
                          )}`}
                        >
                          <div className="text-[9px] uppercase font-bold tracking-wider opacity-75">
                            {item.primaryCondition === 'EXTRAIDO' ? 'Estado' : 'Salud'}
                          </div>
                          <div className="text-xs font-extrabold leading-tight">
                            {item.primaryCondition === 'EXTRAIDO' ? 'Ausente' : `${item.healthScore}%`}
                          </div>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Card: Recomendaciones Clínicas (ORISYNC AI Care Recommendations) */}
          <div className="bg-white/95 rounded-[26px] border border-emerald-950/[0.06] shadow-[0_12px_32px_-18px_rgba(11,61,58,0.14)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3
                className="text-base font-bold text-[#0F172A]"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                Recomendación Clínica
              </h3>
              <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${riskPillStyle}`}>
                {insights.riskLevel}
              </span>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-800">{insights.headline}</p>
              <p className="text-xs text-slate-500 leading-relaxed mt-1">{insights.summary}</p>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-2xl bg-[#F4FAF7] px-2.5 py-2 text-center">
                <p className="text-[10px] font-semibold text-slate-400 uppercase">Caries</p>
                <p className="text-sm font-bold text-rose-600">{insights.cariesCount}</p>
              </div>
              <div className="rounded-2xl bg-[#F4FAF7] px-2.5 py-2 text-center">
                <p className="text-[10px] font-semibold text-slate-400 uppercase">Restaur.</p>
                <p className="text-sm font-bold text-blue-600">{insights.restoredCount}</p>
              </div>
              <div className="rounded-2xl bg-[#F4FAF7] px-2.5 py-2 text-center">
                <p className="text-[10px] font-semibold text-slate-400 uppercase">Ausentes</p>
                <p className="text-sm font-bold text-slate-600">{insights.extractedCount}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN BENTO GRID — ROW 2: Detalle de Caso + 5-Face Precision Editor (6 cols) + Historial de Versiones (6 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Card: Detalle de Caso & Editor 5 Caras (ORISYNC Case Details) */}
        <div className="xl:col-span-6 bg-white/95 rounded-[26px] border border-emerald-950/[0.06] shadow-[0_12px_32px_-18px_rgba(11,61,58,0.14)] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3
                className="text-base font-bold text-[#0F172A]"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                Detalle de Caso · Pieza #{inspectedPiece}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{inspectedSummary.meta.name}</p>
            </div>
            {viewMode === '3D' && (
              <button
                type="button"
                onClick={() => threeRef.current?.focusTooth(inspectedPiece)}
                className="h-8 px-3 rounded-full text-xs font-semibold bg-emerald-50 hover:bg-[#B8F2C2] text-[#0D3B2E] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Enfocar en 3D</span>
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* Large Surgical 5-Face Editor */}
            <div className="flex flex-col items-center gap-1.5 shrink-0 bg-[#F8FBFA] p-3 rounded-3xl border border-emerald-950/[0.05]">
              <FiveFaceEditorSVG
                piece={inspectedPiece}
                findingsMap={findingsMap}
                selectedFace={selectedFace}
                onFaceClick={handleFaceClick}
                size={124}
              />
              <span className="text-[10px] font-semibold text-slate-400">
                {isReadOnly ? 'Vista de 5 superficies' : 'Clic en cara para aplicar'}
              </span>
            </div>

            {/* Metadata Grid */}
            <div className="flex-1 w-full grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-[#F8FBFA] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ubicación</p>
                <p className="font-semibold text-slate-800 mt-0.5">{inspectedSummary.meta.quadrantShort}</p>
              </div>
              <div className="rounded-2xl bg-[#F8FBFA] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Nivel Clínico</p>
                <p className="font-semibold text-slate-800 mt-0.5 flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: CONDITIONS_MAP[inspectedSummary.primaryCondition]?.dotColor || '#10b981',
                    }}
                  />
                  {inspectedSummary.severityLabel}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F8FBFA] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Superficie Activa</p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {FACE_LABELS[selectedFace || 'OCLUSAL']}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F8FBFA] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Condición</p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {CONDITIONS_MAP[inspectedSummary.primaryCondition]?.label || 'Sano'}
                </p>
              </div>
            </div>
          </div>

          {/* Note & Quick Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
            <input
              type="text"
              value={toothNote}
              disabled={isReadOnly}
              onChange={e => handleSaveNoteForSelected(e.target.value)}
              placeholder={
                isReadOnly
                  ? 'Sin observación clínica registrada'
                  : `Observación clínica para pieza #${inspectedPiece}...`
              }
              className="flex-1 px-3.5 py-2 text-xs rounded-full bg-[#F8FBFA] border border-emerald-950/[0.08] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B8F2C2] disabled:opacity-60"
            />
            {!isReadOnly && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleApplyGeneral}
                  className="px-3 py-2 rounded-full text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                  title="Aplicar condición activa a toda la pieza"
                >
                  Toda la pieza
                </button>
                <button
                  type="button"
                  onClick={handleClearTooth}
                  className="px-3 py-2 rounded-full text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors"
                >
                  Limpiar
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Card: Historial de Versiones (ORISYNC Treatment History) */}
        <div className="xl:col-span-6 bg-white/95 rounded-[26px] border border-emerald-950/[0.06] shadow-[0_12px_32px_-18px_rgba(11,61,58,0.14)] p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div>
              <h3
                className="text-base font-bold text-[#0F172A]"
                style={{ fontFamily: 'Outfit, sans-serif' }}
              >
                Historial de Versiones
              </h3>
              <p className="text-[11px] text-slate-400">
                Evolución clínica e historial inmutable del odontograma ({history.length})
              </p>
            </div>
            {isViewingHistorical && (
              <button
                type="button"
                onClick={handleReturnToCurrent}
                className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#B8F2C2] text-[#0D3B2E]"
              >
                ↩ Volver a Actual
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto max-h-[240px] divide-y divide-slate-100">
            {history.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Aún no hay versiones registradas para este paciente.
              </div>
            ) : (
              history.map(h => {
                const isSelected = displayedVersion?.id === h.id
                const isCurrent = version?.id === h.id
                const dateStr = h.fechaConfirmacion
                  ? new Date(h.fechaConfirmacion).toLocaleDateString('es-PE', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : h.fechaCreacion
                    ? new Date(h.fechaCreacion).toLocaleDateString('es-PE', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Reciente'

                return (
                  <div
                    key={h.id}
                    onClick={() => handleSelectVersion(h)}
                    className={`py-3 px-2.5 -mx-2.5 rounded-2xl flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#F2FBF6]' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="grid grid-cols-3 gap-3 flex-1 items-center text-xs min-w-0">
                      <div>
                        <p className="text-[10px] text-slate-400">Fecha</p>
                        <p className="font-semibold text-slate-800 truncate">{dateStr}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">Versión</p>
                        <p className="font-bold text-slate-800 flex items-center gap-1.5">
                          <span>v{h.numeroVersion}</span>
                          {isCurrent && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#B8F2C2] text-[#0D3B2E] font-bold">
                              Actual
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-400">Odontólogo</p>
                        <p className="font-medium text-slate-700 truncate">
                          {h.firmadoPorNombre || 'En borrador'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-mono text-slate-500">
                        {h.hallazgos?.length || 0} hall.
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                          isSelected
                            ? 'bg-[#111827] text-white'
                            : h.estado === 'CONFIRMADO'
                              ? 'bg-[#E7F9EC] text-[#0D3B2E]'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {isSelected ? 'En vista' : h.estado === 'CONFIRMADO' ? 'Confirmado' : 'Borrador'}
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
