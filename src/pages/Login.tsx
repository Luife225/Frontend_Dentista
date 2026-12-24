import { lazy, Suspense, useState, useRef, useEffect } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import { gsap } from "gsap"
import { useGSAP } from "@gsap/react"
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react"
import { useAuth } from "../contexts/AuthContext"
import { getJwtToken } from "../services/apiClient"
import { loginWithApi } from "../services/authService"
import { getDefaultRouteForRole } from "../routes/routeHelpers"
import coronixLogo from "../imports/coronixLogoData"
import type { ToothClinicalStage } from "../components/features/LoginTooth3DCanvas"

const LoginTooth3DCanvas = lazy(
  () => import("../components/features/LoginTooth3DCanvas"),
)

export default function Login() {
  const { loginWithSession } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [clinicalStage, setClinicalStage] = useState<ToothClinicalStage>("CARIES")

  // Ciclo automático continuo sin clics: Caries -> Restauración -> Corona 100%
  useEffect(() => {
    const order: ToothClinicalStage[] = ["CARIES", "RESTAURACION", "CORONA"]
    const timer = window.setInterval(() => {
      setClinicalStage((prev) => order[(order.indexOf(prev) + 1) % order.length])
    }, 4000)
    return () => window.clearInterval(timer)
  }, [])

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [forgot, setForgot] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const toothStageRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const emailInputRef = useRef<HTMLInputElement>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)
  const loginBtnRef = useRef<HTMLButtonElement>(null)

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({
          defaults: { ease: "power3.out", force3D: true },
        })

        tl.fromTo(
          toothStageRef.current,
          { opacity: 0, scale: 0.94, filter: "blur(10px)" },
          { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.95 },
        )
          .from(
            "[data-hero-reveal]",
            { y: 20, opacity: 0, duration: 0.6, stagger: 0.08 },
            "-=0.7",
          )
          .from(
            cardRef.current,
            { y: 22, opacity: 0, duration: 0.65 },
            "-=0.55",
          )
      })
      return () => mm.revert()
    },
    { scope: containerRef },
  )

  const [show3DStage, setShow3DStage] = useState(false)

  // Cargar Three.js solo en escritorio (>= 1024px) y tras el primer pintado del formulario
  useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia("(min-width: 1024px)")
    let idleId: number | null = null
    let timerId: ReturnType<typeof setTimeout> | null = null

    const scheduleShow = () => {
      if (!mq.matches) {
        setShow3DStage(false)
        return
      }
      if (typeof globalThis.requestIdleCallback === "function") {
        idleId = globalThis.requestIdleCallback(() => setShow3DStage(true), { timeout: 600 })
      } else {
        timerId = globalThis.setTimeout(() => setShow3DStage(true), 120)
      }
    }

    scheduleShow()
    const onChange = () => scheduleShow()
    mq.addEventListener("change", onChange)
    return () => {
      mq.removeEventListener("change", onChange)
      if (idleId !== null && typeof globalThis.cancelIdleCallback === "function") {
        globalThis.cancelIdleCallback(idleId)
      }
      if (timerId !== null) globalThis.clearTimeout(timerId)
    }
  }, [])

  // Prevención de navegación "Atrás" tras cerrar sesión
  useEffect(() => {
    window.history.pushState(null, "", window.location.href)
    const handlePopState = () => {
      if (!getJwtToken()) {
        window.history.pushState(null, "", window.location.href)
      }
    }
    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [])

  function shakeInput(el: HTMLElement | null) {
    if (!el || prefersReducedMotion()) return
    gsap
      .timeline()
      .to(el, { x: -7, duration: 0.05 })
      .to(el, { x: 7, duration: 0.05 })
      .to(el, { x: -5, duration: 0.05 })
      .to(el, { x: 5, duration: 0.05 })
      .to(el, { x: 0, duration: 0.08, ease: "power2.out" })
  }

  async function handleLogin(e?: React.FormEvent) {
    if (e) e.preventDefault()
    setError("")

    if (!email.trim()) {
      shakeInput(emailInputRef.current)
      if (!password.trim()) shakeInput(passwordInputRef.current)
      setError("Por favor ingresa tu correo electrónico.")
      return
    }
    if (!password.trim()) {
      shakeInput(passwordInputRef.current)
      setError("Por favor ingresa tu contraseña.")
      return
    }

    setLoading(true)
    const fromPath = (location.state as { from?: { pathname?: string } })?.from
      ?.pathname
    const targetPath =
      fromPath &&
      fromPath !== "/login" &&
      fromPath !== "/sin-acceso" &&
      fromPath !== "/403"
        ? fromPath
        : null

    try {
      const session = await loginWithApi(email.trim(), password)
      const destination = targetPath || getDefaultRouteForRole(session.rol)
      loginWithSession(session, destination)
    } catch (apiErr: any) {
      setError(
        apiErr?.message ||
          "Error de autenticación. Verifique correo y contraseña.",
      )
      shakeInput(emailInputRef.current)
      shakeInput(passwordInputRef.current)
    } finally {
      setLoading(false)
    }
  }

  if (forgot) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-8 w-full max-w-md space-y-5 shadow-[0_18px_50px_rgba(11,61,58,0.08)]">
          <div className="flex items-center gap-3">
            <img
              src={coronixLogo}
              alt="CORONYX"
              className="w-10 h-10 object-contain"
            />
            <div>
              <span className="text-base font-bold tracking-[0.14em] uppercase text-[#0B3D3A] block leading-tight">
                CORONYX
              </span>
              <span className="text-xs font-medium text-slate-600">
                Sistema Dental
              </span>
            </div>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">
              Recuperar acceso
            </h1>
            <p className="text-sm text-slate-700 mt-2 leading-relaxed">
              Contacta al administrador de tu clínica para verificar tu
              identidad y restablecer tu contraseña. Al recibir tu nueva clave,
              vuelve a iniciar sesión.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setForgot(false)}
            className="w-full h-11 rounded-xl bg-[#0B3D3A] hover:bg-[#0F524E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={2} />
            <span>Volver al ingreso</span>
          </button>
        </section>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-[#F8FAFC] flex flex-col relative overflow-hidden"
    >
      {/* Split-Screen 50/50 Clínico Equilibrado (Opción A — WCAG AAA) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 relative z-10 min-h-screen">
        {/* Botón Volver al Inicio (esquina superior derecha) */}
        <button
          type="button"
          onClick={() => navigate("/")}
          className="absolute top-6 right-6 lg:right-10 z-30 h-9 px-4 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold tracking-wide text-[#0B3D3A] shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2} />
          <span>Inicio</span>
        </button>

        {/* MITAD IZQUIERDA: Panel Clínico Único #0B3D3A + Diente 3D 3 Estados */}
        <div className="relative bg-[#0B3D3A] flex flex-col justify-between px-8 py-8 lg:px-14 lg:py-10 overflow-hidden">
          {/* Halo de estudio sutil y fijo */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 50% 48%, rgba(45, 212, 191, 0.22) 0%, rgba(11, 61, 58, 0) 68%)",
            }}
          />

          {/* Marca CORONYX en alto contraste blanco */}
          <div className="relative z-10">
            <div data-hero-reveal className="flex items-center gap-3">
              <img
                src={coronixLogo}
                alt="CORONYX"
                className="w-9 h-9 object-contain"
              />
              <div>
                <span className="text-lg font-bold tracking-[0.16em] uppercase text-white block leading-none">
                  CORONYX
                </span>
                <span className="text-xs font-medium text-[#D1FAE5] block mt-1">
                  Sistema Dental
                </span>
              </div>
            </div>
          </div>

          {/* Diente 3D interactivo (animación continua de los 3 estados sobre fondo fijo #0B3D3A) */}
          <div className="relative z-10 flex-1 flex items-center justify-center my-2 min-h-[340px] lg:min-h-[480px]">
            <div
              className="pointer-events-none absolute w-72 h-72 sm:w-[400px] sm:h-[400px] rounded-full blur-3xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(94, 234, 212, 0.22) 0%, rgba(11, 61, 58, 0) 70%)",
              }}
            />
            <div
              ref={toothStageRef}
              className="relative z-10 w-full h-[340px] sm:h-[420px] lg:h-[480px]"
            >
              {show3DStage ? (
                <Suspense
                  fallback={
                    <div className="w-full h-full flex items-center justify-center">
                      <div className="w-7 h-7 border-2 border-white/60 border-t-transparent rounded-full animate-spin" />
                    </div>
                  }
                >
                  <LoginTooth3DCanvas theme="emerald" stage={clinicalStage} />
                </Suspense>
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <div className="w-7 h-7 border-2 border-white/40 border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>
          </div>

          {/* Pie de panel en blanco 100% opaco y legible */}
          <div
            data-hero-reveal
            className="relative z-10 flex flex-wrap items-end justify-between gap-4 pt-2"
          >
            <p className="text-2xl sm:text-[26px] font-bold text-white leading-snug max-w-xs">
              Gestión clínica inteligente y segura
            </p>
            <span className="text-xs font-medium tracking-wider uppercase text-[#D1FAE5]">
              v2.0 · Multi-sede
            </span>
          </div>
        </div>

        {/* MITAD DERECHA: Fondo Claro Anti-Fatiga (#F8FAFC) + Tarjeta Blanca */}
        <div className="relative bg-[#F8FAFC] flex items-center justify-center px-6 py-12 lg:px-14">
          <div ref={cardRef} className="relative z-10 w-full max-w-[440px]">
            <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 shadow-[0_18px_50px_rgba(11,61,58,0.08)]">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold tracking-tight text-[#0F172A]">
                  Iniciar sesión
                </h1>
                <p className="text-sm text-slate-600 mt-2">
                  Ingresa tus credenciales para acceder a tu consultorio
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-5">
                {/* Correo electrónico */}
                <div>
                  <label
                    htmlFor="login-email"
                    className="text-sm font-semibold text-[#0F172A] block mb-1.5"
                  >
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"
                      strokeWidth={1.75}
                    />
                    <input
                      id="login-email"
                      ref={emailInputRef}
                      type="email"
                      name="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        setError("")
                      }}
                      placeholder="doctor@coronyx.pe"
                      className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-500 transition-colors focus:outline-none focus:border-[#0B3D3A] focus:ring-2 focus:ring-[#0B3D3A]/15"
                    />
                  </div>
                </div>

                {/* Contraseña */}
                <div>
                  <label
                    htmlFor="login-password"
                    className="text-sm font-semibold text-[#0F172A] block mb-1.5"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"
                      strokeWidth={1.75}
                    />
                    <input
                      id="login-password"
                      ref={passwordInputRef}
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        setError("")
                      }}
                      placeholder="••••••••"
                      className="w-full h-11 pl-10 pr-11 rounded-xl border border-slate-300 bg-white text-sm text-[#0F172A] placeholder:text-slate-500 transition-colors focus:outline-none focus:border-[#0B3D3A] focus:ring-2 focus:ring-[#0B3D3A]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-[#0B3D3A] cursor-pointer"
                      aria-label={
                        showPassword
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
                      }
                      title={
                        showPassword
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Mensaje de error con contraste alto sobre fondo claro */}
                {error && (
                  <div
                    role="alert"
                    className="flex items-center gap-2.5 bg-rose-50 border border-rose-300 rounded-xl px-3.5 py-2.5 text-rose-800"
                  >
                    <AlertTriangle
                      className="w-4 h-4 shrink-0 text-rose-600"
                      strokeWidth={2}
                    />
                    <p className="text-xs font-semibold">{error}</p>
                  </div>
                )}

                {/* Botón principal en #0B3D3A */}
                <button
                  ref={loginBtnRef}
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 mt-1 rounded-xl bg-[#0B3D3A] hover:bg-[#0F524E] active:scale-[0.99] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Verificando acceso...</span>
                    </>
                  ) : (
                    <>
                      <span>Ingresar al sistema</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={2} />
                    </>
                  )}
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setForgot(true)}
                    className="text-xs font-semibold text-[#0B3D3A] hover:underline cursor-pointer"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
              </form>

              {/* Pie de confianza */}
              <div className="mt-7 pt-5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck
                    className="w-4 h-4 text-[#0B3D3A]"
                    strokeWidth={2}
                  />
                  <span>Sesión cifrada JWT</span>
                </span>
                <span>Odontólogo · Recepción · Paciente</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
