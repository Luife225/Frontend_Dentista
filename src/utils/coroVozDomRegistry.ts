import type { Role } from '../contexts/AuthContext'
import { MODULE_ROLES } from '../routes/moduleAccess'

export type CoroVozTargetId =
  | 'nav-dashboard'
  | 'nav-agenda'
  | 'nav-pacientes'
  | 'nav-teleodontologia'
  | 'nav-notificaciones'
  | 'nav-inventario'
  | 'nav-caja'
  | 'nav-consultorio'
  | 'nav-solicitudes'
  | 'dashboard-stats'
  | 'dashboard-timeline'
  | 'dashboard-btn-agenda'
  | 'dashboard-btn-pacientes'
  | 'consultorio-tab-piloto'
  | 'consultorio-tab-recordatorios'
  | 'consultorio-tab-usuarios'
  | 'consultorio-btn-new-user'
  | 'consultorio-tab-clinica'
  | 'consultorio-tab-horarios'
  | 'consultorio-tab-integraciones'
  | 'agenda-view-toggle'
  | 'agenda-filter-doctor'
  | 'agenda-btn-new-appointment'
  | 'appt-field-patient'
  | 'appt-field-doctor'
  | 'appt-field-date'
  | 'appt-field-time'
  | 'appt-field-modality'
  | 'appt-field-reason'
  | 'appt-btn-submit'
  | 'paciente-tab-resumen'
  | 'paciente-tab-historia'
  | 'paciente-tab-odontograma'
  | 'paciente-tab-radiografias'
  | 'paciente-tab-documentos'
  | 'paciente-btn-agendar'
  | 'paciente-btn-open-pacs'
  | 'pacs-btn-analyze-ml'
  | 'pacs-btn-manual'
  | 'pacs-btn-send-odontogram'

export interface CoroVozTargetMeta {
  id: CoroVozTargetId
  label: string
  route?: string
  description: string
}

export const COROVOZ_TARGETS: Record<CoroVozTargetId, CoroVozTargetMeta> = {
  'nav-dashboard': {
    id: 'nav-dashboard',
    label: 'Menú Dashboard',
    route: '/app/dashboard',
    description: 'Resumen diario de citas, pacientes registrados y próxima atención en fila.',
  },
  'nav-agenda': {
    id: 'nav-agenda',
    label: 'Menú Agenda',
    route: '/app/agenda',
    description: 'Calendario clínico semanal y diario para programar, confirmar o reprogramar citas.',
  },
  'nav-pacientes': {
    id: 'nav-pacientes',
    label: 'Menú Pacientes',
    route: '/app/pacientes',
    description: 'Directorio de pacientes, historia clínica, odontograma 2D y radiografías con IA.',
  },
  'nav-teleodontologia': {
    id: 'nav-teleodontologia',
    label: 'Menú Teleodontología',
    route: '/app/teleodontologia',
    description: 'Sala de videoconsulta integrada para atención odontológica remota.',
  },
  'nav-notificaciones': {
    id: 'nav-notificaciones',
    label: 'Menú Notificaciones',
    route: '/app/notificaciones',
    description: 'Alertas operativas en tiempo real sobre citas y cambios de agenda.',
  },
  'nav-inventario': {
    id: 'nav-inventario',
    label: 'Menú Inventario',
    route: '/app/inventario',
    description: 'Control de insumos dentales por presentación, aperturas y alertas de stock.',
  },
  'nav-caja': {
    id: 'nav-caja',
    label: 'Menú Caja y reportes',
    route: '/app/caja',
    description: 'Registro de cobros clínicos, estados de pago y reportes operativos.',
  },
  'nav-consultorio': {
    id: 'nav-consultorio',
    label: 'Menú Configuración',
    route: '/app/consultorio',
    description: 'Panel exclusivo de administración: usuarios, roles, datos de clínica y horarios.',
  },
  'nav-solicitudes': {
    id: 'nav-solicitudes',
    label: 'Menú Mesa de Ayuda',
    route: '/app/solicitudes',
    description: 'Gestión de tickets e incidencias técnicas bajo flujo ITIL.',
  },
  'dashboard-stats': {
    id: 'dashboard-stats',
    label: 'Indicadores del día',
    route: '/app/dashboard',
    description: 'Tarjetas con citas de hoy, citas atendidas, total de pacientes y próxima cita.',
  },
  'dashboard-timeline': {
    id: 'dashboard-timeline',
    label: 'Cronograma de hoy',
    route: '/app/dashboard',
    description: 'Listado en vivo de las citas del día con su horario, motivo y estado.',
  },
  'dashboard-btn-agenda': {
    id: 'dashboard-btn-agenda',
    label: 'Acceso rápido a Agenda',
    route: '/app/dashboard',
    description: 'Botón directo para saltar al calendario completo.',
  },
  'dashboard-btn-pacientes': {
    id: 'dashboard-btn-pacientes',
    label: 'Acceso a Directorio de Pacientes',
    route: '/app/dashboard',
    description: 'Botón directo para buscar o registrar pacientes.',
  },
  'consultorio-tab-piloto': {
    id: 'consultorio-tab-piloto',
    label: 'Pestaña Piloto Automático 24/7',
    route: '/app/consultorio',
    description: 'Panel del motor autónomo de recordatorios por WhatsApp (QR) y correo SMTP con invitaciones de calendario.',
  },
  'consultorio-tab-recordatorios': {
    id: 'consultorio-tab-recordatorios',
    label: 'Pestaña Mensajes y Plantillas',
    route: '/app/consultorio',
    description: 'Estudio de plantillas dinámicas para recordatorios preventivos, confirmaciones y fidelización.',
  },
  'consultorio-tab-usuarios': {
    id: 'consultorio-tab-usuarios',
    label: 'Pestaña Usuarios y roles',
    route: '/app/consultorio',
    description: 'Administración de cuentas de odontólogos, recepcionistas, administradores y pacientes.',
  },
  'consultorio-btn-new-user': {
    id: 'consultorio-btn-new-user',
    label: 'Botón Nuevo usuario',
    route: '/app/consultorio',
    description: 'Crea una cuenta nueva y le asigna su rol dentro de la clínica.',
  },
  'consultorio-tab-clinica': {
    id: 'consultorio-tab-clinica',
    label: 'Pestaña Datos del consultorio',
    route: '/app/consultorio',
    description: 'Configura razón social, RUC, teléfono y dirección oficial de la sede.',
  },
  'consultorio-tab-horarios': {
    id: 'consultorio-tab-horarios',
    label: 'Pestaña Horarios de atención',
    route: '/app/consultorio',
    description: 'Define días laborables, apertura, cierre, duración de turno y ausencias médicas.',
  },
  'consultorio-tab-integraciones': {
    id: 'consultorio-tab-integraciones',
    label: 'Pestaña Integraciones',
    route: '/app/consultorio',
    description: 'Estado transparente de conectores externos de la clínica.',
  },
  'agenda-view-toggle': {
    id: 'agenda-view-toggle',
    label: 'Selector Semana / Día',
    route: '/app/agenda',
    description: 'Alterna entre vista semanal de lunes a sábado y vista detallada por día.',
  },
  'agenda-filter-doctor': {
    id: 'agenda-filter-doctor',
    label: 'Filtro por Odontólogo',
    route: '/app/agenda',
    description: 'Filtra el calendario para ver los turnos de un profesional específico.',
  },
  'agenda-btn-new-appointment': {
    id: 'agenda-btn-new-appointment',
    label: 'Botón + Nueva cita',
    route: '/app/agenda',
    description: 'Abre el formulario validado para programar una nueva cita presencial o virtual.',
  },
  'appt-field-patient': {
    id: 'appt-field-patient',
    label: 'Campo Paciente',
    description: 'Selecciona el paciente registrado para quien se programa la cita.',
  },
  'appt-field-doctor': {
    id: 'appt-field-doctor',
    label: 'Campo Odontólogo Responsable',
    description: 'Elige el doctor que atenderá la consulta.',
  },
  'appt-field-date': {
    id: 'appt-field-date',
    label: 'Campo Fecha de la Cita',
    description: 'Fecha permitida desde hoy hasta 90 días según horario clínico.',
  },
  'appt-field-time': {
    id: 'appt-field-time',
    label: 'Campo Hora de Inicio',
    description: 'Franjas horarias libres reales según turnos y ausencias del odontólogo.',
  },
  'appt-field-modality': {
    id: 'appt-field-modality',
    label: 'Campo Modalidad',
    description: 'Elige entre atención Presencial en sillón o Virtual por Google Meet.',
  },
  'appt-field-reason': {
    id: 'appt-field-reason',
    label: 'Campo Motivo de Consulta',
    description: 'Motivo clínico breve, como limpieza, evaluación, urgencia o endodoncia.',
  },
  'appt-btn-submit': {
    id: 'appt-btn-submit',
    label: 'Botón Agendar Cita',
    description: 'Confirma y guarda la cita validada en la base de datos.',
  },
  'paciente-tab-resumen': {
    id: 'paciente-tab-resumen',
    label: 'Pestaña Resumen del paciente',
    description: 'Vista general del paciente: próxima cita, última visita, alertas clínicas y estado.',
  },
  'paciente-tab-historia': {
    id: 'paciente-tab-historia',
    label: 'Pestaña Historia clínica',
    description: 'Antecedentes médicos, alergias, medicamentos, evoluciones y notas clínicas.',
  },
  'paciente-tab-odontograma': {
    id: 'paciente-tab-odontograma',
    label: 'Pestaña Odontograma',
    description: 'Odontograma interactivo 2D y 3D para registrar caries, restauraciones y hallazgos por pieza.',
  },
  'paciente-tab-radiografias': {
    id: 'paciente-tab-radiografias',
    label: 'Pestaña Radiografías',
    description: 'Estación de radiografías panorámicas/periapicales con análisis asistido por IA.',
  },
  'paciente-tab-documentos': {
    id: 'paciente-tab-documentos',
    label: 'Pestaña Documentos',
    description: 'Consentimientos informados, recetas, informes y archivos compartidos.',
  },
  'paciente-btn-agendar': {
    id: 'paciente-btn-agendar',
    label: 'Botón Agendar cita del paciente',
    description: 'Abre el formulario para programar una cita directamente para este paciente.',
  },
  'paciente-btn-open-pacs': {
    id: 'paciente-btn-open-pacs',
    label: 'Abrir Estación PACS (Ver radiografía)',
    description: 'Abre el visor diagnóstico de radiografías con cajas de IA y marcado manual.',
  },
  'pacs-btn-analyze-ml': {
    id: 'pacs-btn-analyze-ml',
    label: 'Analizar radiografía con IA',
    description: 'Ejecuta el modelo YOLOv8n para detectar caries y caries profunda.',
  },
  'pacs-btn-manual': {
    id: 'pacs-btn-manual',
    label: 'Marcar hallazgo manual en radiografía',
    description: 'Permite dibujar manualmente un recuadro sobre una lesión no detectada.',
  },
  'pacs-btn-send-odontogram': {
    id: 'pacs-btn-send-odontogram',
    label: 'Enviar validados al Odontograma',
    description: 'Pasa los hallazgos aceptados/corregidos directamente al borrador del Odontograma.',
  },
}

export interface OnboardingStep {
  index: number
  title: string
  route: string
  targetId: CoroVozTargetId
  speech: string
}

export const ROLE_ONBOARDING_TOURS: Record<'ADMIN_CLINICA' | 'ODONTOLOGO' | 'RECEPCIONISTA', OnboardingStep[]> = {
  ADMIN_CLINICA: [
    {
      index: 0,
      title: 'Panel Principal (Dashboard)',
      route: '/app/dashboard',
      targetId: 'dashboard-stats',
      speech: 'Primero estamos en el Dashboard. Aquí arriba ves de un vistazo las citas de hoy, cuántas ya fueron atendidas, el total de pacientes de tu clínica y la próxima cita en fila.',
    },
    {
      index: 1,
      title: 'Configuración y Usuarios',
      route: '/app/consultorio',
      targetId: 'consultorio-tab-usuarios',
      speech: 'Como Administrador tienes este apartado exclusivo de Configuración. En la pestaña Usuarios y roles puedes ver a todo tu equipo, filtrar activos o inactivos y crear nuevas cuentas para odontólogos o recepcionistas.',
    },
    {
      index: 2,
      title: 'Alta de Personal y Horarios',
      route: '/app/consultorio',
      targetId: 'consultorio-tab-horarios',
      speech: 'Aquí mismo en Horarios de atención defines a qué hora abre y cierra la clínica cada día y registras ausencias de doctores para que nadie agende citas en horas bloqueadas.',
    },
    {
      index: 3,
      title: 'Agenda Clínica',
      route: '/app/agenda',
      targetId: 'agenda-btn-new-appointment',
      speech: 'En Agenda supervisas los turnos de todos los doctores y desde este botón de Nueva cita podemos programar atenciones presenciales o virtuales. También cuentas con Pacientes, Inventario, Caja y Mesa de Ayuda en el menú izquierdo.',
    },
  ],
  ODONTOLOGO: [
    {
      index: 0,
      title: 'Tu Resumen del Día',
      route: '/app/dashboard',
      targetId: 'dashboard-timeline',
      speech: 'Empezamos en tu Dashboard clínico. Aquí revisas tu cronograma de citas del día con horarios, motivos y estados de confirmación.',
    },
    {
      index: 1,
      title: 'Mi Agenda Odontológica',
      route: '/app/agenda',
      targetId: 'agenda-btn-new-appointment',
      speech: 'En Agenda ves tus turnos programados, puedes iniciar la atención clínica de un paciente con un clic o programar una nueva cita aquí arriba.',
    },
    {
      index: 2,
      title: 'Pacientes, Odontograma e IA',
      route: '/app/pacientes',
      targetId: 'nav-pacientes',
      speech: 'En Pacientes accedes al expediente completo: historia clínica, Odontograma 2D interactivo que también puedes dictarme por voz, y el visor de radiografías con detección asistida por IA.',
    },
    {
      index: 3,
      title: 'Teleodontología y Soporte',
      route: '/app/teleodontologia',
      targetId: 'nav-teleodontologia',
      speech: 'Y en Teleodontología atiendes videoconsultas programadas sin salir de la plataforma, además de revisar alertas en Notificaciones o reportar incidencias en Mesa de Ayuda.',
    },
  ],
  RECEPCIONISTA: [
    {
      index: 0,
      title: 'Recepción del Día',
      route: '/app/dashboard',
      targetId: 'dashboard-stats',
      speech: 'En tu Dashboard ves enseguida cuántas citas hay hoy, cuáles faltan confirmar y quién es el próximo paciente por llegar.',
    },
    {
      index: 1,
      title: 'Gestión de Agenda y Solicitudes',
      route: '/app/agenda',
      targetId: 'agenda-btn-new-appointment',
      speech: 'Tu herramienta principal es Agenda: filtras por doctor, apruebas solicitudes de reprogramación, marcas asistencia y creas citas nuevas desde este botón.',
    },
    {
      index: 2,
      title: 'Directorio de Pacientes',
      route: '/app/pacientes',
      targetId: 'nav-pacientes',
      speech: 'En Pacientes registras pacientes nuevos y actualizas sus datos administrativos y documentos.',
    },
    {
      index: 3,
      title: 'Inventario y Caja',
      route: '/app/inventario',
      targetId: 'nav-caja',
      speech: 'Además gestionas el stock dental en Inventario y registras los cobros del día en Caja y reportes.',
    },
  ],
}

export function isTargetAllowedForRole(role: Role | null, targetId: CoroVozTargetId): boolean {
  if (!role) return false
  const meta = COROVOZ_TARGETS[targetId]
  if (!meta) return false
  if (!meta.route) return true
  const segment = meta.route.replace('/app/', '') as keyof typeof MODULE_ROLES
  const allowed = MODULE_ROLES[segment]
  return Array.isArray(allowed) ? allowed.includes(role) : true
}

export function findCoroVozElement(targetId: string): HTMLElement | null {
  if (typeof document === 'undefined' || !targetId) return null
  const escaped = CSS.escape(targetId)
  return (
    document.querySelector<HTMLElement>(`[data-corovoz="${escaped}"]`) ||
    document.querySelector<HTMLElement>(`[data-corovoz-auto="${escaped}"]`)
  )
}
