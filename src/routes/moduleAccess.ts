import type { Role } from '../contexts/AuthContext'

export type ModuleId = 'dashboard' | 'agenda' | 'pacientes' | 'teleodontologia' | 'notificaciones' | 'inventario' | 'caja' | 'carga-masiva' | 'consultorio' | 'solicitudes'

const staff: Role[] = ['ODONTOLOGO', 'RECEPCIONISTA', 'ADMIN_CLINICA']

export const MODULE_ROLES: Record<ModuleId, Role[]> = {
  dashboard: [...staff, 'SUPER_ADMIN'],
  agenda: [...staff, 'SUPER_ADMIN'],
  pacientes: [...staff, 'SUPER_ADMIN'],
  caja: staff,
  teleodontologia: ['ODONTOLOGO'],
  notificaciones: [...staff, 'SUPER_ADMIN'],
  inventario: ['RECEPCIONISTA', 'ADMIN_CLINICA'],
  'carga-masiva': ['ADMIN_CLINICA'],
  consultorio: ['ADMIN_CLINICA'],
  solicitudes: [...staff, 'SUPER_ADMIN', 'PACIENTE'],
}

export function canOpenModuleRoute(role: Role | null, route: string): boolean {
  return role !== null && Object.entries(MODULE_ROLES).some(
    ([module, roles]) => route === `/app/${module}` && roles.includes(role),
  )
}

export type PatientTab = 'resumen' | 'historia' | 'odontograma' | 'radiografias' | 'documentos'

export function permittedPatientTab(role: Role | null, tab: string | null): PatientTab | undefined {
  if (!role || !MODULE_ROLES.pacientes.includes(role)) return undefined
  if (tab === 'resumen' || tab === 'documentos') return tab
  if (role === 'ODONTOLOGO' && (tab === 'odontograma' || tab === 'historia' || tab === 'radiografias')) return tab
}
