import { useMemo, useState } from "react"
import {
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Home,
  LayoutGrid,
  List,
  MapPin,
  MessageCircle,
  RefreshCw,
  Search,
  Video,
  X,
} from "lucide-react"
import type { Appointment, SolicitudReprogramacion } from "../../types/appointment"
import {
  appointmentStateLabels,
  isUpcomingAppointment,
} from "../../utils/appointmentPresentation"
import { formatLimaDate, formatLimaTime } from "../../utils/appointmentRules"
import {
  downloadIcsFile,
  getClinicWhatsAppNumber,
  getGoogleCalendarUrl,
} from "../../services/notificationInnovations"

interface PatientCalendarDashboardProps {
  appointments: Appointment[]
  requests: SolicitudReprogramacion[]
  onRequestAppt: () => void
  onConfirmAppt: (id: string) => Promise<void>
  onCancelAppt: (id: string) => Promise<void>
  onOpenReprogramar: (c: Appointment) => void
  onCancelRequest: (id: string) => Promise<void>
  onJoinTeleconsulta?: (citaId: string) => void
}

type FilterTab = "all" | "presencial" | "virtual" | "requests"
type ViewMode = "week" | "list"

const START_HOUR = 8
const END_HOUR = 20
const HOUR_HEIGHT = 76
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i)

const DAY_LABELS = ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"]

function getLimaParts(iso: string) {
  try {
    const d = new Date(iso)
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Lima",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
    const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]))
    const year = Number(parts.year)
    const month = Number(parts.month)
    const day = Number(parts.day)
    const hour = Number(parts.hour === "24" ? "0" : parts.hour)
    const minute = Number(parts.minute)
    return {
      dateKey: `${parts.year}-${parts.month}-${parts.day}`,
      year,
      month,
      day,
      hour,
      minute,
      totalMinutes: hour * 60 + minute,
    }
  } catch {
    return null
  }
}

function getTodayLimaDate(): Date {
  const nowParts = getLimaParts(new Date().toISOString())
  if (!nowParts) return new Date()
  return new Date(nowParts.year, nowParts.month - 1, nowParts.day)
}

function startOfMonday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay() // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  d.setDate(d.getDate() + days)
  return d
}

function toDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function formatHourLabel(hour: number): string {
  if (hour === 12) return "12 PM"
  if (hour > 12) return `${hour - 12} PM`
  return `${hour} AM`
}

function formatMonthYear(date: Date): string {
  const str = new Intl.DateTimeFormat("es-PE", {
    month: "long",
    year: "numeric",
  }).format(date)
  return str.charAt(0).toUpperCase() + str.slice(1)
}

function formatShortMonth(date: Date): string {
  return new Intl.DateTimeFormat("es-PE", { month: "short" })
    .format(date)
    .replace(".", "")
    .toUpperCase()
}

function formatRangeLabel(start: Date, end: Date): string {
  const s = new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(start)
  const e = new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(end)
  return `${s} – ${e}`
}

function getInitials(name?: string): string {
  if (!name) return "DR"
  return name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

export default function PatientCalendarDashboard({
  appointments,
  requests,
  onRequestAppt,
  onConfirmAppt,
  onCancelAppt,
  onOpenReprogramar,
  onCancelRequest,
  onJoinTeleconsulta,
}: PatientCalendarDashboardProps) {
  const today = useMemo(() => getTodayLimaDate(), [])
  const todayKey = useMemo(() => toDateKey(today), [today])

  const nextUpcoming = useMemo(() => {
    const list = appointments
      .filter((a) => isUpcomingAppointment(a))
      .sort((a, b) => (a.inicioEn || "").localeCompare(b.inicioEn || ""))
    return list[0] || null
  }, [appointments])

  const [weekStart, setWeekStart] = useState<Date>(() => startOfMonday(today))
  const [filterTab, setFilterTab] = useState<FilterTab>("all")
  const [viewMode, setViewMode] = useState<ViewMode>("week")
  const [search, setSearch] = useState("")
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const pendingReqCount = useMemo(
    () => requests.filter((r) => r.estado === "PENDIENTE").length,
    [requests],
  )

  const pendingByApptId = useMemo(() => {
    const set = new Set<string>()
    for (const r of requests) {
      if (r.estado === "PENDIENTE") set.add(r.citaId)
    }
    return set
  }, [requests])

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  )

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase()
    return appointments.filter((a) => {
      if (filterTab === "presencial" && a.modalidad === "VIRTUAL") return false
      if (filterTab === "virtual" && a.modalidad !== "VIRTUAL") return false
      if (!q) return true
      const hay = `${a.motivo || ""} ${a.odontologoNombreCompleto || ""} ${a.consultorio || ""} ${a.estado || ""}`.toLowerCase()
      return hay.includes(q)
    })
  }, [appointments, filterTab, search])

  const appointmentsByDay = useMemo(() => {
    const map = new Map<string, Appointment[]>()
    for (const a of filteredAppointments) {
      // En la cuadrícula semanal no mostramos citas canceladas para que nunca tapen una cita nueva/activa en el mismo horario
      if (a.estado === "CANCELADA") continue
      const p = getLimaParts(a.inicioEn)
      if (!p) continue
      const list = map.get(p.dateKey) || []
      list.push(a)
      map.set(p.dateKey, list)
    }
    for (const [, list] of map) {
      list.sort((a, b) => (a.inicioEn || "").localeCompare(b.inicioEn || ""))
    }
    return map
  }, [filteredAppointments])

  const weekAppointmentsCount = useMemo(() => {
    let count = 0
    for (const d of weekDays) {
      count += appointmentsByDay.get(toDateKey(d))?.length || 0
    }
    return count
  }, [weekDays, appointmentsByDay])

  const upcomingList = useMemo(
    () =>
      filteredAppointments
        .filter((a) => isUpcomingAppointment(a))
        .sort((a, b) => (a.inicioEn || "").localeCompare(b.inicioEn || "")),
    [filteredAppointments],
  )

  const pastList = useMemo(
    () =>
      filteredAppointments
        .filter((a) => !isUpcomingAppointment(a))
        .sort((a, b) => (b.inicioEn || "").localeCompare(a.inicioEn || "")),
    [filteredAppointments],
  )

  const jumpToNextAppointment = () => {
    if (!nextUpcoming) return
    const p = getLimaParts(nextUpcoming.inicioEn)
    if (!p) return
    setWeekStart(startOfMonday(new Date(p.year, p.month - 1, p.day)))
    setViewMode("week")
    if (filterTab === "requests") setFilterTab("all")
  }

  const handleConfirm = async (id: string) => {
    setBusyId(id)
    try {
      await onConfirmAppt(id)
      setSelectedAppt((prev) =>
        prev && prev.id === id ? { ...prev, estado: "CONFIRMADA" } : prev,
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleCancel = async (id: string) => {
    setBusyId(id)
    try {
      await onCancelAppt(id)
      setSelectedAppt(null)
    } finally {
      setBusyId(null)
    }
  }

  const getEventStyle = (a: Appointment) => {
    if (a.estado === "CANCELADA") {
      return {
        card: "bg-slate-100/90 hover:bg-slate-200/70 border-slate-200 text-slate-500",
        sub: "text-slate-400",
        avatar: "bg-slate-300 text-slate-700",
        accent: "text-slate-500",
      }
    }
    if (a.modalidad === "VIRTUAL") {
      return {
        card: "bg-[#EBF3FF] hover:bg-[#DFEBFD] border-[#CBE0FF] text-slate-800",
        sub: "text-slate-500",
        avatar: "bg-sky-600 text-white",
        accent: "text-sky-700",
      }
    }
    if (a.estado === "CONFIRMADA") {
      return {
        card: "bg-[#ECFDF5] hover:bg-[#DDF9EC] border-[#A7F3D0] text-slate-800",
        sub: "text-slate-500",
        avatar: "bg-emerald-600 text-white",
        accent: "text-emerald-700",
      }
    }
    return {
      card: "bg-[#FFF4EC] hover:bg-[#FFEAD9] border-[#FCD9BD] text-slate-800",
      sub: "text-slate-500",
      avatar: "bg-amber-600 text-white",
      accent: "text-amber-700",
    }
  }

  return (
    <div className="space-y-4">
      {/* Breadcrumb + Top Header (Dribbble Calendar Dashboard style) */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <Home className="w-3.5 h-3.5" />
          <span>›</span>
          <span>CORONYX</span>
          <span>›</span>
          <span className="text-slate-700 font-medium">Mi Agenda</span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h1
            className="text-2xl font-bold text-slate-900 tracking-tight"
            style={{ fontFamily: "Outfit" }}
          >
            Mi Agenda
          </h1>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cita o doctor..."
                className="w-56 sm:w-64 pl-8.5 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-400 transition-all"
              />
            </div>

            {/* Quick view switcher */}
            <button
              onClick={() => setViewMode((v) => (v === "week" ? "list" : "week"))}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-all cursor-pointer"
              title="Cambiar entre vista calendario semanal y lista"
            >
              {viewMode === "week" ? (
                <>
                  <List className="w-3.5 h-3.5 text-slate-500" />
                  <span>Vista Lista</span>
                </>
              ) : (
                <>
                  <LayoutGrid className="w-3.5 h-3.5 text-slate-500" />
                  <span>Vista Semana</span>
                </>
              )}
            </button>

            {/* Primary CTA */}
            <button
              onClick={onRequestAppt}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-xl transition-all hover:brightness-110 shadow-xs cursor-pointer"
              style={{ backgroundColor: "#0B3D3A" }}
            >
              <CalendarPlus className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Solicitar cita</span>
            </button>
          </div>
        </div>

        {/* Underline Filter Tabs (All events | Presenciales | Virtuales | Reprogramaciones) */}
        <div className="flex items-center gap-6 border-b border-slate-200/80 overflow-x-auto">
          {[
            { id: "all" as const, label: "Todas las citas", count: appointments.length },
            {
              id: "presencial" as const,
              label: "Presenciales",
              count: appointments.filter((a) => a.modalidad !== "VIRTUAL").length,
            },
            {
              id: "virtual" as const,
              label: "Teleodontología",
              count: appointments.filter((a) => a.modalidad === "VIRTUAL").length,
            },
            {
              id: "requests" as const,
              label: "Reprogramaciones",
              count: pendingReqCount > 0 ? pendingReqCount : requests.length,
              highlight: pendingReqCount > 0,
            },
          ].map((t) => {
            const isActive = filterTab === t.id
            return (
              <button
                key={t.id}
                onClick={() => setFilterTab(t.id)}
                className={`relative pb-2.5 text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  isActive
                    ? "text-slate-900"
                    : "text-slate-400 hover:text-slate-700"
                }`}
              >
                <span>{t.label}</span>
                {t.count > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                      t.highlight
                        ? "bg-amber-100 text-amber-700"
                        : isActive
                          ? "bg-teal-50 text-teal-700"
                          : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {t.count}
                  </span>
                )}
                {isActive && (
                  <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-slate-900 rounded-full" />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB: REPROGRAMACIONES                                             */}
      {/* ================================================================= */}
      {filterTab === "requests" ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800" style={{ fontFamily: "Outfit" }}>
                Solicitudes de cambio de horario
              </h3>
              <p className="text-xs text-slate-400">
                Estado de tus peticiones enviadas a recepción en tiempo real.
              </p>
            </div>
          </div>

          {requests.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl">
              <RefreshCw className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-600">
                No tienes solicitudes de reprogramación
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Haz clic en cualquier cita de tu calendario si necesitas pedir otro horario.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {requests.map((req) => {
                const statusBadge = {
                  PENDIENTE: {
                    cls: "bg-amber-50 text-amber-700 border-amber-200",
                    label: "En revisión",
                  },
                  APROBADA: {
                    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
                    label: "Aprobada",
                  },
                  RECHAZADA: {
                    cls: "bg-rose-50 text-rose-700 border-rose-200",
                    label: "Rechazada",
                  },
                  CANCELADA: {
                    cls: "bg-slate-100 text-slate-600 border-slate-200",
                    label: "Cancelada",
                  },
                }[req.estado] || {
                  cls: "bg-slate-100 text-slate-600 border-slate-200",
                  label: req.estado,
                }

                return (
                  <div
                    key={req.id}
                    className="rounded-xl border border-slate-200/80 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-slate-300 transition-all"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-slate-800 text-sm">
                          Solicitud para Cita #{req.citaId}
                        </p>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        <strong>Nuevo horario solicitado:</strong>{" "}
                        {formatLimaDate(
                          req.nuevaFechaHoraInicio || req.nuevoInicioDeseado,
                        )}{" "}
                        ·{" "}
                        {formatLimaTime(
                          req.nuevaFechaHoraInicio || req.nuevoInicioDeseado,
                        )}{" "}
                        -{" "}
                        {formatLimaTime(
                          req.nuevaFechaHoraFin || req.nuevoFinDeseado,
                        )}
                      </p>
                      {req.motivo && (
                        <p className="text-xs text-slate-400 italic">
                          "{req.motivo}"
                        </p>
                      )}
                      {(req.resolucionMotivo || req.resolucionNota) && (
                        <p className="text-xs text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                          Respuesta clínica: {req.resolucionMotivo || req.resolucionNota}
                        </p>
                      )}
                    </div>

                    {req.estado === "PENDIENTE" && (
                      <button
                        onClick={() => onCancelRequest(req.id)}
                        className="text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg border border-slate-200 transition-colors self-start md:self-auto cursor-pointer"
                      >
                        Cancelar solicitud
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      ) : viewMode === "week" ? (
        /* ================================================================= */
        /* MAIN CALENDAR DASHBOARD CARD (DRIBBBLE WEEKLY TIME GRID)          */
        /* ================================================================= */
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Sub-header: Date Badge + Month/Range + Today Controls */}
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              {/* Mini Date Square Badge (exact Dribbble motif) */}
              <div className="w-11 h-11 rounded-xl border border-slate-200/90 overflow-hidden flex flex-col items-center justify-center bg-white shadow-2xs shrink-0">
                <span className="w-full text-center text-[9px] font-bold tracking-wider bg-slate-50 text-teal-700 border-b border-slate-100 py-0.5">
                  {formatShortMonth(today)}
                </span>
                <span className="text-sm font-extrabold text-slate-900 leading-none py-1">
                  {today.getDate()}
                </span>
              </div>
              <div>
                <h2
                  className="text-base font-bold text-slate-900 leading-tight"
                  style={{ fontFamily: "Outfit" }}
                >
                  {formatMonthYear(weekStart)}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {formatRangeLabel(weekDays[0], weekDays[6])}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {weekAppointmentsCount === 0 && nextUpcoming && (
                <button
                  onClick={jumpToNextAppointment}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 rounded-xl transition-colors cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Ir a mi próxima cita ({formatLimaDate(nextUpcoming.inicioEn)})</span>
                </button>
              )}

              {/* Segmented <- Hoy -> */}
              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
                <button
                  onClick={() => setWeekStart((d) => addDays(d, -7))}
                  className="px-2.5 py-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                  title="Semana anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setWeekStart(startOfMonday(today))}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 border-x border-slate-200 transition-colors cursor-pointer"
                >
                  Hoy
                </button>
                <button
                  onClick={() => setWeekStart((d) => addDays(d, 7))}
                  className="px-2.5 py-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                  title="Semana siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Weekly Grid */}
          <div className="overflow-x-auto">
            <div className="min-w-[820px]">
              {/* Day headers row */}
              <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b border-slate-200/80 bg-slate-50/50">
                <div className="flex items-center justify-center gap-1 py-2.5 border-r border-slate-100 text-slate-400">
                  <button
                    onClick={() => setWeekStart((d) => addDays(d, -7))}
                    className="p-0.5 hover:text-slate-700 cursor-pointer"
                    title="Semana anterior"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setWeekStart((d) => addDays(d, 7))}
                    className="p-0.5 hover:text-slate-700 cursor-pointer"
                    title="Semana siguiente"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {weekDays.map((d, idx) => {
                  const key = toDateKey(d)
                  const isToday = key === todayKey
                  const isSunday = idx === 6
                  return (
                    <div
                      key={key}
                      className={`py-2.5 px-2 text-center border-r last:border-r-0 border-slate-100 ${
                        isToday ? "bg-teal-50/60" : isSunday ? "bg-slate-50/90" : ""
                      }`}
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider ${
                          isToday
                            ? "text-teal-700"
                            : isSunday
                              ? "text-slate-400"
                              : "text-slate-500"
                        }`}
                      >
                        <span
                          className={
                            isToday
                              ? "inline-flex items-center justify-center w-5 h-5 rounded-full bg-teal-600 text-white text-[10px]"
                              : ""
                          }
                        >
                          {String(d.getDate()).padStart(2, "0")}
                        </span>
                        <span>{DAY_LABELS[idx]}</span>
                      </span>
                    </div>
                  )
                })}
              </div>

              {/* Time grid body */}
              <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] relative max-h-[560px] overflow-y-auto">
                {/* Time labels column */}
                <div className="border-r border-slate-100 bg-white">
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      style={{ height: HOUR_HEIGHT }}
                      className="pr-2.5 pt-1 text-right text-[11px] font-medium text-slate-400 border-b border-slate-100/70"
                    >
                      {formatHourLabel(h)}
                    </div>
                  ))}
                </div>

                {/* 7 Day columns */}
                {weekDays.map((d, idx) => {
                  const key = toDateKey(d)
                  const isSunday = idx === 6
                  const dayEvents = appointmentsByDay.get(key) || []

                  return (
                    <div
                      key={key}
                      className="relative border-r last:border-r-0 border-slate-100"
                      style={{
                        height: HOURS.length * HOUR_HEIGHT,
                        backgroundImage: isSunday
                          ? "repeating-linear-gradient(-45deg, transparent, transparent 7px, rgba(148, 163, 184, 0.11) 7px, rgba(148, 163, 184, 0.11) 8px)"
                          : undefined,
                        backgroundColor: isSunday ? "#FAFBFD" : "#FFFFFF",
                      }}
                    >
                      {/* Hour horizontal guide lines */}
                      {HOURS.map((h) => (
                        <div
                          key={h}
                          style={{ height: HOUR_HEIGHT }}
                          className="border-b border-slate-100/80"
                        />
                      ))}

                      {/* Event cards */}
                      {dayEvents.map((a) => {
                        const startP = getLimaParts(a.inicioEn)
                        const endP = getLimaParts(a.finEn)
                        if (!startP) return null

                        const startMin = Math.max(
                          START_HOUR * 60,
                          startP.totalMinutes,
                        )
                        const rawEndMin = endP
                          ? endP.totalMinutes
                          : startMin + 45
                        const durationMin = Math.max(30, rawEndMin - startMin)
                        const top =
                          ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT + 3
                        const height = Math.max(
                          56,
                          (durationMin / 60) * HOUR_HEIGHT - 6,
                        )

                        const styles = getEventStyle(a)
                        const hasPendingReq = pendingByApptId.has(a.id)

                        return (
                          <button
                            key={a.id}
                            onClick={() => setSelectedAppt(a)}
                            style={{ top, height }}
                            className={`absolute left-1.5 right-1.5 rounded-xl border p-2 text-left flex flex-col justify-between transition-all shadow-2xs hover:shadow-md cursor-pointer overflow-hidden ${styles.card}`}
                          >
                            <div className="min-w-0">
                              <p className="text-[11.5px] font-bold leading-snug line-clamp-2">
                                {a.motivo || "Consulta odontológica"}
                              </p>
                              <p className={`text-[10px] font-medium mt-0.5 ${styles.sub}`}>
                                {formatLimaTime(a.inicioEn)} – {formatLimaTime(a.finEn)}
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-1 pt-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`w-4 h-4 rounded-full text-[8px] font-bold flex items-center justify-center shrink-0 ${styles.avatar}`}
                                >
                                  {getInitials(a.odontologoNombreCompleto)}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold truncate inline-flex items-center gap-1 ${styles.accent}`}
                                >
                                  {a.modalidad === "VIRTUAL" ? (
                                    <>
                                      <Video className="w-2.5 h-2.5 shrink-0" />
                                      <span className="truncate">
                                        {a.enlaceTeleconsulta ? "en Meet" : "Virtual"}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                                      <span className="truncate">
                                        {a.consultorio || "Consultorio"}
                                      </span>
                                    </>
                                  )}
                                </span>
                              </div>
                              {hasPendingReq && (
                                <span
                                  className="w-2 h-2 rounded-full bg-indigo-500 shrink-0"
                                  title="Reprogramación en revisión"
                                />
                              )}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Subtle legend footer */}
          <div className="px-5 py-2.5 bg-slate-50/60 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#ECFDF5] border border-[#A7F3D0]" />
                Confirmada presencial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#FFF4EC] border border-[#FCD9BD]" />
                Programada presencial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#EBF3FF] border border-[#CBE0FF]" />
                Teleodontología (Virtual)
              </span>
            </div>
            <span className="text-slate-400">
              Haz clic en cualquier cita para confirmar, unirte o reprogramar
            </span>
          </div>
        </div>
      ) : (
        /* ================================================================= */
        /* LIST VIEW (UPCOMING + HISTORY)                                    */
        /* ================================================================= */
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 shadow-2xs">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Próximas citas ({upcomingList.length})
            </p>
            {upcomingList.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
                <Calendar className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-600">
                  No tienes citas próximas con este filtro
                </p>
                <button
                  onClick={onRequestAppt}
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer"
                  style={{ backgroundColor: "#0B3D3A" }}
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Solicitar nueva cita</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {upcomingList.map((a) => {
                  const hasPendingReq = pendingByApptId.has(a.id)
                  const p = getLimaParts(a.inicioEn)
                  const dateObj = p ? new Date(p.year, p.month - 1, p.day) : today
                  return (
                    <div
                      key={a.id}
                      onClick={() => setSelectedAppt(a)}
                      className="rounded-xl border border-slate-200/80 hover:border-teal-300 hover:shadow-xs p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl border border-slate-200 overflow-hidden flex flex-col items-center justify-center bg-white shrink-0">
                          <span className="w-full text-center text-[9px] font-bold bg-teal-50 text-teal-700 py-0.5">
                            {formatShortMonth(dateObj)}
                          </span>
                          <span className="text-sm font-extrabold text-slate-900 py-0.5">
                            {dateObj.getDate()}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-slate-800 text-sm truncate">
                              {a.motivo || "Consulta odontológica"}
                            </p>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                a.modalidad === "VIRTUAL"
                                  ? "bg-sky-50 text-sky-700 border border-sky-200"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {a.modalidad === "VIRTUAL" ? (
                                <Video className="w-2.5 h-2.5" />
                              ) : (
                                <Building2 className="w-2.5 h-2.5" />
                              )}
                              {a.modalidad === "VIRTUAL" ? "Virtual" : "Presencial"}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                a.estado === "CONFIRMADA"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                              }`}
                            >
                              {a.estado === "CONFIRMADA" ? "Confirmada" : "Programada"}
                            </span>
                            {hasPendingReq && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                Reprogramación en revisión
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            Dr(a). {a.odontologoNombreCompleto || "Asignado"} ·{" "}
                            {formatLimaTime(a.inicioEn)} – {formatLimaTime(a.finEn)} ·{" "}
                            {a.consultorio || "Consultorio"}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-teal-700 shrink-0">
                        Ver detalles →
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Historial */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
            <div className="px-5 py-3.5 border-b border-slate-100">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Historial de citas ({pastList.length})
              </p>
            </div>
            {pastList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No hay citas finalizadas o canceladas en tu historial.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60">
                      {["Fecha", "Procedimiento", "Doctor", "Modalidad", "Estado"].map(
                        (h) => (
                          <th
                            key={h}
                            className="text-left text-[11px] text-slate-400 font-semibold uppercase tracking-wider px-5 py-3"
                          >
                            {h}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {pastList.map((a) => (
                      <tr
                        key={a.id}
                        className="border-b border-slate-50 hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatLimaDate(a.inicioEn)} · {formatLimaTime(a.inicioEn)}
                        </td>
                        <td className="px-5 py-3 text-xs font-semibold text-slate-700">
                          {a.motivo || "Consulta"}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500">
                          Dr(a). {a.odontologoNombreCompleto || "Asignado"}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              a.modalidad === "VIRTUAL"
                                ? "bg-sky-50 text-sky-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {a.modalidad === "VIRTUAL" ? "Virtual" : "Presencial"}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              a.estado === "FINALIZADA"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-600"
                            }`}
                          >
                            {appointmentStateLabels[a.estado] || a.estado}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* APPOINTMENT DETAIL MODAL (CLICKING ANY EVENT IN THE CALENDAR)     */}
      {/* ================================================================= */}
      {selectedAppt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setSelectedAppt(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="px-5 py-4 text-white flex items-start justify-between gap-3"
              style={{ background: "linear-gradient(135deg, #0B3D3A, #16655F)" }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/15 text-emerald-200">
                    {appointmentStateLabels[selectedAppt.estado] || selectedAppt.estado}
                  </span>
                  <span className="text-[10px] font-semibold text-white/75 inline-flex items-center gap-1">
                    {selectedAppt.modalidad === "VIRTUAL" ? (
                      <>
                        <Video className="w-3 h-3" /> Teleodontología
                      </>
                    ) : (
                      <>
                        <Building2 className="w-3 h-3" /> Presencial
                      </>
                    )}
                  </span>
                </div>
                <h3 className="text-base font-bold leading-snug" style={{ fontFamily: "Outfit" }}>
                  {selectedAppt.motivo || "Consulta odontológica"}
                </h3>
              </div>
              <button
                onClick={() => setSelectedAppt(null)}
                className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                    Fecha
                  </span>
                  <span className="font-bold text-slate-800 mt-0.5 block">
                    {formatLimaDate(selectedAppt.inicioEn)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                    Horario (Lima)
                  </span>
                  <span className="font-bold text-slate-800 mt-0.5 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-teal-600" />
                    {formatLimaTime(selectedAppt.inicioEn)} – {formatLimaTime(selectedAppt.finEn)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 col-span-2 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                      Especialista &amp; Ubicación
                    </span>
                    <span className="font-bold text-slate-800 mt-0.5 block">
                      Dr(a). {selectedAppt.odontologoNombreCompleto || "Odontólogo asignado"} ·{" "}
                      {selectedAppt.consultorio || "Consultorio general"}
                    </span>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-teal-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {getInitials(selectedAppt.odontologoNombreCompleto)}
                  </div>
                </div>
              </div>

              {/* Primary Clinical Actions */}
              {!["CANCELADA", "FINALIZADA"].includes(selectedAppt.estado) && (
                <div className="space-y-2">
                  {selectedAppt.modalidad === "VIRTUAL" && (
                    selectedAppt.enlaceTeleconsulta ? (
                      <a
                        href={selectedAppt.enlaceTeleconsulta}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-xs"
                      >
                        <Video className="w-4 h-4" />
                        <span>Unirse a Google Meet</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      onJoinTeleconsulta && (
                        <button
                          onClick={() => {
                            const id = selectedAppt.id
                            setSelectedAppt(null)
                            onJoinTeleconsulta(id)
                          }}
                          className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <Video className="w-4 h-4" />
                          <span>Ingresar a Sala Virtual</span>
                        </button>
                      )
                    )
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    {selectedAppt.estado === "PROGRAMADA" && (
                      <button
                        disabled={busyId === selectedAppt.id}
                        onClick={() => handleConfirm(selectedAppt.id)}
                        className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Confirmar asistencia</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        const appt = selectedAppt
                        setSelectedAppt(null)
                        onOpenReprogramar(appt)
                      }}
                      className={`py-2 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        selectedAppt.estado !== "PROGRAMADA" ? "col-span-2" : ""
                      }`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Solicitar reprogramación</span>
                    </button>
                  </div>

                  {/* Calendar & WhatsApp Sync */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <a
                      href={getGoogleCalendarUrl({
                        title: `Cita Odontológica: ${selectedAppt.motivo || "Consulta"} - Coronyx`,
                        start: selectedAppt.inicioEn,
                        end: selectedAppt.finEn,
                        details: `Atención con Dr(a). ${selectedAppt.odontologoNombreCompleto || "Odontólogo Coronyx"}.`,
                        location:
                          selectedAppt.modalidad === "VIRTUAL"
                            ? "Teleodontología Coronyx (Google Meet)"
                            : "Centro Odontológico Coronyx",
                        meetUrl: selectedAppt.enlaceTeleconsulta,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Google Cal</span>
                    </a>
                    <button
                      onClick={() =>
                        downloadIcsFile({
                          title: `Cita Odontológica: ${selectedAppt.motivo || "Consulta"} - Coronyx`,
                          start: selectedAppt.inicioEn,
                          end: selectedAppt.finEn,
                          details: `Atención con Dr(a). ${selectedAppt.odontologoNombreCompleto || "Odontólogo Coronyx"}.`,
                          location:
                            selectedAppt.modalidad === "VIRTUAL"
                              ? "Teleodontología Coronyx (Google Meet)"
                              : "Centro Odontológico Coronyx",
                          meetUrl: selectedAppt.enlaceTeleconsulta,
                        })
                      }
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Guardar .ics</span>
                    </button>
                    <a
                      href={`https://wa.me/${getClinicWhatsAppNumber()}?text=${encodeURIComponent(
                        `Hola Coronyx Dental, consulto sobre mi cita del ${formatLimaDate(selectedAppt.inicioEn)} a las ${formatLimaTime(selectedAppt.inicioEn)}.`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>

                  {/* Cancel appointment */}
                  <button
                    disabled={busyId === selectedAppt.id}
                    onClick={() => handleCancel(selectedAppt.id)}
                    className="w-full py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl border border-rose-200/80 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancelar esta cita
                  </button>
                </div>
              )}

              {selectedAppt.estado === "CONFIRMADA" && (
                <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200/70 rounded-xl px-3 py-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Tu asistencia ya está confirmada. Te esperamos puntualmente.</span>
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
