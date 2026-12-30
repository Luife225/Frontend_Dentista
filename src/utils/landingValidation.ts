import type { LandingContent } from '../types/landing'
import { isValidGoogleMapsEmbed } from '../features/landing/defaults'

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function filterDigitsOnly(value: string, maxLen = 15): string {
  return value.replace(/[^0-9]/g, '').slice(0, maxLen)
}

export function filterPhoneChars(value: string, maxLen = 25): string {
  return value.replace(/[^0-9+\s()-]/g, '').slice(0, maxLen)
}

export function filterSlugChars(value: string, maxLen = 80): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, maxLen)
}

export function validateWhatsApp(value: string): string | null {
  if (!value) return null
  if (!/^[0-9]+$/.test(value)) return 'Solo se permiten números (sin espacios ni símbolos).'
  if (value.length < 8 || value.length > 15) {
    return 'Debe tener entre 8 y 15 dígitos incluyendo código de país (ej. 51987654321).'
  }
  return null
}

export function validatePhone(value: string): string | null {
  if (!value.trim()) return null
  const digits = value.replace(/[^0-9]/g, '')
  if (digits.length < 7 || digits.length > 15) {
    return 'Ingresa un teléfono válido (entre 7 y 15 dígitos).'
  }
  return null
}

export function validateEmail(value: string): string | null {
  if (!value.trim()) return null
  if (!EMAIL_REGEX.test(value.trim())) {
    return 'Ingresa un correo electrónico válido (ej. contacto@tuclinica.pe).'
  }
  return null
}

export function validateHttpsUrl(value: string, label: string, expectedHostHint?: string): string | null {
  if (!value.trim()) return null
  try {
    const parsed = new URL(value.trim())
    if (parsed.protocol !== 'https:') {
      return `${label} debe empezar con https://`
    }
    if (expectedHostHint && !parsed.hostname.toLowerCase().includes(expectedHostHint)) {
      return `Verifica que sea un enlace de ${label} (ej. https://${expectedHostHint}/tuclinica).`
    }
    return null
  } catch {
    return `${label} no tiene un formato de URL válido (debe iniciar con https://).`
  }
}

export function validateGoogleMapsLink(value: string): string | null {
  if (!value.trim()) return null
  try {
    const parsed = new URL(value.trim())
    const host = parsed.hostname.toLowerCase()
    const allowed = [
      'maps.app.goo.gl',
      'goo.gl',
      'www.google.com',
      'google.com',
      'maps.google.com',
      'www.google.com.pe',
      'google.com.pe',
    ]
    if (parsed.protocol !== 'https:' || !allowed.includes(host)) {
      return 'Debe ser un enlace HTTPS oficial de Google Maps (ej. https://maps.app.goo.gl/...).'
    }
    if (host === 'goo.gl' && !parsed.pathname.startsWith('/maps')) {
      return 'El enlace corto debe apuntar a Google Maps (https://goo.gl/maps/...).'
    }
    return null
  } catch {
    return 'Ingresa un enlace válido de Google Maps que empiece con https://.'
  }
}

export function validateMapEmbed(value: string): string | null {
  if (!value.trim()) return null
  if (!isValidGoogleMapsEmbed(value.trim())) {
    return 'Solo se permiten enlaces de inserción HTTPS de Google Maps (https://www.google.com/maps/embed?pb=...).'
  }
  return null
}

export function validateYear(value: string): string | null {
  if (!value.trim()) return null
  if (!/^[0-9]{4}$/.test(value.trim())) return 'Ingresa un año de 4 dígitos (ej. 2024).'
  const y = Number(value.trim())
  if (y < 1950 || y > 2035) return 'Ingresa un año entre 1950 y 2035.'
  return null
}

export function validateSlug(value: string): string | null {
  const clean = value.trim()
  if (clean.length < 3 || clean.length > 80) {
    return 'El enlace debe tener entre 3 y 80 caracteres.'
  }
  if (!SLUG_REGEX.test(clean)) {
    return 'Usa solo minúsculas, números y guiones (sin empezar ni terminar en guión).'
  }
  return null
}

export interface LandingValidationSummary {
  errors: string[]
  tabsWithErrors: Set<string>
}

export function validateLandingDraft(draft: LandingContent): LandingValidationSummary {
  const errors: string[] = []
  const tabsWithErrors = new Set<string>()

  const add = (tab: string, msg: string | null) => {
    if (!msg) return
    errors.push(msg)
    tabsWithErrors.add(tab)
  }

  // Contacto
  add('contact', validateWhatsApp(draft.contact.whatsappNumber))
  add('contact', validatePhone(draft.contact.phone))
  add('contact', validateEmail(draft.contact.email))
  add('contact', validateHttpsUrl(draft.contact.instagramUrl, 'Instagram', 'instagram.com'))
  add('contact', validateHttpsUrl(draft.contact.facebookUrl, 'Facebook', 'facebook.com'))
  add('contact', validateHttpsUrl(draft.contact.tiktokUrl, 'TikTok', 'tiktok.com'))

  // Ubicación
  add('location', validateMapEmbed(draft.location.mapEmbedUrl))
  add('location', validateGoogleMapsLink(draft.location.googleMapsUrl))

  // Horarios
  for (const h of draft.hours) {
    if (!h.closed && h.open && h.close && h.open >= h.close) {
      add('hours', `En ${h.day}, la hora de cierre (${h.close}) debe ser mayor que la de apertura (${h.open}).`)
    }
  }

  // Certificaciones
  for (const c of draft.certifications) {
    const err = validateYear(c.year)
    if (err) add('trust', `Certificación "${c.title || 'sin título'}": ${err}`)
  }

  return { errors, tabsWithErrors }
}
