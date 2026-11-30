import { apiClient } from './apiClient'
import type { Role } from '../contexts/AuthContext'
import { COROVOZ_TARGETS, ROLE_ONBOARDING_TOURS, isTargetAllowedForRole } from '../utils/coroVozDomRegistry'
import type { ScreenControlItem } from '../utils/coroVozScreenAgent'

export interface CoroVozLiveSession {
  provider: 'gemini' | 'local-guided'
  wsUrl: string
  liveModel: string
  voiceName: string
  userFirstName: string
  fullName: string
  role: Role
  clinicName: string
  todayLima: string
  remainingDailySessions: number
}

export interface AppointmentOptionsPayload {
  patientQuery?: string
  doctorQuery?: string
  dentistId?: string
  date?: string
}

export interface AppointmentOptionItem {
  id: string
  name: string
  hint: string
}

export interface AppointmentOptionsResult {
  patients: AppointmentOptionItem[]
  doctors: AppointmentOptionItem[]
  availableSlots: { time: string; endTime: string }[]
  resolvedDate: string | null
  todayLima: string
}

export interface PlannedUiAction {
  type: 'click' | 'highlight' | 'navigate' | 'open_appointment' | 'update_appointment' | 'fill_input'
  targetId?: string
  route?: string
  value?: string
  caption?: string
}

export interface AutonomousReasonResult {
  usedLlm: boolean
  userTranscript?: string
  reply: string
  actions: PlannedUiAction[]
  audioWavBase64?: string
}

export function createCoroVozLiveSession(): Promise<CoroVozLiveSession> {
  return apiClient<CoroVozLiveSession>('/corovoz/live/session', {
    method: 'POST',
  })
}

export function synthesizeCoroVozSpeech(text: string): Promise<{ audioWavBase64: string }> {
  return apiClient<{ audioWavBase64: string }>('/corovoz/live/speak', {
    method: 'POST',
    body: JSON.stringify({ text }),
  })
}

export function reasonOverScreen(payload: {
  message?: string
  audioWavBase64?: string
  currentRoute: string
  activePatientName?: string
  screenHeadings: string[]
  screenControls: ScreenControlItem[]
  screenFacts: string[]
  history: { role: string; text: string }[]
}): Promise<AutonomousReasonResult> {
  return apiClient<AutonomousReasonResult>('/corovoz/live/reason', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function lookupLiveAppointmentOptions(payload: AppointmentOptionsPayload): Promise<AppointmentOptionsResult> {
  return apiClient<AppointmentOptionsResult>('/corovoz/live/appointment-options', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function buildCoroVozLiveSystemPrompt(session: CoroVozLiveSession, currentPath: string): string {
  const roleKey = (session.role === 'ADMIN_CLINICA' || session.role === 'ODONTOLOGO' || session.role === 'RECEPCIONISTA')
    ? session.role
    : 'RECEPCIONISTA'
  const roleLabel =
    roleKey === 'ADMIN_CLINICA'
      ? 'Administrador(a) de Clínica'
      : roleKey === 'ODONTOLOGO'
        ? 'Odontólogo(a)'
        : 'Recepcionista'

  const allowedTargets = Object.values(COROVOZ_TARGETS)
    .filter(t => isTargetAllowedForRole(roleKey, t.id))
    .map(t => `- "${t.id}": ${t.label} (${t.route || 'modal activo'}) -> ${t.description}`)
    .join('\n')

  const tourSteps = ROLE_ONBOARDING_TOURS[roleKey]
    .map(s => `Paso ${s.index + 1} [${s.targetId} en ${s.route}]: ${s.title} — ${s.speech}`)
    .join('\n')

  return [
    `Eres CoroVoz, el asistente virtual de voz en tiempo real de la plataforma dental CORONYX en "${session.clinicName}".`,
    `Hablas en español latinoamericano cercano, claro, natural y conciso (1 a 3 oraciones por intervención, como una llamada fluida).`,
    `Usuario actual: ${session.userFirstName} (${session.fullName}). Rol activo: ${roleLabel} (${roleKey}). Fecha hoy en Lima: ${session.todayLima}. Ruta actual: ${currentPath}.`,
    ``,
    `REGLAS DE ORO:`,
    `1. Al iniciar la llamada saluda cálidamente a ${session.userFirstName} diciendo que eres CoroVoz y preguntándole en qué le puedes ayudar hoy.`,
    `2. Eres AUTÓNOMO: antes de decir que no sabes dónde está algo, usa "inspect_current_screen" para ver todos los botones, pestañas y datos reales visibles ahora mismo en la pantalla del usuario, y usa "click_screen_element" para pulsar cualquier pestaña o botón (como Odontograma, Radiografías, Historia clínica, Editar, Nuevo paciente, etc.).`,
    `3. Si el usuario dice que es nuevo o no conoce el sistema, guíalo PASO A PASO usando "highlight_section" sobre el recorrido de su rol (${roleLabel}). Explica UN apartado a la vez y pregúntale si tiene alguna duda o si pasamos al siguiente. Si te interrumpe con una pregunta, respóndele razonando y ofrece retomar donde iban.`,
    `4. Si el usuario quiere agendar una cita, usa primero "open_appointment_assistant" para mover el cursor a Agenda y abrir el formulario en pantalla. Luego ve preguntando y rellenando campo por campo (paciente -> odontólogo -> fecha -> hora -> motivo) usando "lookup_appointment_entities" y "update_appointment_draft". NUNCA guardes sin confirmación del usuario.`,
    `5. Solo menciona y navega módulos permitidos para ${roleLabel}.`,
    ``,
    `RECORRIDO OFICIAL PARA ${roleKey}:`,
    tourSteps,
    ``,
    `ELEMENTOS VISUALES PERMITIDOS (targetId):`,
    allowedTargets,
  ].join('\n')
}

export const COROVOZ_LIVE_TOOLS_DECLARATION = [
  {
    functionDeclarations: [
      {
        name: 'inspect_current_screen',
        description: 'Lee en vivo la pantalla actual del usuario: ruta, encabezados, paciente abierto y lista de todos los botones, pestañas e inputs visibles con su targetId.',
        parameters: {
          type: 'OBJECT',
          properties: {},
        },
      },
      {
        name: 'click_screen_element',
        description: 'Mueve el cursor virtual de CoroVoz hacia cualquier botón o pestaña devuelto por inspect_current_screen y hace clic real sobre él.',
        parameters: {
          type: 'OBJECT',
          properties: {
            targetId: {
              type: 'STRING',
              description: 'targetId exacto del control en pantalla (ej. auto-2 o nav-pacientes).',
            },
            caption: {
              type: 'STRING',
              description: 'Texto breve describiendo la acción.',
            },
          },
          required: ['targetId'],
        },
      },
      {
        name: 'highlight_section',
        description: 'Mueve el cursor virtual de CoroVoz hacia un elemento o menú de la interfaz (navegando si está en otra ruta) y lo ilumina con un recuadro mientras se explica al usuario.',
        parameters: {
          type: 'OBJECT',
          properties: {
            targetId: {
              type: 'STRING',
              description: 'Identificador data-corovoz permitido del elemento a señalar (ej. nav-dashboard, consultorio-tab-usuarios, agenda-btn-new-appointment).',
            },
            caption: {
              type: 'STRING',
              description: 'Etiqueta breve de máximo 70 caracteres que aparece junto al elemento iluminado.',
            },
          },
          required: ['targetId'],
        },
      },
      {
        name: 'click_and_navigate',
        description: 'Mueve el cursor virtual de CoroVoz a un botón o pestaña, muestra la animación de clic y activa la navegación o pestaña.',
        parameters: {
          type: 'OBJECT',
          properties: {
            targetId: {
              type: 'STRING',
              description: 'Identificador data-corovoz del botón o pestaña a clicar.',
            },
            caption: {
              type: 'STRING',
              description: 'Texto breve de la acción que está ejecutando CoroVoz.',
            },
          },
          required: ['targetId'],
        },
      },
      {
        name: 'open_appointment_assistant',
        description: 'Mueve el cursor a Agenda, da clic en Nueva Cita, abre el formulario asistido en pantalla y opcionalmente pre-carga búsquedas iniciales.',
        parameters: {
          type: 'OBJECT',
          properties: {
            patientQuery: { type: 'STRING', description: 'Nombre o documento dicho por el usuario (opcional).' },
            doctorQuery: { type: 'STRING', description: 'Nombre o apellido del odontólogo (opcional).' },
            date: { type: 'STRING', description: 'Fecha YYYY-MM-DD, "hoy" o "mañana" (opcional).' },
            time: { type: 'STRING', description: 'Hora HH:mm en formato 24h (opcional).' },
            modality: { type: 'STRING', description: 'PRESENCIAL o VIRTUAL (opcional).' },
            reason: { type: 'STRING', description: 'Motivo de consulta (opcional).' },
          },
        },
      },
      {
        name: 'lookup_appointment_entities',
        description: 'Consulta en Spring Boot los pacientes, odontólogos activos y horarios libres reales de la clínica para ayudar al usuario a elegir.',
        parameters: {
          type: 'OBJECT',
          properties: {
            patientQuery: { type: 'STRING', description: 'Nombre, apellido o DNI parcial del paciente.' },
            doctorQuery: { type: 'STRING', description: 'Nombre o apellido del odontólogo.' },
            dentistId: { type: 'STRING', description: 'ID numérico de membresía del odontólogo elegido.' },
            date: { type: 'STRING', description: 'Fecha YYYY-MM-DD, "hoy" o "mañana" para consultar turnos libres.' },
          },
        },
      },
      {
        name: 'update_appointment_draft',
        description: 'Rellena uno o más campos del formulario de cita abierto en pantalla y mueve el cursor al siguiente campo pendiente.',
        parameters: {
          type: 'OBJECT',
          properties: {
            patientId: { type: 'STRING', description: 'ID exacto del paciente devuelto por lookup_appointment_entities.' },
            dentistId: { type: 'STRING', description: 'ID exacto del odontólogo devuelto por lookup_appointment_entities.' },
            date: { type: 'STRING', description: 'Fecha YYYY-MM-DD válida.' },
            time: { type: 'STRING', description: 'Hora HH:mm disponible.' },
            modality: { type: 'STRING', description: 'PRESENCIAL o VIRTUAL.' },
            reason: { type: 'STRING', description: 'Motivo de la cita.' },
          },
        },
      },
    ],
  },
]
