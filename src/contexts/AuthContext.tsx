import { createContext, useCallback, useContext, useMemo, useState, useEffect, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { type LoginResponse, getMeFromApi, isOperativeRole, validateOperativeSession } from '../services/authService'
import { API_BASE_URL, getJwtToken, setJwtToken, clearAuthStorage } from '../services/apiClient'
import { getDefaultRouteForRole } from '../routes/routeHelpers'

export type Role = 'SUPER_ADMIN' | 'ODONTOLOGO' | 'RECEPCIONISTA' | 'ADMIN_CLINICA' | 'PACIENTE'

interface AuthContextType {
  role: Role | null
  user: LoginResponse | null
  isAuthenticated: boolean
  isRestoringSession: boolean
  loginWithSession: (session: LoginResponse, targetRoute?: string) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<LoginResponse | null>(null)
  const [role, setRole] = useState<Role | null>(null)
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(true)
  const navigate = useNavigate()

  // Restaurar y revalidar sesión con GET /api/v1/auth/me en el montaje
  useEffect(() => {
    let isMounted = true

    async function restoreSession() {
      const token = getJwtToken()
      if (!token) {
        clearAuthStorage()
        if (isMounted) {
          setUser(null)
          setRole(null)
          setIsRestoringSession(false)
        }
        return
      }

      try {
        // Revalidación real contra la base de datos a través de /auth/me
        const validatedSession = await getMeFromApi()
        if (isMounted) {
          setUser(validatedSession)
          setRole(validatedSession.rol)
          const { token: _omitted, ...safeProfile } = validatedSession
          localStorage.setItem('coronyx_user', JSON.stringify(safeProfile))
          localStorage.setItem('coronyx_role', validatedSession.rol)
        }
      } catch (err) {
        console.warn('[AUTH] Error al revalidar sesión con /auth/me:', err)
        clearAuthStorage()
        if (isMounted) {
          setUser(null)
          setRole(null)
        }
      } finally {
        if (isMounted) {
          setIsRestoringSession(false)
        }
      }
    }

    restoreSession()

    // Escuchar eventos de 401 emitidos centralizadamente por apiClient
    const handleUnauthorizedEvent = () => {
      logout()
    }

    window.addEventListener('coronyx:unauthorized', handleUnauthorizedEvent)

    return () => {
      isMounted = false
      window.removeEventListener('coronyx:unauthorized', handleUnauthorizedEvent)
    }
  }, [])

  // Invalidador de BFCache: si el navegador intenta restaurar la vista desde memoria tras cerrar sesión
  useEffect(() => {
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        const token = getJwtToken()
        if (!token) {
          window.location.replace('/login')
        }
      }
    }

    window.addEventListener('pageshow', handlePageShow)
    return () => {
      window.removeEventListener('pageshow', handlePageShow)
    }
  }, [])

  const redirectByRole = useCallback((r: Role, targetRoute?: string) => {
    const destination = targetRoute || getDefaultRouteForRole(r)
    navigate(destination, { replace: true })
  }, [navigate])

  const loginWithSession = useCallback((session: LoginResponse, targetRoute?: string) => {
    validateOperativeSession(session)
    if (!session.token) throw new Error('No se recibió un token de sesión válido')
    setUser(session)
    setRole(session.rol)
    setJwtToken(session.token)
    const { token: _omitted, ...safeProfile } = session
    localStorage.setItem('coronyx_role', session.rol)
    localStorage.setItem('coronyx_user', JSON.stringify(safeProfile))
    sessionStorage.removeItem('coronyx_logged_out')
    redirectByRole(session.rol, targetRoute)
  }, [redirectByRole])

  const logout = useCallback(() => {
    void fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    }).catch(() => {})
    clearAuthStorage()
    setUser(null)
    setRole(null)
    sessionStorage.clear()
    sessionStorage.setItem('coronyx_logged_out', 'true')
    window.location.replace('/login')
  }, [])

  // El acceso requiere tener usuario real con token y rol verificado
  const isAuthenticated = Boolean(user && user.token && isOperativeRole(role))

  const contextValue = useMemo(
    () => ({ role, user, isAuthenticated, isRestoringSession, loginWithSession, logout }),
    [role, user, isAuthenticated, isRestoringSession, loginWithSession, logout],
  )

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  )
}
