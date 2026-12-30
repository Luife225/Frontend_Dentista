function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ]
}

function channelLuminance(value: number): number {
  const s = value / 255
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex)
  if (!rgb) return 0
  return (
    0.2126 * channelLuminance(rgb[0]) +
    0.7152 * channelLuminance(rgb[1]) +
    0.0722 * channelLuminance(rgb[2])
  )
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex)
  const l2 = relativeLuminance(backgroundHex)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export function evaluatePaletteContrast(palette: {
  primary: string
  background: string
  text: string
}): { textOnBg: number; whiteOnPrimary: number; warnings: string[] } {
  const textOnBg = contrastRatio(palette.text, palette.background)
  const whiteOnPrimary = contrastRatio('#FFFFFF', palette.primary)
  const warnings: string[] = []

  if (textOnBg < 4.5) {
    warnings.push(
      `El contraste entre el texto y el fondo es bajo (${textOnBg.toFixed(1)}:1). Se recomienda mínimo 4.5:1 para facilitar la lectura.`,
    )
  }
  if (whiteOnPrimary < 3.0) {
    warnings.push(
      `El color primario es muy claro (${whiteOnPrimary.toFixed(1)}:1 con texto blanco). Los botones podrían ser difíciles de leer.`,
    )
  }
  return { textOnBg, whiteOnPrimary, warnings }
}
