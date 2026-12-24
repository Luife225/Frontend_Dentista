import { useState, useEffect, useMemo, useCallback } from 'react'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { useNavigate } from 'react-router-dom'
import {
  Zap,
  Users,
  Calendar,
  CreditCard,
  Gift,
  Star,
  Stethoscope,
  CheckCircle2,
  Search,
} from 'lucide-react'
import {
  fetchCrmDirectory,
  triggerAutomatedSweep,
  getMessagingSettings,
  type PatientCrmItem,
  type ReminderScenarioId,
  type ReminderSweepReport,
} from '../../services/smartReminderService'
import PatientDirectReminderModal from './PatientDirectReminderModal'
import AgendarCitaModal from '../agenda/AgendarCitaModal'

type ScenarioFilter =
  | 'ALL'
  | 'CITA_PROXIMA'
  | 'PAGO_PENDIENTE'
  | 'CUMPLEANOS'
  | 'CLIENTE_FIEL'
  | 'RECALL_PREVENTIVO'

interface PatientsCrmTableViewProps {
  onSelectPatientProfile?: (pacienteId: string) => void
  onOpenNewPatientModal?: () => void
  compactHeader?: boolean
}

const AVATAR_STYLES = [
  'bg-indigo-100 text-indigo-700 border-indigo-200',
  'bg-teal-100 text-teal-700 border-teal-200',
  'bg-violet-100 text-violet-700 border-violet-200',
  'bg-cyan-100 text-cyan-700 border-cyan-200',
  'bg-emerald-100 text-emerald-700 border-emerald-200',
  'bg-sky-100 text-sky-700 border-sky-200',
]

function fmtShortTableDate(iso?: string | null): string {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return '—'
    return new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d)
  } catch {
    return '—'
  }
}

export default function PatientsCrmTableView({
  onSelectPatientProfile,
  onOpenNewPatientModal,
  compactHeader = false,
}: PatientsCrmTableViewProps) {
  const navigate = useNavigate()
  const [items, setItems] = useState<PatientCrmItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 160)
  const [scenarioFilter, setScenarioFilter] = useState<ScenarioFilter>('ALL')
  const [sweeping, setSweeping] = useState(false)
  const [sweepReport, setSweepReport] = useState<ReminderSweepReport | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const [reminderModalTarget, setReminderModalTarget] = useState<{
    patient: PatientCrmItem
    scenario?: ReminderScenarioId
    channel: 'WHATSAPP' | 'EMAIL'
  } | null>(null)

  const [agendarForPatientId, setAgendarForPatientId] = useState<string | null>(null)
  const [showGeneralAgendar, setShowGeneralAgendar] = useState(false)

  const settings = useMemo(() => getMessagingSettings(), [])

  const loadDirectory = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchCrmDirectory()
      setItems(data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDirectory()
  }, [loadDirectory])

  const showNotice = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 4000)
  }

  const handleRunSweep = async () => {
    setSweeping(true)
    try {
      const rep = await triggerAutomatedSweep()
      setSweepReport(rep)
      showNotice(
        `⚡ Motor ejecutado: ${rep.totalNotificacionesEmitidas} recordatorios procesados en ${rep.pacientesAnalizados} pacientes.`,
      )
      window.dispatchEvent(new Event('coronyx:notifications-read'))
    } finally {
      setSweeping(false)
    }
  }

  const metrics = useMemo(() => {
    const conProxima = items.filter((i) => Boolean(i.proximaCitaInicio)).length
    const conDeuda = items.filter((i) => i.saldoPendiente > 0).length
    const montoDeudaTotal = items.reduce((acc, i) => acc + (i.saldoPendiente || 0), 0)
    const cumpleaneros = items.filter(
      (i) => i.esCumpleanosHoy || (i.diasParaCumpleanos != null && i.diasParaCumpleanos <= 14),
    ).length
    const fieles = items.filter((i) => i.esClienteFiel).length
    const recall = items.filter((i) => i.requiereRecallPreventivo).length
    return { conProxima, conDeuda, montoDeudaTotal, cumpleaneros, fieles, recall }
  }, [items])

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return items.filter((p) => {
      if (scenarioFilter === 'CITA_PROXIMA' && !p.proximaCitaInicio) return false
      if (scenarioFilter === 'PAGO_PENDIENTE' && p.saldoPendiente <= 0) return false
      if (
        scenarioFilter === 'CUMPLEANOS' &&
        !p.esCumpleanosHoy &&
        !(p.diasParaCumpleanos != null && p.diasParaCumpleanos <= 14)
      )
        return false
      if (scenarioFilter === 'CLIENTE_FIEL' && !p.esClienteFiel) return false
      if (scenarioFilter === 'RECALL_PREVENTIVO' && !p.requiereRecallPreventivo) return false

      if (!q) return true
      return (
        p.nombreCompleto.toLowerCase().includes(q) ||
        (p.telefono || '').toLowerCase().includes(q) ||
        (p.correo || '').toLowerCase().includes(q) ||
        (p.numeroDocumento || '').toLowerCase().includes(q)
      )
    })
  }, [items, debouncedSearch, scenarioFilter])

  const handleOpenPatientHistory = (pacienteId: string) => {
    if (onSelectPatientProfile) {
      onSelectPatientProfile(pacienteId)
    } else {
      navigate(`/app/pacientes?pacienteId=${pacienteId}`)
    }
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 text-xs font-semibold flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header Principal */}
      {!compactHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight" style={{ fontFamily: 'Outfit' }}>
              Directorio de Pacientes y Recordatorios Inteligentes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Toca un nombre para ver su historial clínico, o envía recordatorios personalizados por WhatsApp y Correo en 1 clic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRunSweep}
              disabled={sweeping}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
            >
              <span className={sweeping ? 'animate-spin' : ''}>⚡</span>
              <span>{sweeping ? 'Analizando pacientes...' : 'Ejecutar Barrido Automático'}</span>
            </button>

            {onOpenNewPatientModal && (
              <button
                type="button"
                onClick={onOpenNewPatientModal}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold shadow-2xs transition-all cursor-pointer"
              >
                + Paciente
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowGeneralAgendar(true)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm hover:shadow-md transition-all cursor-pointer"
            >
              + Nueva cita
            </button>
          </div>
        </div>
      )}

      {/* Reporte del último barrido automático si se ejecutó */}
      {sweepReport && (
        <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#0D3B2E] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" strokeWidth={2} />
              <span>Barrido inteligente completado</span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#B8F2C2] text-[#0D3B2E] tabular-nums">
                {sweepReport.pacientesAnalizados} pacientes evaluados
              </span>
            </p>
            <p className="text-xs text-emerald-900/80 tabular-nums">
              {sweepReport.citasProximasNotificadas} citas próximas · {sweepReport.cumpleanosNotificados} cumpleaños · {sweepReport.pagosPendientesNotificados} saldos pendientes · {sweepReport.clientesFielesDetectados} clientes fieles VIP
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSweepReport(null)}
            className="text-xs font-semibold text-[#0B3D3A] hover:underline self-end md:self-center cursor-pointer"
          >
            Ocultar resumen
          </button>
        </div>
      )}

      {/* Tarjetas KPI de Segmentación Interactiva por Escenario */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          {
            id: 'ALL' as ScenarioFilter,
            label: 'Todos',
            count: items.length,
            sub: 'Base activa',
            Icon: Users,
            activeRing: 'ring-slate-300 bg-[#111827] text-white border-[#111827]',
          },
          {
            id: 'CITA_PROXIMA' as ScenarioFilter,
            label: 'Citas Próximas',
            count: metrics.conProxima,
            sub: 'Por confirmar',
            Icon: Calendar,
            activeRing: 'ring-emerald-300 bg-[#0B3D3A] text-white border-[#0B3D3A]',
          },
          {
            id: 'PAGO_PENDIENTE' as ScenarioFilter,
            label: 'Pagos Pendientes',
            count: metrics.conDeuda,
            sub: `${settings.simboloMoneda} ${metrics.montoDeudaTotal.toFixed(0)} por cobrar`,
            Icon: CreditCard,
            activeRing: 'ring-amber-300 bg-amber-600 text-white border-amber-600',
          },
          {
            id: 'CUMPLEANOS' as ScenarioFilter,
            label: 'Cumpleaños',
            count: metrics.cumpleaneros,
            sub: 'Hoy / próx. 14d',
            Icon: Gift,
            activeRing: 'ring-rose-300 bg-rose-600 text-white border-rose-600',
          },
          {
            id: 'CLIENTE_FIEL' as ScenarioFilter,
            label: 'Clientes Fieles',
            count: metrics.fieles,
            sub: 'Fidelización VIP',
            Icon: Star,
            activeRing: 'ring-emerald-300 bg-emerald-700 text-white border-emerald-700',
          },
          {
            id: 'RECALL_PREVENTIVO' as ScenarioFilter,
            label: 'Control 6M',
            count: metrics.recall,
            sub: 'Profilaxis sugerida',
            Icon: Stethoscope,
            activeRing: 'ring-teal-300 bg-teal-700 text-white border-teal-700',
          },
        ].map((card) => {
          const isActive = scenarioFilter === card.id
          const CardIcon = card.Icon
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setScenarioFilter(card.id)}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                isActive
                  ? `${card.activeRing} shadow-sm ring-2`
                  : 'bg-white border-slate-200/80 hover:border-slate-300 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                    isActive ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <CardIcon className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <span className={`text-xl font-bold tabular-nums ${isActive ? 'text-white' : 'text-slate-900'}`} style={{ fontFamily: 'Outfit' }}>
                  {card.count}
                </span>
              </div>
              <p className={`text-xs font-semibold truncate ${isActive ? 'text-white' : 'text-slate-800'}`}>
                {card.label}
              </p>
              <p className={`text-[11px] truncate mt-0.5 tabular-nums ${isActive ? 'text-white/80' : 'text-slate-500'}`}>
                {card.sub}
              </p>
            </button>
          )
        })}
      </div>

      {/* Barra de búsqueda y contador */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 max-w-xl">
          <div className="relative flex-1">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, teléfono, DNI o correo..."
              className="w-full h-9 pl-10 pr-4 rounded-full bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#B8F2C2] focus:border-[#0B3D3A]"
            />
          </div>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'paciente' : 'pacientes'}
          </span>
        </div>

        {compactHeader && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRunSweep}
              disabled={sweeping}
              className="h-9 px-4 rounded-full bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-3.5 h-3.5" strokeWidth={2} />
              <span>{sweeping ? 'Ejecutando...' : 'Barrido Auto'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Tabla Moderna de Pacientes con Historial y Acciones Directas */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-14 text-center space-y-2 text-slate-400">
            <div className="w-7 h-7 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-medium">Sincronizando pacientes, citas y saldos en tiempo real...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <p className="text-sm font-bold text-slate-700">No se encontraron pacientes en este filtro</p>
            <p className="text-xs text-slate-400">
              Prueba cambiando el escenario seleccionado o limpiando el término de búsqueda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 pl-6 pr-4">Paciente</th>
                  <th className="py-3.5 px-4">Teléfono</th>
                  <th className="py-3.5 px-4">Correo</th>
                  <th className="py-3.5 px-3 text-center">Citas</th>
                  <th className="py-3.5 px-4">Última visita</th>
                  <th className="py-3.5 px-4">Próxima</th>
                  <th className="py-3.5 px-4">Estado / Pagos</th>
                  <th className="py-3.5 pl-4 pr-6 text-right">Contacto directo y acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((p, idx) => {
                  const initials = p.nombreCompleto
                    .split(' ')
                    .filter(Boolean)
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()
                  const avatarTone = AVATAR_STYLES[idx % AVATAR_STYLES.length]

                  const primarySubtitle = p.esCumpleanosHoy
                    ? 'Cumpleaños hoy'
                    : p.nivelFidelidad === 'VIP'
                      ? 'Paciente VIP frecuente'
                      : p.nivelFidelidad === 'FIEL'
                        ? 'Paciente frecuente'
                        : p.requiereRecallPreventivo
                          ? 'Sugerir control preventivo'
                          : p.numeroDocumento
                            ? `DNI ${p.numeroDocumento}`
                            : 'Paciente activo'

                  // Completitud de ficha para Piloto 24/7 (DNI + Teléfono + Correo)
                  const filledFields = [
                    Boolean(p.numeroDocumento?.trim()),
                    Boolean(p.telefono?.trim()),
                    Boolean(p.correo?.trim()),
                  ].filter(Boolean).length
                  const completenessPct = Math.round((filledFields / 3) * 100)

                  return (
                    <tr
                      key={p.pacienteId}
                      className="hover:bg-emerald-50/30 transition-colors group"
                    >
                      {/* PACIENTE */}
                      <td className="py-3.5 pl-6 pr-4">
                        <button
                          type="button"
                          onClick={() => handleOpenPatientHistory(p.pacienteId)}
                          className="flex items-center gap-3 text-left cursor-pointer group/name"
                        >
                          <div
                            className={`w-9 h-9 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${avatarTone}`}
                          >
                            {initials || 'PC'}
                          </div>
                          <div className="min-w-[160px]">
                            <p className="font-semibold text-slate-900 group-hover/name:text-[#0B3D3A] transition-colors">
                              {p.nombreCompleto}
                            </p>
                            <p className="text-[11px] text-slate-500">{primarySubtitle}</p>
                            <div
                              className="flex items-center gap-1.5 mt-1"
                              title={
                                completenessPct === 100
                                  ? 'Ficha completa para Piloto 24/7 (DNI, WhatsApp y Correo)'
                                  : 'Faltan datos de contacto para recordatorios automáticos'
                              }
                            >
                              <div className="w-16 h-1 rounded-full bg-slate-200 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    completenessPct === 100 ? 'bg-emerald-600' : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${completenessPct}%` }}
                                />
                              </div>
                              <span className="text-[10px] font-mono tabular-nums text-slate-500">
                                Ficha {completenessPct}%
                              </span>
                            </div>
                          </div>
                        </button>
                      </td>

                      {/* TELÉFONO */}
                      <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {p.telefono || <span className="text-slate-300">—</span>}
                      </td>

                      {/* CORREO */}
                      <td className="py-3.5 px-4 text-slate-500 max-w-[200px] truncate">
                        {p.correo || <span className="text-slate-300">—</span>}
                      </td>

                      {/* CITAS */}
                      <td className="py-3.5 px-3 text-center">
                        <span className="inline-flex items-center justify-center min-w-6 h-6 px-2 rounded-full bg-slate-100 text-slate-800 font-bold">
                          {p.totalCitas}
                        </span>
                      </td>

                      {/* ÚLTIMA VISITA */}
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {fmtShortTableDate(p.ultimaVisitaFecha)}
                      </td>

                      {/* PRÓXIMA CITA */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {p.proximaCitaInicio ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold">
                            <span>{fmtShortTableDate(p.proximaCitaInicio)}</span>
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      {/* SALDO / PAGOS */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {p.saldoPendiente > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setReminderModalTarget({
                                patient: p,
                                scenario: 'PAGO_PENDIENTE',
                                channel: 'WHATSAPP',
                              })
                            }
                            title="Clic para enviar recordatorio de pago pendiente"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold text-[11px] tabular-nums transition-colors cursor-pointer"
                          >
                            <CreditCard className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                            <span>
                              {settings.simboloMoneda} {p.saldoPendiente.toFixed(2)}
                            </span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                            Al día
                          </span>
                        )}
                      </td>

                      {/* ACCIONES DIRECTAS (WhatsApp, Correo, + Cita, Historial/Editar) */}
                      <td className="py-3.5 pl-4 pr-6">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Botón WhatsApp personalizado */}
                          <button
                            type="button"
                            onClick={() =>
                              setReminderModalTarget({
                                patient: p,
                                scenario: p.escenarioRecomendado,
                                channel: 'WHATSAPP',
                              })
                            }
                            title="Enviar recordatorio personalizado por WhatsApp"
                            className="w-8 h-8 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-500 text-emerald-600 hover:text-white flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824zM12 2C6.486 2 2 6.486 2 12c0 1.825.493 3.535 1.352 5.008L2 22l5.133-1.347A9.956 9.956 0 0012 22c5.514 0 10-4.486 10-10S17.514 2 12 2z" />
                            </svg>
                          </button>

                          {/* Botón Correo personalizado */}
                          <button
                            type="button"
                            onClick={() =>
                              setReminderModalTarget({
                                patient: p,
                                scenario: p.escenarioRecomendado,
                                channel: 'EMAIL',
                              })
                            }
                            title="Enviar recordatorio personalizado por Correo Electrónico"
                            className="w-8 h-8 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-600 text-indigo-600 hover:text-white flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                          </button>

                          {/* Botón + Cita idéntico a la imagen 1 */}
                          <button
                            type="button"
                            onClick={() => setAgendarForPatientId(p.pacienteId)}
                            className="px-3 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-900 text-slate-700 hover:text-white font-bold text-xs transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                          >
                            + Cita
                          </button>

                          {/* Botón Ver/Editar ficha */}
                          <button
                            type="button"
                            onClick={() => handleOpenPatientHistory(p.pacienteId)}
                            title="Abrir ficha e historial del paciente"
                            className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-all cursor-pointer"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Contacto Directo Personalizado (WhatsApp / Correo / Portal) */}
      {reminderModalTarget && (
        <PatientDirectReminderModal
          patient={reminderModalTarget.patient}
          initialScenario={reminderModalTarget.scenario}
          initialChannel={reminderModalTarget.channel}
          onClose={() => setReminderModalTarget(null)}
          onDispatched={(msg) => showNotice(msg)}
        />
      )}

      {/* Modal Agendar Cita directo para el paciente elegido */}
      {(agendarForPatientId || showGeneralAgendar) && (
        <AgendarCitaModal
          isOpen={true}
          initialPatientId={agendarForPatientId || undefined}
          onClose={() => {
            setAgendarForPatientId(null)
            setShowGeneralAgendar(false)
          }}
          onSuccess={() => {
            setAgendarForPatientId(null)
            setShowGeneralAgendar(false)
            showNotice('✓ Nueva cita registrada y sincronizada con el directorio.')
            void loadDirectory()
          }}
        />
      )}
    </div>
  )
}
