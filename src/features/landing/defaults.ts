import type { LandingPalette, LandingSectionId } from '../../types/landing'

export const SECTION_LABELS: Record<LandingSectionId, { label: string; hint: string }> = {
  hero: { label: 'Portada', hint: 'Logo, nombre, propuesta de valor y botón de WhatsApp.' },
  trust: { label: 'Certificaciones', hint: 'Acreditaciones y respaldo profesional real.' },
  services: { label: 'Servicios destacados', hint: 'Tratamientos principales con precio/duración.' },
  gallery: { label: 'Carrusel de imágenes', hint: 'Fotos de tu clínica, consultorios, equipos o promociones.' },
  team: { label: 'Equipo médico', hint: 'Doctores, especialidad y número de colegiatura.' },
  cases: { label: 'Casos antes y después', hint: 'Solo visibles si confirmas consentimiento del paciente.' },
  reviews: { label: 'Reseñas de pacientes', hint: 'Solo testimonios reales y verificables.' },
  location: { label: 'Ubicación y mapa', hint: 'Dirección, Google Maps embebido y enlace directo.' },
  hours: { label: 'Horarios de atención', hint: 'Horario por cada día de la semana.' },
  faq: { label: 'Preguntas frecuentes', hint: 'Resuelve dudas sobre citas, pagos y atención.' },
  contact: { label: 'Contacto y redes', hint: 'WhatsApp, teléfono, correo y redes sociales.' },
}

export const PRESET_PALETTES: Array<{ name: string; palette: LandingPalette }> = [
  {
    name: 'Verde Clínico',
    palette: {
      primary: '#0B3D3A',
      secondary: '#1E8C82',
      accent: '#5FC9BE',
      background: '#F8FAFC',
      text: '#0F172A',
    },
  },
  {
    name: 'Azul Confianza',
    palette: {
      primary: '#0F3D66',
      secondary: '#2563EB',
      accent: '#60A5FA',
      background: '#F8FAFC',
      text: '#0F172A',
    },
  },
  {
    name: 'Coral Familiar',
    palette: {
      primary: '#7C2D12',
      secondary: '#EA580C',
      accent: '#FDBA74',
      background: '#FFFBF7',
      text: '#292524',
    },
  },
  {
    name: 'Marfil Editorial',
    palette: {
      primary: '#1C1917',
      secondary: '#78716C',
      accent: '#C9A96E',
      background: '#FAF8F5',
      text: '#1C1917',
    },
  },
]

export const DEFAULT_PALETTE: LandingPalette = PRESET_PALETTES[0].palette

export function buildWhatsAppHref(number: string, message: string): string | null {
  const digits = (number || '').replace(/[^0-9]/g, '')
  if (!digits) return null
  const text = encodeURIComponent(message || 'Hola, me gustaría agendar una cita.')
  return `https://wa.me/${digits}?text=${text}`
}

export function isValidGoogleMapsEmbed(url: string): boolean {
  if (!url) return false
  try {
    const parsed = new URL(url)
    const allowedHosts = [
      'www.google.com',
      'google.com',
      'maps.google.com',
      'www.google.com.pe',
      'google.com.pe',
    ]
    return (
      parsed.protocol === 'https:' &&
      allowedHosts.includes(parsed.hostname.toLowerCase()) &&
      (parsed.pathname === '/maps/embed' || parsed.pathname.startsWith('/maps/embed/'))
    )
  } catch {
    return false
  }
}
