const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // 5 MB

export interface OptimizedImageResult {
  file: File
  usedFallback: boolean
  originalSize: number
  optimizedSize: number
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo leer la imagen seleccionada.'))
    }
    img.src = url
  })
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality)
  })
}

/**
 * Optimiza imágenes JPG/PNG/WebP en el navegador antes de subirlas.
 * Intenta codificar a WebP y detecta navegadores sin soporte (ej. Safari, que devuelve image/png
 * o null), haciendo fallback automático a JPEG (o PNG si es logo con transparencia).
 */
export async function optimizeLandingImage(
  file: File,
  options?: { maxWidth?: number; isLogo?: boolean },
): Promise<OptimizedImageResult> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp']
  if (!allowed.includes(file.type)) {
    throw new Error('Solo se permiten imágenes JPG, PNG o WebP.')
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('La imagen supera el límite máximo de 5 MB.')
  }

  const maxWidth = options?.maxWidth ?? (options?.isLogo ? 600 : 1600)
  const img = await loadImageElement(file)

  const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1
  const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale))
  const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = targetWidth
  canvas.height = targetHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return {
      file,
      usedFallback: false,
      originalSize: file.size,
      optimizedSize: file.size,
    }
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'imagen'

  // Intentar WebP primero
  const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.82)
  if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size > 0) {
    const outFile = new File([webpBlob], `${baseName}.webp`, { type: 'image/webp' })
    return {
      file: outFile,
      usedFallback: false,
      originalSize: file.size,
      optimizedSize: outFile.size,
    }
  }

  // Fallback para Safari u otros navegadores que no codifican WebP desde canvas
  const fallbackType = options?.isLogo && file.type === 'image/png' ? 'image/png' : 'image/jpeg'
  const fallbackExt = fallbackType === 'image/png' ? 'png' : 'jpg'
  const fallbackBlob = await canvasToBlob(canvas, fallbackType, 0.85)
  if (!fallbackBlob || fallbackBlob.size <= 0) {
    return {
      file,
      usedFallback: true,
      originalSize: file.size,
      optimizedSize: file.size,
    }
  }

  const outFile = new File([fallbackBlob], `${baseName}.${fallbackExt}`, { type: fallbackType })
  return {
    file: outFile,
    usedFallback: true,
    originalSize: file.size,
    optimizedSize: outFile.size,
  }
}
