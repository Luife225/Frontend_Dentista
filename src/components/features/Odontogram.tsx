import { useState, useEffect, useCallback, useRef } from 'react'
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

export type FaceCode = 'OCLUSAL' | 'VESTIBULAR' | 'LINGUAL' | 'MESIAL' | 'DISTAL' | 'GENERAL'

export interface ToothConditionInfo {
  label: string
  color: string
  dotColor: string
}

export const CONDITIONS_MAP: Record<string, ToothConditionInfo> = {
  SANO:        { label: 'Sano',            color: '#ffffff', dotColor: '#10b981' },
  CARIES:      { label: 'Caries',          color: '#fca5a5', dotColor: '#ef4444' },
  RESTAURADO:  { label: 'Restauración',    color: '#bfdbfe', dotColor: '#3b82f6' },
  CORONA:      { label: 'Corona',          color: '#fde68a', dotColor: '#f59e0b' },
  EXTRAIDO:    { label: 'Extraído',        color: '#e2e8f0', dotColor: '#94a3b8' },
  ENDODONCIA:  { label: 'Endodoncia',      color: '#ddd6fe', dotColor: '#8b5cf6' },
  IMPLANTE:    { label: 'Implante',        color: '#a7f3d0', dotColor: '#059669' },
  FRACTURA:    { label: 'Fractura',        color: '#fed7aa', dotColor: '#f97316' },
}

const UPPER_ARCH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28]
const LOWER_ARCH = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]

interface OdontogramProps {
  patientId: string
  patientName?: string
  readOnly?: boolean
  active?: boolean
}

export default function Odontogram({ patientId, patientName, readOnly: propReadOnly = false, active = true }: OdontogramProps) {
  const { role } = useAuth()
  const isOdontologo = role === 'ODONTOLOGO'

  const [version, setVersion] = useState<OdontogramaVersionDto | null>(null)
  const [history, setHistory] = useState<OdontogramaVersionDto[]>([])
  const [selectedHistoricalVersion, setSelectedHistoricalVersion] = useState<OdontogramaVersionDto | null>(null)
  const [draftBackupMap, setDraftBackupMap] = useState<Map<string, { condition: string; note?: string }> | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Local draft findings: map "pieceId:face" -> { condition, note }
  const [findingsMap, setFindingsMap] = useState<Map<string, { condition: string; note?: string }>>(new Map())
  const [selectedTooth, setSelectedTooth] = useState<number | null>(null)
  const [selectedFace, setSelectedFace] = useState<FaceCode | null>(null)
  const [activeCondition, setActiveCondition] = useState<string>('CARIES')
  const [toothNote, setToothNote] = useState<string>('')
  const [showHistoryModal, setShowHistoryModal] = useState(false)

  // Versión actualmente mostrada (puede ser la actual o una histórica seleccionada)
  const displayedVersion = selectedHistoricalVersion || version
  const isViewingHistorical = Boolean(selectedHistoricalVersion && selectedHistoricalVersion.id !== version?.id)
  const isConfirmed = displayedVersion?.estado === 'CONFIRMADO'
  const isReadOnly = propReadOnly || !isOdontologo || isConfirmed || isViewingHistorical
  const coroVoz = useOptionalCoroVoz()
  const registerCoroVoz = coroVoz?.register
  const [voiceChanges, setVoiceChanges] = useState(false)
  const findingsRef = useRef(findingsMap)
  findingsRef.current = findingsMap
  const canDictate = active && !isReadOnly && !isLoading && !isSaving && !errorMessage && version?.pacienteId === patientId
  const canDictateRef = useRef(false)
  canDictateRef.current = canDictate
  const saveDraftRef = useRef<(() => Promise<boolean>) | null>(null)
  const saveVoiceDraft = useCallback(async () => {
    if (!canDictateRef.current) return false
    return (await saveDraftRef.current?.()) ?? false
  }, [])

  const describeVoiceChange = useCallback((proposal: DentalProposal) => {
    const map = findingsRef.current
    const affected = proposal.surface === 'GENERAL'
      ? [...map.keys()].some(key => key.startsWith(`${proposal.piece}:`))
      : map.has(`${proposal.piece}:${proposal.surface}`) || map.has(`${proposal.piece}:GENERAL`)
    if (proposal.condition === 'SANO') return affected
      ? 'Marcar sano quitará los hallazgos de esa pieza o cara al confirmar. En modo automático también se guardará el borrador.'
      : 'Esta pieza o cara ya aparece sana. No hay hallazgos que quitar.'
    return affected
      ? 'Esta propuesta sustituirá marcas existentes de esa pieza o cara. Revisa la condición antes de confirmar.'
      : 'Se agregará al borrador. En modo automático se guardará al decir confirmar; en modo manual usa Guardar borrador.'
  }, [])

  const applyVoiceFinding = useCallback((proposal: DentalProposal) => {
    const validPiece = [...UPPER_ARCH, ...LOWER_ARCH].includes(proposal.piece)
    const validFace = ['GENERAL', 'OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL'].includes(proposal.surface)
    const validCondition = Object.prototype.hasOwnProperty.call(CONDITIONS_MAP, proposal.condition)
    if (!canDictateRef.current || !validPiece || !validFace || !validCondition) return false
    if (proposal.condition === 'EXTRAIDO' && proposal.surface !== 'GENERAL') return false
    const next = applyDentalFinding(findingsRef.current, proposal)
    findingsRef.current = next
    setFindingsMap(next)
    setSelectedTooth(proposal.piece)
    setSelectedFace(proposal.surface)
    setVoiceChanges(true)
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
        if (isLoading || errorMessage || version?.pacienteId !== patientId) return 'Espera a que se cargue el odontograma autorizado del paciente.'
        if (/\b(ausentes|extraidos|faltan)\b/.test(normalized)) {
          const pieces = [...new Set([...findingsRef.current.entries()].filter(([, finding]) => finding.condition === 'EXTRAIDO').map(([key]) => key.split(':')[0]))]
          return pieces.length ? `Piezas registradas como extraídas en la versión en pantalla: ${pieces.join(', ')}.` : 'No hay piezas registradas como extraídas en esta versión. Esto no confirma que todas estén presentes.'
        }
        const match = normalized.match(/\b(?:pieza|diente)\s+(\d{2})\b/)
        if (!match) return null
        const entries = [...findingsRef.current.entries()].filter(([key]) => key.startsWith(`${match[1]}:`))
        if (![...UPPER_ARCH, ...LOWER_ARCH].includes(Number(match[1]))) return 'Indica una pieza válida del odontograma abierto.'
        setSelectedTooth(Number(match[1]))
        return entries.length ? `Pieza ${match[1]} en la versión en pantalla: ${entries.map(([key, finding]) => `${key.split(':')[1].toLowerCase()}, ${CONDITIONS_MAP[finding.condition]?.label || finding.condition}${finding.note ? `. Observación: ${finding.note}` : ', sin observaciones registradas'}`).join('; ')}.` : `No hay hallazgos ni observaciones registrados para la pieza ${match[1]} en esta versión.`
      },
      select: piece => {
        if (![...UPPER_ARCH, ...LOWER_ARCH].includes(piece)) return false
        setSelectedTooth(piece)
        setSelectedFace(null)
        return true
      },
      apply: applyVoiceFinding,
      save: saveVoiceDraft,
    })
  }, [active, registerCoroVoz, patientId, patientName, version?.id, version?.pacienteId, selectedTooth, canDictate, describeVoiceChange, applyVoiceFinding, saveVoiceDraft, isOdontologo, isLoading, errorMessage])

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
    const map = new Map<string, { condition: string; note?: string }>()
    if (target.hallazgos) {
      for (const h of target.hallazgos) {
        const key = `${h.codigoPiezaDental}:${h.codigoSuperficieCara.toUpperCase()}`
        map.set(key, { condition: h.codigoCondicion.toUpperCase(), note: h.notaObservacion })
      }
    }
    setFindingsMap(map)
    setSelectedTooth(null)
    setSelectedFace(null)
    setToothNote('')
  }

  // Cargar una versión histórica seleccionada
  const handleSelectVersion = (target: OdontogramaVersionDto) => {
    if (target.id === version?.id) {
      handleReturnToCurrent()
      return
    }
    // Si estábamos en borrador actual, respaldar en memoria los cambios para no perderlos
    if (!isViewingHistorical && version?.estado === 'BORRADOR') {
      setDraftBackupMap(new Map(findingsMap))
    }
    setSelectedHistoricalVersion(target)
    populateFindingsFromVersion(target)
    setShowHistoryModal(false)
    showToast(`Visualizando Versión ${target.numeroVersion} (${target.estado})`)
  }

  // Volver a la versión actual / borrador activo
  const handleReturnToCurrent = () => {
    setSelectedHistoricalVersion(null)
    if (draftBackupMap && version?.estado === 'BORRADOR') {
      setFindingsMap(new Map(draftBackupMap))
    } else if (version) {
      populateFindingsFromVersion(version)
    }
    setSelectedTooth(null)
    setSelectedFace(null)
    setToothNote('')
    setShowHistoryModal(false)
    showToast(`Regresaste a la Versión actual ${version?.numeroVersion ? `(v${version.numeroVersion})` : ''}`)
  }

  // Carga scoped estrictamente a patientId (sin estado global compartido)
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
    } catch (err: any) {
      console.error('Error al cargar odontograma:', err)
      setErrorMessage(err.message || 'Error al cargar odontograma del paciente')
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
        loadOdontogram()
      }
    }
    window.addEventListener('coronyx:odontogram-updated', handleExternalUpdate)
    return () => window.removeEventListener('coronyx:odontogram-updated', handleExternalUpdate)
  }, [patientId, loadOdontogram])

  // Obtener condición de una cara
  const getConditionForFace = (piece: number, face: FaceCode): string => {
    const generalKey = `${piece}:GENERAL`
    if (findingsMap.has(generalKey)) {
      return findingsMap.get(generalKey)!.condition
    }
    const faceKey = `${piece}:${face}`
    return findingsMap.get(faceKey)?.condition || 'SANO'
  }

  // Manejar clic en cara de diente
  const handleFaceClick = (piece: number, face: FaceCode) => {
    if (isReadOnly) {
      setSelectedTooth(piece)
      setSelectedFace(face)
      const key = `${piece}:${face}`
      setToothNote(findingsMap.get(key)?.note || '')
      return
    }

    setSelectedTooth(piece)
    setSelectedFace(face)

    setFindingsMap(prev => {
      const next = new Map(prev)
      const key = `${piece}:${face}`
      if (activeCondition === 'SANO') {
        next.delete(key)
      } else {
        next.set(key, { condition: activeCondition, note: toothNote || undefined })
      }
      return next
    })
  }

  // Aplicar condición general al diente completo
  const handleApplyGeneral = () => {
    if (!selectedTooth || isReadOnly) return
    setFindingsMap(prev => {
      const next = new Map(prev)
      // Eliminar caras específicas
      for (const f of ['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL']) {
        next.delete(`${selectedTooth}:${f}`)
      }
      const generalKey = `${selectedTooth}:GENERAL`
      if (activeCondition === 'SANO') {
        next.delete(generalKey)
      } else {
        next.set(generalKey, { condition: activeCondition, note: toothNote || undefined })
      }
      return next
    })
  }

  // Limpiar diente
  const handleClearTooth = () => {
    if (!selectedTooth || isReadOnly) return
    setFindingsMap(prev => {
      const next = new Map(prev)
      for (const f of ['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL', 'GENERAL']) {
        next.delete(`${selectedTooth}:${f}`)
      }
      return next
    })
    setToothNote('')
  }

  // Guardar borrador en el servidor
  const handleSaveDraft = async () => {
    if (!version || isReadOnly || isSaving) return false
    setIsSaving(true)
    try {
      const hallazgosPayload: HallazgoDto[] = []
      findingsRef.current.forEach((val, key) => {
        const [pieceStr, face] = key.split(':')
        hallazgosPayload.push({
          codigoPiezaDental: parseInt(pieceStr, 10),
          codigoSuperficieCara: face,
          codigoCondicion: val.condition,
          notaObservacion: val.note,
        })
      })

      const updated = await saveOdontogramDraft(patientId, { hallazgos: hallazgosPayload })
      setVersion(updated)
      setVoiceChanges(false)
      showToast('✓ Borrador de odontograma guardado correctamente')
      return true
    } catch (err: any) {
      showToast(err.message || 'Error al guardar borrador', true)
      return false
    } finally {
      setIsSaving(false)
    }
  }

  saveDraftRef.current = handleSaveDraft

  // Confirmar versión (inmutable)
  const handleConfirmVersion = async () => {
    if (!version?.id || isReadOnly) return
    if (!window.confirm(`¿Confirmar definitivamente la Versión ${version.numeroVersion}? Una vez confirmada, esta versión será INMUTABLE y no podrá modificarse directamente.`)) {
      return
    }

    setIsSaving(true)
    try {
      // Guardar primero cualquier cambio pendiente
      const hallazgosPayload: HallazgoDto[] = []
      findingsMap.forEach((val, key) => {
        const [pieceStr, face] = key.split(':')
        hallazgosPayload.push({
          codigoPiezaDental: parseInt(pieceStr, 10),
          codigoSuperficieCara: face,
          codigoCondicion: val.condition,
          notaObservacion: val.note,
        })
      })
      await saveOdontogramDraft(patientId, { hallazgos: hallazgosPayload })

      const confirmed = await confirmOdontogramVersion(version.id)
      setVersion(confirmed)
      await loadOdontogram()
      showToast(`✓ Versión ${confirmed.numeroVersion} confirmada con éxito. Registro inmutable cerrado.`)
    } catch (err: any) {
      showToast(err.message || 'Error al confirmar versión', true)
    } finally {
      setIsSaving(false)
    }
  }

  // Crear nueva versión correctiva o de evolución
  const handleCreateNewVersion = async () => {
    if (!version?.id) return
    if (!window.confirm(`¿Crear una nueva versión a partir de la Versión ${version.numeroVersion}? Se iniciará un nuevo borrador (v${version.numeroVersion + 1}) copiando el estado actual.`)) {
      return
    }

    setIsSaving(true)
    try {
      const hallazgosPayload: HallazgoDto[] = []
      findingsMap.forEach((val, key) => {
        const [pieceStr, face] = key.split(':')
        hallazgosPayload.push({
          codigoPiezaDental: parseInt(pieceStr, 10),
          codigoSuperficieCara: face,
          codigoCondicion: val.condition,
          notaObservacion: val.note,
        })
      })

      const newVer = await createCorrectionVersion(version.id, { hallazgos: hallazgosPayload })
      setVersion(newVer)
      await loadOdontogram()
      showToast(`✓ Nueva versión ${newVer.numeroVersion} en borrador creada con éxito.`)
    } catch (err: any) {
      showToast(err.message || 'Error al generar nueva versión', true)
    } finally {
      setIsSaving(false)
    }
  }

  // Componente SVG individual para cada pieza dental
  const ToothItem = ({ piece }: { piece: number }) => {
    const isSelected = selectedTooth === piece
    const isExtracted = getConditionForFace(piece, 'GENERAL') === 'EXTRAIDO'
    const generalCond = getConditionForFace(piece, 'GENERAL')

    const facesSVG: Record<FaceCode, string> = {
      OCLUSAL:   'M10,10 L18,10 L18,18 L10,18 Z',
      VESTIBULAR:'M10,10 L18,10 L16,4 L12,4 Z',
      LINGUAL:   'M10,18 L18,18 L16,24 L12,24 Z',
      MESIAL:    'M10,10 L10,18 L4,16 L4,12 Z',
      DISTAL:    'M18,10 L18,18 L24,16 L24,12 Z',
      GENERAL:   '',
    }

    return (
      <div className="flex flex-col items-center gap-0.5 select-none">
        <span className="text-[10px] text-slate-400 font-mono font-medium">{piece}</span>
        <div
          onClick={() => setSelectedTooth(piece)}
          className={`relative p-0.5 rounded transition-transform cursor-pointer ${
            isSelected ? 'scale-115 ring-2 ring-cyan-500 ring-offset-1 z-10' : 'hover:scale-105'
          }`}
        >
          <svg width="28" height="28" viewBox="0 0 28 28" className="drop-shadow-xs">
            {isExtracted ? (
              <g>
                <circle cx="14" cy="14" r="12" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1" />
                <line x1="8" y1="8" x2="20" y2="20" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
                <line x1="20" y1="8" x2="8" y2="20" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
              </g>
            ) : generalCond !== 'SANO' && generalCond !== 'EXTRAIDO' ? (
              <circle
                cx="14"
                cy="14"
                r="12"
                fill={CONDITIONS_MAP[generalCond]?.color || '#ffffff'}
                stroke={isSelected ? '#06b6d4' : '#64748b'}
                strokeWidth={isSelected ? 2 : 1}
              />
            ) : (
              <g stroke="#94a3b8" strokeWidth="0.8">
                {(['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL'] as FaceCode[]).map(face => {
                  const cond = getConditionForFace(piece, face)
                  const color = CONDITIONS_MAP[cond]?.color || '#ffffff'
                  const isFaceSelected = isSelected && selectedFace === face
                  return (
                    <path
                      key={face}
                      d={facesSVG[face]}
                      fill={color}
                      stroke={isFaceSelected ? '#06b6d4' : '#94a3b8'}
                      strokeWidth={isFaceSelected ? 1.8 : 0.8}
                      className="transition-colors hover:opacity-80"
                      onClick={e => {
                        e.stopPropagation()
                        handleFaceClick(piece, face)
                      }}
                    />
                  )
                })}
              </g>
            )}
          </svg>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="p-12 text-center text-slate-400 space-y-3">
        <div className="w-8 h-8 border-3 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs font-medium">Cargando versión de odontograma del paciente...</p>
      </div>
    )
  }

  return (
    <div className="p-5 space-y-5">
      {/* Toast notifications */}
      {voiceChanges && (
        <div role="status" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          CoroVoz agregó cambios al borrador en pantalla. Pulsa <strong>Guardar borrador</strong> para conservarlos.
        </div>
      )}
      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center justify-between">
          <span>⚠️ {errorMessage}</span>
          <button onClick={() => setErrorMessage(null)} className="font-bold">✕</button>
        </div>
      )}
      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl flex items-center justify-between">
          <span>{successMessage}</span>
          <button onClick={() => setSuccessMessage(null)} className="font-bold">✕</button>
        </div>
      )}

      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-100 shadow-xs">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-bold text-slate-800 text-base" style={{ fontFamily: 'Outfit' }}>
                Odontograma 2D {patientName ? `— ${patientName}` : ''}
              </h2>
              {displayedVersion && (
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase ${
                    isViewingHistorical
                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                      : displayedVersion.estado === 'CONFIRMADO'
                        ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-100 text-amber-700 border border-amber-200'
                  }`}
                >
                  v{displayedVersion.numeroVersion} {displayedVersion.estado} {isViewingHistorical ? '· HISTÓRICO' : ''}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {isViewingHistorical
                ? `Visualizando registro histórico archivado · Firmado por: ${displayedVersion?.firmadoPorNombre || 'Odontólogo'}`
                : displayedVersion?.estado === 'CONFIRMADO'
                  ? `Versión confirmada e inmutable · Firmado por: ${displayedVersion.firmadoPorNombre || 'Odontólogo'}`
                  : 'Modo edición (Borrador activo). Guarda o confirma para cerrar la versión.'}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {isViewingHistorical && (
            <button
              onClick={handleReturnToCurrent}
              className="px-3.5 py-2 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <span>↩ Volver a v{version?.numeroVersion} (Actual)</span>
            </button>
          )}
          {history.length > 1 && (
            <button
              onClick={() => setShowHistoryModal(true)}
              className="px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Historial ({history.length} vers.)
            </button>
          )}

          {!isViewingHistorical && isOdontologo && !isConfirmed && (
            <>
              <button
                disabled={isSaving}
                onClick={handleSaveDraft}
                className="px-4 py-2 text-xs font-semibold text-cyan-700 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? 'Guardando...' : 'Guardar borrador'}
              </button>
              <button
                disabled={isSaving}
                onClick={handleConfirmVersion}
                className="px-4 py-2 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-500 rounded-xl transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              >
                Confirmar versión
              </button>
            </>
          )}

          {!isViewingHistorical && isOdontologo && isConfirmed && (
            <button
              disabled={isSaving}
              onClick={handleCreateNewVersion}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
            >
              + Nueva versión evolución
            </button>
          )}
        </div>
      </div>

      {/* Historical Inspection Banner */}
      {isViewingHistorical && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl text-amber-900 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-300 flex items-center justify-center text-base shrink-0">
              🕒
            </div>
            <div>
              <p className="text-xs font-bold text-amber-950 flex items-center gap-2">
                <span>Visualizando Odontograma Histórico — Versión {displayedVersion?.numeroVersion}</span>
                <span className="text-[10px] font-bold uppercase bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-md">
                  Solo Lectura · Inmutable
                </span>
              </p>
              <p className="text-[11px] text-amber-800/90 mt-0.5">
                {displayedVersion?.fechaConfirmacion
                  ? `Confirmado: ${new Date(displayedVersion.fechaConfirmacion).toLocaleString('es-PE')} · Firmado por: ${displayedVersion.firmadoPorNombre || 'Odontólogo'}`
                  : `Fecha: ${displayedVersion?.fechaCreacion ? new Date(displayedVersion.fechaCreacion).toLocaleString('es-PE') : 'No registrada'}`}
                {' · '}{displayedVersion?.hallazgos?.length || 0} hallazgo(s) registrados en esta versión.
              </p>
            </div>
          </div>

          <button
            onClick={handleReturnToCurrent}
            className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <span>↩ Volver a la versión actual (v{version?.numeroVersion})</span>
          </button>
        </div>
      )}

      {/* Conditions Palette */}
      {!isReadOnly && (
        <div className="bg-white p-4 rounded-2xl border border-slate-100 space-y-2">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
            Seleccionar condición para aplicar:
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(CONDITIONS_MAP).map(([key, info]) => {
              const isActive = activeCondition === key
              return (
                <button
                  key={key}
                  onClick={() => setActiveCondition(key)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                    isActive
                      ? 'border-cyan-500 bg-cyan-50/80 text-cyan-900 ring-2 ring-cyan-400/30'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-md border border-slate-300 shrink-0"
                    style={{ backgroundColor: info.color }}
                  />
                  <span>{info.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Main 2D Arch Container */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-6 shadow-xs">
        {/* Maxilar Superior */}
        <div>
          <p className="text-[11px] font-bold text-slate-400 text-center uppercase tracking-widest mb-3">
            Maxilar Superior (Piezas 18–28)
          </p>
          <div className="flex justify-center items-center gap-1 sm:gap-2 flex-wrap">
            {UPPER_ARCH.map(piece => (
              <ToothItem key={piece} piece={piece} />
            ))}
          </div>
        </div>

        {/* Línea Divisoria Oclusal */}
        <div className="relative flex py-2 items-center">
          <div className="flex-grow border-t border-dashed border-slate-200" />
          <span className="flex-shrink mx-4 text-[10px] font-bold text-slate-300 uppercase tracking-widest">
            Plano Oclusal
          </span>
          <div className="flex-grow border-t border-dashed border-slate-200" />
        </div>

        {/* Mandíbula Inferior */}
        <div>
          <div className="flex justify-center items-center gap-1 sm:gap-2 flex-wrap">
            {LOWER_ARCH.map(piece => (
              <ToothItem key={piece} piece={piece} />
            ))}
          </div>
          <p className="text-[11px] font-bold text-slate-400 text-center uppercase tracking-widest mt-3">
            Mandíbula Inferior (Piezas 48–38)
          </p>
        </div>
      </div>

      {/* Tooth Details Panel */}
      {selectedTooth && (
        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-100 text-cyan-800 font-bold flex items-center justify-center font-mono">
              #{selectedTooth}
            </div>
            <div>
              <p className="font-bold text-slate-800 text-sm">
                Pieza dental #{selectedTooth}
                {selectedFace ? ` · Cara ${selectedFace}` : ' · Diente completo'}
              </p>
              <p className="text-xs text-slate-400">
                Condición actual:{' '}
                <span className="font-semibold text-slate-700">
                  {CONDITIONS_MAP[getConditionForFace(selectedTooth, selectedFace || 'GENERAL')]?.label || 'Sano'}
                </span>
              </p>
            </div>
          </div>

          {!isReadOnly && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleApplyGeneral}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                title="Aplica la condición seleccionada a todo el diente"
              >
                Aplicar a todo el diente
              </button>
              <button
                onClick={handleClearTooth}
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Limpiar diente
              </button>
            </div>
          )}
        </div>
      )}

      {/* History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-full flex flex-col border border-slate-100 p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-800 text-base" style={{ fontFamily: 'Outfit' }}>
                  Historial de Versiones de Odontograma
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Haz clic en cualquier versión para cargarla y revisar sus hallazgos en pantalla.
                </p>
              </div>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto space-y-1">
              {history.map(h => {
                const isSelected = displayedVersion?.id === h.id
                const isCurrent = version?.id === h.id

                return (
                  <div
                    key={h.id}
                    onClick={() => handleSelectVersion(h)}
                    className={`p-3 rounded-xl flex items-center justify-between cursor-pointer transition-all border ${
                      isSelected
                        ? 'bg-cyan-50/80 border-cyan-300 ring-2 ring-cyan-400/20'
                        : 'hover:bg-slate-50 border-transparent hover:border-slate-200'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 text-sm">Versión {h.numeroVersion}</span>
                        {isCurrent && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md font-bold uppercase bg-cyan-100 text-cyan-800 border border-cyan-200">
                            Actual
                          </span>
                        )}
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                            h.estado === 'CONFIRMADO' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {h.estado}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {h.fechaConfirmacion
                          ? `Confirmado: ${new Date(h.fechaConfirmacion).toLocaleString('es-PE')}`
                          : `Creado: ${h.fechaCreacion ? new Date(h.fechaCreacion).toLocaleString('es-PE') : 'Reciente'}`}
                        {h.firmadoPorNombre ? ` · ${h.firmadoPorNombre}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="text-xs text-slate-500 font-mono">
                        {h.hallazgos?.length || 0} hallazgo(s)
                      </span>
                      {isSelected ? (
                        <span className="text-xs font-bold text-cyan-700 bg-cyan-100/90 border border-cyan-200 px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-2xs">
                          <span>👁️</span> En pantalla
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-500 bg-white border border-slate-200 px-2.5 py-1 rounded-lg hover:bg-cyan-600 hover:text-white hover:border-cyan-600 transition-colors shadow-2xs">
                          Ver 👁️
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex items-center justify-between pt-3 border-t">
              {isViewingHistorical ? (
                <button
                  onClick={handleReturnToCurrent}
                  className="px-3.5 py-2 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl transition-colors cursor-pointer"
                >
                  ↩ Volver a versión actual (v{version?.numeroVersion})
                </button>
              ) : (
                <div />
              )}
              <button
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-200 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
