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
  Sparkles,
} from "lucide-react"
import { useAuth } from "../contexts/AuthContext"
import { loginWithApi } from "../services/authService"
import { getDefaultRouteForRole } from "../routes/routeHelpers"
import coronixLogo from "../imports/coronixLogoData"
import type {
  LoginThemeId,
  ToothClinicalStage,
} from "../components/features/LoginTooth3DCanvas"

const LoginTooth3DCanvas = lazy(
  () => import("../components/features/LoginTooth3DCanvas"),
)

interface ThemeTokens {
  id: LoginThemeId
  label: string
  swatch: string
  bg: string
  divider: string
  navBg: string
  eyebrowLine: string
  eyebrowText: string
  headlineMain: string
  headlineItalic: string
  bodyText: string
  mutedText: string
  cardBg: string
  cardBorder: string
  inputBg: string
  inputBorder: string
  inputText: string
  ctaBg: string
  ctaText: string
  ctaGlow: string
  ambientGlow: string
  pillInactive: string
}

const THEMES: Record<LoginThemeId, ThemeTokens> = {
  obsidian: {
    id: "obsidian",
    label: "Obsidian Gold",
    swatch: "#E5C16C",
    bg: "bg-[#0B0B0D]",
    divider: "from-transparent via-[#E5C16C]/30 to-transparent",
    navBg: "bg-[#0B0B0D]/75 border-white/[0.07]",
    eyebrowLine: "bg-[#E5C16C]",
    eyebrowText: "text-[#E5C16C]",
    headlineMain: "text-[#F7F5F0]",
    headlineItalic: "text-[#E5C16C]",
    bodyText: "text-[#A6A29A]",
    mutedText: "text-[#7A766F]",
    cardBg: "bg-[#141417]/75",
    cardBorder: "border-[#E5C16C]/22",
    inputBg: "bg-white/[0.04] focus:bg-white/[0.07]",
    inputBorder: "border-white/12 focus:border-[#E5C16C]/70",
    inputText: "text-[#F7F5F0] placeholder:text-[#6E6A63]",
    ctaBg: "bg-[#E5C16C] hover:bg-[#EED083]",
    ctaText: "text-[#0B0B0D]",
    ctaGlow: "0 0 28px rgba(229, 193, 108, 0.42)",
    ambientGlow:
      "radial-gradient(circle at 50% 45%, rgba(229,193,108,0.16) 0%, rgba(11,11,13,0) 65%)",
    pillInactive: "text-[#A6A29A] hover:text-[#F7F5F0]",
  },
  emerald: {
    id: "emerald",
    label: "Emerald Clinic",
    swatch: "#B8F2C2",
    bg: "bg-[#061A19]",
    divider: "from-transparent via-[#B8F2C2]/30 to-transparent",
    navBg: "bg-[#061A19]/75 border-white/[0.08]",
    eyebrowLine: "bg-[#B8F2C2]",
    eyebrowText: "text-[#B8F2C2]",
    headlineMain: "text-[#F4FAF8]",
    headlineItalic: "text-[#B8F2C2]",
    bodyText: "text-[#9AB9B5]",
    mutedText: "text-[#6E8F8A]",
    cardBg: "bg-[#0A2624]/75",
    cardBorder: "border-[#B8F2C2]/22",
    inputBg: "bg-white/[0.04] focus:bg-white/[0.07]",
    inputBorder: "border-white/12 focus:border-[#B8F2C2]/70",
    inputText: "text-[#F4FAF8] placeholder:text-[#6B8E89]",
    ctaBg: "bg-[#B8F2C2] hover:bg-[#CBF6D2]",
    ctaText: "text-[#061A19]",
    ctaGlow: "0 0 28px rgba(184, 242, 194, 0.36)",
    ambientGlow:
      "radial-gradient(circle at 50% 45%, rgba(95,201,190,0.18) 0%, rgba(6,26,25,0) 65%)",
    pillInactive: "text-[#9AB9B5] hover:text-white",
  },
  ivory: {
    id: "ivory",
    label: "Ivory Pearl",
    swatch: "#0B3D3A",
    bg: "bg-[#F7F5F0]",
    divider: "from-transparent via-[#0B3D3A]/15 to-transparent",
    navBg: "bg-[#F7F5F0]/80 border-slate-900/[0.07]",
    eyebrowLine: "bg-[#B88A38]",
    eyebrowText: "text-[#9C7329]",
    headlineMain: "text-[#111827]",
    headlineItalic: "text-[#0B3D3A]",
    bodyText: "text-slate-600",
    mutedText: "text-slate-500",
    cardBg: "bg-white/85",
    cardBorder: "border-slate-900/10",
    inputBg: "bg-slate-50 focus:bg-white",
    inputBorder: "border-slate-200 focus:border-[#0B3D3A]",
    inputText: "text-slate-900 placeholder:text-slate-400",
    ctaBg: "bg-[#0B3D3A] hover:bg-[#115952]",
    ctaText: "text-white",
    ctaGlow: "0 10px 28px rgba(11, 61, 58, 0.28)",
    ambientGlow:
      "radial-gradient(circle at 50% 45%, rgba(184,242,194,0.35) 0%, rgba(247,245,240,0) 68%)",
    pillInactive: "text-slate-500 hover:text-slate-900",
  },
}

const THEME_LIST: LoginThemeId[] = ["obsidian", "emerald", "ivory"]

export default function Login() {
  const { loginWithSession } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [themeId, setThemeId] = useState<LoginThemeId>("obsidian")
  const t = THEMES[themeId]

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

  // Cinematic Blur-to-Sharp & Staggered Reveal (inspired by @docmo.agency)
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({
          defaults: { ease: "power3.out", force3D: true },
        })

        tl.fromTo(
          toothStageRef.current,
          { opacity: 0, scale: 0.92, filter: "blur(14px)" },
          { opacity: 1, scale: 1, filter: "blur(0px)", duration: 1.15 },
        )
          .from(
            "[data-hero-reveal]",
            { y: 24, opacity: 0, duration: 0.65, stagger: 0.1 },
            "-=0.85",
          )
          .from(
            cardRef.current,
            { y: 28, opacity: 0, duration: 0.75 },
            "-=0.65",
          )
      })
      return () => mm.revert()
    },
    { scope: containerRef },
  )

  // Re-disparar animación cinema blur-to-sharp cada vez que se cambia de tema
  useEffect(() => {
    const stage = toothStageRef.current
    if (!stage || prefersReducedMotion()) return
    gsap.fromTo(
      stage,
      { scale: 0.94, filter: "blur(8px)", opacity: 0.75 },
      { scale: 1, filter: "blur(0px)", opacity: 1, duration: 0.75, ease: "power3.out" },
    )
  }, [themeId])

  // Prevención de navegación "Atrás" tras cerrar sesión
  useEffect(() => {
    window.history.pushState(null, "", window.location.href)
    const handlePopState = () => {
      const savedRole =
        typeof window !== "undefined"
          ? localStorage.getItem("coronyx_role")
          : null
      if (!savedRole) {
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
      <div
        className={`min-h-screen ${t.bg} flex items-center justify-center p-6 transition-colors duration-500`}
      >
        <section
          className={`${t.cardBg} backdrop-blur-xl border ${t.cardBorder} rounded-2xl p-8 w-full max-w-md space-y-5 shadow-2xl`}
        >
          <div className="flex items-center gap-3">
            <img
              src={coronixLogo}
              alt="CORONYX"
              className="w-10 h-10 object-contain"
            />
            <span
              className={`text-sm font-semibold tracking-[0.22em] uppercase ${t.headlineMain}`}
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              CORONYX
            </span>
          </div>
          <div>
            <h1
              className={`text-2xl font-semibold ${t.headlineMain}`}
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Recuperar acceso
            </h1>
            <p className={`text-xs ${t.bodyText} mt-2 leading-relaxed`}>
              Contacta al administrador de tu clínica para verificar tu
              identidad y restablecer tu contraseña. Al recibir tu nueva clave,
              vuelve a iniciar sesión.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setForgot(false)}
            className={`w-full h-10 rounded-full ${t.ctaBg} ${t.ctaText} text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer`}
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            <span>Volver al ingreso</span>
          </button>
        </section>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className={`min-h-screen ${t.bg} transition-colors duration-500 flex flex-col relative overflow-hidden`}
    >
      {/* Split-Screen 50/50 Editorial Stage (sin barra superior pesada) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 relative z-10 min-h-screen">
        {/* Hairline Vertical Divider (Desktop) */}
        <div
          className={`hidden lg:block absolute left-1/2 top-10 bottom-10 w-px bg-gradient-to-b ${t.divider} pointer-events-none`}
        />

        {/* Botón sutil flotante Volver al Inicio (esquina superior derecha) */}
        <button
          type="button"
          onClick={() => navigate("/")}
          className={`absolute top-6 right-6 lg:right-10 z-30 h-8 px-3.5 rounded-full border ${t.cardBorder} ${t.cardBg} backdrop-blur-md text-[11px] font-semibold tracking-[0.14em] uppercase ${t.bodyText} hover:opacity-90 inline-flex items-center gap-1.5 transition-opacity cursor-pointer`}
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Inicio</span>
        </button>

        {/* LEFT HALF: Brand + Editorial Serif Copy + Sculptural 3D 3-Root Kintsugi Molar */}
        <div className="relative flex flex-col justify-between px-8 py-8 lg:px-14 lg:py-10 overflow-hidden">
          {/* Ambient radial glow */}
          <div
            className="pointer-events-none absolute inset-0 transition-all duration-700"
            style={{ background: t.ambientGlow }}
          />

          {/* Minimal Brand Wordmark */}
          <div className="relative z-10">
            <div data-hero-reveal className="flex items-center gap-2.5">
              <img
                src={coronixLogo}
                alt="CORONYX"
                className="w-8 h-8 object-contain"
              />
              <span
                className={`text-base font-semibold tracking-[0.26em] uppercase ${t.headlineMain}`}
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              >
                CORONYX
              </span>
              <span className={`w-6 h-px ${t.eyebrowLine} mx-1 opacity-70`} />
              <span
                className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${t.eyebrowText}`}
              >
                Excelencia Odontológica
              </span>
            </div>
          </div>

          {/* Centerpiece Interactive 360° 3D Molar (Animación automática continua de los 3 estados) */}
          <div className="relative z-10 flex-1 flex items-center justify-center my-2 min-h-[380px] lg:min-h-[520px]">
            <div
              className="coronyx-aura-pulse pointer-events-none absolute w-80 h-80 sm:w-[440px] sm:h-[440px] rounded-full blur-3xl"
              style={{ background: t.ambientGlow }}
            />
            <div
              ref={toothStageRef}
              className="relative z-10 w-full h-[380px] sm:h-[450px] lg:h-[520px]"
            >
              <Suspense
                fallback={
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="w-7 h-7 border-2 border-current border-t-transparent rounded-full animate-spin opacity-30" />
                  </div>
                }
              >
                <LoginTooth3DCanvas theme={themeId} stage={clinicalStage} />
              </Suspense>
            </div>
          </div>

          {/* Bottom-Left Multi-Theme Switcher ("3 looks, 1 clic") */}
          <div
            data-hero-reveal
            className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-2"
          >
            <div
              className={`inline-flex items-center gap-1 p-1 rounded-full border ${t.cardBorder} ${t.cardBg} backdrop-blur-md`}
            >
              {THEME_LIST.map((id) => {
                const item = THEMES[id]
                const isActive = themeId === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setThemeId(id)}
                    className={`h-7 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      isActive
                        ? `${t.ctaBg} ${t.ctaText}`
                        : t.pillInactive
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: item.swatch }}
                    />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>

            <span className={`text-[11px] tracking-wider uppercase ${t.mutedText}`}>
              v2.0 · Multi-sede
            </span>
          </div>
        </div>

        {/* RIGHT HALF: Glassmorphic Clinical Access Card */}
        <div className="relative flex items-center justify-center px-6 py-10 lg:px-14">
          <div
            className="pointer-events-none absolute inset-0 opacity-75 transition-all duration-700"
            style={{ background: t.ambientGlow }}
          />

          <div ref={cardRef} className="relative z-10 w-full max-w-[430px]">
            <div
              className={`${t.cardBg} backdrop-blur-xl border ${t.cardBorder} rounded-2xl p-7 sm:p-9 shadow-[0_24px_70px_rgba(0,0,0,0.28)] transition-colors duration-500`}
            >
              <div className="mb-7">
                <div className="inline-flex items-center gap-1.5 mb-3">
                  <Sparkles className={`w-3.5 h-3.5 ${t.eyebrowText}`} strokeWidth={1.75} />
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${t.eyebrowText}`}
                  >
                    Acceso Clínico Autorizado
                  </span>
                </div>
                <h2
                  className={`text-3xl font-semibold tracking-tight ${t.headlineMain}`}
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  Bienvenido de vuelta
                </h2>
                <p className={`text-xs ${t.bodyText} mt-1.5`}>
                  Ingresa tus credenciales para acceder a tu estación de trabajo
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                {/* Email */}
                <div>
                  <label
                    className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${t.bodyText} block mb-1.5`}
                  >
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail
                      className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${t.mutedText}`}
                      strokeWidth={1.75}
                    />
                    <input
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
                      placeholder="usuario@coronyx.pe"
                      className={`w-full h-11 pl-10 pr-4 rounded-xl border text-sm transition-colors focus:outline-none ${t.inputBg} ${t.inputBorder} ${t.inputText}`}
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${t.bodyText}`}
                    >
                      Contraseña
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgot(true)}
                      className={`text-xs font-medium ${t.eyebrowText} hover:underline cursor-pointer`}
                    >
                      ¿Olvidaste tu clave?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${t.mutedText}`}
                      strokeWidth={1.75}
                    />
                    <input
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
                      className={`w-full h-11 pl-10 pr-11 rounded-xl border text-sm transition-colors focus:outline-none ${t.inputBg} ${t.inputBorder} ${t.inputText}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 ${t.mutedText} hover:opacity-80 cursor-pointer`}
                      title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Error */}
                {error && (
                  <div className="flex items-center gap-2.5 bg-rose-500/12 border border-rose-500/35 rounded-xl px-3.5 py-2.5 text-rose-400">
                    <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <p className="text-xs font-medium">{error}</p>
                  </div>
                )}

                {/* Primary Glowing Pill CTA */}
                <button
                  ref={loginBtnRef}
                  type="submit"
                  disabled={loading}
                  onMouseEnter={() => {
                    if (!prefersReducedMotion() && !loading && loginBtnRef.current) {
                      gsap.to(loginBtnRef.current, {
                        scale: 1.015,
                        boxShadow: t.ctaGlow,
                        duration: 0.22,
                        ease: "power2.out",
                      })
                    }
                  }}
                  onMouseLeave={() => {
                    if (loginBtnRef.current) {
                      gsap.to(loginBtnRef.current, {
                        scale: 1,
                        boxShadow: "0 0 0px transparent",
                        duration: 0.25,
                        ease: "power2.out",
                      })
                    }
                  }}
                  className={`w-full h-11 mt-2 rounded-full ${t.ctaBg} ${t.ctaText} text-xs font-bold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer`}
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>Verificando acceso...</span>
                    </>
                  ) : (
                    <>
                      <span>Ingresar a la Plataforma</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={2} />
                    </>
                  )}
                </button>
              </form>

              {/* Footer trust line */}
              <div
                className={`mt-6 pt-5 border-t ${t.cardBorder} flex items-center justify-between text-[11px] ${t.mutedText}`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className={`w-3.5 h-3.5 ${t.eyebrowText}`} strokeWidth={1.75} />
                  <span>Sesión cifrada JWT</span>
                </span>
                <span>Odontólogo · Recepción · Admin</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
