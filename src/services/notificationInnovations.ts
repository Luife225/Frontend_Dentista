/**
 * CORONYX Dental — Motor Integral de Notificaciones, WhatsApp y Google Calendar
 * Innovación Zero-Cost ($0.00 USD) basada en Web Standards, RFC 5545 y Deep Links.
 */

// ── 1. UTILITARIOS DE TELÉFONO Y WHATSAPP ─────────────────────────────────────

export function formatPeruvianPhone(phone?: string | null): string {
  if (!phone) return ''
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 9) return `51${digits}`
  if (digits.length === 11 && digits.startsWith('51')) return digits
  return digits.length > 0 ? digits : '51987654321'
}

export function getClinicWhatsAppNumber(): string {
  return localStorage.getItem('coronyx_wpp_clinic_phone') || '51987654321'
}

export function setClinicWhatsAppNumber(phone: string): void {
  localStorage.setItem('coronyx_wpp_clinic_phone', formatPeruvianPhone(phone))
}

// ── 2. RECORDATORIO DE CITA POR WHATSAPP ──────────────────────────────────────

export interface CitaNotificationData {
  pacienteNombre: string
  pacienteTelefono?: string | null
  doctorNombre: string
  fecha: string
  hora: string
  servicio?: string
  consultorio?: string
  modalidad?: string
  enlaceMeet?: string | null
  sedeNombre?: string
}

function readCustomClinicCfg(): { nombreNegocio: string; direccion: string; ladaPais: string } {
  try {
    const raw = localStorage.getItem('coronyx_messaging_settings_v2')
    if (raw) {
      const p = JSON.parse(raw)
      return {
        nombreNegocio: p.nombreNegocio || 'Coronyx Dental',
        direccion: p.direccion || 'Av. Los Frutales 124, La Molina (Lima)',
        ladaPais: p.ladaPais || '51',
      }
    }
  } catch {
    // ignore
  }
  return {
    nombreNegocio: 'Coronyx Dental',
    direccion: 'Av. Los Frutales 124, La Molina (Lima)',
    ladaPais: '51',
  }
}

function readCustomScenarioTemplate(scenarioId: string): string | null {
  try {
    const raw = localStorage.getItem('coronyx_smart_templates_v2')
    if (!raw) return null
    const arr = JSON.parse(raw)
    if (Array.isArray(arr)) {
      const found = arr.find((x) => x.id === scenarioId)
      if (found?.mensajeWhatsApp) return String(found.mensajeWhatsApp)
    }
  } catch {
    // ignore
  }
  return null
}

export function getWhatsAppReminderUrl(data: CitaNotificationData): string {
  const phone = formatPeruvianPhone(data.pacienteTelefono)
  const isVirtual = data.modalidad === 'VIRTUAL' || !!data.enlaceMeet
  const cfg = readCustomClinicCfg()
  const customTpl = readCustomScenarioTemplate('CITA_PROXIMA')

  if (customTpl) {
    const firstName = data.pacienteNombre.trim().split(/\s+/)[0] || data.pacienteNombre.trim()
    let compiled = customTpl
      .replace(/\{cliente\}/gi, data.pacienteNombre.trim())
      .replace(/\{paciente\}/gi, data.pacienteNombre.trim())
      .replace(/\{nombre\}/gi, firstName)
      .replace(/\{servicio\}/gi, data.servicio || 'Consulta Odontológica')
      .replace(/\{doctor\}/gi, data.doctorNombre)
      .replace(/\{fecha\}/gi, data.fecha)
      .replace(/\{hora\}/gi, data.hora)
      .replace(/\{negocio\}/gi, data.sedeNombre || cfg.nombreNegocio)
      .replace(/\{clinica\}/gi, data.sedeNombre || cfg.nombreNegocio)
      .replace(/\{direccion\}/gi, cfg.direccion)

    if (isVirtual && data.enlaceMeet && !compiled.includes(data.enlaceMeet)) {
      compiled += `\n\n🔗 *Enlace Teleconsulta:* ${data.enlaceMeet}`
    }
    return `https://wa.me/${phone}?text=${encodeURIComponent(compiled)}`
  }

  let mensaje = `Hola *${data.pacienteNombre.trim()}*, te saludamos de *${data.sedeNombre || cfg.nombreNegocio}* 🦷.\n\n`
  mensaje += `Te recordamos tu cita odontológica programada:\n`
  mensaje += `📅 *Fecha:* ${data.fecha}\n`
  mensaje += `⏰ *Hora:* ${data.hora}\n`
  mensaje += `👨‍⚕️ *Especialista:* ${data.doctorNombre}\n`

  if (isVirtual && data.enlaceMeet) {
    mensaje += `💻 *Modalidad:* Teleodontología (Virtual)\n`
    mensaje += `🔗 *Enlace de acceso Google Meet:* ${data.enlaceMeet}\n`
  } else {
    mensaje += `📍 *Lugar:* ${data.sedeNombre || cfg.nombreNegocio}`
    if (data.consultorio) mensaje += ` — ${data.consultorio}`
    mensaje += `\n📍 *Ubicación:* ${cfg.direccion}\n`
  }

  mensaje += `\n_Por favor responde con *CONFIRMO* para asegurar tu turno._\n`
  mensaje += `¡Te esperamos para cuidar tu sonrisa!`

  return `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}`
}

// ── 3. SALUDO DE CUMPLEAÑOS Y FIDELIZACIÓN CLÍNICA ────────────────────────────

export interface CumpleaneroData {
  id?: string | number
  nombres: string
  apellidos: string
  telefono?: string | null
  numeroDocumento?: string | null
  fechaNacimiento?: string | null
  edad?: number
}

export function generateBirthdayCouponCode(dni?: string | null): string {
  const cleanDni = (dni || 'CORONYX').replace(/\D/g, '')
  return `CORONYX-BDAY-2026-${cleanDni.slice(-4) || 'PROMO'}`
}

export function getWhatsAppBirthdayUrl(patient: CumpleaneroData, sedeNombre?: string): string {
  const phone = formatPeruvianPhone(patient.telefono)
  const coupon = generateBirthdayCouponCode(patient.numeroDocumento)

  let mensaje = `¡Feliz Cumpleaños, *${patient.nombres.trim()}*! 🎉🎂🦷\n\n`
  mensaje += `De parte de todo el equipo de *${sedeNombre || 'Coronyx Dental'}*, queremos desearte un día extraordinario lleno de sonrisas.\n\n`
  mensaje += `🎁 *Tu Regalo Especial de Cumpleaños:*\n`
  mensaje += `Tienes un *20% de descuento en tu próxima profilaxis con ultrasonido o blanqueamiento dental* durante todo este mes.\n\n`
  mensaje += `🏷️ *Cupón promocional:* \`${coupon}\`\n`
  mensaje += `(Válido presentando tu DNI en recepción).\n\n`
  mensaje += `Agenda tu turno respondiendo a este mensaje o visítanos en nuestra sede. ¡Felicidades! 🌟`

  return `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}`
}

// ── 4. CUIDADOS POST-OPERATORIOS ASISTENCIALES ─────────────────────────────────

export function getWhatsAppPostOpUrl(
  pacienteNombre: string,
  pacienteTelefono?: string | null,
  doctorNombre?: string,
  indicacionesPersonalizadas?: string
): string {
  const phone = formatPeruvianPhone(pacienteTelefono)

  let mensaje = `Estimado(a) *${pacienteNombre.trim()}*, esperamos que te sientas muy bien tras tu atención clínica de hoy en *Coronyx Dental* 🦷.\n\n`
  if (doctorNombre) {
    mensaje += `Atendido por: *${doctorNombre}*\n\n`
  }
  mensaje += `📌 *Recomendaciones y Cuidados Post-Tratamiento (Próximas 24 horas):*\n`
  mensaje += `1. 🚫 Evita consumir alimentos y bebidas muy calientes.\n`
  mensaje += `2. 🧊 Aplica compresas frías en la zona externa si notas leve inflamación.\n`
  mensaje += `3. 🥩 Mantén una dieta blanda y mastica por el lado contrario intervenido.\n`
  mensaje += `4. 🚫 No realices enjuagues bucales vigorosos ni esfuerzos físicos intensos.\n`
  mensaje += `5. 💊 Toma la medicación prescrita en los horarios indicados en tu receta médica.\n\n`

  if (indicacionesPersonalizadas && indicacionesPersonalizadas.trim()) {
    mensaje += `📝 *Indicaciones específicas de tu doctor:*\n_${indicacionesPersonalizadas.trim()}_\n\n`
  }

  mensaje += `📞 Ante cualquier molestia persistente o emergencia, comunícate inmediatamente a este número.\n`
  mensaje += `¡Tu pronta recuperación es nuestra prioridad!`

  return `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}`
}

// ── 5. NOTIFICACIÓN DE RADIOGRAFÍA / IA DISPONIBLE ────────────────────────────

export function getWhatsAppMlReadyUrl(
  pacienteNombre: string,
  pacienteTelefono?: string | null,
  portalUrl?: string
): string {
  const phone = formatPeruvianPhone(pacienteTelefono)
  const url = portalUrl || 'https://frontenddentista-production.up.railway.app/app/patient-portal'

  let mensaje = `Hola *${pacienteNombre.trim()}*, tus resultados radiográficos y el análisis asistido por Inteligencia Artificial (YOLOv8n) ya han sido procesados y aprobados por tu odontólogo en *Coronyx Dental* 🦷.\n\n`
  mensaje += `📲 Puedes visualizar tu expediente, radiografía e informe clínico ingresando a tu portal:\n`
  mensaje += `${url}\n\n`
  mensaje += `Si tienes dudas sobre tus hallazgos, puedes consultar directamente en tu próxima cita.`

  return `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}`
}

// ── 6. MOTOR GOOGLE CALENDAR & .ICS (RFC 5545) ────────────────────────────────

export interface CalendarEventData {
  title: string
  start: Date | string
  end: Date | string
  details?: string
  location?: string
  meetUrl?: string | null
}

function toIso8601Utc(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
}

export function getGoogleCalendarUrl(event: CalendarEventData): string {
  const startStr = toIso8601Utc(event.start)
  const endStr = toIso8601Utc(event.end)
  let details = event.details || 'Cita de atención odontológica en Coronyx Dental.'
  if (event.meetUrl) {
    details += `\n\nVideollamada Google Meet: ${event.meetUrl}`
  }

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${startStr}/${endStr}`,
    details: details,
    location: event.location || 'Centro Odontológico Especializado Coronyx, Av. Los Frutales 124, Lima',
  })

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function downloadIcsFile(event: CalendarEventData): void {
  const startStr = toIso8601Utc(event.start)
  const endStr = toIso8601Utc(event.end)
  const nowStr = toIso8601Utc(new Date())
  const uid = `coronyx-${Date.now()}@coronyx.pe`

  let description = (event.details || 'Cita en Coronyx Dental').replace(/\n/g, '\\n')
  if (event.meetUrl) {
    description += `\\nEnlace Meet: ${event.meetUrl}`
  }

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Coronyx Dental SaaS//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowStr}`,
    `DTSTART:${startStr}`,
    `DTEND:${endStr}`,
    `SUMMARY:${event.title.replace(/\n/g, ' ')}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${(event.location || 'Coronyx Dental, Av. Los Frutales 124').replace(/\n/g, ' ')}`,
    'STATUS:CONFIRMED',
    // Alarma 1: 24 horas antes
    'BEGIN:VALARM',
    'TRIGGER:-PT24H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Recordatorio de Cita Odontológica Coronyx (Mañana)',
    'END:VALARM',
    // Alarma 2: 2 horas antes
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Recordatorio: Tu Cita Odontológica inicia en 2 horas',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' })
  const link = document.createElement('a')
  link.href = window.URL.createObjectURL(blob)
  link.setAttribute('download', `Cita_Coronyx_${event.title.replace(/\s+/g, '_').slice(0, 20)}.ics`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

// ── 7. DETECTOR DE CUMPLEAÑEROS HEURÍSTICO ─────────────────────────────────────

export function filterBirthdayPatients(patients: any[]): CumpleaneroData[] {
  if (!Array.isArray(patients)) return []
  const today = new Date()
  const currentMonth = today.getMonth() + 1
  const currentDay = today.getDate()

  return patients
    .filter((p) => {
      if (!p.fechaNacimiento) return false
      // fechaNacimiento format: "YYYY-MM-DD" or ISO
      const parts = p.fechaNacimiento.split('T')[0].split('-')
      if (parts.length < 3) return false
      const month = parseInt(parts[1], 10)
      const day = parseInt(parts[2], 10)
      return month === currentMonth && day === currentDay
    })
    .map((p) => {
      let edad: number | undefined
      if (p.fechaNacimiento) {
        const birth = new Date(p.fechaNacimiento)
        edad = today.getFullYear() - birth.getFullYear()
      }
      return {
        id: p.id,
        nombres: p.nombres,
        apellidos: p.apellidos,
        telefono: p.telefono,
        numeroDocumento: p.numeroDocumento,
        fechaNacimiento: p.fechaNacimiento,
        edad,
      }
    })
}

// ── 8. SEMÁFORO CLÍNICO DE SEGURIDAD DEL PACIENTE (FARMACOVIGILANCIA) ─────────

const CRITICAL_ALLERGY_KEYWORDS = [
  'penicilina',
  'amoxicilina',
  'ampicilina',
  'betalactamico',
  'betalactámico',
  'cefalosporina',
  'latex',
  'látex',
  'anestesia',
  'lidocaina',
  'lidocaína',
  'mepivacaina',
  'mepivacaína',
  'aines',
  'ibuprofeno',
  'aspirina',
  'ketorolaco',
  'naproxeno',
]

export interface AllergyEvaluation {
  hasCriticalAllergy: boolean
  matchedKeywords: string[]
  rawAllergies: string
  warningTitle: string
  warningAdvice: string
}

export function evaluateClinicalAllergyAlert(alergias?: string | null): AllergyEvaluation {
  if (!alergias || !alergias.trim()) {
    return {
      hasCriticalAllergy: false,
      matchedKeywords: [],
      rawAllergies: '',
      warningTitle: '',
      warningAdvice: '',
    }
  }

  const lower = alergias.toLowerCase()
  const matched = CRITICAL_ALLERGY_KEYWORDS.filter((kw) => lower.includes(kw))

  if (matched.length > 0) {
    return {
      hasCriticalAllergy: true,
      matchedKeywords: matched,
      rawAllergies: alergias,
      warningTitle: `⚠️ ALERTA MÉDICA DE SEGURIDAD: Paciente alérgico a ${matched.map((m) => m.toUpperCase()).join(', ')}`,
      warningAdvice: `Contraindicación farmacológica detectada. Verifique minuciosamente la receta médica y los insumos clínicos antes de administrar medicamentos o anestésicos.`,
    }
  }

  return {
    hasCriticalAllergy: false,
    matchedKeywords: [],
    rawAllergies: alergias,
    warningTitle: 'Alergias registradas',
    warningAdvice: alergias,
  }
}

// ── 9. ALERTAS DE ESCRITORIO (WEB NOTIFICATIONS API) ──────────────────────────

export async function requestDesktopNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission !== 'denied') {
    const res = await Notification.requestPermission()
    return res === 'granted'
  }
  return false
}

export function sendDesktopNotification(title: string, options?: NotificationOptions): void {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        ...options,
      })
    } catch (e) {
      console.warn('Error al disparar notificación nativa:', e)
    }
  }
}

