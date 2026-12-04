import type { Role } from '../contexts/AuthContext'
import { MODULE_ROLES } from '../routes/moduleAccess'
import { findCoroVozElement } from './coroVozDomRegistry'

export interface ScreenControlItem {
  targetId: string
  label: string
  kind: 'nav' | 'tab' | 'button' | 'input'
  disabled: boolean
}

export interface ScreenSnapshot {
  route: string
  headings: string[]
  controls: ScreenControlItem[]
  visibleFacts: string[]
}

function norm(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect()
  if (rect.width < 8 || rect.height < 8) return false
  const style = window.getComputedStyle(el)
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0'
}

function cleanLabel(el: HTMLElement): string {
  const aria = el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('title') || ''
  const text = (el.innerText || el.textContent || aria || '').replace(/\s+/g, ' ').trim()
  return text.slice(0, 72)
}

/**
 * Escanea la pantalla actual en tiempo real y etiqueta elementos interactivos visibles
 * para que el cursor virtual de CoroVoz pueda señalar o clicar cualquier pestaña, botón o campo.
 */
export function captureScreenSnapshot(route: string): ScreenSnapshot {
  if (typeof document === 'undefined') {
    return { route, headings: [], controls: [], visibleFacts: [] }
  }

  const headings: string[] = []
  document.querySelectorAll<HTMLElement>('.corovoz-page h1, .corovoz-page h2, header h2').forEach(h => {
    if (!isVisible(h)) return
    const txt = (h.innerText || h.textContent || '').replace(/\s+/g, ' ').trim()
    if (txt && txt.length <= 90 && !headings.includes(txt)) {
      headings.push(txt)
    }
  })

  const controls: ScreenControlItem[] = []
  let autoIndex = 0
  const seenElements = new Set<HTMLElement>()
  const explicit = Array.from(
    document.querySelectorAll<HTMLElement>('[data-corovoz]')
  )
  const generic = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-dashboard-sidebar] button, .corovoz-page button, .corovoz-page [role="tab"], .corovoz-page select, .corovoz-page input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]), [role="dialog"] button, [role="dialog"] select, [role="dialog"] input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"])',
    )
  )
  const candidates = [...explicit, ...generic].filter((el) => {
    if (seenElements.has(el)) return false
    seenElements.add(el)
    return true
  })

  for (const el of candidates) {
    if (controls.length >= 48) break
    if (el.closest('.corovoz-dock')) continue
    if (!isVisible(el)) continue

    const label = cleanLabel(el)
    if (!label || label === '✕' || label === '⏏') continue

    let targetId = el.getAttribute('data-corovoz') || ''
    if (!targetId) {
      targetId = `auto-${autoIndex++}`
      el.setAttribute('data-corovoz-auto', targetId)
    }

    const inSidebar = Boolean(el.closest('[data-dashboard-sidebar]'))
    const tag = el.tagName.toLowerCase()
    const isTab =
      el.getAttribute('role') === 'tab' ||
      targetId.includes('-tab-') ||
      ['resumen', 'historia clinica', 'odontograma', 'radiografias', 'documentos', 'usuarios y roles', 'horarios de atencion', 'datos del consultorio', 'integraciones'].includes(
        norm(label),
      )

    const kind: ScreenControlItem['kind'] = inSidebar
      ? 'nav'
      : isTab
        ? 'tab'
        : tag === 'input' || tag === 'select'
          ? 'input'
          : 'button'

    const disabled = (el as HTMLButtonElement).disabled === true
    if (!controls.some(c => c.targetId === targetId)) {
      controls.push({ targetId, label, kind, disabled })
    }
  }

  const visibleFacts: string[] = []
  document.querySelectorAll<HTMLElement>('.corovoz-page p, .corovoz-page div').forEach(node => {
    if (visibleFacts.length >= 6) return
    if (node.children.length > 3 || !isVisible(node)) return
    const txt = (node.innerText || '').replace(/\s+/g, ' ').trim()
    if (txt.length >= 12 && txt.length <= 85 && /\d|sin |activo|pendiente|hoy|s\//i.test(txt)) {
      if (!visibleFacts.includes(txt)) visibleFacts.push(txt)
    }
  })

  return { route, headings: headings.slice(0, 5), controls, visibleFacts }
}

export function fillDomControlValue(targetId: string, value: string): boolean {
  const el = findCoroVozElement(targetId)
  if (!el) return false
  const input =
    el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA'
      ? (el as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement)
      : (targetId === 'appt-field-patient' || targetId === 'appt-field-doctor' || targetId === 'appt-field-time'
          ? el.querySelector<HTMLSelectElement>('select') || el.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea')
          : el.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea'))
  if (!input) return false

  const proto =
    input instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : input instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value')
  descriptor?.set?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  return true
}

export interface AutonomousLocalMatch {
  kind: 'click' | 'navigate' | 'describe_screen'
  targetId?: string
  route?: string
  label?: string
  explanation: string
}

const ROUTE_SYNONYMS: { module: keyof typeof MODULE_ROLES; route: string; navId: string; title: string; terms: string[] }[] = [
  { module: 'dashboard', route: '/app/dashboard', navId: 'nav-dashboard', title: 'Dashboard', terms: ['inicio', 'panel principal', 'resumen general', 'dashboard'] },
  { module: 'agenda', route: '/app/agenda', navId: 'nav-agenda', title: 'Agenda', terms: ['agenda', 'calendario', 'turnos', 'citas programadas'] },
  { module: 'pacientes', route: '/app/pacientes', navId: 'nav-pacientes', title: 'Pacientes', terms: ['directorio de pacientes', 'lista de pacientes', 'modulo pacientes', 'ir a pacientes'] },
  { module: 'teleodontologia', route: '/app/teleodontologia', navId: 'nav-teleodontologia', title: 'Teleodontología', terms: ['teleodontologia', 'videoconsulta', 'sala virtual', 'telemedicina'] },
  { module: 'notificaciones', route: '/app/notificaciones', navId: 'nav-notificaciones', title: 'Notificaciones', terms: ['notificaciones', 'alertas', 'avisos'] },
  { module: 'inventario', route: '/app/inventario', navId: 'nav-inventario', title: 'Inventario', terms: ['inventario', 'stock', 'insumos', 'materiales', 'almacen'] },
  { module: 'caja', route: '/app/caja', navId: 'nav-caja', title: 'Caja y reportes', terms: ['caja', 'cobros', 'pagos', 'finanzas', 'reportes financieros', 'facturacion'] },
  { module: 'consultorio', route: '/app/consultorio', navId: 'nav-consultorio', title: 'Configuración', terms: ['configuracion', 'ajustes de clinica', 'usuarios y roles', 'horarios de atencion'] },
  { module: 'solicitudes', route: '/app/solicitudes', navId: 'nav-solicitudes', title: 'Mesa de Ayuda', terms: ['mesa de ayuda', 'soporte tecnico', 'incidencias', 'tickets', 'ayuda itil'] },
]

/**
 * Motor autónomo local: analiza lo que el usuario pide contra los controles reales visibles
 * en la pantalla actual y las rutas autorizadas de su rol.
 */
export function matchAutonomousScreenAction(
  userText: string,
  snapshot: ScreenSnapshot,
  role: Role | null,
  activePatientName?: string,
): AutonomousLocalMatch | null {
  const q = norm(userText)
  if (!q) return null

  // 1. "¿Qué hay en esta pantalla? / Explícame esta vista / ¿Qué puedo hacer aquí?"
  if (
    /\b(que hay aqui|que veo|esta pantalla|esta vista|este apartado|que puedo hacer aqui|explicame esto|donde estoy)\b/.test(
      q,
    )
  ) {
    const mainTitle = snapshot.headings[0] || 'la vista actual'
    const tabs = snapshot.controls.filter(c => c.kind === 'tab').map(c => c.label)
    const buttons = snapshot.controls
      .filter(c => c.kind === 'button' && !c.disabled)
      .slice(0, 5)
      .map(c => c.label)
    const parts = [`Estás en ${mainTitle}${activePatientName ? ` viendo la ficha de ${activePatientName}` : ''}.`]
    if (tabs.length) parts.push(`Tienes las pestañas: ${tabs.join(', ')}.`)
    if (buttons.length) parts.push(`Y acciones directas como: ${buttons.join(', ')}.`)
    parts.push('Dime cuál quieres que abra o explique.')
    return {
      kind: 'describe_screen',
      targetId: snapshot.controls.find(c => c.kind === 'tab' || c.kind === 'button')?.targetId,
      explanation: parts.join(' '),
    }
  }

  const hasActionIntent =
    /\b(abre|abrir|ve a|ir a|vamos a|muestrame|mostrar|entra|entrar|clic|click|pulsa|presiona|dale|selecciona|cambia|cambiar|ver|quiero ver|pasa a)\b/.test(
      q,
    )

  // 2. Buscar coincidencia directa con pestañas o botones visibles en la pantalla actual
  const stopWords = new Set(['el', 'la', 'los', 'las', 'de', 'del', 'a', 'al', 'en', 'un', 'una', 'por', 'favor', 'abre', 'abrir', 'ir', 've', 'vamos', 'muestrame', 'ver', 'dale', 'clic', 'boton', 'pestana', 'seccion', 'modulo', 'su', 'sus', 'mi'])
  const queryTokens = q.split(' ').filter(t => t.length >= 3 && !stopWords.has(t))

  if (queryTokens.length > 0) {
    let best: { control: ScreenControlItem; score: number } | null = null
    for (const ctrl of snapshot.controls) {
      if (ctrl.disabled || ctrl.kind === 'input') continue
      const ctrlNorm = norm(ctrl.label)
      if (!ctrlNorm) continue
      let score = 0
      if (q.includes(ctrlNorm) && ctrlNorm.length >= 4) score += 6
      for (const tok of queryTokens) {
        if (ctrlNorm === tok) score += 5
        else if (ctrlNorm.includes(tok)) score += 3
      }
      // Priorizar pestañas y botones de la página sobre el sidebar si ya estamos en la vista
      if (score > 0 && ctrl.kind !== 'nav') score += 1
      if (!best || score > best.score) {
        best = { control: ctrl, score }
      }
    }

    if (best && (best.score >= 5 || (hasActionIntent && best.score >= 3))) {
      return {
        kind: 'click',
        targetId: best.control.targetId,
        label: best.control.label,
        explanation:
          best.control.kind === 'tab'
            ? `Listo, abrí la pestaña ${best.control.label}${activePatientName ? ` de ${activePatientName}` : ''}.`
            : `Listo, seleccioné "${best.control.label}" en pantalla.`,
      }
    }
  }

  // 3. Navegación autónoma a otro módulo permitido del rol
  if (role) {
    for (const item of ROUTE_SYNONYMS) {
      if (!MODULE_ROLES[item.module]?.includes(role)) continue
      if (item.terms.some(term => q.includes(term)) && (hasActionIntent || q.split(' ').length <= 4)) {
        if (snapshot.route === item.route) {
          return {
            kind: 'describe_screen',
            targetId: item.navId,
            explanation: `Ya estamos en ${item.title}. Dime qué acción quieres realizar aquí.`,
          }
        }
        return {
          kind: 'navigate',
          targetId: item.navId,
          route: item.route,
          label: item.title,
          explanation: `Claro, te llevo al módulo de ${item.title}.`,
        }
      }
    }
  }

  return null
}
