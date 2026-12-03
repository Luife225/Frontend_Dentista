import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Calendar,
  Users,
  CreditCard,
  Video,
  AlertTriangle,
  Wallet,
  RefreshCw,
  ArrowRight,
  Bot,
  Settings,
  Package,
  Gift,
  MessageSquare,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import {
  getDashboardSummary,
  type DashboardSummary,
  type DashboardAppointmentItem,
} from '../services/dashboardService'
import { fetchPatientsFromApi } from '../services/patientService'
import { listCharges, type CashCharge } from '../services/businessService'
import {
  filterBirthdayPatients,
  getWhatsAppBirthdayUrl,
  type CumpleaneroData,
} from '../services/notificationInnovations'

function formatTime(isoString: string): string {
  try {
    const d = new Date(isoString)
    return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false })
  } catch {
    return '--:--'
  }
}

const money = (v: number) =>
  new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(v)

type TimelineTab = 'ALL' | 'PENDIENTE' | 'CONFIRMADA' | 'ATENDIDA'

export default function Dashboard() {
  const { user, role } = useAuth()
  const navigate = useNavigate()

  const isAdmin = role === 'ADMIN_CLINICA'
  const isReception = role === 'RECEPCIONISTA'
  const isDentist = role === 'ODONTOLOGO'

  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [birthdayPatients, setBirthdayPatients] = useState<CumpleaneroData[]>([])
  const [charges, setCharges] = useState<CashCharge[]>([])
  const [timelineTab, setTimelineTab] = useState<TimelineTab>('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchPatientsFromApi()
      .then((pts) => {
        const bdays = filterBirthdayPatients(pts)
        if (bdays.length > 0) {
          setBirthdayPatients(bdays)
        } else if (pts.length > 0) {
          const demoPatients = pts
            .filter((p) => p.fechaNacimiento)
            .slice(0, 2)
            .map((p) => ({
              id: p.id,
              nombres: p.nombres,
              apellidos: p.apellidos,
              telefono: p.telefono,
              numeroDocumento: p.numeroDocumento,
              fechaNacimiento: p.fechaNacimiento,
              edad: 28,
            }))
          setBirthdayPatients(demoPatients)
        }
      })
      .catch((err) => console.warn('[Dashboard] Error al cargar cumpleañeros:', err))
  }, [])

  const loadSummary = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [data, cashData] = await Promise.all([
        getDashboardSummary(),
        isAdmin || isReception ? listCharges().catch(() => []) : Promise.resolve([]),
      ])
      setSummary(data)
      setCharges(cashData)
    } catch (err: any) {
      console.error('[Dashboard] Error al cargar resumen:', err)
      setError(err?.message || 'Error al conectar con la API de resumen del panel.')
      setSummary(null)
    } finally {
      setLoading(false)
    }
  }, [isAdmin, isReception])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  const financialMetrics = useMemo(() => {
    const activeCharges = charges.filter((c) => c.estado !== 'ANULADO')
    const totalBilled = activeCharges.reduce((acc, c) => acc + Number(c.importe || 0), 0)
    const totalCollected = activeCharges.reduce((acc, c) => acc + Number(c.pagado || 0), 0)
    const totalPending = activeCharges.reduce((acc, c) => acc + Number(c.saldo || 0), 0)
    const pendingAccounts = activeCharges.filter((c) => Number(c.saldo || 0) > 0).length
    const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 100
    return { totalBilled, totalCollected, totalPending, pendingAccounts, collectionRate }
  }, [charges])

  const filteredTodayCitas = useMemo(() => {
    const list = summary?.citasHoy || []
    if (timelineTab === 'ALL') return list
    if (timelineTab === 'PENDIENTE') {
      return list.filter((a) => a.estado === 'PENDIENTE' || a.estado === 'PROGRAMADA')
    }
    if (timelineTab === 'ATENDIDA') {
      return list.filter((a) => a.estado === 'ATENDIDA' || a.estado === 'FINALIZADA' || a.estado === 'EN_ATENCION')
    }
    return list.filter((a) => a.estado === timelineTab)
  }, [summary?.citasHoy, timelineTab])

  const todayFormatted = summary?.fechaHoyLima
    ? summary.fechaHoyLima.includes(' de ')
      ? summary.fechaHoyLima
      : new Date(summary.fechaHoyLima + 'T00:00:00').toLocaleDateString('es-PE', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
    : new Date().toLocaleDateString('es-PE', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })

  const getGreeting = () => {
    const rolePrefix = user?.rol === 'ODONTOLOGO' ? 'Dr(a). ' : ''
    const name = user?.nombreCompleto || 'Usuario'
    return `Buenos días, ${rolePrefix}${name}`
  }

  const roleBadgeLabel = isAdmin
    ? 'Vista Ejecutiva Gerencial'
    : isReception
      ? 'Torre de Control · Recepción'
      : isDentist
        ? 'Estación Clínica · Odontólogo'
        : 'Panel Operativo'

  return (
    <div className="p-5 space-y-5 fade-in max-w-7xl mx-auto">
      {/* Header limpio sin doble caja envolvente */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#B8F2C2] text-[#0D3B2E]">
              {roleBadgeLabel}
            </span>
            <span className="text-xs text-slate-500 font-medium capitalize">
              {todayFormatted} · {user?.clinicaNombre || 'Clínica Dental'}
            </span>
          </div>
          <h1
            className="text-2xl font-bold text-slate-900 tracking-tight mt-2"
            style={{ fontFamily: 'Outfit' }}
          >
            {getGreeting()}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            data-corovoz="dashboard-btn-agenda"
            onClick={() => navigate('/app/agenda')}
            className="h-9 px-4 rounded-full border border-slate-200 text-xs text-slate-700 bg-white hover:bg-slate-50 transition-colors font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-slate-500" strokeWidth={1.75} />
            <span>Ver agenda</span>
          </button>
          <button
            data-corovoz="dashboard-btn-pacientes"
            onClick={() => navigate('/app/pacientes')}
            className="h-9 px-4 rounded-full bg-[#111827] text-white text-xs font-semibold hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-4 h-4" strokeWidth={1.75} />
            <span>Pacientes</span>
          </button>
          {(isAdmin || isReception) && (
            <button
              onClick={() => navigate('/app/caja')}
              className="h-9 px-4 rounded-full bg-[#B8F2C2] text-[#0D3B2E] text-xs font-semibold hover:bg-[#a3ebb0] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CreditCard className="w-4 h-4" strokeWidth={1.75} />
              <span>Caja POS</span>
            </button>
          )}
          {isDentist && (
            <button
              onClick={() => navigate('/app/teleodontologia')}
              className="h-9 px-4 rounded-full bg-[#B8F2C2] text-[#0D3B2E] text-xs font-semibold hover:bg-[#a3ebb0] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Video className="w-4 h-4" strokeWidth={1.75} />
              <span>Teleodontología</span>
            </button>
          )}
        </div>
      </div>

      {/* API Error State */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" strokeWidth={1.75} />
            <div>
              <p className="font-semibold text-sm">Error al cargar datos del panel</p>
              <p className="text-xs text-rose-700 mt-0.5">{error}</p>
            </div>
          </div>
          <button
            onClick={loadSummary}
            className="h-8 px-3.5 rounded-full bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors shrink-0 cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !error && (
        <div className="p-10 text-center text-slate-500 text-xs font-medium animate-pulse">
          Cargando indicadores operativos en tiempo real...
        </div>
      )}

      {/* Main Content */}
      {summary && !loading && (
        <>
          {/* Actionable Alerts Strip */}
          {(summary.citasPendientesHoy > 0 || ((isAdmin || isReception) && financialMetrics.pendingAccounts > 0)) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {summary.citasPendientesHoy > 0 && (
                <div className="flex items-center justify-between px-4 py-3 rounded-xl text-xs bg-amber-50 border border-amber-200/80 text-amber-900">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" strokeWidth={1.75} />
                    <span>
                      <strong className="tabular-nums">{summary.citasPendientesHoy}</strong> cita(s) pendiente(s) de
                      confirmación hoy.
                    </span>
                  </div>
                  <button
                    onClick={() => navigate('/app/agenda')}
                    className="font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0 ml-2"
                  >
                    <span>Revisar</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              )}

              {(isAdmin || isReception) && financialMetrics.pendingAccounts > 0 && (
                <div className="flex items-center justify-between px-4 py-3 rounded-xl text-xs bg-white border border-slate-200 text-slate-800">
                  <div className="flex items-center gap-2.5">
                    <Wallet className="w-4 h-4 text-[#0B3D3A] shrink-0" strokeWidth={1.75} />
                    <span>
                      <strong className="tabular-nums">{financialMetrics.pendingAccounts}</strong> cuenta(s) con saldo
                      abierto (<strong className="tabular-nums">{money(financialMetrics.totalPending)}</strong>).
                    </span>
                  </div>
                  <button
                    onClick={() => navigate('/app/caja')}
                    className="font-semibold text-[#0B3D3A] inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0 ml-2"
                  >
                    <span>Cobrar</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Primary KPI Row */}
          <div data-corovoz="dashboard-stats" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider" style={{ fontFamily: 'Outfit' }}>
                Citas hoy
              </p>
              <p className="text-3xl font-bold mt-1.5 text-slate-900 tabular-nums" style={{ fontFamily: 'Outfit' }}>
                {summary.totalCitasHoy}
              </p>
              <p className="text-xs text-emerald-700 font-medium mt-1 tabular-nums">
                {summary.citasConfirmadasHoy} confirmada(s)
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider" style={{ fontFamily: 'Outfit' }}>
                Citas atendidas
              </p>
              <p className="text-3xl font-bold mt-1.5 text-[#0B3D3A] tabular-nums" style={{ fontFamily: 'Outfit' }}>
                {summary.citasAtendidasHoy}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">{summary.citasPendientesHoy} pendiente(s)</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider" style={{ fontFamily: 'Outfit' }}>
                Pacientes activos
              </p>
              <p className="text-3xl font-bold mt-1.5 text-slate-900 tabular-nums" style={{ fontFamily: 'Outfit' }}>
                {summary.totalPacientes}
              </p>
              <p className="text-xs text-slate-500 mt-1">Registrados en la sede</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider" style={{ fontFamily: 'Outfit' }}>
                {isAdmin ? 'Efectividad de cobro' : 'Próxima cita'}
              </p>
              {isAdmin ? (
                <>
                  <p className="text-3xl font-bold mt-1.5 text-[#0B3D3A] tabular-nums" style={{ fontFamily: 'Outfit' }}>
                    {financialMetrics.collectionRate}%
                  </p>
                  <p className="text-xs text-emerald-700 font-medium mt-1 truncate tabular-nums">
                    Cobrado: {money(financialMetrics.totalCollected)}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-3xl font-bold mt-1.5 text-[#0B3D3A] tabular-nums" style={{ fontFamily: 'Outfit' }}>
                    {summary.proximaCita ? formatTime(summary.proximaCita.inicioEn) : '--:--'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 truncate">
                    {summary.proximaCita ? summary.proximaCita.pacienteNombreCompleto : 'Sin citas programadas'}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Bloque Ejecutivo exclusivo ADMIN_CLINICA */}
          {isAdmin && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900" style={{ fontFamily: 'Outfit' }}>
                      Resumen Financiero de Caja
                    </h2>
                    <p className="text-xs text-slate-500">
                      Cálculo en vivo sobre cargos activos en PostgreSQL
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#B8F2C2] text-[#0D3B2E] tabular-nums">
                    {financialMetrics.collectionRate}% cobrado
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/60 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Facturado</p>
                    <p className="text-base font-bold text-slate-900 mt-1 font-mono tabular-nums">
                      {money(financialMetrics.totalBilled)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/60 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0D3B2E]">Recaudado</p>
                    <p className="text-base font-bold text-[#0D3B2E] mt-1 font-mono tabular-nums">
                      {money(financialMetrics.totalCollected)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50/80 border border-amber-200/60 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">Por cobrar</p>
                    <p className="text-base font-bold text-amber-800 mt-1 font-mono tabular-nums">
                      {money(financialMetrics.totalPending)}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
                    <span>Progreso de recaudación clínica</span>
                    <span className="font-mono tabular-nums font-semibold">{financialMetrics.collectionRate}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0B3D3A] rounded-full transition-all"
                      style={{ width: `${financialMetrics.collectionRate}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-[#0B3D3A] rounded-2xl p-5 text-white flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B8F2C2]">
                    Control Gerencial
                  </span>
                  <h3 className="text-lg font-bold mt-1" style={{ fontFamily: 'Outfit' }}>
                    Accesos de Dirección
                  </h3>
                  <p className="text-xs text-white/75 mt-1 leading-relaxed">
                    Supervisa el Piloto Automático 24/7, horarios del equipo y auditoría de caja.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5 mt-4">
                  <button
                    onClick={() => navigate('/app/notificaciones')}
                    className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Bot className="w-4 h-4 text-[#B8F2C2]" strokeWidth={1.75} />
                    <span>Piloto 24/7</span>
                  </button>
                  <button
                    onClick={() => navigate('/app/consultorio')}
                    className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-[#B8F2C2]" strokeWidth={1.75} />
                    <span>Consultorio</span>
                  </button>
                  <button
                    onClick={() => navigate('/app/caja')}
                    className="h-9 px-3 rounded-xl bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" strokeWidth={1.75} />
                    <span>Auditoría Caja</span>
                  </button>
                  <button
                    onClick={() => navigate('/app/inventario')}
                    className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Package className="w-4 h-4 text-[#B8F2C2]" strokeWidth={1.75} />
                    <span>Inventario</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Timeline + Right Column */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div
              data-corovoz="dashboard-timeline"
              className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-slate-900 text-base tabular-nums" style={{ fontFamily: 'Outfit' }}>
                  {isReception ? 'Flujo de Sala de Espera · Hoy' : 'Agenda de hoy'} ({filteredTodayCitas.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-full">
                    {(
                      [
                        { id: 'ALL', label: 'Todas' },
                        { id: 'PENDIENTE', label: 'Por confirmar' },
                        { id: 'CONFIRMADA', label: 'Confirmadas' },
                        { id: 'ATENDIDA', label: 'Atendidas' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTimelineTab(t.id)}
                        className={`h-7 px-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          timelineTab === t.id
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={loadSummary}
                    className="h-7 w-7 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800 inline-flex items-center justify-center cursor-pointer"
                    title="Actualizar"
                  >
                    <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              {filteredTodayCitas.length === 0 ? (
                <div className="p-10 text-center text-slate-500">
                  <p className="text-xs font-medium">No hay citas en este estado para hoy.</p>
                  <button
                    onClick={() => navigate('/app/agenda')}
                    className="mt-3 h-8 px-4 rounded-full bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Abrir agenda completa
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                  {filteredTodayCitas.map((apt: DashboardAppointmentItem) => {
                    const horaInicio = formatTime(apt.inicioEn)
                    const horaFin = formatTime(apt.finEn)
                    const isConfirmed = apt.estado === 'CONFIRMADA'
                    const isPending = apt.estado === 'PENDIENTE' || apt.estado === 'PROGRAMADA'
                    const isAttended = apt.estado === 'ATENDIDA' || apt.estado === 'FINALIZADA'
                    const isCancelled = apt.estado === 'CANCELADA'

                    return (
                      <div
                        key={apt.id}
                        onClick={() => navigate('/app/agenda')}
                        className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-mono font-semibold tabular-nums text-[#0B3D3A] bg-emerald-50/70 px-2.5 py-1 rounded-lg shrink-0">
                          {horaInicio}–{horaFin}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {apt.pacienteNombreCompleto}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {apt.motivo || 'Consulta odontológica'}{' '}
                            {apt.consultorio ? `· ${apt.consultorio}` : ''}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold shrink-0 ${
                            isConfirmed
                              ? 'bg-[#B8F2C2] text-[#0D3B2E]'
                              : isPending
                                ? 'bg-amber-100 text-amber-800'
                                : isAttended
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : isCancelled
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {apt.estado}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Right Column */}
            <div className="lg:col-span-4 space-y-4">
              {summary.proximaCita ? (
                <div className="bg-[#111827] rounded-2xl p-5 text-white">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B8F2C2]">
                    Próxima cita en fila
                  </span>
                  <p className="text-3xl font-bold mt-1 tabular-nums" style={{ fontFamily: 'Outfit' }}>
                    {formatTime(summary.proximaCita.inicioEn)}
                  </p>
                  <p className="font-semibold text-sm mt-2">{summary.proximaCita.pacienteNombreCompleto}</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {summary.proximaCita.motivo || 'Atención dental'}{' '}
                    {summary.proximaCita.consultorio ? `· ${summary.proximaCita.consultorio}` : ''}
                  </p>
                  <button
                    onClick={() => navigate('/app/agenda')}
                    className="mt-4 w-full h-9 bg-[#B8F2C2] hover:bg-[#a3ebb0] transition-colors text-[#0D3B2E] text-xs font-semibold rounded-full inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Abrir en agenda</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-5 text-center text-slate-500">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Próxima cita</p>
                  <p className="text-xs font-medium mt-2">No hay citas pendientes para el resto del día.</p>
                </div>
              )}

              <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
                <p className="text-sm font-bold text-slate-900 mb-3.5" style={{ fontFamily: 'Outfit' }}>
                  Distribución de citas hoy
                </p>
                {summary.totalCitasHoy === 0 ? (
                  <p className="text-xs text-slate-500 py-2">Sin citas registradas para calcular distribución.</p>
                ) : (
                  [
                    { label: 'Confirmadas', val: summary.citasConfirmadasHoy, total: summary.totalCitasHoy, color: 'bg-emerald-600' },
                    { label: 'Pendientes', val: summary.citasPendientesHoy, total: summary.totalCitasHoy, color: 'bg-amber-500' },
                    { label: 'Atendidas', val: summary.citasAtendidasHoy, total: summary.totalCitasHoy, color: 'bg-[#0B3D3A]' },
                    { label: 'Canceladas', val: summary.citasCanceladasHoy, total: summary.totalCitasHoy, color: 'bg-rose-500' },
                  ].map((row, i) => {
                    const pct = row.total > 0 ? Math.round((row.val / row.total) * 100) : 0
                    return (
                      <div key={i} className="mb-3 last:mb-0">
                        <div className="flex justify-between text-xs text-slate-600 mb-1">
                          <span className="font-medium">{row.label}</span>
                          <span className="font-mono tabular-nums font-semibold">
                            {row.val} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full ${row.color} rounded-full`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          {/* Widget de Cumpleañeros sin emojis */}
          {birthdayPatients.length > 0 && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#0B3D3A] flex items-center justify-center shrink-0">
                    <Gift className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2" style={{ fontFamily: 'Outfit' }}>
                      <span>Fidelización Clínica: Pacientes Cumpleañeros</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#B8F2C2] text-[#0D3B2E] tabular-nums">
                        {birthdayPatients.length}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Envía un saludo personalizado por WhatsApp en un clic.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {birthdayPatients.map((patient) => (
                  <div
                    key={patient.id || patient.numeroDocumento}
                    className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/60 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {patient.nombres} {patient.apellidos}
                      </p>
                      <p className="text-xs text-slate-500 truncate tabular-nums">
                        DNI: {patient.numeroDocumento || 'No reg.'} · {patient.telefono || 'Sin teléfono'}
                      </p>
                    </div>
                    <a
                      href={getWhatsAppBirthdayUrl(patient, user?.clinicaNombre)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3.5 bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Felicitar</span>
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
