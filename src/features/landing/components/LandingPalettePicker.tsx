import { AlertTriangle, RotateCcw } from 'lucide-react'
import type { LandingPalette } from '../../../types/landing'
import { DEFAULT_PALETTE, PRESET_PALETTES } from '../defaults'
import { evaluatePaletteContrast } from '../../../utils/landingContrast'

interface LandingPalettePickerProps {
  palette: LandingPalette
  onChange: (next: LandingPalette) => void
}

const COLOR_FIELDS: Array<{ key: keyof LandingPalette; label: string }> = [
  { key: 'primary', label: 'Primario' },
  { key: 'secondary', label: 'Secundario' },
  { key: 'accent', label: 'Acento' },
  { key: 'background', label: 'Fondo' },
  { key: 'text', label: 'Texto' },
]

export function LandingPalettePicker({ palette, onChange }: LandingPalettePickerProps) {
  const { warnings } = evaluatePaletteContrast(palette)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-700">Paletas rápidas</p>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_PALETTE)}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restablecer
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {PRESET_PALETTES.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => onChange(preset.palette)}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-slate-400"
          >
            <span className="flex -space-x-1">
              <span className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: preset.palette.primary }} />
              <span className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: preset.palette.secondary }} />
              <span className="h-4 w-4 rounded-full border border-white" style={{ backgroundColor: preset.palette.accent }} />
            </span>
            <span className="truncate">{preset.name}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {COLOR_FIELDS.map(({ key, label }) => (
          <label
            key={key}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
          >
            <input
              type="color"
              value={palette[key]}
              onChange={(e) => onChange({ ...palette, [key]: e.target.value })}
              className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-slate-700">{label}</span>
              <span className="block font-mono text-[10px] text-slate-400">{palette[key]}</span>
            </span>
          </label>
        ))}
      </div>

      {warnings.length > 0 && (
        <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          {warnings.map((w) => (
            <p key={w} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{w}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
