import { useState, useEffect, useCallback } from 'react'
import {
  Smartphone,
  Settings,
  Zap,
  Calendar,
  Clock,
  Gift,
  CreditCard,
  Star,
  Send,
} from 'lucide-react'
import {
  fetchAutomationStatus,
  fetchAutomationConfig,
  saveAutomationPilotConfig,
  runZeroClickTestSend,
  disconnectWhatsappBridge,
  triggerAutomatedSweep,
  type AutomationConfigPayload,
  type AutomationLiveStatus,
} from '../../services/smartReminderService'

export default function AutomationPilotPanel() {
  const [status, setStatus] = useState<AutomationLiveStatus | null>(null)
  const [config, setConfig] = useState<AutomationConfigPayload | null>(null)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [showSmtpHelp, setShowSmtpHelp] = useState(false)

  const [testForm, setTestForm] = useState({
    nombre: 'Luis',
    telefono: '',
    correo: '',
  })
  const [testing, setTesting] = useState(false)
  const [sweeping, setSweeping] = useState(false)

  const refreshStatus = useCallback(async () => {
    const st = await fetchAutomationStatus()
    setStatus(st)
  }, [])

  useEffect(() => {
    void refreshStatus()
    fetchAutomationConfig().then((cfg) => setConfig(cfg))

    const timer = setInterval(() => {
      void refreshStatus()
    }, 4500)
    return () => clearInterval(timer)
  }, [refreshStatus])

  const handleSaveConfig = async (nextConfig?: AutomationConfigPayload) => {
    const toSave = nextConfig || config
    if (!toSave) return
    setSaving(true)
    setFeedback(null)
    try {
      const saved = await saveAutomationPilotConfig(toSave)
      setConfig((prev) => ({
        ...saved,
        smtpAppPassword: '',
        smtpUsername: saved.smtpUsername || prev?.smtpUsername || '',
      }))
      await refreshStatus()
      setFeedback({
        type: 'ok',
        text: '✓ Configuración del Piloto Automático 24/7 guardada en el servidor.',
      })
      setTimeout(() => setFeedback(null), 4500)
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message || 'Reinicia CoronyxBackendApplication para activar los cambios del servidor.',
      })
    } finally {
      setSaving(false)
    }
  }

  const toggleRule = (key: keyof AutomationConfigPayload) => {
    if (!config) return
    const updated = { ...config, [key]: !config[key] }
    setConfig(updated)
    void handleSaveConfig(updated)
  }

  const handleRunTest = async (e: React.FormEvent) => {
    e.preventDefault()
    setTesting(true)
    setFeedback(null)
    try {
      const res = await runZeroClickTestSend(testForm)
      const okParts: string[] = []
      const errParts: string[] = []
      if (res.whatsappSent) okParts.push('WhatsApp enviado automáticamente al celular')
      else if (testForm.telefono && res.whatsappError) errParts.push(`WhatsApp: ${res.whatsappError}`)

      if (res.emailSent) okParts.push('Correo HTML enviado automáticamente a la bandeja')
      else if (testForm.correo && res.emailError) errParts.push(`Correo: ${res.emailError}`)

      if (okParts.length > 0) {
        setFeedback({
          type: 'ok',
          text: `Envío automático completado: ${okParts.join(' · ')}`,
        })
      } else {
        setFeedback({
          type: 'err',
          text: errParts.join(' | ') || 'Configura primero WhatsApp QR o Gmail SMTP.',
        })
      }
      await refreshStatus()
    } finally {
      setTesting(false)
    }
  }

  const handleForceSweep = async () => {
    setSweeping(true)
    try {
      const rep = await triggerAutomatedSweep()
      setFeedback({
        type: 'ok',
        text: `⚡ Ciclo autónomo ejecutado: ${rep.totalNotificacionesEmitidas} envíos automáticos en ${rep.pacientesAnalizados} pacientes.`,
      })
      await refreshStatus()
    } finally {
      setSweeping(false)
    }
  }

  const wppBridge = status?.whatsappBridge

  return (
    <div className="space-y-6">
      {/* ── HERO BANNER: Estado en Vivo del Demonio Autónomo 24/7 ── */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950 to-teal-950 text-white p-6 shadow-xl border border-indigo-800/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold">
                <span
                  className={`w-2 h-2 rounded-full ${
                    config?.pilotoAutomaticoActivo !== false
                      ? 'bg-emerald-400 animate-ping'
                      : 'bg-amber-400'
                  }`}
                />
                {config?.pilotoAutomaticoActivo !== false
                  ? 'PILOTO AUTOMÁTICO 24/7 ACTIVO · CERO CLICS HUMANOS'
                  : 'PILOTO AUTOMÁTICO EN PAUSA'}
              </span>
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-slate-300 font-mono">
                Escaneo continuo cada 45s
              </span>
            </div>

            <h2 className="text-2xl font-bold tracking-tight" style={{ fontFamily: 'Outfit' }}>
              Motor Desatendido de WhatsApp y Correo Electrónico
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              El servidor vigila la base de datos por sí solo las 24 horas: cuando se crea una cita, faltan 24h o 2h, un paciente cumple años, registra saldo en Caja o alcanza nivel VIP, el mensaje sale automáticamente a su WhatsApp y Correo sin que ninguna persona toque un botón.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="bg-white/10 border border-white/15 rounded-2xl px-4 py-3 text-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">
                Ciclos Autónomos
              </p>
              <p className="text-xl font-extrabold text-white font-mono">
                {status?.ciclosEjecutados ?? 0}
              </p>
            </div>

            <button
              type="button"
              onClick={handleForceSweep}
              disabled={sweeping}
              className="px-4 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg transition-all cursor-pointer disabled:opacity-50"
            >
              {sweeping ? '⚡ Ejecutando...' : '⚡ Forzar Escaneo Ahora'}
            </button>

            {config && (
              <button
                type="button"
                onClick={() => toggleRule('pilotoAutomaticoActivo')}
                className={`px-4 py-3 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                  config.pilotoAutomaticoActivo
                    ? 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                    : 'bg-amber-500 text-slate-950 border-amber-400'
                }`}
              >
                {config.pilotoAutomaticoActivo ? '⏸ Pausar Piloto' : '▶ Reanudar Piloto'}
              </button>
            )}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── GRID DE CONEXIÓN DE CANALES DESATENDIDOS (WHATSAPP QR + GMAIL SMTP) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CANAL 1: WHATSAPP 100% AUTOMÁTICO POR CÓDIGO QR */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#0B3D3A] border border-emerald-200 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base" style={{ fontFamily: 'Outfit' }}>
                    WhatsApp Automático (Puente QR Directo)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Envía mensajes reales en segundo plano sin abrir pestañas ni pagar Meta API
                  </p>
                </div>
              </div>

              <span
                className={`text-[11px] font-bold px-3 py-1 rounded-full border shrink-0 ${
                  wppBridge?.connected
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : wppBridge?.serviceOnline
                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                {wppBridge?.connected
                  ? 'Conectado'
                  : wppBridge?.serviceOnline
                    ? 'Esperando escaneo QR'
                    : 'Microservicio apagado'}
              </span>
            </div>

            {/* Vista según estado del puente */}
            {wppBridge?.connected ? (
              <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl p-5 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-emerald-900 uppercase tracking-wider">
                    ✓ Sesión vinculada y enviando sola
                  </p>
                  <p className="text-lg font-bold text-slate-900 font-mono">
                    +{wppBridge.phone || 'Número vinculado'}
                  </p>
                  <p className="text-xs text-emerald-700">
                    Todos los recordatorios programados saldrán automáticamente desde este WhatsApp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await disconnectWhatsappBridge()
                    await refreshStatus()
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  Desvincular
                </button>
              </div>
            ) : wppBridge?.serviceOnline && wppBridge?.qrDataUrl ? (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-5">
                <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm shrink-0">
                  <img
                    src={wppBridge.qrDataUrl}
                    alt="Código QR de WhatsApp Coronyx"
                    className="w-44 h-44 object-contain"
                  />
                </div>
                <div className="space-y-2 text-xs text-slate-600">
                  <p className="font-bold text-slate-900 text-sm">
                    Escanea una sola vez para activar el envío sin clics:
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                    <li>Abre <strong>WhatsApp</strong> en el teléfono de la clínica.</li>
                    <li>Toca <strong>Menú (⋮)</strong> o <strong>Configuración</strong> → <strong>Dispositivos vinculados</strong>.</li>
                    <li>Toca <strong>Vincular un dispositivo</strong> y apunta a este código QR.</li>
                  </ol>
                  <p className="text-[11px] text-emerald-700 font-semibold pt-1">
                    ↻ El código se actualiza automáticamente en tiempo real.
                  </p>
                </div>
              </div>
            ) : wppBridge?.serviceOnline ? (
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs font-semibold text-slate-700">
                  Generando código QR seguro de WhatsApp...
                </p>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs text-slate-600">
                <p className="font-bold text-slate-800">
                  ¿Cómo encender el microservicio local de WhatsApp QR?
                </p>
                <p>Ejecuta en una terminal (igual que `ml-service`):</p>
                <pre className="bg-slate-900 text-emerald-300 p-3 rounded-xl font-mono text-[11px] overflow-x-auto">
                  cd d:\ProyectoCoronyx\Backend_Dentista\whatsapp-service{'\n'}npm start
                </pre>
              </div>
            )}
          </div>

          {config && (
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">
                Gateway: <code className="text-slate-700">{config.whatsappGatewayUrl}</code>
              </span>
              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={config.whatsappAutomaticoActivo}
                  onChange={() => toggleRule('whatsappAutomaticoActivo')}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                Canal WhatsApp Automático habilitado
              </label>
            </div>
          )}
        </div>

        {/* CANAL 2: CORREO ELECTRÓNICO HTML + .ICS 100% AUTOMÁTICO (GMAIL SMTP GRATIS) */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center text-2xl shadow-2xs">
                  ✉️
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base" style={{ fontFamily: 'Outfit' }}>
                    Correo HTML Automático (Gmail SMTP Gratis)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Envía correos con diseño clínico e invitación de calendario .ics adjunta (500/día gratis)
                  </p>
                </div>
              </div>

              <span
                className={`text-[11px] font-bold px-3 py-1 rounded-full border shrink-0 ${
                  status?.smtpConfigured
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {status?.smtpConfigured ? (
                  'SMTP Listo'
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Settings className="w-3 h-3" strokeWidth={1.75} />
                    <span>Configurar Gmail</span>
                  </span>
                )}
              </span>
            </div>

            {config && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Correo Gmail emisor de la clínica
                    </label>
                    <input
                      type="email"
                      value={config.smtpUsername}
                      onChange={(e) => setConfig({ ...config, smtpUsername: e.target.value })}
                      placeholder="tuclinica@gmail.com"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-hidden focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Servidor / Puerto
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={`${config.smtpHost}:${config.smtpPort}`}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-700">
                      Contraseña de Aplicación de Google (16 letras)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowSmtpHelp((v) => !v)}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                    >
                      {showSmtpHelp ? 'Ocultar guía' : '¿Cómo obtenerla gratis en 30s?'}
                    </button>
                  </div>
                  <input
                    type="password"
                    value={config.smtpAppPassword || ''}
                    onChange={(e) => setConfig({ ...config, smtpAppPassword: e.target.value })}
                    placeholder={
                      config.smtpPasswordConfigurado
                        ? '•••••••••••••••• (Ya guardada — escribe para reemplazar)'
                        : 'Ej: abcd efgh ijkl mnop'
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-800 focus:outline-hidden focus:border-indigo-500"
                  />
                </div>

                {showSmtpHelp && (
                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-[11px] text-indigo-950 space-y-1 leading-relaxed">
                    <p className="font-bold">Pasos en tu cuenta Google (100% gratuito):</p>
                    <p>1. Entra a <strong>myaccount.google.com/apppasswords</strong> con tu Gmail.</p>
                    <p>2. Escribe el nombre <strong>Coronyx Dental</strong> y pulsa <strong>Crear</strong>.</p>
                    <p>3. Copia las 16 letras que te muestra Google, pégalas arriba y pulsa <strong>Guardar credenciales SMTP</strong>.</p>
                  </div>
                )}

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveConfig()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar credenciales SMTP'}
                </button>
              </div>
            )}
          </div>

          {config && (
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">Incluye archivo .ics automático en citas</span>
              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={config.emailAutomaticoActivo}
                  onChange={() => toggleRule('emailAutomaticoActivo')}
                  className="w-4 h-4 accent-indigo-600 rounded"
                />
                Canal Correo Automático habilitado
              </label>
            </div>
          )}
        </div>
      </div>

      {/* ── REGLAS AUTÓNOMAS + PROBADOR SIN CLICS + BITÁCORA EN VIVO ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Reglas que se disparan solas */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div>
            <h3 className="font-bold text-slate-900 text-base" style={{ fontFamily: 'Outfit' }}>
              Eventos que el servidor dispara solo
            </h3>
            <p className="text-xs text-slate-500">
              Con protección anti-duplicados para nunca enviar spam al paciente
            </p>
          </div>

          {config && (
            <div className="space-y-2.5">
              {[
                {
                  key: 'autoConfirmarNuevaCita' as const,
                  Icon: Zap,
                  title: 'Confirmación al agendar nueva cita',
                  desc: 'Detecta citas recién creadas y envía confirmación automática.',
                },
                {
                  key: 'autoRecordatorio24h' as const,
                  Icon: Calendar,
                  title: 'Recordatorio 24 horas antes',
                  desc: 'Envía el mensaje personalizado + calendario un día antes.',
                },
                {
                  key: 'autoRecordatorio2h' as const,
                  Icon: Clock,
                  title: 'Aviso preventivo 2 horas antes',
                  desc: 'Alerta breve para evitar inasistencias de último minuto.',
                },
                {
                  key: 'autoFelizCumpleanos' as const,
                  Icon: Gift,
                  title: 'Saludo de Feliz Cumpleaños + Cupón',
                  desc: 'Detecta la fecha de nacimiento real y envía su regalo anual.',
                },
                {
                  key: 'autoPagosPendientes' as const,
                  Icon: CreditCard,
                  title: 'Recordatorio de Pagos / Saldos en Caja',
                  desc: 'Envía estado de cuenta cordial a pacientes con saldo activo.',
                },
                {
                  key: 'autoClienteFielVip' as const,
                  Icon: Star,
                  title: 'Recompensa automática Cliente Fiel VIP',
                  desc: 'Premia automáticamente a pacientes con 3 o más visitas.',
                },
              ].map((rule) => {
                const active = Boolean(config[rule.key])
                const RuleIcon = rule.Icon
                return (
                  <div
                    key={rule.key}
                    onClick={() => toggleRule(rule.key)}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-150 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-slate-100 text-[#0B3D3A] flex items-center justify-center shrink-0">
                        <RuleIcon className="w-4 h-4" strokeWidth={1.75} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 truncate">{rule.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{rule.desc}</p>
                      </div>
                    </div>
                    <span
                      className={`w-10 h-5.5 rounded-full relative transition-colors shrink-0 ${
                        active ? 'bg-emerald-500' : 'bg-slate-200'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
                          active ? 'translate-x-4.5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Probador Cero-Clics + Consola de Actividad en Vivo */}
        <div className="lg:col-span-7 space-y-6">
          {/* Probador directo */}
          <form
            onSubmit={handleRunTest}
            className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-4"
          >
            <div>
              <h3 className="font-bold text-slate-900 text-base inline-flex items-center gap-2" style={{ fontFamily: 'Outfit' }}>
                <Send className="w-4 h-4 text-[#0B3D3A]" strokeWidth={1.75} />
                <span>Prueba en vivo Cero-Clics (Directo a tu celular y correo)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Comprueba frente al jurado cómo el mensaje llega solo a tu teléfono sin abrir ninguna ventana de WhatsApp Web.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={testForm.nombre}
                onChange={(e) => setTestForm({ ...testForm, nombre: e.target.value })}
                placeholder="Tu nombre"
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800"
              />
              <input
                type="text"
                value={testForm.telefono}
                onChange={(e) => setTestForm({ ...testForm, telefono: e.target.value })}
                placeholder="Celular destino (ej. 987654321)"
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono text-slate-800"
              />
              <input
                type="email"
                value={testForm.correo}
                onChange={(e) => setTestForm({ ...testForm, correo: e.target.value })}
                placeholder="Correo destino (opcional)"
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800"
              />
            </div>

            <button
              type="submit"
              disabled={testing || (!testForm.telefono.trim() && !testForm.correo.trim())}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-45"
            >
              {testing
                ? 'Enviando desde el servidor en segundo plano...'
                : 'Disparar Mensaje Automático Real Ahora'}
            </button>
          </form>

          {/* Consola en tiempo real */}
          <div className="bg-slate-950 text-slate-100 rounded-3xl p-6 shadow-md border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Monitor en vivo de despachos automáticos
                </h4>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                {status?.ultimoLatidoEn
                  ? `Último escaneo: ${new Date(status.ultimoLatidoEn).toLocaleTimeString('es-PE')}`
                  : 'Esperando primer latido del servidor'}
              </span>
            </div>

            {!status?.recentDispatches || status.recentDispatches.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center font-mono">
                El servidor está vigilando citas próximas, cumpleaños, saldos en Caja y pacientes VIP cada 45s...
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {status.recentDispatches.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-2xl bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        {ev.paciente}{' '}
                        <span className="text-[10px] font-mono text-teal-300 ml-1">[{ev.tipo}]</span>
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{ev.resumen}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      {ev.canales.map((ch) => (
                        <span
                          key={ch}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        >
                          ✓ {ch}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
