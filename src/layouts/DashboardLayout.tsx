import { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import {
  Search,
  Bell,
  ChevronLeft,
  LogOut,
  ArrowLeft,
  ArrowRight,
  Command,
} from 'lucide-react'
import { useAuth, type Role } from '../contexts/AuthContext'
import { MODULE_ROLES, type ModuleId } from '../routes/moduleAccess'
import {
  getUnreadCount,
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  type NotificationDto,
} from '../services/notificationService'
import { fetchPatientsFromApi, type BackendPatientDto } from '../services/patientService'
const AIAssistant = lazy(() => import('../components/features/AIAssistant'))
const CoroVozStageOverlay = lazy(() => import('../components/features/CoroVozStageOverlay'))
const AgendarCitaModal = lazy(() => import('../components/agenda/AgendarCitaModal'))
import { CoroVozProvider, useCoroVoz, useCoroVozStage } from '../contexts/CoroVozContext'
import coronixLogo from '../imports/coronixLogoData'
import { useSmartPolling } from '../hooks/useSmartPolling'
import { useDebouncedValue } from '../hooks/useDebouncedValue'

// ─── Types ────────────────────────────────────────────────────────────────────

interface NavItem {
  id: ModuleId
  label: string
  iconPath: string
  group: string
  route: string
}

// ─── CORONYX isotope SVG ──────────────────────────────────────────────────────

function CoroNyxIsotope({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <defs>
        <linearGradient
          id="cxG"
          x1="4"
          y1="4"
          x2="32"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#5FC9BE" />
          <stop offset="100%" stopColor="#0B3D3A" />
        </linearGradient>
      </defs>
      <path
        d="M27 5.5 A13.5 13.5 0 1 0 27 30.5"
        stroke="url(#cxG)"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="28.5" cy="4.5" r="1.6" fill="#5FC9BE" />
      <circle cx="31.5" cy="7.5" r="1" fill="#5FC9BE" opacity="0.55" />
      <path
        d="M18 11 C15.5 11 13.5 13 13.5 15.8 L14 22.8 C14.1 23.7 14.7 24.2 15.6 24.2 C16.5 24.2 17 23.4 18 23.4 C19 23.4 19.5 24.2 20.4 24.2 C21.3 24.2 21.9 23.7 22 22.8 L22.5 15.8 C22.5 13 20.5 11 18 11 Z"
        fill="url(#cxG)"
        opacity="0.92"
      />
      <polyline
        points="14,12 15.2,8.5 18,11 20.8,8.5 22,12"
        stroke="#5FC9BE"
        strokeWidth="1.4"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  )
}

function NavIcon({ d }: { d: string }) {
  return (
    <svg
      className="w-4 h-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  )
}

// ─── Navigation config ────────────────────────────────────────────────────────

const ALL_NAV: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    group: "Principal",
    iconPath:
      "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
    route: "/app/dashboard",
  },

  {
    id: "agenda",
    label: "Agenda",
    group: "Principal",
    iconPath:
      "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
    route: "/app/agenda",
  },

  {
    id: "pacientes",
    label: "Pacientes",
    group: "Principal",
    iconPath:
      "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z",
    route: "/app/pacientes",
  },

  {
    id: "teleodontologia",
    label: "Teleodontología",
    group: "Principal",
    iconPath:
      "M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z",
    route: "/app/teleodontologia",
  },

  {
    id: "notificaciones",
    label: "Recordatorios",
    group: "Gestión",
    iconPath:
      "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9",
    route: "/app/notificaciones",
  },

  {
    id: "inventario",
    label: "Inventario",
    group: "Gestión",
    iconPath: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
    route: "/app/inventario",
  },

  {
    id: "caja",
    label: "Caja y reportes",
    group: "Gestión",
    iconPath:
      "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
    route: "/app/caja",
  },

  {
    id: "consultorio",
    label: "Configuración",
    group: "Sistema",
    iconPath:
      "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z",
    route: "/app/consultorio",
  },

  {
    id: "solicitudes",
    label: "Mesa de Ayuda",
    group: "Gestión",
    iconPath:
      "M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z",
    route: "/app/solicitudes",
  },
]

const ROLE_META: Record<Role, {
  label: string
  color: string
  avatarBg: string
}> = {
  SUPER_ADMIN: {
    label: "Soporte Técnico TI",
    color: "text-amber-400",
    avatarBg: "from-amber-400 to-orange-600",
  },

  ODONTOLOGO: {
    label: "Odontólogo",
    color: "text-cyan-400",
    avatarBg: "from-cyan-400 to-cyan-600",
  },

  RECEPCIONISTA: {
    label: "Recepcionista",
    color: "text-violet-400",
    avatarBg: "from-violet-400 to-violet-600",
  },

  ADMIN_CLINICA: {
    label: "Administrador",
    color: "text-slate-300",
    avatarBg: "from-slate-400 to-slate-600",
  },

  PACIENTE: {
    label: "Paciente",
    color: "text-emerald-400",
    avatarBg: "from-emerald-400 to-emerald-600",
  },
}

const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Soporte Técnico TI",
  ODONTOLOGO: "Odontólogo",
  RECEPCIONISTA: "Recepcionista",
  ADMIN_CLINICA: "Administrador",
  PACIENTE: "Paciente",
}

const TITLES: Record<ModuleId, string> = {
  dashboard: "Dashboard",
  agenda: "Agenda",
  pacientes: "Pacientes",

  teleodontologia: "Teleodontología",
  notificaciones: "Notificaciones",

  inventario: "Inventario",
  caja: "Caja y Reportes",
  consultorio: "Configuración",
  solicitudes: "Mesa de Ayuda",
}

const STATIC_BADGES: Partial<Record<ModuleId, number>> = {}

// Map route path segments to module IDs

const ROUTE_TO_MODULE: Record<string, ModuleId> = {
  dashboard: "dashboard",

  agenda: "agenda",

  pacientes: "pacientes",

  teleodontologia: "teleodontologia",

  notificaciones: "notificaciones",

  inventario: "inventario",

  caja: "caja",

  consultorio: "consultorio",

  solicitudes: "solicitudes",
}

// ─── Dashboard Layout ─────────────────────────────────────────────────────────

export default function DashboardLayout() {
  const { user, role } = useAuth()
  return <CoroVozProvider key={`${user?.usuarioId}/${user?.clinicaId}/${role}`}><DashboardContent /></CoroVozProvider>
}

function CoroVozStageMount() {
  const { stage, clearStage } = useCoroVozStage()
  if (!stage.active) return null
  return (
    <Suspense fallback={null}>
      <CoroVozStageOverlay stage={stage} onDismiss={clearStage} />
    </Suspense>
  )
}

function DashboardContent() {
  const { appointmentDraft, editAppointment, closeAppointment } = useCoroVoz()
  const { role, logout, user } = useAuth()

  const navigate = useNavigate()

  const location = useLocation()

  const [showAI, setShowAI] = useState(false)

  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 900px)').matches)

  useEffect(() => {
    const compact = window.matchMedia('(max-width: 900px)')
    const resize = () => setCollapsed(compact.matches)
    compact.addEventListener('change', resize)
    return () => compact.removeEventListener('change', resize)
  }, [])

  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0)

  // Command Palette (Ctrl + K) y Popover de Campana en vivo
  const [cmdOpen, setCmdOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState("")
  const debouncedCmdQuery = useDebouncedValue(cmdQuery, 150)
  const [cmdPatients, setCmdPatients] = useState<BackendPatientDto[]>([])
  const [cmdLoading, setCmdLoading] = useState(false)
  const cmdInputRef = useRef<HTMLInputElement | null>(null)

  const [bellOpen, setBellOpen] = useState(false)
  const [recentNotifs, setRecentNotifs] = useState<NotificationDto[]>([])
  const [bellLoading, setBellLoading] = useState(false)
  const bellRef = useRef<HTMLDivElement | null>(null)

  const fetchUnread = useCallback(async () => {
    try {
      const res = await getUnreadCount()
      const nextCount = res?.unreadCount || 0
      setUnreadNotifCount((prev) => (prev === nextCount ? prev : nextCount))
    } catch {
      // ignore
    }
  }, [])

  // Atajo global Ctrl+K / Cmd+K para abrir el buscador universal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCmdOpen((prev) => !prev)
        setBellOpen(false)
      } else if (e.key === "Escape") {
        setCmdOpen(false)
        setBellOpen(false)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  // Cargar pacientes bajo demanda la primera vez que se abre Ctrl+K
  useEffect(() => {
    if (!cmdOpen) return
    setTimeout(() => cmdInputRef.current?.focus(), 40)
    if (cmdPatients.length === 0 && role && ["ODONTOLOGO", "RECEPCIONISTA", "ADMIN_CLINICA"].includes(role)) {
      setCmdLoading(true)
      fetchPatientsFromApi()
        .then((pts) => setCmdPatients(pts))
        .catch(() => {})
        .finally(() => setCmdLoading(false))
    }
  }, [cmdOpen, cmdPatients.length, role])

  // Cerrar popover de campana al hacer clic fuera
  useEffect(() => {
    if (!bellOpen) return
    const onClickOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false)
      }
    }
    document.addEventListener("mousedown", onClickOutside)
    return () => document.removeEventListener("mousedown", onClickOutside)
  }, [bellOpen])

  const openBellPopover = async () => {
    const next = !bellOpen
    setBellOpen(next)
    setCmdOpen(false)
    if (next) {
      setBellLoading(true)
      try {
        const list = await getMyNotifications()
        setRecentNotifs((list || []).slice(0, 6))
      } catch {
        setRecentNotifs([])
      } finally {
        setBellLoading(false)
      }
    }
  }

  const handleMarkSingleRead = async (id: string) => {
    try {
      await markAsRead(id)
      setRecentNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, estado: "LEIDO" } : n)))
      void fetchUnread()
      window.dispatchEvent(new Event("coronyx:notifications-read"))
    } catch {
      // ignore
    }
  }

  const handleMarkAllBellRead = async () => {
    try {
      await markAllAsRead()
      setRecentNotifs((prev) => prev.map((n) => ({ ...n, estado: "LEIDO" })))
      setUnreadNotifCount(0)
      window.dispatchEvent(new Event("coronyx:notifications-read"))
    } catch {
      // ignore
    }
  }

  useSmartPolling(fetchUnread, 15_000)

  useEffect(() => {
    window.addEventListener("coronyx:notifications-read", fetchUnread)
    return () => {
      window.removeEventListener("coronyx:notifications-read", fetchUnread)
    }
  }, [fetchUnread])

  const navItems = useMemo(
    () => (role ? ALL_NAV.filter((item) => MODULE_ROLES[item.id].includes(role)) : []),
    [role],
  )

  const filteredCmdModules = useMemo(() => {
    const q = debouncedCmdQuery.trim().toLowerCase()
    return navItems.filter((item) => item.label.toLowerCase().includes(q))
  }, [navItems, debouncedCmdQuery])

  const filteredCmdPatients = useMemo(() => {
    const q = debouncedCmdQuery.trim().toLowerCase()
    return cmdPatients
      .filter((p) =>
        `${p.nombres} ${p.apellidos} ${p.numeroDocumento || ""} ${p.telefono || ""}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 6)
  }, [cmdPatients, debouncedCmdQuery])

  if (!role) return null

  // Determine active module from current URL

  const pathSegment = location.pathname.split("/").pop() || "dashboard"

  const active: ModuleId = ROUTE_TO_MODULE[pathSegment] || "dashboard"

  const groups = [...new Set(navItems.map((n) => n.group))]

  const meta = ROLE_META[role]

  const isReadOnly = role === "RECEPCIONISTA"

  // Accent colors per role

  const accentText =
    role === "ODONTOLOGO"
      ? "text-cyan-400"
      : role === "RECEPCIONISTA"
        ? "text-violet-400"
        : "text-slate-300"

  const accentBgLight =
    role === "ODONTOLOGO"
      ? "bg-cyan-500/15"
      : role === "RECEPCIONISTA"
        ? "bg-violet-500/15"
        : "bg-slate-500/15"

  return (
    <div className="relative flex h-dvh overflow-hidden">
      {/* Sidebar */}
      <aside
        data-dashboard-sidebar
        className={`${
          collapsed ? "w-14" : "w-56"
        } shrink-0 flex flex-col h-full transition-all duration-200`}
        style={{ backgroundColor: "#0B3D3A" }}
      >
        {/* Logo + role badge */}
        <div
          className={`flex items-center gap-3 px-4 py-4 border-b border-white/8 ${
            collapsed ? "justify-center" : ""
          }`}
        >
          {collapsed ? (
            <img
              src={coronixLogo}
              alt="CORONYX"
              className="w-9 h-9 object-contain shrink-0"
            />
          ) : (
            <>
              <img
                src={coronixLogo}
                alt="CORONYX"
                className="w-10 h-10 object-contain shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p
                  className="text-white text-sm font-bold leading-tight tracking-wide"
                  style={{ fontFamily: "Outfit" }}
                >
                  CORONYX
                </p>
                <p className={`text-xs font-medium ${accentText}`}>
                  {ROLE_LABELS[role]}
                </p>
              </div>
            </>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-4">
          {groups.map((group) => (
            <div key={group}>
              {!collapsed && (
                <p
                  className="text-white/20 text-xs font-semibold uppercase tracking-widest px-2 mb-1.5"
                  style={{ fontFamily: "Outfit" }}
                >
                  {group}
                </p>
              )}
              <div className="space-y-0.5">
                {navItems
                  .filter((n) => n.group === group)
                  .map((item) => {
                    const isActive = active === item.id

                    const badge =
                      item.id === "notificaciones"
                        ? unreadNotifCount > 0
                          ? unreadNotifCount
                          : undefined
                        : STATIC_BADGES[item.id]

                    return (
                      <button
                        key={item.id}
                        data-corovoz={`nav-${item.id}`}
                        onClick={() => navigate(item.route)}
                        title={collapsed ? item.label : undefined}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-all relative ${
                          isActive
                            ? `${accentBgLight} ${accentText}`
                            : "text-white/45 hover:text-white/80 hover:bg-white/5"
                        } ${collapsed ? "justify-center" : ""}`}
                      >
                        <NavIcon d={item.iconPath} />
                        {!collapsed && (
                          <span className="flex-1 text-left font-medium text-[13px]">
                            {item.label}
                          </span>
                        )}
                        {badge && !collapsed && (
                          <span className="w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shrink-0">
                            {badge}
                          </span>
                        )}
                        {badge && collapsed && (
                          <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-rose-500 rounded-full"></span>
                        )}
                        {isActive && !collapsed && (
                          <span
                            className={`absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-4 rounded-r ${
                              role === "ODONTOLOGO"
                                ? "bg-cyan-400"
                                : role === "RECEPCIONISTA"
                                  ? "bg-violet-400"
                                  : "bg-slate-400"
                            }`}
                          ></span>
                        )}
                      </button>
                    )
                  })}
              </div>
            </div>
          ))}
        </nav>

        {/* Return to dedicated portal buttons */}
        {role === "PACIENTE" && !collapsed && (
          <div className="px-3 pb-2">
            <button
              onClick={() => navigate("/app/patient-portal")}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold border border-emerald-500/30 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Volver a Mi Portal</span>
            </button>
          </div>
        )}
        {role === "SUPER_ADMIN" && !collapsed && (
          <div className="px-3 pb-2">
            <button
              onClick={() => navigate("/app/super-admin")}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-semibold border border-amber-500/30 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Portal Super Admin</span>
            </button>
          </div>
        )}

        {/* User row + collapse */}
        <div
          className={`p-3 border-t border-white/5 flex ${
            collapsed ? "justify-center" : "items-center gap-2"
          }`}
        >
          {!collapsed && (
            <>
              <div
                className={`w-7 h-7 rounded-full bg-gradient-to-br ${meta.avatarBg} flex items-center justify-center text-white text-xs font-bold shrink-0`}
              >
                {(user?.nombreCompleto || meta.label)
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white/80 text-xs font-medium truncate">
                  {user?.nombreCompleto || meta.label}
                </p>
                <p className="text-white/30 text-xs truncate">
                  {ROLE_LABELS[role]} ·{" "}
                  {user?.clinicaNombre || "Coronyx Dental"}
                </p>
              </div>
              <button
                onClick={logout}
                className="p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 transition-colors flex items-center justify-center text-white/50 hover:text-white shrink-0 cursor-pointer"
            title={collapsed ? "Expandir menú" : "Colapsar menú"}
          >
            <ChevronLeft
              className={`w-3.5 h-3.5 transition-transform ${
                collapsed ? "rotate-180" : ""
              }`}
              strokeWidth={2}
            />
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-h-0 min-w-0">
        {/* Top bar */}
        <header className="h-12 bg-white border-b border-slate-100 flex items-center px-2 gap-2 sm:px-5 sm:gap-4 shrink-0">
          <h2
            className="text-sm font-semibold text-slate-700"
            style={{ fontFamily: "Outfit" }}
          >
            {TITLES[active]}
          </h2>
          {isReadOnly && (
            <span className="text-xs bg-violet-100 text-violet-600 px-2 py-0.5 rounded-full font-medium">
              Gestión administrativa
            </span>
          )}
          <div className="flex-1" />
          {/* Trigger de Buscador Global Ctrl+K */}
          <button
            type="button"
            onClick={() => {
              setCmdOpen(true)
              setBellOpen(false)
            }}
            className="h-8 flex items-center gap-2 min-w-0 w-44 sm:w-64 px-3 text-xs border border-slate-200 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
            <span className="flex-1 text-left truncate">Buscar paciente, módulo...</span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-white text-slate-500 rounded border border-slate-200">
              <Command className="w-2.5 h-2.5" strokeWidth={2} />K
            </kbd>
          </button>

          {/* Campana Interactiva con Popover en Vivo */}
          <div className="relative" ref={bellRef}>
            <button
              type="button"
              onClick={openBellPopover}
              className={`relative shrink-0 h-8 w-8 flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                bellOpen ? "bg-[#B8F2C2] text-[#0D3B2E]" : "text-slate-500 hover:text-slate-800 hover:bg-slate-100"
              }`}
              title="Notificaciones recientes"
            >
              <Bell className="w-4 h-4" strokeWidth={1.75} />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-rose-600 text-white text-[10px] font-bold tabular-nums rounded-full flex items-center justify-center">
                  {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                </span>
              )}
            </button>

            {bellOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-[0_16px_40px_rgba(15,23,42,0.14)] border border-slate-200 z-50 overflow-hidden animate-in fade-in duration-150">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-900" style={{ fontFamily: "Outfit" }}>
                      Notificaciones en vivo
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {unreadNotifCount > 0 ? `${unreadNotifCount} sin leer` : "Estás al día"}
                    </p>
                  </div>
                  {unreadNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllBellRead}
                      className="text-xs font-semibold text-[#0B3D3A] hover:underline cursor-pointer"
                    >
                      Marcar todas leídas
                    </button>
                  )}
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {bellLoading ? (
                    <p className="p-6 text-center text-xs text-slate-500">Cargando alertas...</p>
                  ) : recentNotifs.length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-500">Sin notificaciones recientes.</p>
                  ) : (
                    recentNotifs.map((n) => {
                      const isUnread = n.estado !== "LEIDO" && n.estado !== "LEIDA"
                      return (
                        <div
                          key={n.id}
                          onClick={() => isUnread && handleMarkSingleRead(n.id)}
                          className={`px-4 py-3 text-xs transition-colors cursor-pointer ${
                            isUnread ? "bg-emerald-50/50 hover:bg-emerald-50" : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-slate-900 leading-snug">{n.titulo}</p>
                            {isUnread && <span className="w-2 h-2 rounded-full bg-emerald-600 mt-1 shrink-0" />}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.cuerpoMensaje}</p>
                        </div>
                      )
                    })
                  )}
                </div>

                {MODULE_ROLES.notificaciones.includes(role) && (
                  <div className="p-2.5 bg-slate-50 border-t border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => {
                        setBellOpen(false)
                        navigate("/app/notificaciones")
                      }}
                      className="w-full h-9 rounded-full bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Abrir Centro de Recordatorios</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          <div
            className={`w-7 h-7 shrink-0 rounded-full bg-gradient-to-br ${meta.avatarBg} flex items-center justify-center text-white text-xs font-bold cursor-pointer`}
          >
            {(user?.nombreCompleto || meta.label)
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)}
          </div>
        </header>

        {/* Page content — rendered by react-router Outlet */}
        <main className="corovoz-workspace">
          <div className="corovoz-page">
            <div hidden={Boolean(appointmentDraft)} className="h-full"><Outlet /></div>
            {appointmentDraft && (
              <Suspense fallback={null}>
                <AgendarCitaModal isOpen embedded assistedDraft={appointmentDraft}
                  onAssistedChange={editAppointment} onClose={closeAppointment}
                  onSuccess={() => { closeAppointment(); window.dispatchEvent(new Event('coronyx:appointments-changed')) }} />
              </Suspense>
            )}
          </div>
          {['ODONTOLOGO', 'RECEPCIONISTA', 'ADMIN_CLINICA'].includes(role) && (
            <Suspense fallback={null}>
              <AIAssistant expanded={showAI} onOpen={() => setShowAI(true)} onClose={() => setShowAI(false)} />
            </Suspense>
          )}
        </main>
      </div>

      {/* Modal de Buscador Global (Ctrl + K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-950/55 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 h-12 border-b border-slate-200/80 bg-slate-50">
              <Search className="w-4 h-4 text-[#0B3D3A] shrink-0" strokeWidth={1.75} />
              <input
                ref={cmdInputRef}
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const q = cmdQuery.trim().toLowerCase()
                    const firstMod = navItems.find((n) => n.label.toLowerCase().includes(q))
                    if (firstMod) {
                      navigate(firstMod.route)
                      setCmdOpen(false)
                      setCmdQuery("")
                    } else if (cmdPatients.length > 0) {
                      navigate("/app/pacientes")
                      setCmdOpen(false)
                      setCmdQuery("")
                    }
                  }
                }}
                placeholder="Ir a un módulo o buscar paciente por nombre / DNI..."
                className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-500 cursor-pointer"
              >
                ESC
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-3 space-y-3">
              {/* Módulos autorizados */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-2 mb-1.5">
                  Accesos Rápidos · {ROLE_LABELS[role]}
                </p>
                <div className="space-y-0.5">
                  {filteredCmdModules.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          navigate(item.route)
                          setCmdOpen(false)
                          setCmdQuery("")
                        }}
                        className="w-full h-9 flex items-center justify-between px-3 rounded-xl text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-[#0B3D3A] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <NavIcon d={item.iconPath} />
                          <span>{item.label}</span>
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
                      </button>
                    ))}
                </div>
              </div>

              {/* Pacientes reales */}
              {MODULE_ROLES.pacientes.includes(role) && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-2 mb-1.5">
                    Pacientes {cmdLoading ? "(cargando...)" : ""}
                  </p>
                  <div className="space-y-0.5">
                    {filteredCmdPatients.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            navigate("/app/pacientes")
                            setCmdOpen(false)
                            setCmdQuery("")
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <div className="text-left min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {p.nombres} {p.apellidos}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              DNI: {p.numeroDocumento || "Sin doc."} · {p.telefono || "Sin teléfono"}
                            </p>
                          </div>
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#B8F2C2] text-[#0D3B2E] shrink-0">
                            Abrir ficha
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* El asistente aplica los permisos de cada modo en su propio sub-árbol aislado */}
      <CoroVozStageMount />
    </div>
  )
}
