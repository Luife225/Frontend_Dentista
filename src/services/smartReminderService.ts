import { apiClient } from './apiClient'
import { fetchPatientsFromApi, type BackendPatientDto } from './patientService'
import { getAppointments } from './appointmentService'
import { listCharges, type CashCharge } from './businessService'
import type { Appointment } from '../types/appointment'
import { getClinicProfile } from './clinicService'
import { formatPeruvianPhone, getClinicWhatsAppNumber, setClinicWhatsAppNumber } from './notificationInnovations'

// ── Tipos de Escenarios del Rubro Odontológico ────────────────────────────────

export type ReminderScenarioId =
  | 'CITA_PROXIMA'
  | 'PAGO_PENDIENTE'
  | 'CUMPLEANOS'
  | 'CLIENTE_FIEL'
  | 'RECALL_PREVENTIVO'
  | 'POST_OPERATORIO'
  | 'PRESUPUESTO_TRATAMIENTO'
  | 'REPROGRAMACION_INASISTENCIA'

export interface ReminderVariableToken {
  token: string
  label: string
  example: string
  category: 'paciente' | 'cita' | 'finanzas' | 'clinica'
}

export interface ScenarioTemplateConfig {
  id: ReminderScenarioId
  nombre: string
  subtitulo: string
  icono: string
  accentBg: string
  accentText: string
  accentBorder: string
  badgeGradient: string
  autoActivo: boolean
  timingLabel: string
  asuntoCorreo: string
  mensajeWhatsApp: string
}

export interface ClinicMessagingSettings {
  nombreNegocio: string
  telefono: string
  correo: string
  direccion: string
  simboloMoneda: string
  ladaPais: string
  horarioEnvioAutomatico: string
  canalPreferido: 'WHATSAPP' | 'EMAIL' | 'AMBOS'
}

export interface PatientCrmItem {
  pacienteId: string
  usuarioId?: string | null
  nombres: string
  apellidos: string
  nombreCompleto: string
  tipoDocumento?: string
  numeroDocumento?: string
  telefono?: string | null
  correo?: string | null
  fechaNacimiento?: string | null
  ciudad?: string | null
  seguro?: string | null
  estado?: string

  totalCitas: number
  citasCompletadas: number
  ultimaVisitaFecha?: string | null
  ultimaVisitaMotivo?: string | null
  ultimaVisitaDoctor?: string | null

  proximaCitaId?: string | null
  proximaCitaInicio?: string | null
  proximaCitaFin?: string | null
  proximaCitaMotivo?: string | null
  proximaCitaDoctor?: string | null
  proximaCitaConsultorio?: string | null
  proximaCitaModalidad?: string | null
  proximaCitaMeetUrl?: string | null
  proximaCitaEstado?: string | null

  saldoPendiente: number
  cargosPendientesCount: number
  conceptoPendiente?: string | null

  esCumpleanosHoy: boolean
  diasParaCumpleanos?: number | null
  edadCumplir?: number | null
  esClienteFiel: boolean
  nivelFidelidad: 'NUEVO' | 'REGULAR' | 'FIEL' | 'VIP'
  requiereRecallPreventivo: boolean
  escenarioRecomendado: ReminderScenarioId
  etiquetasInteligentes: string[]
}

export interface ReminderSweepReport {
  ejecutadoEn: string
  modoEjecucion: string
  pacientesAnalizados: number
  citasProximasNotificadas: number
  cumpleanosNotificados: number
  pagosPendientesNotificados: number
  clientesFielesDetectados: number
  recallPreventivoDetectados: number
  totalNotificacionesEmitidas: number
  correosExternosEnviados: number
  detalleEventos: string[]
}

// ── Tokens Dinámicos ("Toca para insertar") ───────────────────────────────────

export const REMINDER_VARIABLES: ReminderVariableToken[] = [
  { token: '{cliente}', label: 'Nombre completo', example: 'Ana Sofía Torres', category: 'paciente' },
  { token: '{nombre}', label: 'Primer nombre', example: 'Ana Sofía', category: 'paciente' },
  { token: '{servicio}', label: 'Servicio / Tratamiento', example: 'Limpieza Ultrasónica', category: 'cita' },
  { token: '{fecha}', label: 'Fecha de cita', example: '14 nov 2026', category: 'cita' },
  { token: '{hora}', label: 'Hora exacta', example: '10:30 a. m.', category: 'cita' },
  { token: '{doctor}', label: 'Odontólogo', example: 'Dr(a). Andrés Herrera', category: 'cita' },
  { token: '{negocio}', label: 'Nombre de clínica', example: 'Coronyx Dental', category: 'clinica' },
  { token: '{direccion}', label: 'Dirección sede', example: 'Av. Los Frutales 124, La Molina', category: 'clinica' },
  { token: '{monto}', label: 'Saldo / Monto', example: 'S/ 150.00', category: 'finanzas' },
  { token: '{cupon}', label: 'Cupón beneficio', example: 'CORONYX-VIP-2026', category: 'finanzas' },
  { token: '{visitas}', label: 'N° de visitas', example: '4', category: 'paciente' },
]

// ── Plantillas Oficiales por Defecto para Todos los Escenarios del Rubro ──────

export const DEFAULT_SCENARIO_TEMPLATES: ScenarioTemplateConfig[] = [
  {
    id: 'CITA_PROXIMA',
    nombre: 'Recordatorio de Cita Próxima',
    subtitulo: 'Confirmación automática de asistencia 24h antes del turno',
    icono: '📅',
    accentBg: 'bg-indigo-50',
    accentText: 'text-indigo-700',
    accentBorder: 'border-indigo-200',
    badgeGradient: 'from-indigo-600 to-violet-600',
    autoActivo: true,
    timingLabel: 'Automático · 24h antes (08:00 AM)',
    asuntoCorreo: '📅 Recordatorio de tu cita en {negocio} — {fecha}',
    mensajeWhatsApp:
      'Hola *{cliente}* 👋, te recordamos tu cita de *{servicio}* el *{fecha}* a las *{hora}* con *{doctor}* en *{negocio}* ({direccion}). 🦷✨\n\n¿Nos confirmas tu asistencia respondiendo a este mensaje?',
  },
  {
    id: 'PAGO_PENDIENTE',
    nombre: 'Aviso de Pago / Cuota Dental',
    subtitulo: 'Recordatorio cordial de saldo en Caja o cuota de ortodoncia',
    icono: '💳',
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-700',
    accentBorder: 'border-amber-200',
    badgeGradient: 'from-amber-500 to-orange-600',
    autoActivo: true,
    timingLabel: 'Automático · Saldos activos en Caja',
    asuntoCorreo: '💳 Estado de cuenta de tu tratamiento en {negocio}',
    mensajeWhatsApp:
      'Hola *{nombre}* 👋, te saludamos cordialmente de *{negocio}*. Te escribimos para recordarte tu saldo pendiente de *{monto}* correspondiente a *{servicio}*.\n\nPuedes abonar por Yape, Plin, transferencia o en recepción durante tu visita. ¡Gracias por tu confianza! 🙌',
  },
  {
    id: 'CUMPLEANOS',
    nombre: 'Feliz Cumpleaños + Regalo',
    subtitulo: 'Saludo afectuoso en su día con beneficio exclusivo de regalo',
    icono: '🎂',
    accentBg: 'bg-pink-50',
    accentText: 'text-pink-700',
    accentBorder: 'border-pink-200',
    badgeGradient: 'from-pink-500 to-rose-500',
    autoActivo: true,
    timingLabel: 'Automático · Día del cumpleaños (09:00 AM)',
    asuntoCorreo: '🎂 ¡Feliz cumpleaños {nombre}! Tienes un regalo en {negocio}',
    mensajeWhatsApp:
      '¡Feliz cumpleaños, *{nombre}*! 🎂🎉 De parte de todo el equipo de *{negocio}* te deseamos un día maravilloso lleno de motivos para sonreír.\n\n🎁 *Regalo especial:* Tienes *20% de descuento* en profilaxis ultrasónica o blanqueamiento con tu código *{cupon}* durante todo este mes. ¡Te esperamos!',
  },
  {
    id: 'CLIENTE_FIEL',
    nombre: 'Promoción Cliente Fiel VIP',
    subtitulo: 'Recompensa de fidelización para pacientes constantes (2+ citas)',
    icono: '⭐',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-200',
    badgeGradient: 'from-emerald-500 to-teal-600',
    autoActivo: true,
    timingLabel: 'Segmento VIP · Fidelización mensual',
    asuntoCorreo: '⭐ Beneficio Preferencial VIP para ti en {negocio}',
    mensajeWhatsApp:
      'Hola *{nombre}* 🌟, ¡gracias por confiar tu salud bucal en *{negocio}* en tus *{visitas}* visitas! Por ser parte de nuestros pacientes frecuentes, activamos tu beneficio preferencial *{cupon}*: evaluación estética + fluorización de cortesía para ti o un familiar directo. 🦷💎\n\n¿Deseas reservar tu horario preferente?',
  },
  {
    id: 'RECALL_PREVENTIVO',
    nombre: 'Control Preventivo Semestral',
    subtitulo: 'Reactivación clínica para limpieza e higiene cada 6 meses',
    icono: '🦷',
    accentBg: 'bg-cyan-50',
    accentText: 'text-cyan-700',
    accentBorder: 'border-cyan-200',
    badgeGradient: 'from-cyan-500 to-sky-600',
    autoActivo: true,
    timingLabel: 'Preventivo · 60+ días sin visita',
    asuntoCorreo: '🦷 Es momento de tu chequeo preventivo en {negocio}',
    mensajeWhatsApp:
      'Hola *{nombre}* 👋, en *{negocio}* cuidamos tu sonrisa a largo plazo. Notamos que ya pasó un tiempo desde tu última atención y te recomendamos realizar tu *control preventivo y limpieza dental* para mantener encías y dientes 100% sanos. ✨\n\n¿Te ayudamos a agendar un turno esta semana?',
  },
  {
    id: 'POST_OPERATORIO',
    nombre: 'Seguimiento Post-Operatorio',
    subtitulo: 'Acompañamiento empático y cuidados tras procedimiento clínico',
    icono: '🩹',
    accentBg: 'bg-violet-50',
    accentText: 'text-violet-700',
    accentBorder: 'border-violet-200',
    badgeGradient: 'from-violet-500 to-purple-600',
    autoActivo: false,
    timingLabel: 'Asistencial · 24h post-intervención',
    asuntoCorreo: '🩹 ¿Cómo sigues hoy, {nombre}? Cuidados de {negocio}',
    mensajeWhatsApp:
      'Hola *{nombre}* 💙, te escribe el equipo de *{doctor}* en *{negocio}* para saber cómo te sientes tras tu atención de *{servicio}*.\n\nRecuerda mantener dieta blanda, evitar bebidas calientes y seguir tu receta al pie de la letra. Ante cualquier consulta estamos atentos por este medio.',
  },
  {
    id: 'PRESUPUESTO_TRATAMIENTO',
    nombre: 'Continuidad de Plan Dental',
    subtitulo: 'Seguimiento amable de tratamientos integrales o estética',
    icono: '📋',
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-700',
    accentBorder: 'border-sky-200',
    badgeGradient: 'from-sky-500 to-blue-600',
    autoActivo: false,
    timingLabel: 'Seguimiento · Planes abiertos',
    asuntoCorreo: '📋 Retoma tu plan de sonrisa en {negocio}',
    mensajeWhatsApp:
      'Hola *{nombre}* 👋, te saludamos de *{negocio}*. Queremos acompañarte a completar tu tratamiento de *{servicio}* con *{doctor}* con facilidades de pago por sesión.\n\nEscríbenos qué día te acomoda mejor para reservar tu espacio. ¡Tu sonrisa lo vale! 😁',
  },
  {
    id: 'REPROGRAMACION_INASISTENCIA',
    nombre: 'Reagendamiento Amable',
    subtitulo: 'Recuperación cordial cuando el paciente no pudo asistir',
    icono: '🤝',
    accentBg: 'bg-rose-50',
    accentText: 'text-rose-700',
    accentBorder: 'border-rose-200',
    badgeGradient: 'from-rose-500 to-pink-600',
    autoActivo: false,
    timingLabel: 'Recuperación · Cita no asistida',
    asuntoCorreo: '🤝 Reprogramemos tu atención en {negocio}',
    mensajeWhatsApp:
      'Hola *{nombre}* 👋, notamos que no pudiste acompañarnos a tu cita en *{negocio}* y esperamos que todo se encuentre muy bien.\n\nCon todo gusto podemos reprogramar tu turno sin recargo en el horario que prefieras. ¿Qué día te queda más cómodo?',
  },
]

const STORAGE_TEMPLATES_KEY = 'coronyx_smart_templates_v2'
const STORAGE_SETTINGS_KEY = 'coronyx_messaging_settings_v2'

// ── Persistencia Local + Sincronización de Ajustes y Plantillas ───────────────

export function getSavedTemplates(): ScenarioTemplateConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_TEMPLATES_KEY)
    if (!raw) return DEFAULT_SCENARIO_TEMPLATES
    const parsed = JSON.parse(raw) as ScenarioTemplateConfig[]
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SCENARIO_TEMPLATES

    const byId = new Map(parsed.map((t) => [t.id, t]))
    return DEFAULT_SCENARIO_TEMPLATES.map((def) => {
      const saved = byId.get(def.id)
      return saved ? { ...def, ...saved } : def
    })
  } catch {
    return DEFAULT_SCENARIO_TEMPLATES
  }
}

export function saveTemplates(templates: ScenarioTemplateConfig[]): void {
  localStorage.setItem(STORAGE_TEMPLATES_KEY, JSON.stringify(templates))
  window.dispatchEvent(new Event('coronyx:templates-updated'))

  // Sincronizar también en segundo plano con el motor autónomo 24/7 de Spring Boot
  const plantillasMensaje: Record<string, string> = {}
  const plantillasAsunto: Record<string, string> = {}
  templates.forEach((t) => {
    plantillasMensaje[t.id] = t.mensajeWhatsApp
    plantillasAsunto[t.id] = t.asuntoCorreo
  })
  const settings = getMessagingSettings()
  void apiClient('/reminders/automation-config', {
    method: 'PUT',
    body: JSON.stringify({
      pilotoAutomaticoActivo: true,
      autoConfirmarNuevaCita: true,
      autoRecordatorio24h: templates.find((t) => t.id === 'CITA_PROXIMA')?.autoActivo ?? true,
      autoRecordatorio2h: true,
      autoFelizCumpleanos: templates.find((t) => t.id === 'CUMPLEANOS')?.autoActivo ?? true,
      autoPagosPendientes: templates.find((t) => t.id === 'PAGO_PENDIENTE')?.autoActivo ?? true,
      autoClienteFielVip: templates.find((t) => t.id === 'CLIENTE_FIEL')?.autoActivo ?? true,
      autoRecallPreventivo: templates.find((t) => t.id === 'RECALL_PREVENTIVO')?.autoActivo ?? false,
      nombreNegocio: settings.nombreNegocio,
      direccion: settings.direccion,
      simboloMoneda: settings.simboloMoneda,
      ladaPais: settings.ladaPais,
      emailAutomaticoActivo: true,
      whatsappAutomaticoActivo: true,
      plantillasMensaje,
      plantillasAsunto,
    }),
  }).catch(() => {})
}

export function resetTemplateToDefault(id: ReminderScenarioId): ScenarioTemplateConfig[] {
  const def = DEFAULT_SCENARIO_TEMPLATES.find((d) => d.id === id)
  if (!def) return getSavedTemplates()
  const updated = getSavedTemplates().map((t) => (t.id === id ? { ...def } : t))
  saveTemplates(updated)
  return updated
}

export function getMessagingSettings(): ClinicMessagingSettings {
  const defaults: ClinicMessagingSettings = {
    nombreNegocio: 'Clínica Dental Coronyx',
    telefono: getClinicWhatsAppNumber().replace(/^51/, '') || '987654321',
    correo: 'contacto@coronyx.pe',
    direccion: 'Av. Los Frutales 124, La Molina, Lima',
    simboloMoneda: 'S/',
    ladaPais: '51',
    horarioEnvioAutomatico: '08:00',
    canalPreferido: 'AMBOS',
  }
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY)
    if (!raw) return defaults
    return { ...defaults, ...JSON.parse(raw) }
  } catch {
    return defaults
  }
}

export function saveMessagingSettings(settings: ClinicMessagingSettings): void {
  localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings))
  const cleanDigits = settings.telefono.replace(/\D/g, '')
  const lada = settings.ladaPais.replace(/\D/g, '') || '51'
  if (cleanDigits) {
    setClinicWhatsAppNumber(cleanDigits.startsWith(lada) ? cleanDigits : `${lada}${cleanDigits}`)
  }
  window.dispatchEvent(new Event('coronyx:settings-updated'))
}

// ── Renderizador Inteligente de Variables Dinámicas ───────────────────────────

function fmtShortDate(iso?: string | null): string {
  if (!iso) return 'próxima fecha disponible'
  try {
    const d = new Date(iso)
    return new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d)
  } catch {
    return iso
  }
}

function fmtShortTime(iso?: string | null): string {
  if (!iso) return 'horario acordado'
  try {
    const d = new Date(iso)
    return new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d)
  } catch {
    return ''
  }
}

export function compileReminderTemplate(
  templateText: string,
  patient: Partial<PatientCrmItem>,
  settings?: ClinicMessagingSettings,
): string {
  const cfg = settings || getMessagingSettings()
  const fullName =
    patient.nombreCompleto?.trim() ||
    `${patient.nombres || ''} ${patient.apellidos || ''}`.trim() ||
    'Estimado(a) paciente'
  const firstName =
    patient.nombres?.trim().split(/\s+/)[0] ||
    fullName.split(/\s+/)[0] ||
    'Paciente'

  const servicio =
    patient.proximaCitaMotivo ||
    patient.conceptoPendiente ||
    patient.ultimaVisitaMotivo ||
    'Odontología Integral'

  const doctor =
    patient.proximaCitaDoctor ||
    patient.ultimaVisitaDoctor ||
    'Especialista Coronyx'

  const fecha = fmtShortDate(patient.proximaCitaInicio)
  const hora = fmtShortTime(patient.proximaCitaInicio)
  const saldoNum = Number(patient.saldoPendiente || 0)
  const monto = `${cfg.simboloMoneda || 'S/'} ${ (saldoNum > 0 ? saldoNum : 120).toFixed(2) }`
  const dniSuffix = (patient.numeroDocumento || '2026').replace(/\D/g, '').slice(-4) || '2026'
  const cupon = `CORONYX-${dniSuffix}`
  const visitas = String(Math.max(patient.totalCitas || 1, 1))

  return templateText
    .replace(/\{cliente\}/gi, fullName)
    .replace(/\{paciente\}/gi, fullName)
    .replace(/\{nombre\}/gi, firstName)
    .replace(/\{nombre_corto\}/gi, firstName)
    .replace(/\{servicio\}/gi, servicio)
    .replace(/\{doctor\}/gi, doctor)
    .replace(/\{fecha\}/gi, fecha)
    .replace(/\{hora\}/gi, hora)
    .replace(/\{negocio\}/gi, cfg.nombreNegocio || 'Coronyx Dental')
    .replace(/\{clinica\}/gi, cfg.nombreNegocio || 'Coronyx Dental')
    .replace(/\{direccion\}/gi, cfg.direccion || 'Av. Los Frutales 124, Lima')
    .replace(/\{monto\}/gi, monto)
    .replace(/\{cupon\}/gi, cupon)
    .replace(/\{visitas\}/gi, visitas)
    .replace(/\{citas_totales\}/gi, visitas)
}

export function buildDirectWhatsAppLink(phone: string | null | undefined, message: string, lada = '51'): string {
  const digits = (phone || '').replace(/\D/g, '')
  const cleanLada = lada.replace(/\D/g, '') || '51'
  let normalized = digits
  if (digits.length === 9 && cleanLada === '51') {
    normalized = `51${digits}`
  } else if (digits.length > 0 && !digits.startsWith(cleanLada) && digits.length <= 10) {
    normalized = `${cleanLada}${digits}`
  } else if (!normalized) {
    normalized = formatPeruvianPhone(phone)
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
}

export function buildDirectMailtoLink(email: string | null | undefined, subject: string, body: string): string {
  const cleanEmail = (email || '').trim()
  return `mailto:${cleanEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

// ── Servicios API Conectados a Backend Real + Fallback Resiliente ─────────────

export async function fetchCrmDirectory(): Promise<PatientCrmItem[]> {
  try {
    const data = await apiClient<PatientCrmItem[]>('/reminders/crm-directory')
    if (Array.isArray(data)) {
      return data.map((d) => ({
        ...d,
        saldoPendiente: Number(d.saldoPendiente || 0),
        totalCitas: Number(d.totalCitas || 0),
        citasCompletadas: Number(d.citasCompletadas || 0),
        etiquetasInteligentes: Array.isArray(d.etiquetasInteligentes) ? d.etiquetasInteligentes : [],
      }))
    }
  } catch {
    // Fallback resiliente usando endpoints base reales si el backend aún no reinició con /reminders
  }

  const now = new Date()
  const pastRange = new Date(now.getTime() - 180 * 24 * 3600 * 1000).toISOString()
  const futureRange = new Date(now.getTime() + 180 * 24 * 3600 * 1000).toISOString()

  const [patients, appts, charges] = await Promise.all([
    fetchPatientsFromApi(),
    getAppointments(pastRange, futureRange).catch((): Appointment[] => []),
    listCharges().catch((): CashCharge[] => []),
  ])

  const todayMonth = now.getMonth() + 1
  const todayDay = now.getDate()

  return patients
    .filter((p: BackendPatientDto) => p.estado !== 'ARCHIVADO')
    .map((p: BackendPatientDto) => {
      const pAppts = appts.filter(
        (a) => String(a.pacienteId) === String(p.id) && a.estado !== 'CANCELADA',
      )
      const pastAppts = pAppts
        .filter((a) => new Date(a.inicioEn) < now || a.estado === 'FINALIZADA')
        .sort((a, b) => new Date(b.inicioEn).getTime() - new Date(a.inicioEn).getTime())
      const nextAppts = pAppts
        .filter((a) => new Date(a.inicioEn) >= now && a.estado !== 'FINALIZADA')
        .sort((a, b) => new Date(a.inicioEn).getTime() - new Date(b.inicioEn).getTime())

      const pCharges = charges.filter(
        (c) => String(c.pacienteId) === String(p.id) && c.estado !== 'ANULADO',
      )
      const saldoPendiente = pCharges.reduce((acc, c) => acc + Math.max(Number(c.saldo || 0), 0), 0)
      const pendingCharges = pCharges.filter((c) => Number(c.saldo || 0) > 0.01)

      let esCumpleanosHoy = false
      let diasParaCumpleanos: number | null = null
      if (p.fechaNacimiento) {
        const parts = p.fechaNacimiento.split('T')[0].split('-')
        if (parts.length >= 3) {
          const m = parseInt(parts[1], 10)
          const d = parseInt(parts[2], 10)
          esCumpleanosHoy = m === todayMonth && d === todayDay
          const nextBday = new Date(now.getFullYear(), m - 1, d)
          if (nextBday < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
            nextBday.setFullYear(now.getFullYear() + 1)
          }
          diasParaCumpleanos = Math.round(
            (nextBday.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
              86400000,
          )
        }
      }

      const totalCitas = pAppts.length
      const esClienteFiel = totalCitas >= 2
      const nivelFidelidad: PatientCrmItem['nivelFidelidad'] =
        totalCitas >= 4 ? 'VIP' : totalCitas >= 2 ? 'FIEL' : totalCitas === 1 ? 'REGULAR' : 'NUEVO'

      const tags: string[] = []
      if (nivelFidelidad === 'VIP') tags.push('Paciente VIP')
      else if (nivelFidelidad === 'FIEL') tags.push('Paciente frecuente')
      else if (nivelFidelidad === 'NUEVO') tags.push('Nuevo ingreso')
      if (esCumpleanosHoy) tags.push('Cumpleaños hoy')
      if (saldoPendiente > 0) tags.push('Saldo pendiente')

      const lastVisit = pastAppts[0]
      const nextVisit = nextAppts[0]
      const requiereRecallPreventivo =
        !nextVisit &&
        !!lastVisit &&
        (now.getTime() - new Date(lastVisit.inicioEn).getTime()) / 86400000 >= 60
      if (requiereRecallPreventivo) tags.push('Control preventivo')

      let escenarioRecomendado: ReminderScenarioId = 'CITA_PROXIMA'
      if (esCumpleanosHoy) escenarioRecomendado = 'CUMPLEANOS'
      else if (nextVisit) escenarioRecomendado = 'CITA_PROXIMA'
      else if (saldoPendiente > 0) escenarioRecomendado = 'PAGO_PENDIENTE'
      else if (requiereRecallPreventivo) escenarioRecomendado = 'RECALL_PREVENTIVO'
      else if (esClienteFiel) escenarioRecomendado = 'CLIENTE_FIEL'

      return {
        pacienteId: String(p.id),
        usuarioId: p.usuarioId || null,
        nombres: p.nombres,
        apellidos: p.apellidos,
        nombreCompleto: `${p.nombres} ${p.apellidos || ''}`.trim(),
        tipoDocumento: p.tipoDocumento,
        numeroDocumento: p.numeroDocumento,
        telefono: p.telefono || null,
        correo: p.correo || null,
        fechaNacimiento: p.fechaNacimiento || null,
        ciudad: p.ciudad || null,
        seguro: p.seguro || null,
        estado: p.estado,
        totalCitas,
        citasCompletadas: pastAppts.length,
        ultimaVisitaFecha: lastVisit?.inicioEn || null,
        ultimaVisitaMotivo: lastVisit?.motivo || null,
        ultimaVisitaDoctor: lastVisit?.odontologoNombreCompleto ? `Dr(a). ${lastVisit.odontologoNombreCompleto}` : null,
        proximaCitaId: nextVisit?.id || null,
        proximaCitaInicio: nextVisit?.inicioEn || null,
        proximaCitaFin: nextVisit?.finEn || null,
        proximaCitaMotivo: nextVisit?.motivo || null,
        proximaCitaDoctor: nextVisit?.odontologoNombreCompleto ? `Dr(a). ${nextVisit.odontologoNombreCompleto}` : null,
        proximaCitaConsultorio: nextVisit?.consultorio || null,
        proximaCitaModalidad: nextVisit?.modalidad || null,
        proximaCitaMeetUrl: nextVisit?.enlaceTeleconsulta || null,
        proximaCitaEstado: nextVisit?.estado || null,
        saldoPendiente,
        cargosPendientesCount: pendingCharges.length,
        conceptoPendiente: pendingCharges[0]?.concepto || null,
        esCumpleanosHoy,
        diasParaCumpleanos,
        edadCumplir: null,
        esClienteFiel,
        nivelFidelidad,
        requiereRecallPreventivo,
        escenarioRecomendado,
        etiquetasInteligentes: tags,
      }
    })
}

export async function syncSettingsWithClinicBackend(): Promise<ClinicMessagingSettings> {
  const local = getMessagingSettings()
  try {
    const clinic = await getClinicProfile()
    const merged: ClinicMessagingSettings = {
      ...local,
      nombreNegocio: clinic.nombre || local.nombreNegocio,
      telefono: clinic.telefono ? clinic.telefono.replace(/^(\+?51)/, '').trim() : local.telefono,
      correo: clinic.correo || local.correo,
      direccion: clinic.direccion || local.direccion,
    }
    saveMessagingSettings(merged)
    return merged
  } catch {
    return local
  }
}

export interface DispatchReminderPayload {
  pacienteId: string
  escenario: ReminderScenarioId
  canal: 'WHATSAPP' | 'EMAIL' | 'AMBOS' | 'IN_APP'
  asunto: string
  mensaje: string
  correoDestino?: string | null
  telefonoDestino?: string | null
}

export interface DispatchReminderResult {
  ok: boolean
  persistedInPortal: boolean
  emailSentServerSide: boolean
  whatsappSentServerSide: boolean
  whatsappUrl: string
  mailtoUrl: string
}

export async function dispatchSmartReminder(payload: DispatchReminderPayload): Promise<DispatchReminderResult> {
  const settings = getMessagingSettings()
  const fallbackWpp = buildDirectWhatsAppLink(payload.telefonoDestino, payload.mensaje, settings.ladaPais)
  const fallbackMail = buildDirectMailtoLink(payload.correoDestino, payload.asunto, payload.mensaje)

  try {
    const res = await apiClient<any>('/reminders/dispatch', {
      method: 'POST',
      body: JSON.stringify({
        pacienteId: Number(payload.pacienteId),
        escenario: payload.escenario,
        canal: payload.canal,
        asunto: payload.asunto,
        mensaje: payload.mensaje,
        correoDestino: payload.correoDestino,
        telefonoDestino: payload.telefonoDestino,
      }),
    })
    return {
      ok: Boolean(res?.ok ?? true),
      persistedInPortal: Boolean(res?.persistedInPortal),
      emailSentServerSide: Boolean(res?.emailSentServerSide),
      whatsappSentServerSide: Boolean(res?.whatsappSentServerSide),
      whatsappUrl: res?.whatsappUrl || fallbackWpp,
      mailtoUrl: res?.mailtoUrl || fallbackMail,
    }
  } catch {
    return {
      ok: true,
      persistedInPortal: false,
      emailSentServerSide: false,
      whatsappSentServerSide: false,
      whatsappUrl: fallbackWpp,
      mailtoUrl: fallbackMail,
    }
  }
}

export async function triggerAutomatedSweep(): Promise<ReminderSweepReport> {
  try {
    return await apiClient<ReminderSweepReport>('/reminders/run-sweep', {
      method: 'POST',
    })
  } catch {
    const dir = await fetchCrmDirectory()
    const now = new Date()
    const in48h = new Date(now.getTime() + 48 * 3600 * 1000)
    const citas = dir.filter(
      (d) => d.proximaCitaInicio && new Date(d.proximaCitaInicio) >= now && new Date(d.proximaCitaInicio) <= in48h,
    )
    const cumples = dir.filter((d) => d.esCumpleanosHoy)
    const pagos = dir.filter((d) => d.saldoPendiente > 0)
    return {
      ejecutadoEn: now.toISOString(),
      modoEjecucion: 'EVALUACION_EN_VIVO',
      pacientesAnalizados: dir.length,
      citasProximasNotificadas: citas.length,
      cumpleanosNotificados: cumples.length,
      pagosPendientesNotificados: pagos.length,
      clientesFielesDetectados: dir.filter((d) => d.esClienteFiel).length,
      recallPreventivoDetectados: dir.filter((d) => d.requiereRecallPreventivo).length,
      totalNotificacionesEmitidas: citas.length + cumples.length + pagos.length,
      correosExternosEnviados: 0,
      detalleEventos: [
        ...citas.map((c) => `Cita próxima detectada: ${c.nombreCompleto}`),
        ...cumples.map((c) => `Cumpleaños hoy: ${c.nombreCompleto}`),
        ...pagos.map((c) => `Saldo pendiente (${getMessagingSettings().simboloMoneda} ${c.saldoPendiente.toFixed(2)}): ${c.nombreCompleto}`),
      ],
    }
  }
}

// ── Piloto Automático 24/7 (Zero-Click Backend + WhatsApp QR + SMTP) ──────────

export interface AutomationConfigPayload {
  pilotoAutomaticoActivo: boolean
  autoConfirmarNuevaCita: boolean
  autoRecordatorio24h: boolean
  autoRecordatorio2h: boolean
  autoFelizCumpleanos: boolean
  autoPagosPendientes: boolean
  autoClienteFielVip: boolean
  autoRecallPreventivo: boolean
  nombreNegocio: string
  direccion: string
  simboloMoneda: string
  ladaPais: string
  emailAutomaticoActivo: boolean
  smtpHost: string
  smtpPort: number
  smtpUsername: string
  smtpAppPassword?: string
  smtpPasswordConfigurado?: boolean
  whatsappAutomaticoActivo: boolean
  whatsappGatewayUrl: string
  callMeBotApiKey?: string
  plantillasMensaje?: Record<string, string>
  plantillasAsunto?: Record<string, string>
}

export interface LiveDispatchEntry {
  id: string
  fecha: string
  tipo: string
  paciente: string
  canales: string[]
  resumen: string
}

export interface AutomationLiveStatus {
  pilotoAutomaticoActivo: boolean
  intervaloSegundos: number
  ciclosEjecutados: number
  ultimoLatidoEn?: string | null
  proximoLatidoEn?: string | null
  emailReady: boolean
  smtpConfigured: boolean
  smtpUsername?: string
  whatsappReady: boolean
  whatsappBridge: {
    serviceOnline: boolean
    connected: boolean
    state?: string
    phone?: string | null
    qrDataUrl?: string | null
    gatewayUrl?: string
  }
  recentDispatches: LiveDispatchEntry[]
}

function isLocalDevBrowser(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  )
}

export async function fetchAutomationStatus(): Promise<AutomationLiveStatus> {
  try {
    return await apiClient<AutomationLiveStatus>('/reminders/automation-status')
  } catch {
    // Solo en desarrollo local consultamos el puente 8092 directo para evitar avisos Mixed-Content/PNA en HTTPS (Railway)
    let bridge: AutomationLiveStatus['whatsappBridge'] = {
      serviceOnline: false,
      connected: false,
      phone: null,
      qrDataUrl: null,
      gatewayUrl: 'http://127.0.0.1:8092',
    }
    if (isLocalDevBrowser()) {
      try {
        const r = await fetch('http://127.0.0.1:8092/status')
        if (r.ok) {
          const j = await r.json()
          bridge = { ...bridge, ...j, serviceOnline: true }
        }
      } catch {}
    }
    return {
      pilotoAutomaticoActivo: true,
      intervaloSegundos: 45,
      ciclosEjecutados: 0,
      ultimoLatidoEn: null,
      proximoLatidoEn: null,
      emailReady: false,
      smtpConfigured: false,
      whatsappReady: Boolean(bridge.connected),
      whatsappBridge: bridge,
      recentDispatches: [],
    }
  }
}

export async function fetchAutomationConfig(): Promise<AutomationConfigPayload> {
  const local = getMessagingSettings()
  try {
    return await apiClient<AutomationConfigPayload>('/reminders/automation-config')
  } catch {
    return {
      pilotoAutomaticoActivo: true,
      autoConfirmarNuevaCita: true,
      autoRecordatorio24h: true,
      autoRecordatorio2h: true,
      autoFelizCumpleanos: true,
      autoPagosPendientes: true,
      autoClienteFielVip: true,
      autoRecallPreventivo: false,
      nombreNegocio: local.nombreNegocio,
      direccion: local.direccion,
      simboloMoneda: local.simboloMoneda,
      ladaPais: local.ladaPais,
      emailAutomaticoActivo: true,
      smtpHost: 'smtp.gmail.com',
      smtpPort: 587,
      smtpUsername: '',
      smtpAppPassword: '',
      smtpPasswordConfigurado: false,
      whatsappAutomaticoActivo: true,
      whatsappGatewayUrl: 'http://127.0.0.1:8092',
      callMeBotApiKey: '',
    }
  }
}

export async function saveAutomationPilotConfig(
  cfg: AutomationConfigPayload,
): Promise<AutomationConfigPayload> {
  const templates = getSavedTemplates()
  const plantillasMensaje: Record<string, string> = {}
  const plantillasAsunto: Record<string, string> = {}
  templates.forEach((t) => {
    plantillasMensaje[t.id] = t.mensajeWhatsApp
    plantillasAsunto[t.id] = t.asuntoCorreo
  })
  return apiClient<AutomationConfigPayload>('/reminders/automation-config', {
    method: 'PUT',
    body: JSON.stringify({
      ...cfg,
      plantillasMensaje,
      plantillasAsunto,
    }),
  })
}

export async function runZeroClickTestSend(payload: {
  nombre: string
  telefono: string
  correo: string
}): Promise<{
  emailSent: boolean
  emailError?: string | null
  whatsappSent: boolean
  whatsappError?: string | null
}> {
  try {
    return await apiClient('/reminders/test-auto-send', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  } catch {
    // Fallback directo al microservicio WhatsApp local únicamente en localhost
    if (payload.telefono && isLocalDevBrowser()) {
      try {
        const digits = payload.telefono.replace(/\D/g, '')
        const normalized = digits.length === 9 ? `51${digits}` : digits
        const r = await fetch('http://127.0.0.1:8092/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: normalized,
            message: `Hola *${payload.nombre}* 👋, prueba automática 100% sin clics desde Coronyx Dental. 🦷✨`,
          }),
        })
        if (r.ok) {
          return {
            emailSent: false,
            emailError: 'Reinicia CoronyxBackendApplication para habilitar el envío SMTP.',
            whatsappSent: true,
          }
        }
      } catch {}
    }
    return {
      emailSent: false,
      emailError: 'No se pudo conectar con el servidor de automatización.',
      whatsappSent: false,
      whatsappError: 'Verifica que whatsapp-service esté activo y vinculado.',
    }
  }
}

export async function disconnectWhatsappBridge(): Promise<void> {
  try {
    await apiClient('/reminders/whatsapp-bridge/logout', { method: 'POST' })
  } catch {
    if (isLocalDevBrowser()) {
      await fetch('http://127.0.0.1:8092/logout', { method: 'POST' }).catch(() => {})
    }
  }
}
