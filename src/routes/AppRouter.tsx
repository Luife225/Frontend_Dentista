import { Routes, Route, Navigate } from "react-router-dom"

import ProtectedRoute from "./ProtectedRoute"
import { MODULE_ROLES } from "./moduleAccess"

import PublicRoute from "./PublicRoute"

import DashboardLayout from "../layouts/DashboardLayout"

// Pages

import LandingPage from "../pages/LandingPage"

import Login from "../pages/Login"

import Dashboard from "../pages/Dashboard"

import Agenda from "../pages/Agenda"

import PacientePerfil from "../pages/PacientePerfil"

import Teleodontologia from "../pages/Teleodontologia"

import Notificaciones from "../components/features/Notificaciones"

import Inventario from "../pages/Inventario"

import Caja from "../pages/Caja"

import Consultorio from "../pages/Consultorio"

import SuperAdminPortal from "../pages/SuperAdminPortal"

import PatientApp from "../pages/PatientApp"

import Unauthorized from "../pages/Unauthorized"

import MesaAyuda from "../pages/MesaAyuda"

import LandingEditor from "../pages/LandingEditor"

import PublicClinicLanding from "../pages/PublicClinicLanding"

export default function AppRouter() {
  return (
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
      {/* ── Public Clinic Landing Page (accessible even when signed in) ── */}
      <Route path="/c/:slug" element={<PublicClinicLanding />} />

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

        {/* Editor de Landing Page: Exclusivo Administrador de Clínica */}
        <Route
          path="landing-page"
          element={
            <ProtectedRoute allowedRoles={MODULE_ROLES['landing-page']}>
              <LandingEditor />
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
  )
}
