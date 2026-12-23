import { lazy, Suspense } from "react"
import { Routes, Route, Navigate } from "react-router-dom"

import ProtectedRoute from "./ProtectedRoute"
import { MODULE_ROLES } from "./moduleAccess"

import PublicRoute from "./PublicRoute"

// Layout y páginas cargadas bajo demanda (Code-Splitting por ruta)
const DashboardLayout = lazy(() => import("../layouts/DashboardLayout"))
const LandingPage = lazy(() => import("../pages/LandingPage"))
const Login = lazy(() => import("../pages/Login"))
const Dashboard = lazy(() => import("../pages/Dashboard"))
const Agenda = lazy(() => import("../pages/Agenda"))
const PacientePerfil = lazy(() => import("../pages/PacientePerfil"))
const Teleodontologia = lazy(() => import("../pages/Teleodontologia"))
const Notificaciones = lazy(() => import("../components/features/Notificaciones"))
const Inventario = lazy(() => import("../pages/Inventario"))
const Caja = lazy(() => import("../pages/Caja"))
const Consultorio = lazy(() => import("../pages/Consultorio"))
const SuperAdminPortal = lazy(() => import("../pages/SuperAdminPortal"))
const PatientApp = lazy(() => import("../pages/PatientApp"))
const Unauthorized = lazy(() => import("../pages/Unauthorized"))
const MesaAyuda = lazy(() => import("../pages/MesaAyuda"))

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center gap-3 bg-[#F6FAF8] text-[#0B3D3A]">
      <div className="w-9 h-9 rounded-full border-[3px] border-[#0B3D3A]/20 border-t-[#0B3D3A] animate-spin" />
      <span className="text-xs font-semibold tracking-wide text-[#0B3D3A]/80">
        Cargando módulo CORONYX…
      </span>
    </div>
  )
}

export default function AppRouter() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
      {/* ── Public / Guest-only routes ──────────────────────────────────── */}
      <Route
        path="/"
        element={
          <PublicRoute>
            <LandingPage />
          </PublicRoute>
        }
      />
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />

      {/* ── RBAC Error Pages ───────────────────────────────────────────── */}
      <Route path="/sin-acceso" element={<Unauthorized />} />
      <Route path="/403" element={<Navigate to="/sin-acceso" replace />} />

      {/* ── Protected: Super Admin (dedicated portal shell) ─────────────── */}
      <Route
        path="/app/super-admin"
        element={
          <ProtectedRoute allowedRoles={["SUPER_ADMIN"]}>
            <SuperAdminPortal />
          </ProtectedRoute>
        }
      />

      {/* ── Protected: Patient portal (dedicated mobile/web shell) ──────── */}
      <Route
        path="/app/patient-portal"
        element={
          <ProtectedRoute allowedRoles={["PACIENTE"]}>
            <PatientApp />
          </ProtectedRoute>
        }
      />

      {/* ── Protected: Clinical Staff Dashboard Layout with RBAC ────────── */}
      <Route
        path="/app"
        element={
          <ProtectedRoute allowedRoles={MODULE_ROLES.solicitudes}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route
          path="dashboard"
          element={
            <ProtectedRoute allowedRoles={MODULE_ROLES.dashboard}>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Agenda clínica: Odontólogo, Recepcionista, Administrador de Clínica y Soporte */}
        <Route
          path="agenda"
          element={
            <ProtectedRoute allowedRoles={MODULE_ROLES.agenda}>
              <Agenda />
            </ProtectedRoute>
          }
        />

        {/* Perfil e historias de pacientes: Odontólogo, Recepcionista, Administrador de Clínica y Soporte */}
        <Route
          path="pacientes"
          element={
            <ProtectedRoute allowedRoles={MODULE_ROLES.pacientes}>
              <PacientePerfil />
            </ProtectedRoute>
          }
        />

        {/* Teleodontología: Exclusivo Odontólogo */}
        <Route
          path="teleodontologia"
          element={
            <ProtectedRoute allowedRoles={MODULE_ROLES.teleodontologia}>
              <Teleodontologia />
            </ProtectedRoute>
          }
        />

        {/* Notificaciones y Recordatorios CRM: Equipo Clínico y Administración */}
        <Route
          path="notificaciones"
          element={
            <ProtectedRoute allowedRoles={MODULE_ROLES.notificaciones}>
              <Notificaciones />
            </ProtectedRoute>
          }
        />

        {/* Inventario: Recepcionista y Administrador de Clínica */}
        <Route
          path="inventario"
          element={
            <ProtectedRoute allowedRoles={MODULE_ROLES.inventario}>
              <Inventario />
            </ProtectedRoute>
          }
        />

        {/* Caja operativa del personal clínico */}
        <Route
          path="caja"
          element={
            <ProtectedRoute allowedRoles={MODULE_ROLES.caja}>
              <Caja />
            </ProtectedRoute>
          }
        />

        {/* Configuración del consultorio: Exclusivo Administrador de Clínica */}
        <Route
          path="consultorio"
          element={
            <ProtectedRoute allowedRoles={MODULE_ROLES.consultorio}>
              <Consultorio />
            </ProtectedRoute>
          }
        />

        {/* Mesa de Ayuda / Gestión de Incidencias e ITIL: Odontólogo, Recepcionista y Administrador de Clínica */}
        <Route
          path="solicitudes"
          element={
            <ProtectedRoute
              allowedRoles={["ODONTOLOGO", "RECEPCIONISTA", "ADMIN_CLINICA", "SUPER_ADMIN", "PACIENTE"]}
            >
              <MesaAyuda />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* ── Aliases y compatibilidad de rutas ───────────────────────────── */}
      <Route path="/solicitudes" element={<Navigate to="/app/solicitudes" replace />} />
      <Route path="/soporte" element={<Navigate to="/app/solicitudes" replace />} />
      <Route path="/agenda" element={<Navigate to="/app/agenda" replace />} />
      <Route path="/admin" element={<Navigate to="/app/dashboard" replace />} />
      <Route
        path="/odontologia"
        element={<Navigate to="/app/dashboard" replace />}
      />
      <Route
        path="/recepcion"
        element={<Navigate to="/app/dashboard" replace />}
      />
      <Route
        path="/portal-paciente"
        element={<Navigate to="/app/patient-portal" replace />}
      />

      {/* ── Catch-all → Landing ────────────────────────────────────────── */}
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
