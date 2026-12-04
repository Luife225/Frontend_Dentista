export type FaceCode = 'OCLUSAL' | 'VESTIBULAR' | 'LINGUAL' | 'MESIAL' | 'DISTAL' | 'GENERAL'

export type ToothKind = 'INCISOR_CENTRAL' | 'INCISOR_LATERAL' | 'CANINE' | 'PREMOLAR' | 'MOLAR'

export interface ToothConditionInfo {
  label: string
  color: string
  dotColor: string
  meshColor: string
  badgeBg: string
  badgeText: string
  severity: number // 0 = sano, 1 = leve/controlado, 2 = moderado, 3 = prioritario
  recommendation: string
}

export const CONDITIONS_MAP: Record<string, ToothConditionInfo> = {
  SANO: {
    label: 'Sano',
    color: '#ffffff',
    dotColor: '#10b981',
    meshColor: '#f8fafc',
    badgeBg: '#dcfce7',
    badgeText: '#166534',
    severity: 0,
    recommendation: 'Mantener higiene preventiva y control semestral.',
  },
  CARIES: {
    label: 'Caries',
    color: '#fca5a5',
    dotColor: '#ef4444',
    meshColor: '#e11d48',
    badgeBg: '#fee2e2',
    badgeText: '#991b1b',
    severity: 3,
    recommendation: 'Programar remoción de tejido cariado y restauración adhesiva.',
  },
  RESTAURADO: {
    label: 'Restauración',
    color: '#bfdbfe',
    dotColor: '#3b82f6',
    meshColor: '#2563eb',
    badgeBg: '#dbeafe',
    badgeText: '#1e40af',
    severity: 1,
    recommendation: 'Verificar sellado marginal y oclusión en próxima cita.',
  },
  CORONA: {
    label: 'Corona',
    color: '#fde68a',
    dotColor: '#f59e0b',
    meshColor: '#d97706',
    badgeBg: '#fef3c7',
    badgeText: '#92400e',
    severity: 1,
    recommendation: 'Controlar adaptación gingival y salud periodontal periprotésica.',
  },
  EXTRAIDO: {
    label: 'Extraído',
    color: '#e2e8f0',
    dotColor: '#94a3b8',
    meshColor: '#94a3b8',
    badgeBg: '#f1f5f9',
    badgeText: '#475569',
    severity: 2,
    recommendation: 'Evaluar rehabilitación protésica o implante para preservar oclusión.',
  },
  ENDODONCIA: {
    label: 'Endodoncia',
    color: '#ddd6fe',
    dotColor: '#8b5cf6',
    meshColor: '#7c3aed',
    badgeBg: '#ede9fe',
    badgeText: '#5b21b6',
    severity: 2,
    recommendation: 'Realizar control radiográfico periapical y protección cuspídea.',
  },
  IMPLANTE: {
    label: 'Implante',
    color: '#a7f3d0',
    dotColor: '#059669',
    meshColor: '#0d9488',
    badgeBg: '#d1fae5',
    badgeText: '#065f46',
    severity: 1,
    recommendation: 'Mantenimiento periimplantario y control de torque protésico.',
  },
  FRACTURA: {
    label: 'Fractura',
    color: '#fed7aa',
    dotColor: '#f97316',
    meshColor: '#ea580c',
    badgeBg: '#ffedd5',
    badgeText: '#9a3412',
    severity: 3,
    recommendation: 'Evaluar compromiso pulpar y reconstrucción estructural prioritaria.',
  },
}

export const FACE_LABELS: Record<FaceCode, string> = {
  OCLUSAL: 'Oclusal / Incisal',
  VESTIBULAR: 'Vestibular',
  LINGUAL: 'Lingual / Palatina',
  MESIAL: 'Mesial',
  DISTAL: 'Distal',
  GENERAL: 'Pieza completa',
}

export const UPPER_ARCH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28] as const
export const LOWER_ARCH = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38] as const
export const ALL_TEETH: number[] = [...UPPER_ARCH, ...LOWER_ARCH]

export interface ToothMetadata {
  piece: number
  name: string
  shortName: string
  quadrant: string
  quadrantShort: string
  arch: 'UPPER' | 'LOWER'
  side: 'RIGHT' | 'LEFT'
  kind: ToothKind
  /** Mesiodistal width in 3D scene units */
  width: number
  /** Crown height in 3D scene units */
  crownHeight: number
  /** Root height in 3D scene units */
  rootHeight: number
  /** Buccolingual depth in 3D scene units */
  depth: number
}

const POSITION_INFO: Record<
  number,
  {
    name: string
    short: string
    kind: ToothKind
    upperDims: [number, number, number, number] // width, crownH, rootH, depth
    lowerDims: [number, number, number, number]
  }
> = {
  1: {
    name: 'Incisivo Central',
    short: 'Inc. Central',
    kind: 'INCISOR_CENTRAL',
    upperDims: [0.48, 0.64, 0.72, 0.34],
    lowerDims: [0.34, 0.56, 0.66, 0.30],
  },
  2: {
    name: 'Incisivo Lateral',
    short: 'Inc. Lateral',
    kind: 'INCISOR_LATERAL',
    upperDims: [0.39, 0.58, 0.70, 0.32],
    lowerDims: [0.36, 0.57, 0.68, 0.31],
  },
  3: {
    name: 'Canino',
    short: 'Canino',
    kind: 'CANINE',
    upperDims: [0.44, 0.66, 0.86, 0.39],
    lowerDims: [0.40, 0.62, 0.80, 0.36],
  },
  4: {
    name: 'Primer Premolar',
    short: '1er Premolar',
    kind: 'PREMOLAR',
    upperDims: [0.43, 0.54, 0.74, 0.46],
    lowerDims: [0.42, 0.53, 0.72, 0.43],
  },
  5: {
    name: 'Segundo Premolar',
    short: '2do Premolar',
    kind: 'PREMOLAR',
    upperDims: [0.43, 0.52, 0.74, 0.47],
    lowerDims: [0.44, 0.52, 0.72, 0.45],
  },
  6: {
    name: 'Primer Molar',
    short: '1er Molar',
    kind: 'MOLAR',
    upperDims: [0.58, 0.50, 0.76, 0.56],
    lowerDims: [0.60, 0.49, 0.74, 0.54],
  },
  7: {
    name: 'Segundo Molar',
    short: '2do Molar',
    kind: 'MOLAR',
    upperDims: [0.54, 0.48, 0.72, 0.53],
    lowerDims: [0.56, 0.47, 0.70, 0.52],
  },
  8: {
    name: 'Tercer Molar',
    short: '3er Molar',
    kind: 'MOLAR',
    upperDims: [0.49, 0.45, 0.64, 0.48],
    lowerDims: [0.51, 0.45, 0.64, 0.48],
  },
}

const QUADRANT_LABELS: Record<number, { full: string; short: string; arch: 'UPPER' | 'LOWER'; side: 'RIGHT' | 'LEFT' }> = {
  1: { full: 'Cuadrante I · Superior Derecho', short: 'Sup. Derecho', arch: 'UPPER', side: 'RIGHT' },
  2: { full: 'Cuadrante II · Superior Izquierdo', short: 'Sup. Izquierdo', arch: 'UPPER', side: 'LEFT' },
  3: { full: 'Cuadrante III · Inferior Izquierdo', short: 'Inf. Izquierdo', arch: 'LOWER', side: 'LEFT' },
  4: { full: 'Cuadrante IV · Inferior Derecho', short: 'Inf. Derecho', arch: 'LOWER', side: 'RIGHT' },
}

export const TOOTH_METADATA_MAP: Record<number, ToothMetadata> = Object.fromEntries(
  ALL_TEETH.map(piece => {
    const q = Math.floor(piece / 10)
    const pos = piece % 10
    const qInfo = QUADRANT_LABELS[q]
    const pInfo = POSITION_INFO[pos]
    const dims = qInfo.arch === 'UPPER' ? pInfo.upperDims : pInfo.lowerDims
    const archWord = qInfo.arch === 'UPPER' ? 'Superior' : 'Inferior'
    const sideWord = qInfo.side === 'RIGHT' ? 'Derecho' : 'Izquierdo'

    return [
      piece,
      {
        piece,
        name: `${pInfo.name} ${archWord} ${sideWord}`,
        shortName: `${pInfo.short} ${qInfo.arch === 'UPPER' ? 'Sup.' : 'Inf.'}`,
        quadrant: qInfo.full,
        quadrantShort: qInfo.short,
        arch: qInfo.arch,
        side: qInfo.side,
        kind: pInfo.kind,
        width: dims[0],
        crownHeight: dims[1],
        rootHeight: dims[2],
        depth: dims[3],
      },
    ]
  })
)

export interface ToothFindingEntry {
  condition: string
  note?: string
}

export interface ToothHealthSummary {
  piece: number
  meta: ToothMetadata
  primaryCondition: string
  faces: Array<{ face: FaceCode; condition: string; note?: string }>
  healthScore: number
  severityLabel: 'Óptimo' | 'Leve' | 'Moderado' | 'Prioritario'
  recommendation: string
}

export function getToothSummary(
  piece: number,
  findingsMap: Map<string, ToothFindingEntry>
): ToothHealthSummary {
  const meta = TOOTH_METADATA_MAP[piece]
  const faces: Array<{ face: FaceCode; condition: string; note?: string }> = []

  const general = findingsMap.get(`${piece}:GENERAL`)
  if (general && general.condition !== 'SANO') {
    faces.push({ face: 'GENERAL', condition: general.condition, note: general.note })
  } else {
    for (const f of ['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL'] as FaceCode[]) {
      const entry = findingsMap.get(`${piece}:${f}`)
      if (entry && entry.condition !== 'SANO') {
        faces.push({ face: f, condition: entry.condition, note: entry.note })
      }
    }
  }

  if (faces.length === 0) {
    return {
      piece,
      meta,
      primaryCondition: 'SANO',
      faces: [],
      healthScore: 100,
      severityLabel: 'Óptimo',
      recommendation: CONDITIONS_MAP.SANO.recommendation,
    }
  }

  // Determine worst condition by severity
  let primary = faces[0].condition
  let maxSev = CONDITIONS_MAP[primary]?.severity ?? 1
  for (const f of faces) {
    const sev = CONDITIONS_MAP[f.condition]?.severity ?? 1
    if (sev > maxSev) {
      maxSev = sev
      primary = f.condition
    }
  }

  // Calculate clinically intuitive score (0-100)
  let score = 100
  if (primary === 'EXTRAIDO') {
    score = 0
  } else {
    for (const f of faces) {
      switch (f.condition) {
        case 'CARIES':
          score -= f.face === 'GENERAL' ? 42 : 24
          break
        case 'FRACTURA':
          score -= f.face === 'GENERAL' ? 45 : 32
          break
        case 'ENDODONCIA':
          score -= 22
          break
        case 'CORONA':
          score -= 14
          break
        case 'IMPLANTE':
          score -= 10
          break
        case 'RESTAURADO':
          score -= 10
          break
        default:
          score -= 12
      }
    }
    score = Math.max(15, Math.min(95, score))
  }

  const severityLabel: ToothHealthSummary['severityLabel'] =
    maxSev >= 3 ? 'Prioritario' : maxSev === 2 ? 'Moderado' : 'Leve'

  return {
    piece,
    meta,
    primaryCondition: primary,
    faces,
    healthScore: score,
    severityLabel,
    recommendation: CONDITIONS_MAP[primary]?.recommendation || 'Seguimiento clínico.',
  }
}

export interface GlobalClinicalInsight {
  overallScore: number
  affectedCount: number
  priorityCount: number
  cariesCount: number
  restoredCount: number
  extractedCount: number
  riskLevel: 'Riesgo Bajo' | 'Riesgo Moderado' | 'Atención Prioritaria'
  headline: string
  summary: string
  affectedTeeth: ToothHealthSummary[]
}

export function computeClinicalInsights(
  findingsMap: Map<string, ToothFindingEntry>
): GlobalClinicalInsight {
  const summaries = ALL_TEETH.map(p => getToothSummary(p, findingsMap))
  const affectedTeeth = summaries
    .filter(s => s.faces.length > 0)
    .sort((a, b) => a.healthScore - b.healthScore)

  const totalScore = summaries.reduce((acc, s) => acc + s.healthScore, 0)
  const overallScore = Math.round(totalScore / ALL_TEETH.length)

  const cariesCount = affectedTeeth.filter(t => t.faces.some(f => f.condition === 'CARIES')).length
  const fractureCount = affectedTeeth.filter(t => t.faces.some(f => f.condition === 'FRACTURA')).length
  const restoredCount = affectedTeeth.filter(t => t.faces.some(f => f.condition === 'RESTAURADO')).length
  const extractedCount = affectedTeeth.filter(t => t.primaryCondition === 'EXTRAIDO').length
  const priorityCount = affectedTeeth.filter(t => t.severityLabel === 'Prioritario').length

  let riskLevel: GlobalClinicalInsight['riskLevel'] = 'Riesgo Bajo'
  let headline = 'Salud Dental Estable'
  let summary =
    'Las 32 piezas permanentes se encuentran sin lesiones activas registradas. Se recomienda profilaxis y control preventivo cada 6 meses.'

  if (priorityCount > 0) {
    riskLevel = 'Atención Prioritaria'
    headline = 'Intervención Clínica Recomendada'
    const parts: string[] = []
    if (cariesCount > 0) parts.push(`${cariesCount} pieza(s) con caries activa`)
    if (fractureCount > 0) parts.push(`${fractureCount} con fractura`)
    summary = `Se registran ${parts.join(' y ')}. Priorizar saneamiento restaurador y control radiográfico en las piezas destacadas.`
  } else if (affectedTeeth.length > 0) {
    riskLevel = 'Riesgo Moderado'
    headline = 'Seguimiento y Mantenimiento'
    summary = `Paciente con ${affectedTeeth.length} pieza(s) con antecedentes clínicos (${restoredCount} restauradas, ${extractedCount} ausentes). Mantener vigilancia periódica.`
  }

  return {
    overallScore,
    affectedCount: affectedTeeth.length,
    priorityCount,
    cariesCount,
    restoredCount,
    extractedCount,
    riskLevel,
    headline,
    summary,
    affectedTeeth,
  }
}
