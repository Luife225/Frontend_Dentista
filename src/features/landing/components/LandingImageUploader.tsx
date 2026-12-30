import { useRef, useState } from 'react'
import { Loader2, Trash2, Upload } from 'lucide-react'
import { optimizeLandingImage } from '../../../utils/landingImageOptimizer'
import { deleteLandingAsset, uploadLandingAsset } from '../../../services/landingService'

interface LandingImageUploaderProps {
  label: string
  hint?: string
  assetId: string
  previewUrl?: string
  isLogo?: boolean
  onUploaded: (newAssetId: string) => void
  onRemoved: () => void
  onNotice?: (message: string) => void
}

export function LandingImageUploader({
  label,
  hint,
  assetId,
  previewUrl,
  isLogo = false,
  onUploaded,
  onRemoved,
  onNotice,
}: LandingImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    setBusy(true)
    try {
      const optimized = await optimizeLandingImage(file, { isLogo })
      const uploaded = await uploadLandingAsset(optimized.file)
      const oldId = assetId
      onUploaded(uploaded.publicId)
      if (oldId && oldId !== uploaded.publicId) {
        const res = await deleteLandingAsset(oldId).catch(() => null)
        if (res?.pendingDelete && onNotice) onNotice(res.message)
      }
      if (onNotice) {
        const kb = Math.round(optimized.optimizedSize / 1024)
        onNotice(
          optimized.usedFallback
            ? `Imagen subida (${kb} KB). Tu navegador usó JPEG/PNG porque no genera WebP.`
            : `Imagen optimizada a WebP (${kb} KB) y subida.`,
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir la imagen.')
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = async () => {
    if (!assetId) return
    setBusy(true)
    setError(null)
    try {
      const oldId = assetId
      onRemoved()
      const res = await deleteLandingAsset(oldId).catch(() => null)
      if (res?.message && onNotice) onNotice(res.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">{label}</span>
        <span className="text-[11px] text-slate-400">JPG, PNG o WebP · máx. 5 MB</span>
      </div>
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
          {previewUrl ? (
            <img src={previewUrl} alt={label} className="h-full w-full object-cover" />
          ) : (
            <Upload className="h-4 w-4 text-slate-400" />
          )}
        </div>
        <div className="flex-1 space-y-1">
          {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {assetId ? 'Reemplazar' : 'Subir imagen'}
            </button>
            {assetId && (
              <button
                type="button"
                disabled={busy}
                onClick={handleRemove}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Quitar
              </button>
            )}
          </div>
        </div>
      </div>
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  )
}
