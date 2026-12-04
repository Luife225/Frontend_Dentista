import { useState, useEffect, useRef } from 'react'
import {
  Sparkles,
  PenTool,
  PanelRight,
  Download,
  X,
  Search,
  RotateCcw,
  Send,
  AlertTriangle,
  Cpu,
  Trash2,
} from 'lucide-react'
import {
  AttachmentDto,
  MlBboxPixels,
  MlFindingItem,
  downloadAttachmentBlob,
  formatFileSize,
  publishAttachment,
  revokeAttachment,
  analyzeAttachmentMl,
  reviewAttachmentMl,
  addManualAttachmentFinding,
  deleteManualAttachmentFinding,
} from '../../services/attachmentService'
import { getCurrentOdontogram, saveOdontogramDraft } from '../../services/odontogramService'
import {
  FDI_ALL_TEETH,
  TOOTH_FACES,
  estimateToothFdiFromBbox,
} from '../../utils/panoramicToothMapper'

interface AttachmentViewerModalProps {
  attachment: AttachmentDto
  onClose: () => void
  onVisibilityChange?: (updated: AttachmentDto) => void
  onAttachmentUpdated?: (updated: AttachmentDto) => void
  isDentistOrAdmin?: boolean
}

export default function AttachmentViewerModal({
  attachment,
  onClose,
  onVisibilityChange,
  onAttachmentUpdated,
  isDentistOrAdmin = false,
}: AttachmentViewerModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [isToggling, setIsToggling] = useState<boolean>(false)
  const [currentAttachment, setCurrentAttachment] = useState<AttachmentDto>(attachment)

  // Estados de IA y revisión
  const [isAnalyzingMl, setIsAnalyzingMl] = useState<boolean>(false)
  const [isReviewingMl, setIsReviewingMl] = useState<boolean>(false)
  const [mlError, setMlError] = useState<string | null>(null)
  const [showMlBoxes, setShowMlBoxes] = useState<boolean>(true)
  const [showMlPanel, setShowMlPanel] = useState<boolean>(true)
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null)
  const [editingFindingId, setEditingFindingId] = useState<string | null>(null)
  const [editClassName, setEditClassName] = useState<'caries' | 'caries_profunda'>('caries')
  const [editClinicalNote, setEditClinicalNote] = useState<string>('')
  const [editToothFdi, setEditToothFdi] = useState<string>('')
  const [editToothFace, setEditToothFace] = useState<string>('GENERAL')
  const [toothDrafts, setToothDrafts] = useState<Record<string, { fdi: string; face: string }>>({})
  const [imageNaturalDims, setImageNaturalDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 })

  // Estados para marcado manual (falso negativo) y sincronización con odontograma
  const [isDrawingMode, setIsDrawingMode] = useState<boolean>(false)
  const [drawStartPct, setDrawStartPct] = useState<{ x: number; y: number } | null>(null)
  const [drawCurrentPct, setDrawCurrentPct] = useState<{ x: number; y: number } | null>(null)
  const [pendingManualBox, setPendingManualBox] = useState<MlBboxPixels | null>(null)
  const [manualClassName, setManualClassName] = useState<'caries' | 'caries_profunda'>('caries')
  const [manualToothFdi, setManualToothFdi] = useState<string>('46')
  const [manualToothFace, setManualToothFace] = useState<string>('GENERAL')
  const [manualNote, setManualNote] = useState<string>('')
  const [isSavingManual, setIsSavingManual] = useState<boolean>(false)
  const [isSyncingOdontogram, setIsSyncingOdontogram] = useState<boolean>(false)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)

  // Estados de Estación PACS Clínica (Brillo, Contraste, Negativo RX, Zoom, Lupa 2.5x, Capas)
  const [pacsBrightness, setPacsBrightness] = useState<number>(100)
  const [pacsContrast, setPacsContrast] = useState<number>(100)
  const [pacsInvert, setPacsInvert] = useState<boolean>(false)
  const [pacsZoom, setPacsZoom] = useState<number>(1)
  const [pacsPreset, setPacsPreset] = useState<'ORIGINAL' | 'CARIES' | 'ENDODONCIA' | 'NEGATIVO'>('ORIGINAL')
  const [layerFilter, setLayerFilter] = useState<'ALL' | 'AI' | 'MANUAL' | 'NONE'>('ALL')
  const [magnifierEnabled, setMagnifierEnabled] = useState<boolean>(false)
  const [magnifierPos, setMagnifierPos] = useState<{ xPct: number; yPct: number; clientX: number; clientY: number } | null>(null)

  const imageRef = useRef<HTMLImageElement | null>(null)

  const applyPacsPreset = (preset: 'ORIGINAL' | 'CARIES' | 'ENDODONCIA' | 'NEGATIVO') => {
    setPacsPreset(preset)
    if (preset === 'ORIGINAL') {
      setPacsBrightness(100)
      setPacsContrast(100)
      setPacsInvert(false)
    } else if (preset === 'CARIES') {
      setPacsBrightness(108)
      setPacsContrast(148)
      setPacsInvert(false)
    } else if (preset === 'ENDODONCIA') {
      setPacsBrightness(94)
      setPacsContrast(180)
      setPacsInvert(false)
    } else if (preset === 'NEGATIVO') {
      setPacsBrightness(104)
      setPacsContrast(128)
      setPacsInvert(true)
    }
  }

  const resetPacsControls = () => {
    applyPacsPreset('ORIGINAL')
    setPacsZoom(1)
    setMagnifierEnabled(false)
    setMagnifierPos(null)
  }

  const pacsFilterCss = `brightness(${pacsBrightness}%) contrast(${pacsContrast}%)${pacsInvert ? ' invert(1)' : ''}`

  useEffect(() => {
    let activeUrl: string | null = null
    let isCancelled = false

    async function loadBinary() {
      setLoading(true)
      setError(null)
      try {
        const { blob } = await downloadAttachmentBlob(attachment.id)
        if (!isCancelled) {
          activeUrl = URL.createObjectURL(blob)
          setBlobUrl(activeUrl)
        }
      } catch (err: any) {
        if (!isCancelled) {
          const rawMsg = err?.message || ''
          if (rawMsg.includes('archivo binario') || rawMsg.includes('no fue encontrado') || rawMsg.includes('clinica_')) {
            setError('Este documento pertenece a un registro histórico previo y su vista previa no está disponible en este servidor. Sube un nuevo archivo o radiografía para visualizarlo aquí.')
          } else {
            setError(rawMsg || 'No se pudo cargar la vista previa del documento.')
          }
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    loadBinary()

    return () => {
      isCancelled = true
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl)
      }
    }
  }, [attachment.id])

  const notifyUpdate = (updated: AttachmentDto) => {
    setCurrentAttachment(updated)
    if (onAttachmentUpdated) {
      onAttachmentUpdated(updated)
    }
    if (onVisibilityChange) {
      onVisibilityChange(updated)
    }
  }

  const handleDownload = () => {
    if (!blobUrl) return
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = currentAttachment.nombreOriginal || `archivo_${currentAttachment.id}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const handleToggleVisibility = async () => {
    setIsToggling(true)
    try {
      const updated = currentAttachment.esVisiblePaciente
        ? await revokeAttachment(currentAttachment.id)
        : await publishAttachment(currentAttachment.id)
      notifyUpdate(updated)
    } catch (err: any) {
      alert(`Error al cambiar visibilidad: ${err.message}`)
    } finally {
      setIsToggling(false)
    }
  }

  // Ejecución de análisis ML
  const handleRunMl = async (threshold: number = 0.25) => {
    setIsAnalyzingMl(true)
    setMlError(null)
    try {
      const updated = await analyzeAttachmentMl(currentAttachment.id, threshold)
      notifyUpdate(updated)
      setShowMlBoxes(true)
      setShowMlPanel(true)
    } catch (err: any) {
      setMlError(err.message || 'Error al ejecutar análisis de IA.')
    } finally {
      setIsAnalyzingMl(false)
    }
  }

  // Revisión odontológica de un hallazgo
  const handleReviewDecision = async (
    findingId: string,
    decision: 'ACEPTADO' | 'RECHAZADO' | 'CORREGIDO',
    extras?: { correctedClassName?: string; clinicalNote?: string; toothFdi?: string; toothFace?: string }
  ) => {
    setIsReviewingMl(true)
    setMlError(null)
    setSyncMessage(null)
    try {
      const updated = await reviewAttachmentMl(currentAttachment.id, {
        findingId,
        decision,
        ...extras,
      })
      notifyUpdate(updated)
      setEditingFindingId(null)
    } catch (err: any) {
      setMlError(err.message || 'Error al guardar la revisión.')
    } finally {
      setIsReviewingMl(false)
    }
  }

  // Aceptar todos los hallazgos que siguen pendientes
  const handleBulkAccept = async () => {
    setIsReviewingMl(true)
    setMlError(null)
    setSyncMessage(null)
    try {
      const updated = await reviewAttachmentMl(currentAttachment.id, {
        overallDecision: 'ACEPTADO',
        overallClinicalNote: 'Hallazgos validados de conformidad por odontólogo tratante.',
      })
      notifyUpdate(updated)
    } catch (err: any) {
      setMlError(err.message || 'Error al aceptar hallazgos.')
    } finally {
      setIsReviewingMl(false)
    }
  }

  const isImage = currentAttachment.tipoMime.startsWith('image/')
  const isPdf = currentAttachment.tipoMime === 'application/pdf'

  const hasMlAnalysis = Boolean(currentAttachment.iaHallazgos && currentAttachment.iaNombreModelo)
  const findings: MlFindingItem[] = currentAttachment.iaHallazgos?.findings || []
  const originalOutput = currentAttachment.iaHallazgos?.originalModelOutput || []
  const timing = currentAttachment.iaHallazgos?.timing_ms || {}
  const showSidePanel = showMlPanel && (hasMlAnalysis || findings.length > 0 || pendingManualBox !== null || isDrawingMode)

  // Contadores
  const pendingCount = findings.filter(
    (f) => (f.reviewStatus || f.review_status) === 'PENDIENTE'
  ).length
  const acceptedCount = findings.filter(
    (f) => (f.reviewStatus || f.review_status) === 'ACEPTADO'
  ).length
  const correctedCount = findings.filter(
    (f) => (f.reviewStatus || f.review_status) === 'CORREGIDO'
  ).length
  const rejectedCount = findings.filter(
    (f) => (f.reviewStatus || f.review_status) === 'RECHAZADO'
  ).length

  // Dimensiones base de la imagen para calcular los porcentajes de las cajas
  const baseWidth = currentAttachment.iaHallazgos?.image?.width || imageNaturalDims.width || 1
  const baseHeight = currentAttachment.iaHallazgos?.image?.height || imageNaturalDims.height || 1

  const resolveToothForFinding = (f: MlFindingItem, idx: number) => {
    const fId = f.findingId || f.finding_id || `hallazgo-${idx + 1}`
    const draft = toothDrafts[fId]
    const persistedFdi = f.toothFdi || f.tooth_fdi || ''
    const persistedFace = f.toothFace || f.tooth_face || 'GENERAL'
    const bbox = f.bboxPixels || f.bbox_pixels
    const suggestedFdi = estimateToothFdiFromBbox(bbox, baseWidth, baseHeight)
    return {
      fdi: draft?.fdi || persistedFdi || suggestedFdi,
      face: draft?.face || persistedFace,
      isPersisted: Boolean(persistedFdi),
      suggestedFdi,
    }
  }

  const getRelativePercent = (clientX: number, clientY: number) => {
    const imgEl = imageRef.current
    if (!imgEl) return null
    const rect = imgEl.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const x = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100))
    const y = Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100))
    return { x, y }
  }

  const handleImageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawingMode || !isDentistOrAdmin) return
    e.preventDefault()
    const pt = getRelativePercent(e.clientX, e.clientY)
    if (!pt) return
    setDrawStartPct(pt)
    setDrawCurrentPct(pt)
    setPendingManualBox(null)
    setSyncMessage(null)
  }

  const handleImageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const pt = getRelativePercent(e.clientX, e.clientY)
    if (magnifierEnabled && !isDrawingMode && pt && imageRef.current) {
      const rect = imageRef.current.getBoundingClientRect()
      setMagnifierPos({
        xPct: pt.x,
        yPct: pt.y,
        clientX: e.clientX - rect.left,
        clientY: e.clientY - rect.top,
      })
    } else if (magnifierPos) {
      setMagnifierPos(null)
    }

    if (!isDrawingMode || !drawStartPct) return
    if (pt) {
      setDrawCurrentPct(pt)
    }
  }

  const handleImageMouseUp = () => {
    if (!isDrawingMode || !drawStartPct || !drawCurrentPct) {
      setDrawStartPct(null)
      setDrawCurrentPct(null)
      return
    }
    const minX = Math.min(drawStartPct.x, drawCurrentPct.x)
    const maxX = Math.max(drawStartPct.x, drawCurrentPct.x)
    const minY = Math.min(drawStartPct.y, drawCurrentPct.y)
    const maxY = Math.max(drawStartPct.y, drawCurrentPct.y)
    setDrawStartPct(null)
    setDrawCurrentPct(null)

    if (maxX - minX < 1.2 || maxY - minY < 1.2) {
      return
    }

    const bbox: MlBboxPixels = {
      xMin: Math.round((minX / 100) * baseWidth * 10) / 10,
      yMin: Math.round((minY / 100) * baseHeight * 10) / 10,
      xMax: Math.round((maxX / 100) * baseWidth * 10) / 10,
      yMax: Math.round((maxY / 100) * baseHeight * 10) / 10,
    }
    setPendingManualBox(bbox)
    setManualToothFdi(estimateToothFdiFromBbox(bbox, baseWidth, baseHeight))
    setManualToothFace('GENERAL')
    setManualClassName('caries')
    setManualNote('')
    setShowMlPanel(true)
    setShowMlBoxes(true)
    setIsDrawingMode(false)
  }

  const handleSaveManualFinding = async () => {
    if (!pendingManualBox) return
    setIsSavingManual(true)
    setMlError(null)
    setSyncMessage(null)
    try {
      const updated = await addManualAttachmentFinding(currentAttachment.id, {
        className: manualClassName,
        bboxPixels: pendingManualBox,
        toothFdi: manualToothFdi,
        toothFace: manualToothFace,
        clinicalNote: manualNote.trim() || undefined,
      })
      notifyUpdate(updated)
      setPendingManualBox(null)
      setManualNote('')
    } catch (err: any) {
      setMlError(err.message || 'No se pudo guardar el hallazgo manual.')
    } finally {
      setIsSavingManual(false)
    }
  }

  const handleDeleteManualFinding = async (findingId: string) => {
    setIsReviewingMl(true)
    setMlError(null)
    setSyncMessage(null)
    try {
      const updated = await deleteManualAttachmentFinding(currentAttachment.id, findingId)
      notifyUpdate(updated)
    } catch (err: any) {
      setMlError(err.message || 'No se pudo eliminar el hallazgo manual.')
    } finally {
      setIsReviewingMl(false)
    }
  }

  const validatedFindingsForOdontogram = findings.filter((f) => {
    const status = (f.reviewStatus || f.review_status || 'PENDIENTE').toUpperCase()
    return status === 'ACEPTADO' || status === 'CORREGIDO'
  })

  const handleSendToOdontogram = async () => {
    if (validatedFindingsForOdontogram.length === 0) return
    setIsSyncingOdontogram(true)
    setMlError(null)
    setSyncMessage(null)
    try {
      const currentOdo = await getCurrentOdontogram(currentAttachment.pacienteId)
      const mergedMap = new Map<string, {
        codigoPiezaDental: number
        codigoSuperficieCara: string
        codigoCondicion: string
        notaObservacion?: string
      }>()

      for (const existing of currentOdo.hallazgos || []) {
        const key = `${existing.codigoPiezaDental}:${existing.codigoSuperficieCara.toUpperCase()}`
        mergedMap.set(key, {
          codigoPiezaDental: existing.codigoPiezaDental,
          codigoSuperficieCara: existing.codigoSuperficieCara.toUpperCase(),
          codigoCondicion: existing.codigoCondicion.toUpperCase(),
          notaObservacion: existing.notaObservacion,
        })
      }

      let syncedCount = 0
      findings.forEach((f, idx) => {
        const status = (f.reviewStatus || f.review_status || 'PENDIENTE').toUpperCase()
        if (status !== 'ACEPTADO' && status !== 'CORREGIDO') return
        const { fdi, face } = resolveToothForFinding(f, idx)
        const pieceNum = Number(fdi)
        if (!Number.isInteger(pieceNum)) return

        const cls = (f.className || f.class_name || 'caries') === 'caries_profunda'
          ? 'Caries profunda'
          : 'Caries'
        const isManual = (f.origin || '').toUpperCase() === 'MANUAL_ODONTOLOGO'
        const originLabel = isManual
          ? 'Marcado manual en radiografía'
          : `Asistente IA (${((f.score || 0) * 100).toFixed(0)}%)`
        const extraNote = (f.clinicalNote || f.clinical_note || '').trim()
        const fullNote = `${cls} · ${originLabel} · Doc #${currentAttachment.id}${extraNote ? ` · ${extraNote}` : ''}`

        const key = `${pieceNum}:${face.toUpperCase()}`
        mergedMap.set(key, {
          codigoPiezaDental: pieceNum,
          codigoSuperficieCara: face.toUpperCase(),
          codigoCondicion: 'CARIES',
          notaObservacion: fullNote,
        })
        syncedCount += 1
      })

      await saveOdontogramDraft(currentAttachment.pacienteId, {
        hallazgos: Array.from(mergedMap.values()),
        observacionGeneral: `Actualizado desde radiografía Doc #${currentAttachment.id}`,
      })
      window.dispatchEvent(
        new CustomEvent('coronyx:odontogram-updated', {
          detail: { patientId: currentAttachment.pacienteId },
        })
      )
      setSyncMessage(`✓ ${syncedCount} hallazgo(s) enviados al borrador del Odontograma.`)
    } catch (err: any) {
      setMlError(err.message || 'No se pudo enviar los hallazgos al Odontograma.')
    } finally {
      setIsSyncingOdontogram(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-5 bg-[#04070B]/92 backdrop-blur-md animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#0B1218] rounded-[26px] shadow-[0_24px_80px_rgba(0,0,0,0.65)] w-full max-w-7xl max-h-[96vh] flex flex-col overflow-hidden border border-white/10 text-slate-100">
        {/* Header PACS Clínico Oscuro */}
        <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[#090F14]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xs font-extrabold shrink-0 border ${
                isImage
                  ? 'bg-[#B8F2C2]/15 text-[#B8F2C2] border-[#B8F2C2]/30'
                  : isPdf
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              {isImage ? 'PACS' : isPdf ? 'PDF' : 'DOC'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-white text-sm sm:text-base truncate" style={{ fontFamily: 'Outfit' }}>
                  {currentAttachment.nombreOriginal}
                </h3>
                {hasMlAnalysis && (
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                      currentAttachment.iaEstadoRevision === 'CORREGIDO'
                        ? 'bg-purple-500/20 text-purple-200 border-purple-400/30'
                        : currentAttachment.iaEstadoRevision === 'ACEPTADO'
                        ? 'bg-[#B8F2C2]/20 text-[#B8F2C2] border-[#B8F2C2]/30'
                        : currentAttachment.iaEstadoRevision === 'RECHAZADO'
                        ? 'bg-slate-800 text-slate-400 border-slate-700'
                        : 'bg-amber-500/20 text-amber-200 border-amber-400/30 animate-pulse'
                    }`}
                  >
                    <Sparkles className="w-3 h-3 inline mr-1" strokeWidth={2} />
                    IA YOLOv8n · {currentAttachment.iaEstadoRevision} ({findings.length})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                <span className="font-semibold text-[#B8F2C2] bg-[#B8F2C2]/10 border border-[#B8F2C2]/20 px-2 py-0.2 rounded-full">
                  {currentAttachment.tipoArchivo}
                </span>
                <span>·</span>
                <span>{formatFileSize(currentAttachment.pesoBytes)}</span>
                {currentAttachment.regionAnatomica && (
                  <>
                    <span>·</span>
                    <span className="text-slate-300 font-medium truncate">{currentAttachment.regionAnatomica}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Botón de análisis IA y marcado manual si es odontólogo y es imagen */}
            {isDentistOrAdmin && isImage && (
              <>
                <button
                  data-corovoz="pacs-btn-manual"
                  onClick={() => {
                    setIsDrawingMode((prev) => {
                      const next = !prev
                      if (next) {
                        setMagnifierEnabled(false)
                        setMagnifierPos(null)
                      }
                      return next
                    })
                    setShowMlBoxes(true)
                    setLayerFilter('ALL')
                    setShowMlPanel(true)
                  }}
                  disabled={loading}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer disabled:opacity-50 ${
                    isDrawingMode
                      ? 'bg-[#B8F2C2] text-[#0D3B2E] border-[#B8F2C2] shadow-sm'
                      : 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10'
                  }`}
                  title="Dibujar manualmente un recuadro sobre una caries no detectada por la IA"
                >
                  <PenTool className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {isDrawingMode ? 'Cancelar Trazo' : 'Marcar Manual'}
                </button>
                {!hasMlAnalysis ? (
                  <button
                    data-corovoz="pacs-btn-analyze-ml"
                    onClick={() => handleRunMl(0.25)}
                    disabled={isAnalyzingMl || loading}
                    className="h-8 flex items-center gap-1.5 px-3.5 bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] rounded-full text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isAnalyzingMl ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-[#0D3B2E] border-t-transparent rounded-full animate-spin" />
                        Analizando RX...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Analizar con IA
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    onClick={() => setShowMlPanel(!showMlPanel)}
                    className={`h-8 px-3 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      showMlPanel
                        ? 'bg-[#B8F2C2]/15 text-[#B8F2C2] border-[#B8F2C2]/40'
                        : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                    }`}
                    title="Abrir o cerrar panel lateral de revisión"
                  >
                    <PanelRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Panel IA ({findings.length})</span>
                  </button>
                )}
              </>
            )}

            {/* Toggle Visibilidad paciente */}
            {isDentistOrAdmin && (
              <button
                onClick={handleToggleVisibility}
                disabled={isToggling}
                className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-all cursor-pointer ${
                  currentAttachment.esVisiblePaciente
                    ? 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                } disabled:opacity-50`}
              >
                {isToggling ? '...' : currentAttachment.esVisiblePaciente ? 'Revocar paciente' : 'Compartir paciente'}
              </button>
            )}

            {/* Descargar */}
            <button
              onClick={handleDownload}
              disabled={!blobUrl || loading}
              className="h-8 w-8 flex items-center justify-center bg-white/5 hover:bg-white/15 text-slate-200 rounded-full border border-white/10 transition-colors cursor-pointer"
              title="Descargar archivo original"
            >
              <Download className="w-4 h-4" strokeWidth={1.75} />
            </button>

            {/* Cerrar */}
            <button
              onClick={onClose}
              className="h-8 w-8 flex items-center justify-center text-slate-400 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer"
              title="Cerrar visor PACS"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Barra de Herramientas PACS Diagnóstica (Solo para imágenes/radiografías) */}
        {isImage && !loading && !error && (
          <div className="px-4 py-2 bg-[#0D151D] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px] shrink-0">
            {/* Presets Clínicos */}
            <div className="flex items-center gap-1 bg-black/40 p-1 rounded-full border border-white/10">
              {(
                [
                  { id: 'ORIGINAL', label: 'Original' },
                  { id: 'CARIES', label: 'Realce Caries' },
                  { id: 'ENDODONCIA', label: 'Endodoncia' },
                  { id: 'NEGATIVO', label: 'Negativo RX' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPacsPreset(p.id)}
                  className={`px-2.5 py-1 rounded-full font-semibold transition-all cursor-pointer ${
                    pacsPreset === p.id
                      ? 'bg-[#B8F2C2] text-[#0D3B2E]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Sliders de Brillo & Contraste */}
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-slate-300">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Brillo</span>
                <input
                  type="range"
                  min={40}
                  max={200}
                  value={pacsBrightness}
                  onChange={(e) => {
                    setPacsBrightness(Number(e.target.value))
                    setPacsPreset('ORIGINAL')
                  }}
                  className="w-20 accent-[#B8F2C2] cursor-pointer"
                />
                <span className="font-mono text-[10px] text-slate-400 w-8">{pacsBrightness}%</span>
              </label>

              <label className="flex items-center gap-2 text-slate-300">
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Contraste</span>
                <input
                  type="range"
                  min={50}
                  max={240}
                  value={pacsContrast}
                  onChange={(e) => {
                    setPacsContrast(Number(e.target.value))
                    setPacsPreset('ORIGINAL')
                  }}
                  className="w-20 accent-[#B8F2C2] cursor-pointer"
                />
                <span className="font-mono text-[10px] text-slate-400 w-8">{pacsContrast}%</span>
              </label>
            </div>

            {/* Controles de Zoom, Lupa 2.5x, Capas y Reset */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Zoom */}
              <div className="flex items-center bg-black/40 border border-white/10 rounded-full overflow-hidden">
                <button
                  type="button"
                  onClick={() => setPacsZoom((z) => Math.max(1, Math.round((z - 0.25) * 100) / 100))}
                  className="px-2.5 py-1 text-slate-300 hover:bg-white/10 hover:text-white font-bold cursor-pointer"
                  title="Alejar"
                >
                  −
                </button>
                <span className="px-1.5 font-mono text-[10px] text-[#B8F2C2] font-bold">
                  {Math.round(pacsZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setPacsZoom((z) => Math.min(3, Math.round((z + 0.25) * 100) / 100))}
                  className="px-2.5 py-1 text-slate-300 hover:bg-white/10 hover:text-white font-bold cursor-pointer"
                  title="Acercar"
                >
                  +
                </button>
              </div>

              {/* Lupa Clínica 2.5x */}
              <button
                type="button"
                onClick={() => {
                  setMagnifierEnabled((v) => !v)
                  setIsDrawingMode(false)
                }}
                className={`h-7 px-2.5 rounded-full font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  magnifierEnabled
                    ? 'bg-[#B8F2C2] text-[#0D3B2E] border-[#B8F2C2]'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
                title="Lupa clínica interactiva 2.5× al pasar el cursor"
              >
                <Search className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Lupa 2.5×</span>
              </button>

              {/* Conmutador de Capas IA / Manual */}
              {(hasMlAnalysis || findings.length > 0) && (
                <select
                  value={showMlBoxes ? layerFilter : 'NONE'}
                  onChange={(e) => {
                    const val = e.target.value as 'ALL' | 'AI' | 'MANUAL' | 'NONE'
                    if (val === 'NONE') {
                      setShowMlBoxes(false)
                      setLayerFilter('NONE')
                    } else {
                      setShowMlBoxes(true)
                      setLayerFilter(val)
                    }
                  }}
                  className="bg-black/50 border border-white/15 text-slate-200 rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer focus:outline-none focus:border-[#B8F2C2]"
                  title="Filtrar capas visibles"
                >
                  <option value="ALL">Capas: IA + Manual</option>
                  <option value="AI">Solo IA YOLOv8n</option>
                  <option value="MANUAL">Solo Manual</option>
                  <option value="NONE">Imagen Limpia</option>
                </select>
              )}

              {/* Reset PACS */}
              <button
                type="button"
                onClick={resetPacsControls}
                className="h-7 px-2.5 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 border border-white/10 font-semibold inline-flex items-center gap-1 cursor-pointer"
                title="Restablecer filtros PACS y zoom"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        )}

        {/* Notificación de error de IA si ocurre */}
        {mlError && (
          <div className="bg-rose-950/80 border-b border-rose-500/30 px-5 py-2 flex items-center justify-between text-xs text-rose-200">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" strokeWidth={1.75} />
              {mlError}
            </span>
            <button onClick={() => setMlError(null)} className="font-semibold underline cursor-pointer">
              Cerrar
            </button>
          </div>
        )}

        {/* Modal Body: Split entre imagen y panel de revisión IA */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row bg-slate-950 min-h-[500px]">
          {/* Lado izquierdo: Visor de Imagen / PDF con Overlays */}
          <div className="flex-1 overflow-auto p-4 flex items-center justify-center relative select-none">
            {loading && (
              <div className="flex flex-col items-center gap-3 text-slate-300">
                <div className="w-8 h-8 border-3 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-medium">Cargando documento clínico...</p>
              </div>
            )}

            {error && (
              <div className="bg-rose-900/40 border border-rose-500/50 rounded-2xl p-6 text-center max-w-md">
                <p className="text-sm font-bold text-rose-200">No se pudo visualizar el archivo</p>
                <p className="text-xs text-rose-300/80 mt-1">{error}</p>
              </div>
            )}

            {!loading && !error && blobUrl && isImage && (
              <div
                onMouseDown={handleImageMouseDown}
                onMouseMove={handleImageMouseMove}
                onMouseUp={handleImageMouseUp}
                onMouseLeave={() => {
                  handleImageMouseUp()
                  setMagnifierPos(null)
                }}
                style={{
                  transform: `scale(${pacsZoom})`,
                  transformOrigin: 'center center',
                }}
                className={`relative inline-block max-w-full max-h-[72vh] transition-transform duration-150 ${
                  isDrawingMode
                    ? 'cursor-crosshair ring-2 ring-[#B8F2C2] rounded-xl'
                    : magnifierEnabled
                    ? 'cursor-none'
                    : ''
                }`}
              >
                {isDrawingMode && (
                  <div className="absolute top-2 left-2 z-30 bg-[#0D151D]/95 text-[#B8F2C2] border border-[#B8F2C2]/40 px-3 py-1 rounded-full text-[11px] font-semibold pointer-events-none shadow-lg">
                    ✏️ Arrastra un recuadro sobre la zona con caries
                  </div>
                )}

                {/* Imagen base con filtros PACS en GPU */}
                <img
                  ref={imageRef}
                  src={blobUrl}
                  alt={currentAttachment.nombreOriginal}
                  draggable={false}
                  style={{ filter: pacsFilterCss }}
                  className="max-h-[72vh] max-w-full object-contain rounded-xl shadow-[0_12px_50px_rgba(0,0,0,0.75)] block transition-[filter] duration-150"
                  onLoad={(e) => {
                    setImageNaturalDims({
                      width: e.currentTarget.naturalWidth,
                      height: e.currentTarget.naturalHeight,
                    })
                  }}
                />

                {/* Lupa Clínica Interactiva 2.5x */}
                {magnifierEnabled && !isDrawingMode && magnifierPos && (
                  <div
                    className="pointer-events-none absolute z-40 w-40 h-40 rounded-full border-2 border-[#B8F2C2] shadow-[0_0_30px_rgba(0,0,0,0.85)] overflow-hidden bg-black"
                    style={{
                      left: magnifierPos.clientX - 80,
                      top: magnifierPos.clientY - 80,
                    }}
                  >
                    <div
                      className="w-full h-full"
                      style={{
                        backgroundImage: `url(${blobUrl})`,
                        backgroundRepeat: 'no-repeat',
                        backgroundSize: `${(imageRef.current?.clientWidth || 500) * 2.5}px ${(imageRef.current?.clientHeight || 400) * 2.5}px`,
                        backgroundPosition: `${-magnifierPos.clientX * 2.5 + 80}px ${-magnifierPos.clientY * 2.5 + 80}px`,
                        filter: pacsFilterCss,
                      }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-3 h-3 border border-[#B8F2C2]/70 rounded-full" />
                    </div>
                  </div>
                )}

                {/* Caja temporal mientras el odontólogo arrastra */}
                {drawStartPct && drawCurrentPct && (
                  <div
                    style={{
                      left: `${Math.min(drawStartPct.x, drawCurrentPct.x)}%`,
                      top: `${Math.min(drawStartPct.y, drawCurrentPct.y)}%`,
                      width: `${Math.abs(drawCurrentPct.x - drawStartPct.x)}%`,
                      height: `${Math.abs(drawCurrentPct.y - drawStartPct.y)}%`,
                    }}
                    className="absolute border-2 border-dashed border-cyan-300 bg-cyan-400/25 z-30 pointer-events-none rounded-xs"
                  />
                )}

                {/* Caja pendiente de confirmación antes de guardar */}
                {pendingManualBox && (
                  <div
                    style={{
                      left: `${(pendingManualBox.xMin / baseWidth) * 100}%`,
                      top: `${(pendingManualBox.yMin / baseHeight) * 100}%`,
                      width: `${((pendingManualBox.xMax - pendingManualBox.xMin) / baseWidth) * 100}%`,
                      height: `${((pendingManualBox.yMax - pendingManualBox.yMin) / baseHeight) * 100}%`,
                    }}
                    className="absolute border-2 border-dashed border-cyan-300 bg-cyan-400/30 z-30 pointer-events-none rounded-xs ring-2 ring-cyan-400/60"
                  >
                    <span className="absolute -top-5 left-0 text-[10px] px-1.5 py-0.5 rounded bg-cyan-600 text-white font-bold whitespace-nowrap shadow-sm">
                      Nuevo Manual · #{manualToothFdi}
                    </span>
                  </div>
                )}

                {/* Cajas delimitadoras de IA y manuales superpuestas */}
                {(hasMlAnalysis || findings.length > 0) && showMlBoxes && layerFilter !== 'NONE' && findings
                  .filter((f) => {
                    const isManual = (f.origin || '').toUpperCase() === 'MANUAL_ODONTOLOGO'
                    if (layerFilter === 'AI') return !isManual
                    if (layerFilter === 'MANUAL') return isManual
                    return true
                  })
                  .map((f, idx) => {
                  const fId = f.findingId || f.finding_id || `hallazgo-${idx + 1}`
                  const b = f.bboxPixels || f.bbox_pixels
                  if (!b) return null

                  const leftPct = (b.xMin / baseWidth) * 100
                  const topPct = (b.yMin / baseHeight) * 100
                  const widthPct = ((b.xMax - b.xMin) / baseWidth) * 100
                  const heightPct = ((b.yMax - b.yMin) / baseHeight) * 100

                  const className = f.className || f.class_name || 'caries'
                  const isProfunda = className === 'caries_profunda'
                  const isManual = (f.origin || '').toUpperCase() === 'MANUAL_ODONTOLOGO'
                  const isSelected = selectedFindingId === fId
                  const status = f.reviewStatus || f.review_status || 'PENDIENTE'
                  const toothFdi = f.toothFdi || f.tooth_fdi

                  // Color según origen, clase y estado
                  const isRejected = status === 'RECHAZADO'
                  const borderColor = isRejected
                    ? 'border-slate-500/60 bg-slate-500/10'
                    : isManual
                    ? 'border-cyan-400 border-dashed bg-cyan-400/20'
                    : isProfunda
                    ? 'border-red-500 bg-red-500/20'
                    : 'border-amber-400 bg-amber-400/20'

                  const labelBg = isRejected
                    ? 'bg-slate-700 text-slate-300'
                    : isManual
                    ? 'bg-cyan-600 text-white font-bold'
                    : isProfunda
                    ? 'bg-red-600 text-white'
                    : 'bg-amber-500 text-slate-900 font-bold'

                  return (
                    <div
                      key={fId}
                      onClick={(e) => {
                        if (isDrawingMode) return
                        e.stopPropagation()
                        setSelectedFindingId(fId)
                        setShowMlPanel(true)
                      }}
                      style={{
                        left: `${Math.max(0, leftPct)}%`,
                        top: `${Math.max(0, topPct)}%`,
                        width: `${Math.min(100 - leftPct, widthPct)}%`,
                        height: `${Math.min(100 - topPct, heightPct)}%`,
                      }}
                      className={`absolute border-2 transition-all cursor-pointer rounded-xs ${borderColor} ${
                        isSelected ? 'ring-3 ring-cyan-400 ring-offset-1 z-20 scale-[1.01]' : 'z-10 hover:border-cyan-300'
                      } ${isRejected ? 'opacity-40' : 'opacity-90'}`}
                      title={
                        isManual
                          ? `${fId}: ${className} (Manual Odontólogo)${toothFdi ? ` · Pieza #${toothFdi}` : ''}`
                          : `${fId}: ${className} (${((f.score || 0) * 100).toFixed(1)}%) - Estado: ${status}`
                      }
                    >
                      {/* Tag con clase y confianza/origen */}
                      <span
                        className={`absolute -top-5 left-0 text-[10px] px-1.5 py-0.5 rounded shadow-sm whitespace-nowrap pointer-events-none ${labelBg}`}
                      >
                        {isManual ? '✎ Manual · ' : ''}
                        {isProfunda ? 'Caries Prof.' : 'Caries'}{' '}
                        {!isManual && f.score != null ? `${(f.score * 100).toFixed(0)}%` : ''}
                        {toothFdi ? ` #${toothFdi}` : ''}
                        {!isManual && status !== 'PENDIENTE' ? ` (${status})` : ''}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}

            {!loading && !error && blobUrl && isPdf && (
              <div className="w-full h-[75vh] rounded-xl overflow-hidden bg-white">
                <iframe src={blobUrl} className="w-full h-full border-0" title={currentAttachment.nombreOriginal} />
              </div>
            )}
          </div>

          {/* Lado derecho: Panel lateral de revisión clínica asistida por IA */}
          {showSidePanel && isDentistOrAdmin && (
            <div className="w-full lg:w-96 bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col shrink-0 text-slate-200 overflow-hidden">
              {/* Header del Panel */}
              <div className="p-3.5 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-xs text-cyan-400 flex items-center gap-1.5" style={{ fontFamily: 'Outfit' }}>
                    <Cpu className="w-3.5 h-3.5 text-[#B8F2C2]" strokeWidth={1.75} />
                    Detección Asistida de Caries por IA
                  </h4>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                    <span>Asistente Radiográfico</span>
                    {timing.inference_ms != null && (
                      <>
                        <span>·</span>
                        <span className="text-emerald-400">Tiempo: {timing.inference_ms} ms</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setShowMlPanel(false)}
                  className="text-slate-400 hover:text-white p-1 rounded cursor-pointer lg:hidden"
                >
                  ✕
                </button>
              </div>

              {/* Disclaimer clínico */}
              <div className="px-3.5 py-2 bg-amber-500/10 border-b border-amber-500/20 text-[11px] text-amber-200/90 leading-tight">
                ⚠️ <span className="font-semibold">Apoyo clínico:</span> Las sugerencias no alteran automáticamente el
                odontograma ni el historial. Requieren validación del profesional.
              </div>

              {/* Barra de progreso de revisión */}
              <div className="p-3 bg-slate-950/40 border-b border-slate-800 flex items-center justify-between text-xs">
                <div className="flex gap-2 text-[11px]">
                  <span className="text-amber-400">Pend: {pendingCount}</span>
                  <span className="text-emerald-400">Acep: {acceptedCount}</span>
                  {correctedCount > 0 && <span className="text-purple-400">Corr: {correctedCount}</span>}
                  {rejectedCount > 0 && <span className="text-slate-400">Rech: {rejectedCount}</span>}
                </div>
                {pendingCount > 0 && (
                  <button
                    onClick={handleBulkAccept}
                    disabled={isReviewingMl}
                    className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-bold cursor-pointer disabled:opacity-50 transition-all"
                  >
                    {isReviewingMl ? '...' : '✓ Aceptar todos'}
                  </button>
                )}
              </div>

              {/* Formulario para confirmar caja manual recién dibujada */}
              {pendingManualBox && (
                <div className="m-3 mb-0 p-3 rounded-xl bg-cyan-950/50 border border-cyan-500/60 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300 text-[11px]">✎ Nuevo Hallazgo Manual</span>
                    <span className="text-[10px] text-cyan-200/70">Sin % de ML (Criterio clínico)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-300 block mb-0.5">Tipo:</label>
                      <select
                        value={manualClassName}
                        onChange={(e) => setManualClassName(e.target.value as 'caries' | 'caries_profunda')}
                        className="w-full bg-slate-950 border border-slate-700 text-white rounded p-1 text-[11px]"
                      >
                        <option value="caries">Caries</option>
                        <option value="caries_profunda">Caries Profunda</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-300 block mb-0.5">Pieza FDI:</label>
                      <select
                        value={manualToothFdi}
                        onChange={(e) => setManualToothFdi(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 text-white rounded p-1 text-[11px]"
                      >
                        {FDI_ALL_TEETH.map((t) => (
                          <option key={t} value={t}>
                            Pieza #{t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-300 block mb-0.5">Superficie / Cara:</label>
                    <select
                      value={manualToothFace}
                      onChange={(e) => setManualToothFace(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 text-white rounded p-1 text-[11px]"
                    >
                      {TOOTH_FACES.map((face) => (
                        <option key={face.value} value={face.value}>
                          {face.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <input
                      type="text"
                      value={manualNote}
                      onChange={(e) => setManualNote(e.target.value)}
                      placeholder="Nota clínica opcional (ej. Caries interproximal)..."
                      className="w-full bg-slate-950 border border-slate-700 text-white rounded p-1.5 text-[11px]"
                    />
                  </div>
                  <div className="flex justify-end gap-1.5 pt-1">
                    <button
                      onClick={() => setPendingManualBox(null)}
                      className="px-2 py-1 text-[10px] text-slate-300 hover:text-white cursor-pointer"
                    >
                      Descartar
                    </button>
                    <button
                      onClick={handleSaveManualFinding}
                      disabled={isSavingManual}
                      className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-[10px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      {isSavingManual ? 'Guardando...' : '✓ Guardar Hallazgo Manual'}
                    </button>
                  </div>
                </div>
              )}

              {/* Lista scrollable de hallazgos */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {findings.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 text-xs">
                    {isDrawingMode
                      ? 'Arrastra un rectángulo sobre la radiografía para marcar una caries.'
                      : 'No se detectaron hallazgos por encima del umbral en esta radiografía. Puedes usar "＋ Marcar Manual" si detectas una caries.'}
                  </div>
                ) : (
                  findings.map((f, idx) => {
                    const fId = f.findingId || f.finding_id || `hallazgo-${idx + 1}`
                    const className = f.className || f.class_name || 'caries'
                    const isProfunda = className === 'caries_profunda'
                    const isManual = (f.origin || '').toUpperCase() === 'MANUAL_ODONTOLOGO'
                    const status = f.reviewStatus || f.review_status || 'PENDIENTE'
                    const isSelected = selectedFindingId === fId
                    const isEditing = editingFindingId === fId
                    const toothInfo = resolveToothForFinding(f, idx)

                    return (
                      <div
                        key={fId}
                        onClick={() => setSelectedFindingId(fId)}
                        className={`rounded-xl border p-2.5 transition-all text-xs ${
                          isSelected
                            ? 'bg-slate-800/90 border-cyan-500/80 shadow-md ring-1 ring-cyan-500/40'
                            : 'bg-slate-950/50 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        {/* Cabecera del hallazgo */}
                        <div className="flex items-center justify-between mb-1.5 gap-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] text-slate-400">{fId}</span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                isProfunda ? 'bg-red-950 text-red-300 border border-red-800' : 'bg-amber-950 text-amber-300 border border-amber-800'
                              }`}
                            >
                              {isProfunda ? 'Caries Profunda' : 'Caries'}
                            </span>
                            {isManual ? (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                                Manual · Odontólogo
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {((f.score || 0) * 100).toFixed(1)}%
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                status === 'ACEPTADO'
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                  : status === 'CORREGIDO'
                                  ? 'bg-purple-950 text-purple-300 border border-purple-800'
                                  : status === 'RECHAZADO'
                                  ? 'bg-slate-800 text-slate-400'
                                  : 'bg-amber-950 text-amber-400 border border-amber-800 animate-pulse'
                              }`}
                            >
                              {status}
                            </span>
                            {isManual && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleDeleteManualFinding(fId)
                                }}
                                disabled={isReviewingMl}
                                className="text-[10px] text-rose-400 hover:text-rose-300 px-1 cursor-pointer"
                                title="Eliminar hallazgo manual"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Selector rápido de Pieza FDI para el Odontograma */}
                        <div className="flex items-center gap-1.5 mb-2 bg-slate-900/70 px-2 py-1 rounded border border-slate-800">
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {toothInfo.isPersisted ? 'Pieza:' : 'Sugerida:'}
                          </span>
                          <select
                            value={toothInfo.fdi}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              const newFdi = e.target.value
                              setToothDrafts((prev) => ({
                                ...prev,
                                [fId]: { fdi: newFdi, face: toothInfo.face },
                              }))
                              if (status === 'ACEPTADO' || status === 'CORREGIDO') {
                                handleReviewDecision(fId, status as 'ACEPTADO' | 'CORREGIDO', {
                                  toothFdi: newFdi,
                                  toothFace: toothInfo.face,
                                  clinicalNote: f.clinicalNote || f.clinical_note || undefined,
                                })
                              }
                            }}
                            className="bg-slate-950 border border-slate-700 text-cyan-300 font-bold rounded px-1.5 py-0.5 text-[10px]"
                          >
                            {FDI_ALL_TEETH.map((t) => (
                              <option key={t} value={t}>
                                #{t}
                              </option>
                            ))}
                          </select>
                          <select
                            value={toothInfo.face}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              const newFace = e.target.value
                              setToothDrafts((prev) => ({
                                ...prev,
                                [fId]: { fdi: toothInfo.fdi, face: newFace },
                              }))
                              if (status === 'ACEPTADO' || status === 'CORREGIDO') {
                                handleReviewDecision(fId, status as 'ACEPTADO' | 'CORREGIDO', {
                                  toothFdi: toothInfo.fdi,
                                  toothFace: newFace,
                                  clinicalNote: f.clinicalNote || f.clinical_note || undefined,
                                })
                              }
                            }}
                            className="flex-1 bg-slate-950 border border-slate-700 text-slate-300 rounded px-1 py-0.5 text-[10px]"
                          >
                            {TOOTH_FACES.map((face) => (
                              <option key={face.value} value={face.value}>
                                {face.value}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Coordenadas o Nota clínica */}
                        <div className="text-[10px] text-slate-400 mb-2">
                          {f.clinicalNote || f.clinical_note ? (
                            <p className="italic text-slate-300 bg-slate-900/60 p-1 rounded border border-slate-800">
                              Nota: {f.clinicalNote || f.clinical_note}
                            </p>
                          ) : (
                            <span>
                              {isManual ? 'Región marcada manualmente' : 'Región señalada en radiografía'}
                            </span>
                          )}
                        </div>

                        {/* Formulario de corrección expandible */}
                        {isEditing ? (
                          <div className="bg-slate-900 p-2 rounded-lg border border-slate-700 space-y-2 mt-2">
                            <div className="grid grid-cols-2 gap-1.5">
                              <div>
                                <label className="text-[10px] text-slate-400 block mb-1">Clasificación:</label>
                                <select
                                  value={editClassName}
                                  onChange={(e) => setEditClassName(e.target.value as any)}
                                  className="w-full bg-slate-950 border border-slate-700 text-white rounded p-1 text-xs"
                                >
                                  <option value="caries">Caries</option>
                                  <option value="caries_profunda">Caries Profunda</option>
                                </select>
                              </div>
                              <div>
                                <label className="text-[10px] text-slate-400 block mb-1">Pieza FDI:</label>
                                <select
                                  value={editToothFdi}
                                  onChange={(e) => setEditToothFdi(e.target.value)}
                                  className="w-full bg-slate-950 border border-slate-700 text-white rounded p-1 text-xs"
                                >
                                  {FDI_ALL_TEETH.map((t) => (
                                    <option key={t} value={t}>
                                      Pieza #{t}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-400 block mb-1">Nota del odontólogo:</label>
                              <input
                                type="text"
                                value={editClinicalNote}
                                onChange={(e) => setEditClinicalNote(e.target.value)}
                                placeholder="Ej: Compromiso pulpar confirmado..."
                                className="w-full bg-slate-950 border border-slate-700 text-white rounded p-1 text-xs"
                              />
                            </div>
                            <div className="flex justify-end gap-1.5 pt-1">
                              <button
                                onClick={() => setEditingFindingId(null)}
                                className="px-2 py-0.5 text-[10px] text-slate-400 hover:text-white"
                              >
                                Cancelar
                              </button>
                              <button
                                onClick={() =>
                                  handleReviewDecision(fId, 'CORREGIDO', {
                                    correctedClassName: editClassName,
                                    clinicalNote: editClinicalNote,
                                    toothFdi: editToothFdi,
                                    toothFace: editToothFace,
                                  })
                                }
                                disabled={isReviewingMl}
                                className="px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded text-[10px] font-bold"
                              >
                                Guardar Corrección
                              </button>
                            </div>
                          </div>
                        ) : (
                          /* Botones de acción del odontólogo */
                          <div className="flex items-center gap-1.5 pt-1 border-t border-slate-800/60">
                            <button
                              onClick={() =>
                                handleReviewDecision(fId, 'ACEPTADO', {
                                  toothFdi: toothInfo.fdi,
                                  toothFace: toothInfo.face,
                                })
                              }
                              disabled={isReviewingMl}
                              className={`flex-1 py-1 rounded text-[10px] font-bold cursor-pointer transition-all ${
                                status === 'ACEPTADO'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/80 hover:bg-emerald-900'
                              } disabled:opacity-50`}
                            >
                              ✓ Aceptar
                            </button>
                            {!isManual && (
                              <button
                                onClick={() => handleReviewDecision(fId, 'RECHAZADO')}
                                disabled={isReviewingMl}
                                className={`flex-1 py-1 rounded text-[10px] font-bold cursor-pointer transition-all ${
                                  status === 'RECHAZADO'
                                    ? 'bg-slate-700 text-white'
                                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:bg-slate-800 hover:text-slate-200'
                                } disabled:opacity-50`}
                              >
                                ✕ Rechazar
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setEditingFindingId(fId)
                                setEditClassName(isProfunda ? 'caries_profunda' : 'caries')
                                setEditClinicalNote(f.clinicalNote || f.clinical_note || '')
                                setEditToothFdi(toothInfo.fdi)
                                setEditToothFace(toothInfo.face)
                              }}
                              disabled={isReviewingMl}
                              className={`px-2 py-1 rounded text-[10px] font-medium cursor-pointer transition-all ${
                                status === 'CORREGIDO'
                                  ? 'bg-purple-600 text-white'
                                  : 'bg-slate-900 text-purple-300 border border-purple-900/60 hover:bg-purple-950'
                              } disabled:opacity-50`}
                            >
                              ✎ Corregir
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              {/* Acción de integración al Odontograma */}
              {validatedFindingsForOdontogram.length > 0 && (
                <div className="p-3 bg-slate-950/90 border-t border-slate-800 space-y-2">
                  {syncMessage && (
                    <div className="text-[11px] text-emerald-300 bg-emerald-950/60 border border-emerald-700/70 rounded-lg px-2.5 py-1.5 font-medium">
                      {syncMessage}
                    </div>
                  )}
                  <button
                    onClick={handleSendToOdontogram}
                    disabled={isSyncingOdontogram}
                    className="w-full h-9 px-3 bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isSyncingOdontogram ? (
                      <span>Sincronizando con Odontograma 3D...</span>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Enviar {validatedFindingsForOdontogram.length} validado(s) al Odontograma 3D</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Footer del Panel: Auditoría */}
              {currentAttachment.iaRevisadoPorNombre && (
                <div className="p-2.5 bg-slate-950 border-t border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>Revisado por:</span>
                  <span className="font-semibold text-slate-200 truncate">{currentAttachment.iaRevisadoPorNombre}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer info PACS */}
        <div className="px-5 py-2.5 bg-[#090F14] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 shrink-0">
          <div>
            <span>Subido el: </span>
            <span className="font-medium text-slate-200">
              {new Date(currentAttachment.fechaCreacion).toLocaleString('es-PE')}
            </span>
            {currentAttachment.subidoPorNombre && (
              <>
                <span className="mx-1.5">por</span>
                <span className="font-semibold text-slate-200">{currentAttachment.subidoPorNombre}</span>
              </>
            )}
          </div>
          <div className="font-mono text-[11px] text-slate-500 flex items-center gap-2">
            {hasMlAnalysis && (
              <span className="text-[#B8F2C2] font-sans font-semibold">
                IA YOLOv8n ({originalOutput.length} detecciones)
              </span>
            )}
            <span>·</span>
            <span>Doc #{currentAttachment.id}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
