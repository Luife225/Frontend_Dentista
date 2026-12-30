import type { ComponentType } from 'react'
import type { LandingTemplateId, LandingTemplateProps } from '../../../types/landing'
import { ClinicaConfianzaTemplate } from './ClinicaConfianzaTemplate'
import { SonrisaFamiliarTemplate } from './SonrisaFamiliarTemplate'
import { EsteticaPremiumTemplate } from './EsteticaPremiumTemplate'

export interface TemplateDefinition {
  id: LandingTemplateId
  name: string
  description: string
  tags: string[]
  Component: ComponentType<LandingTemplateProps>
  previewAccent: string
  previewBg: string
}

/**
 * Registro extensible de plantillas.
 * Para añadir una 4ta plantilla, crea su componente y regístralo aquí.
 */
export const LANDING_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'clinica-confianza',
    name: 'Clínica Confianza',
    description: 'Limpia y profesional, portada dividida, servicios en tarjetas y credenciales visibles.',
    tags: ['Profesional', 'Outfit', 'Portada dividida'],
    Component: ClinicaConfianzaTemplate,
    previewAccent: '#0B3D3A',
    previewBg: '#F8FAFC',
  },
  {
    id: 'sonrisa-familiar',
    name: 'Sonrisa Familiar',
    description: 'Cálida y cercana, formas redondeadas, equipo y reseñas como protagonistas.',
    tags: ['Cálida', 'Redondeada', 'Equipo primero'],
    Component: SonrisaFamiliarTemplate,
    previewAccent: '#1E8C82',
    previewBg: '#FFFBF7',
  },
  {
    id: 'estetica-premium',
    name: 'Estética Premium',
    description: 'Editorial y elegante, fotografía panorámica y casos antes/después destacados.',
    tags: ['Editorial', 'Cormorant', 'Antes/Después'],
    Component: EsteticaPremiumTemplate,
    previewAccent: '#C9A96E',
    previewBg: '#FAF8F5',
  },
]

export function getTemplateDefinition(id: LandingTemplateId | string): TemplateDefinition {
  return LANDING_TEMPLATES.find((t) => t.id === id) ?? LANDING_TEMPLATES[0]
}
