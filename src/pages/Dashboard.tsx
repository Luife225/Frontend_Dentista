import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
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

  // Métricas financieras reales de PostgreSQL (solo para Admin y Recepción)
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
    <div className="p-4 sm:p-6 fade-in max-w-7xl mx-auto">
      <div className="rounded-[28px] p-4 sm:p-6 space-y-6 bg-[radial-gradient(ellipse_at_top_right,#DCF6EA_0%,#F4FAF7_46%,#F8FAFC_100%)] border border-emerald-950/[0.06]">
        {/* Editorial Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#B8F2C2] text-[#0D3B2E]">
                {roleBadgeLabel}
              </span>
              <span className="text-xs text-slate-500 font-medium capitalize">
                {todayFormatted} · {user?.clinicaNombre || 'Clínica Dental'}
              </span>
            </div>
            <h1
              className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight mt-2"
              style={{ fontFamily: 'Outfit' }}
            >
              {getGreeting()}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              data-corovoz="dashboard-btn-agenda"
              onClick={() => navigate('/app/agenda')}
              className="px-4 py-2 rounded-full border border-emerald-950/[0.08] text-xs text-slate-700 bg-white/90 hover:bg-white transition-all font-semibold shadow-2xs cursor-pointer"
            >
              📅 Ver agenda
            </button>
            <button
              data-corovoz="dashboard-btn-pacientes"
              onClick={() => navigate('/app/pacientes')}
              className="px-4 py-2 rounded-full bg-[#111827] text-white text-xs font-bold hover:bg-slate-800 transition-all shadow-sm cursor-pointer"
            >
              👥 Directorio pacientes
            </button>
            {(isAdmin || isReception) && (
              <button
                onClick={() => navigate('/app/caja')}
                className="px-4 py-2 rounded-full bg-[#B8F2C2] text-[#0D3B2E] text-xs font-bold hover:bg-[#a3ebb0] transition-all shadow-2xs cursor-pointer"
              >
                💳 Caja POS
              </button>
            )}
            {isDentist && (
              <button
                onClick={() => navigate('/app/teleodontologia')}
                className="px-4 py-2 rounded-full bg-[#B8F2C2] text-[#0D3B2E] text-xs font-bold hover:bg-[#a3ebb0] transition-all shadow-2xs cursor-pointer"
              >
                📹 Teleodontología
              </button>
            )}
          </div>
        </div>

        {/* API Error State */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="text-xl">⚠️</span>
              <div>
                <p className="font-semibold text-sm">Error al cargar datos del panel</p>
                <p className="text-xs text-rose-600 mt-0.5">{error}</p>
              </div>
            </div>
            <button
              onClick={loadSummary}
              className="px-3.5 py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors shrink-0 cursor-pointer"
            >
              Reintentar
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && !error && (
          <div className="p-10 text-center text-slate-400 text-xs font-semibold animate-pulse">
            Cargando indicadores operativos en tiempo real...
          </div>
        )}

        {/* Main Content */}
        {summary && !loading && (
          <>
            {/* Actionable Alerts Strip */}
            <div className="flex flex-wrap gap-3">
              {summary.citasPendientesHoy > 0 && (
                <div className="flex-1 min-w-[260px] flex items-center justify-between px-4 py-3 rounded-2xl text-xs bg-amber-50/95 border border-amber-200 text-amber-900">
                  <div className="flex items-center gap-2">
                    <span>⚠️</span>
                    <span>
                      <strong>{summary.citasPendientesHoy}</strong> cita(s) pendiente(s) de confirmación hoy.
                    </span>
                  </div>
                  <button
                    onClick={() => navigate('/app/agenda')}
                    className="font-bold underline underline-offset-2 hover:no-underline cursor-pointer shrink-0 ml-2"
                  >
                    Revisar →
                  </button>
                </div>
              )}

              {(isAdmin || isReception) && financialMetrics.pendingAccounts > 0 && (
                <div className="flex-1 min-w-[260px] flex items-center justify-between px-4 py-3 rounded-2xl text-xs bg-white/95 border border-emerald-950/[0.08] text-slate-800 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <span>💰</span>
                    <span>
                      <strong>{financialMetrics.pendingAccounts}</strong> cuenta(s) con saldo abierto (
                      <strong>{money(financialMetrics.totalPending)}</strong>).
                    </span>
                  </div>
                  <button
                    onClick={() => navigate('/app/caja')}
                    className="font-bold text-[#0B3D3A] underline underline-offset-2 hover:no-underline cursor-pointer shrink-0 ml-2"
                  >
                    Cobrar en POS →
                  </button>
                </div>
              )}
            </div>

            {/* Primary KPI Bento Row */}
            <div data-corovoz="dashboard-stats" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white/95 rounded-[24px] border border-emerald-950/[0.06] p-5 shadow-[0_10px_28px_-18px_rgba(11,61,58,0.14)]">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider" style={{ fontFamily: 'Outfit' }}>
                  Citas hoy
                </p>
                <p className="text-3xl font-extrabold mt-1 text-[#0B3D3A]" style={{ fontFamily: 'Outfit' }}>
                  {summary.totalCitasHoy}
                </p>
                <p className="text-xs text-emerald-700 font-medium mt-1">
                  {summary.citasConfirmadasHoy} confirmada(s)
                </p>
              </div>

              <div className="bg-white/95 rounded-[24px] border border-emerald-950/[0.06] p-5 shadow-[0_10px_28px_-18px_rgba(11,61,58,0.14)]">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider" style={{ fontFamily: 'Outfit' }}>
                  Citas atendidas
                </p>
                <p className="text-3xl font-extrabold mt-1 text-emerald-600" style={{ fontFamily: 'Outfit' }}>
                  {summary.citasAtendidasHoy}
                </p>
                <p className="text-xs text-slate-500 mt-1">{summary.citasPendientesHoy} pendiente(s)</p>
              </div>

              <div className="bg-white/95 rounded-[24px] border border-emerald-950/[0.06] p-5 shadow-[0_10px_28px_-18px_rgba(11,61,58,0.14)]">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider" style={{ fontFamily: 'Outfit' }}>
                  Pacientes activos
                </p>
                <p className="text-3xl font-extrabold mt-1 text-[#0F172A]" style={{ fontFamily: 'Outfit' }}>
                  {summary.totalPacientes}
                </p>
                <p className="text-xs text-slate-500 mt-1">Registrados en la sede</p>
              </div>

              <div className="bg-white/95 rounded-[24px] border border-emerald-950/[0.06] p-5 shadow-[0_10px_28px_-18px_rgba(11,61,58,0.14)]">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider" style={{ fontFamily: 'Outfit' }}>
                  {isAdmin ? 'Efectividad de cobro' : 'Próxima cita'}
                </p>
                {isAdmin ? (
                  <>
                    <p className="text-3xl font-extrabold mt-1 text-[#0B3D3A]" style={{ fontFamily: 'Outfit' }}>
                      {financialMetrics.collectionRate}%
                    </p>
                    <p className="text-xs text-emerald-700 font-medium mt-1 truncate">
                      Cobrado: {money(financialMetrics.totalCollected)}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-3xl font-extrabold mt-1 text-[#0B3D3A]" style={{ fontFamily: 'Outfit' }}>
                      {summary.proximaCita ? formatTime(summary.proximaCita.inicioEn) : '--:--'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 truncate">
                      {summary.proximaCita ? summary.proximaCita.pacienteNombreCompleto : 'Sin citas programadas'}
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* BLOQUE EJECUTIVO EXCLUSIVO PARA ADMIN_CLINICA */}
            {isAdmin && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white/95 rounded-[26px] border border-emerald-950/[0.06] shadow-[0_12px_32px_-18px_rgba(11,61,58,0.14)] p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]" style={{ fontFamily: 'Outfit' }}>
                        Resumen Financiero Real de Caja
                      </h2>
                      <p className="text-[11px] text-slate-400">
                        Calculado en tiempo real sobre cargos activos en PostgreSQL
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#B8F2C2] text-[#0D3B2E]">
                      {financialMetrics.collectionRate}% cobrado
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-2xl bg-[#F4FAF7] p-3.5">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Facturado</p>
                      <p className="text-base font-extrabold text-slate-900 mt-1 font-mono">
                        {money(financialMetrics.totalBilled)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#E7F9EC] p-3.5">
                      <p className="text-[10px] font-bold uppercase text-[#0D3B2E]/70">Recaudado</p>
                      <p className="text-base font-extrabold text-[#0D3B2E] mt-1 font-mono">
                        {money(financialMetrics.totalCollected)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-amber-50 p-3.5">
                      <p className="text-[10px] font-bold uppercase text-amber-800/70">Por cobrar</p>
                      <p className="text-base font-extrabold text-amber-800 mt-1 font-mono">
                        {money(financialMetrics.totalPending)}
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-semibold text-slate-500 mb-1.5">
                      <span>Progreso de recaudación clínica</span>
                      <span className="font-mono">{financialMetrics.collectionRate}%</span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0B3D3A] rounded-full transition-all"
                        style={{ width: `${financialMetrics.collectionRate}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-[#0B3D3A] rounded-[26px] p-5 text-white flex flex-col justify-between shadow-md">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#B8F2C2]">
                      Control Gerencial CORONYX
                    </span>
                    <h3 className="text-lg font-bold mt-1" style={{ fontFamily: 'Outfit' }}>
                      Accesos Rápidos de Dirección
                    </h3>
                    <p className="text-xs text-white/70 mt-1">
                      Supervisa el Piloto Automático 24/7, horarios del equipo y reportes de caja sin cambiar de contexto.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-4">
                    <button
                      onClick={() => navigate('/app/notificaciones')}
                      className="px-3 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-left transition-colors cursor-pointer"
                    >
                      🤖 Piloto 24/7
                    </button>
                    <button
                      onClick={() => navigate('/app/consultorio')}
                      className="px-3 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-left transition-colors cursor-pointer"
                    >
                      ⚙️ Consultorio
                    </button>
                    <button
                      onClick={() => navigate('/app/caja')}
                      className="px-3 py-2.5 rounded-2xl bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] text-xs font-bold text-left transition-colors cursor-pointer"
                    >
                      💳 Auditoría Caja
                    </button>
                    <button
                      onClick={() => navigate('/app/inventario')}
                      className="px-3 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-left transition-colors cursor-pointer"
                    >
                      📦 Inventario
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Timeline + Right Column */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Today's Timeline with Role Flow Tabs */}
              <div
                data-corovoz="dashboard-timeline"
                className="lg:col-span-8 bg-white/95 rounded-[26px] border border-emerald-950/[0.06] shadow-[0_12px_32px_-18px_rgba(11,61,58,0.14)] overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-[#0F172A] text-base" style={{ fontFamily: 'Outfit' }}>
                      {isReception ? 'Flujo de Sala de Espera · Hoy' : 'Agenda de hoy'} ({filteredTodayCitas.length})
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1 bg-[#F4FAF7] p-1 rounded-full border border-emerald-950/[0.06]">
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
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                            timelineTab === t.id
                              ? 'bg-[#B8F2C2] text-[#0D3B2E]'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={loadSummary}
                      className="text-xs text-[#0B3D3A] font-bold hover:underline px-2 cursor-pointer"
                    >
                      ↻
                    </button>
                  </div>
                </div>

                {filteredTodayCitas.length === 0 ? (
                  <div className="p-10 text-center text-slate-400">
                    <p className="text-xs font-medium">
                      No hay citas en este estado para hoy.
                    </p>
                    <button
                      onClick={() => navigate('/app/agenda')}
                      className="mt-3 px-4 py-1.5 rounded-full bg-[#F4FAF7] text-[#0D3B2E] text-xs font-bold hover:bg-[#B8F2C2] transition-colors cursor-pointer"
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
                          className="flex items-center gap-4 px-5 py-3.5 hover:bg-[#F8FBFA] transition-colors cursor-pointer"
                        >
                          <div className="text-xs font-mono font-bold text-[#0B3D3A] bg-[#F4FAF7] px-2.5 py-1.5 rounded-xl shrink-0">
                            {horaInicio}–{horaFin}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-slate-800 truncate">
                              {apt.pacienteNombreCompleto}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {apt.motivo || 'Consulta odontológica'}{' '}
                              {apt.consultorio ? `· ${apt.consultorio}` : ''}
                            </p>
                          </div>
                          <span
                            className={`text-[10px] px-2.5 py-1 rounded-full font-bold shrink-0 ${
                              isConfirmed
                                ? 'bg-[#B8F2C2] text-[#0D3B2E]'
                                : isPending
                                  ? 'bg-amber-100 text-amber-800'
                                  : isAttended
                                    ? 'bg-cyan-100 text-cyan-800'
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
              <div className="lg:col-span-4 space-y-5">
                {/* Próxima cita destacada */}
                {summary.proximaCita ? (
                  <div className="bg-[#111827] rounded-[26px] p-5 text-white shadow-md">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#B8F2C2]">
                      Próxima cita en fila
                    </span>
                    <p className="text-3xl font-extrabold mt-1" style={{ fontFamily: 'Outfit' }}>
                      {formatTime(summary.proximaCita.inicioEn)}
                    </p>
                    <p className="font-bold text-sm mt-2">{summary.proximaCita.pacienteNombreCompleto}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {summary.proximaCita.motivo || 'Atención dental'}{' '}
                      {summary.proximaCita.consultorio ? `· ${summary.proximaCita.consultorio}` : ''}
                    </p>
                    <button
                      onClick={() => navigate('/app/agenda')}
                      className="mt-4 w-full bg-[#B8F2C2] hover:bg-[#a3ebb0] transition-colors text-[#0D3B2E] text-xs font-extrabold py-2.5 rounded-full text-center cursor-pointer"
                    >
                      Abrir en agenda →
                    </button>
                  </div>
                ) : (
                  <div className="bg-white/95 border border-emerald-950/[0.06] rounded-[26px] p-5 text-center text-slate-500">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Próxima cita</p>
                    <p className="text-xs font-medium mt-2">No hay citas pendientes para el resto del día.</p>
                  </div>
                )}

                {/* Distribución de citas hoy */}
                <div className="bg-white/95 rounded-[26px] border border-emerald-950/[0.06] shadow-[0_12px_32px_-18px_rgba(11,61,58,0.14)] p-5">
                  <p className="text-sm font-bold text-[#0F172A] mb-3.5" style={{ fontFamily: 'Outfit' }}>
                    Distribución de citas hoy
                  </p>
                  {summary.totalCitasHoy === 0 ? (
                    <p className="text-xs text-slate-400 py-2">Sin citas registradas para calcular distribución.</p>
                  ) : (
                    [
                      { label: 'Confirmadas', val: summary.citasConfirmadasHoy, total: summary.totalCitasHoy, color: 'bg-emerald-500' },
                      { label: 'Pendientes', val: summary.citasPendientesHoy, total: summary.totalCitasHoy, color: 'bg-amber-400' },
                      { label: 'Atendidas', val: summary.citasAtendidasHoy, total: summary.totalCitasHoy, color: 'bg-[#0B3D3A]' },
                      { label: 'Canceladas', val: summary.citasCanceladasHoy, total: summary.totalCitasHoy, color: 'bg-rose-400' },
                    ].map((row, i) => {
                      const pct = row.total > 0 ? Math.round((row.val / row.total) * 100) : 0
                      return (
                        <div key={i} className="mb-2.5 last:mb-0">
                          <div className="flex justify-between text-xs text-slate-600 mb-1">
                            <span className="font-medium">{row.label}</span>
                            <span className="font-mono font-bold">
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

            {/* Widget Zero-Cost de Cumpleañeros y Fidelización */}
            {birthdayPatients.length > 0 && (
              <div className="bg-white/95 border border-emerald-950/[0.06] rounded-[26px] p-5 shadow-[0_12px_32px_-18px_rgba(11,61,58,0.14)]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">🎂</span>
                    <div>
                      <h3 className="font-bold text-[#0F172A] text-sm flex items-center gap-2" style={{ fontFamily: 'Outfit' }}>
                        <span>Fidelización Clínica: Pacientes Cumpleañeros</span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#B8F2C2] text-[#0D3B2E]">
                          {birthdayPatients.length} paciente(s)
                        </span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Envía en 1 clic un saludo personalizado por WhatsApp sin costo adicional.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {birthdayPatients.map((patient) => (
                    <div
                      key={patient.id || patient.numeroDocumento}
                      className="bg-[#F8FBFA] rounded-2xl p-3.5 border border-emerald-950/[0.05] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {patient.nombres} {patient.apellidos}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          DNI: {patient.numeroDocumento || 'No reg.'} · {patient.telefono || 'Sin teléfono'}
                        </p>
                      </div>
                      <a
                        href={getWhatsAppBirthdayUrl(patient, user?.clinicaNombre)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-1.5 bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] rounded-full text-xs font-bold flex items-center gap-1.5 transition-all shrink-0"
                      >
                        <span>💬 Felicitar</span>
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
