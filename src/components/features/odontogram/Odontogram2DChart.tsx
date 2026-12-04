import {
  CONDITIONS_MAP,
  FACE_LABELS,
  LOWER_ARCH,
  TOOTH_METADATA_MAP,
  UPPER_ARCH,
  type FaceCode,
  type ToothFindingEntry,
  type ToothKind,
} from './odontogramMetadata'

interface Odontogram2DChartProps {
  findingsMap: Map<string, ToothFindingEntry>
  selectedTooth: number | null
  selectedFace: FaceCode | null
  onSelectTooth: (piece: number) => void
  onFaceClick: (piece: number, face: FaceCode) => void
}

function getConditionForFace(
  findingsMap: Map<string, ToothFindingEntry>,
  piece: number,
  face: FaceCode
): string {
  const general = findingsMap.get(`${piece}:GENERAL`)
  if (general) return general.condition
  return findingsMap.get(`${piece}:${face}`)?.condition || 'SANO'
}

/**
 * Subtle anatomical tooth crown+root silhouette matching the FDI tooth type.
 */
function ToothSilhouetteSVG({
  kind,
  arch,
  fill,
  isExtracted,
}: {
  kind: ToothKind
  arch: 'UPPER' | 'LOWER'
  fill: string
  isExtracted: boolean
}) {
  const flip = arch === 'LOWER' ? 'scale(1, -1) translate(0, -34)' : undefined

  const paths: Record<ToothKind, string> = {
    INCISOR_CENTRAL:
      'M10,3 C11.5,1 16.5,1 18,3 L19.5,14 C21,17 21.5,25 20,29 C18,31.5 10,31.5 8,29 C6.5,25 7,17 8.5,14 Z',
    INCISOR_LATERAL:
      'M11,3.5 C12,1.5 16,1.5 17,3.5 L18.5,14 C19.8,17 20,25 18.8,28.8 C17,31 11,31 9.2,28.8 C8,25 8.2,17 9.5,14 Z',
    CANINE:
      'M11,2 C12.5,0.5 15.5,0.5 17,2 L19,14 C20.5,17 20.5,24 18.5,28 L14,32 L9.5,28 C7.5,24 7.5,17 9,14 Z',
    PREMOLAR:
      'M9.5,3 C10.8,1 13,2 14,5 C15,2 17.2,1 18.5,3 L20,14 C21.5,17 21.5,25 19.5,29 C17.5,31.5 10.5,31.5 8.5,29 C6.5,25 6.5,17 8,14 Z',
    MOLAR:
      'M7.5,3.5 C8.5,1 11,2 12.2,7 L14,12 L15.8,7 C17,2 19.5,1 20.5,3.5 L22,14.5 C23.5,18 23.2,25.5 21,29.5 C18.8,31.5 9.2,31.5 7,29.5 C4.8,25.5 4.5,18 6,14.5 Z',
  }

  return (
    <svg width="28" height="32" viewBox="0 0 28 34" className="shrink-0">
      <g transform={flip}>
        <path
          d={paths[kind]}
          fill={isExtracted ? '#f1f5f9' : fill}
          stroke={isExtracted ? '#cbd5e1' : '#94a3b8'}
          strokeWidth="1.05"
          strokeDasharray={isExtracted ? '2 2' : undefined}
          opacity={isExtracted ? 0.55 : 0.95}
        />
      </g>
    </svg>
  )
}

const FACES_SVG_32: Record<Exclude<FaceCode, 'GENERAL'>, string> = {
  OCLUSAL: 'M11,11 L21,11 L21,21 L11,21 Z',
  VESTIBULAR: 'M11,11 L21,11 L26,4 L6,4 Z',
  LINGUAL: 'M11,21 L21,21 L26,28 L6,28 Z',
  MESIAL: 'M11,11 L11,21 L4,26 L4,6 Z',
  DISTAL: 'M21,11 L21,21 L28,26 L28,6 Z',
}

export function FiveFaceEditorSVG({
  piece,
  findingsMap,
  selectedFace,
  onFaceClick,
  size = 128,
}: {
  piece: number
  findingsMap: Map<string, ToothFindingEntry>
  selectedFace: FaceCode | null
  onFaceClick: (piece: number, face: FaceCode) => void
  size?: number
}) {
  const generalCond = getConditionForFace(findingsMap, piece, 'GENERAL')
  const isExtracted = generalCond === 'EXTRAIDO'

  const faces: Array<{ code: Exclude<FaceCode, 'GENERAL'>; d: string; labelX: number; labelY: number; short: string }> = [
    { code: 'VESTIBULAR', d: 'M34,34 L86,34 L106,12 L14,12 Z', labelX: 60, labelY: 25, short: 'V' },
    { code: 'LINGUAL', d: 'M34,86 L86,86 L106,108 L14,108 Z', labelX: 60, labelY: 100, short: 'L' },
    { code: 'MESIAL', d: 'M34,34 L34,86 L12,106 L12,14 Z', labelX: 23, labelY: 63, short: 'M' },
    { code: 'DISTAL', d: 'M86,34 L86,86 L108,106 L108,14 Z', labelX: 97, labelY: 63, short: 'D' },
    { code: 'OCLUSAL', d: 'M34,34 L86,34 L86,86 L34,86 Z', labelX: 60, labelY: 64, short: 'O' },
  ]

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className="select-none drop-shadow-xs">
      {isExtracted ? (
        <g>
          <rect
            x="12"
            y="12"
            width="96"
            height="96"
            rx="22"
            fill="#f1f5f9"
            stroke="#94a3b8"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          <line x1="34" y1="34" x2="86" y2="86" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
          <line x1="86" y1="34" x2="34" y2="86" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
        </g>
      ) : (
        faces.map(f => {
          const cond = getConditionForFace(findingsMap, piece, f.code)
          const fill = CONDITIONS_MAP[cond]?.color || '#ffffff'
          const isSel = selectedFace === f.code
          return (
            <g
              key={f.code}
              onClick={() => onFaceClick(piece, f.code)}
              className="cursor-pointer transition-opacity hover:opacity-85"
            >
              <title>{`${FACE_LABELS[f.code]} · ${CONDITIONS_MAP[cond]?.label || 'Sano'}`}</title>
              <path
                d={f.d}
                fill={fill}
                stroke={isSel ? '#0B3D3A' : '#94a3b8'}
                strokeWidth={isSel ? 3 : 1.5}
                strokeLinejoin="round"
              />
              <text
                x={f.labelX}
                y={f.labelY}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill={cond === 'SANO' ? '#64748b' : '#0f172a'}
                className="pointer-events-none select-none"
              >
                {f.short}
              </text>
            </g>
          )
        })
      )}
    </svg>
  )
}

export default function Odontogram2DChart({
  findingsMap,
  selectedTooth,
  selectedFace,
  onSelectTooth,
  onFaceClick,
}: Odontogram2DChartProps) {
  const renderTooth = (piece: number, arch: 'UPPER' | 'LOWER') => {
    const meta = TOOTH_METADATA_MAP[piece]
    const isSelected = selectedTooth === piece
    const generalCond = getConditionForFace(findingsMap, piece, 'GENERAL')
    const isExtracted = generalCond === 'EXTRAIDO'

    const hasAnyFinding =
      generalCond !== 'SANO' ||
      (['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL'] as FaceCode[]).some(
        f => getConditionForFace(findingsMap, piece, f) !== 'SANO'
      )

    const silhouetteFill =
      generalCond !== 'SANO'
        ? CONDITIONS_MAP[generalCond]?.color || '#ffffff'
        : hasAnyFinding
          ? '#ecfdf5'
          : '#ffffff'

    const diagram = (
      <div
        onClick={() => onSelectTooth(piece)}
        className={`relative p-0.5 rounded-xl transition-all cursor-pointer ${
          isSelected
            ? 'scale-110 ring-2 ring-[#0B3D3A] bg-[#B8F2C2]/40 z-10'
            : 'hover:scale-105 hover:bg-emerald-50/60'
        }`}
      >
        <svg width="32" height="32" viewBox="0 0 32 32">
          {isExtracted ? (
            <g>
              <rect x="4" y="4" width="24" height="24" rx="6" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1" />
              <line x1="9" y1="9" x2="23" y2="23" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="23" y1="9" x2="9" y2="23" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />
            </g>
          ) : generalCond !== 'SANO' ? (
            <rect
              x="4"
              y="4"
              width="24"
              height="24"
              rx="8"
              fill={CONDITIONS_MAP[generalCond]?.color || '#ffffff'}
              stroke={isSelected ? '#0B3D3A' : '#64748b'}
              strokeWidth={isSelected ? 1.8 : 1}
            />
          ) : (
            <g>
              {(['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL'] as const).map(face => {
                const cond = getConditionForFace(findingsMap, piece, face)
                const color = CONDITIONS_MAP[cond]?.color || '#ffffff'
                const isFaceSel = isSelected && selectedFace === face
                return (
                  <path
                    key={face}
                    d={FACES_SVG_32[face]}
                    fill={color}
                    stroke={isFaceSel ? '#0B3D3A' : '#94a3b8'}
                    strokeWidth={isFaceSel ? 2 : 0.85}
                    strokeLinejoin="round"
                    className="tooth-path"
                    onClick={e => {
                      e.stopPropagation()
                      onFaceClick(piece, face)
                    }}
                  />
                )
              })}
            </g>
          )}
        </svg>
      </div>
    )

    return (
      <div
        key={piece}
        className="flex flex-col items-center gap-1 select-none"
        title={`#${piece} · ${meta.name}`}
      >
        {arch === 'UPPER' ? (
          <>
            <span
              className={`text-[10px] font-mono font-bold ${
                isSelected ? 'text-[#0B3D3A]' : hasAnyFinding ? 'text-rose-600' : 'text-slate-400'
              }`}
            >
              {piece}
            </span>
            <ToothSilhouetteSVG kind={meta.kind} arch="UPPER" fill={silhouetteFill} isExtracted={isExtracted} />
            {diagram}
          </>
        ) : (
          <>
            {diagram}
            <ToothSilhouetteSVG kind={meta.kind} arch="LOWER" fill={silhouetteFill} isExtracted={isExtracted} />
            <span
              className={`text-[10px] font-mono font-bold ${
                isSelected ? 'text-[#0B3D3A]' : hasAnyFinding ? 'text-rose-600' : 'text-slate-400'
              }`}
            >
              {piece}
            </span>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="w-full py-4 px-2 sm:px-5 space-y-5 overflow-x-auto">
      {/* Upper Arch */}
      <div className="min-w-[640px]">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3 px-2">
          <span>Cuadrante I · Sup. Derecho (18–11)</span>
          <span>Cuadrante II · Sup. Izquierdo (21–28)</span>
        </div>
        <div className="flex justify-center items-end gap-1 sm:gap-1.5">
          {UPPER_ARCH.slice(0, 8).map(p => renderTooth(p, 'UPPER'))}
          <div className="w-px h-16 bg-emerald-950/10 mx-1.5" />
          {UPPER_ARCH.slice(8).map(p => renderTooth(p, 'UPPER'))}
        </div>
      </div>

      {/* Occlusal Plane Divider */}
      <div className="relative flex items-center min-w-[640px]">
        <div className="flex-grow border-t border-dashed border-emerald-950/15" />
        <span className="mx-4 text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-900/40">
          Plano Oclusal · Notación FDI
        </span>
        <div className="flex-grow border-t border-dashed border-emerald-950/15" />
      </div>

      {/* Lower Arch */}
      <div className="min-w-[640px]">
        <div className="flex justify-center items-start gap-1 sm:gap-1.5">
          {LOWER_ARCH.slice(0, 8).map(p => renderTooth(p, 'LOWER'))}
          <div className="w-px h-16 bg-emerald-950/10 mx-1.5" />
          {LOWER_ARCH.slice(8).map(p => renderTooth(p, 'LOWER'))}
        </div>
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-3 px-2">
          <span>Cuadrante IV · Inf. Derecho (48–41)</span>
          <span>Cuadrante III · Inf. Izquierdo (31–38)</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Generates a clean, self-contained printable HTML document (for Save as PDF / Print)
 * combining the 3D HD Snapshot (when available), a crisp 2D FDI vector summary, and the clinical findings table.
 */
export function openPrintableOdontogramReport(params: {
  patientName: string
  versionLabel: string
  statusLabel: string
  signedBy?: string
  overallScore: number
  findingsMap: Map<string, ToothFindingEntry>
  snapshot3DDataUrl?: string | null
}) {
  const { patientName, versionLabel, statusLabel, signedBy, overallScore, findingsMap, snapshot3DDataUrl } = params

  const rows: string[] = []
  findingsMap.forEach((val, key) => {
    const [pieceStr, face] = key.split(':')
    const piece = Number(pieceStr)
    const meta = TOOTH_METADATA_MAP[piece]
    const cond = CONDITIONS_MAP[val.condition]
    rows.push(`
      <tr>
        <td style="font-family:monospace;font-weight:700;">#${piece}</td>
        <td>${meta?.name || 'Pieza dental'}</td>
        <td>${FACE_LABELS[face as FaceCode] || face}</td>
        <td>
          <span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:${cond?.badgeBg || '#f1f5f9'};color:${cond?.badgeText || '#334155'};">
            ${cond?.label || val.condition}
          </span>
        </td>
        <td>${val.note || '—'}</td>
      </tr>
    `)
  })

  const buildArchCells = (pieces: readonly number[]) =>
    pieces
      .map(p => {
        const general = findingsMap.get(`${p}:GENERAL`)?.condition
        const faceEntries = (['OCLUSAL', 'VESTIBULAR', 'LINGUAL', 'MESIAL', 'DISTAL'] as FaceCode[])
          .map(f => findingsMap.get(`${p}:${f}`)?.condition)
          .filter(Boolean)
        const cond = general || faceEntries[0] || 'SANO'
        const bg = CONDITIONS_MAP[cond]?.color || '#ffffff'
        return `
          <div style="text-align:center;width:34px;">
            <div style="font-size:9px;font-family:monospace;color:#64748b;margin-bottom:2px;">${p}</div>
            <div style="width:26px;height:26px;margin:0 auto;border-radius:6px;border:1px solid #94a3b8;background:${bg};display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;color:#0f172a;">
              ${cond === 'EXTRAIDO' ? '✕' : cond === 'SANO' ? '' : cond.slice(0, 2)}
            </div>
          </div>
        `
      })
      .join('')

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Odontograma Clínico — ${patientName}</title>
  <style>
    body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0f172a; margin: 28px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0B3D3A; padding-bottom: 14px; margin-bottom: 20px; }
    .brand { font-size: 20px; font-weight: 800; color: #0B3D3A; letter-spacing: 0.04em; }
    .meta { font-size: 12px; color: #475569; margin-top: 4px; }
    .pill { display: inline-block; padding: 4px 12px; border-radius: 999px; background: #B8F2C2; color: #0D3B2E; font-weight: 700; font-size: 12px; }
    .snapshot-box { text-align: center; background: #f4faf7; border: 1px solid #d9f4f2; border-radius: 16px; padding: 14px; margin-bottom: 18px; }
    .snapshot-box img { max-height: 240px; object-fit: contain; }
    .arch-box { border: 1px solid #e2e8f0; border-radius: 14px; padding: 14px; margin-bottom: 18px; }
    .arch-row { display: flex; justify-content: center; gap: 4px; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; background: #f8fafc; color: #475569; padding: 8px 10px; border-bottom: 1px solid #cbd5e1; font-size: 11px; text-transform: uppercase; }
    td { padding: 8px 10px; border-bottom: 1px solid #f1f5f9; }
    @media print { body { margin: 14px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">CORONYX · Odontograma Clínico FDI</div>
      <div class="meta">Paciente: <strong>${patientName}</strong> · ${versionLabel} (${statusLabel})</div>
      <div class="meta">Fecha de emisión: ${new Date().toLocaleString('es-PE')}${signedBy ? ` · Odontólogo: ${signedBy}` : ''}</div>
    </div>
    <div style="text-align:right;">
      <span class="pill">Índice de Salud Dental: ${overallScore}%</span>
    </div>
  </div>

  ${
    snapshot3DDataUrl
      ? `<div class="snapshot-box">
          <div style="font-size:11px;font-weight:700;color:#0B3D3A;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px;">Vista 3D Anatómica</div>
          <img src="${snapshot3DDataUrl}" alt="Odontograma 3D" />
        </div>`
      : ''
  }

  <div class="arch-box">
    <div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;text-align:center;margin-bottom:8px;">Carta Clínica FDI (32 Piezas Permanentes)</div>
    <div class="arch-row">${buildArchCells(UPPER_ARCH)}</div>
    <hr style="border:none;border-top:1px dashed #cbd5e1;margin:10px 0;" />
    <div class="arch-row">${buildArchCells(LOWER_ARCH)}</div>
  </div>

  <h3 style="font-size:13px;text-transform:uppercase;letter-spacing:0.06em;color:#0B3D3A;margin-bottom:8px;">Detalle de Hallazgos Clínicos (${rows.length})</h3>
  ${
    rows.length > 0
      ? `<table>
          <thead><tr><th>Pieza</th><th>Nombre Anatómico</th><th>Superficie</th><th>Condición</th><th>Observación</th></tr></thead>
          <tbody>${rows.join('')}</tbody>
        </table>`
      : `<p style="font-size:12px;color:#64748b;">No se registran hallazgos patológicos en esta versión. Dentición sin lesiones activas registradas.</p>`
  }

  <script>window.onload = () => { setTimeout(() => window.print(), 250); };</script>
</body>
</html>`

  const win = window.open('', '_blank', 'width=980,height=780')
  if (win) {
    win.document.open()
    win.document.write(html)
    win.document.close()
  }
}
