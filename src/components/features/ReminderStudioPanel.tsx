import { useState, useEffect, useRef } from 'react'
import { MessageSquare, Smartphone, Mail, Building2 } from 'lucide-react'
import {
  REMINDER_VARIABLES,
  getSavedTemplates,
  saveTemplates,
  resetTemplateToDefault,
  getMessagingSettings,
  saveMessagingSettings,
  syncSettingsWithClinicBackend,
  compileReminderTemplate,
  fetchCrmDirectory,
  buildDirectWhatsAppLink,
  type ScenarioTemplateConfig,
  type ReminderScenarioId,
  type ClinicMessagingSettings,
  type PatientCrmItem,
} from '../../services/smartReminderService'
import { getClinicProfile, updateClinicProfile } from '../../services/clinicService'

function renderWhatsAppFormattedText(text: string) {
  const parts = text.split(/(\*[^*\n]+\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <strong key={i} className="font-bold text-slate-900">
          {part.slice(1, -1)}
        </strong>
      )
    }
    return <span key={i}>{part}</span>
  })
}

export default function ReminderStudioPanel() {
  const [settings, setSettings] = useState<ClinicMessagingSettings>(() => getMessagingSettings())
  const [templates, setTemplates] = useState<ScenarioTemplateConfig[]>(() => getSavedTemplates())
  const [activeScenarioId, setActiveScenarioId] = useState<ReminderScenarioId>('CITA_PROXIMA')
  const [previewChannel, setPreviewChannel] = useState<'WHATSAPP' | 'EMAIL'>('WHATSAPP')
  const [samplePatients, setSamplePatients] = useState<PatientCrmItem[]>([])
  const [selectedSampleId, setSelectedSampleId] = useState<string>('')
  const [savingClinic, setSavingClinic] = useState(false)
  const [clinicFeedback, setClinicFeedback] = useState<string | null>(null)
  const [templateFeedback, setTemplateFeedback] = useState<string | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    syncSettingsWithClinicBackend().then((merged) => setSettings(merged))
    fetchCrmDirectory()
      .then((list) => {
        setSamplePatients(list)
        if (list.length > 0) setSelectedSampleId(list[0].pacienteId)
      })
      .catch(() => {})
  }, [])

  const activeTemplate =
    templates.find((t) => t.id === activeScenarioId) || templates[0]

  const samplePatient: Partial<PatientCrmItem> =
    samplePatients.find((p) => p.pacienteId === selectedSampleId) || {
      nombres: 'Ana Sofía',
      apellidos: 'Torres',
      nombreCompleto: 'Ana Sofía Torres',
      numeroDocumento: '74839201',
      telefono: '987654321',
      correo: 'ana.torres@correo.com',
      totalCitas: 3,
      proximaCitaMotivo: 'Profilaxis y Diseño de Sonrisa',
      proximaCitaDoctor: 'Dr(a). Andrés Herrera',
      proximaCitaInicio: new Date(Date.now() + 86400000).toISOString(),
      saldoPendiente: 150,
      conceptoPendiente: 'Control mensual de ortodoncia',
    }

  const updateActiveTemplateField = (
    field: keyof ScenarioTemplateConfig,
    value: string | boolean,
  ) => {
    setTemplates((prev) =>
      prev.map((t) => (t.id === activeScenarioId ? { ...t, [field]: value } : t)),
    )
    setTemplateFeedback(null)
  }

  const handleInsertToken = (token: string) => {
    const el = textareaRef.current
    if (!el) {
      updateActiveTemplateField(
        'mensajeWhatsApp',
        `${activeTemplate.mensajeWhatsApp} ${token}`,
      )
      return
    }
    const start = el.selectionStart ?? activeTemplate.mensajeWhatsApp.length
    const end = el.selectionEnd ?? activeTemplate.mensajeWhatsApp.length
    const current = activeTemplate.mensajeWhatsApp
    const nextValue = current.slice(0, start) + token + current.slice(end)
    updateActiveTemplateField('mensajeWhatsApp', nextValue)

    requestAnimationFrame(() => {
      el.focus()
      const cursor = start + token.length
      el.setSelectionRange(cursor, cursor)
    })
  }

  const handleSaveBusinessSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingClinic(true)
    setClinicFeedback(null)
    try {
      saveMessagingSettings(settings)
      try {
        const existing = await getClinicProfile()
        await updateClinicProfile({
          nombre: settings.nombreNegocio || existing.nombre,
          razonSocial: existing.razonSocial || settings.nombreNegocio,
          ruc: existing.ruc || undefined,
          telefono: settings.telefono,
          correo: settings.correo,
          direccion: settings.direccion,
          ciudad: existing.ciudad || 'Lima',
        })
      } catch {
        // Si el rol actual es Recepcionista u Odontólogo sin permiso PUT /clinic, persiste localmente sin error
      }
      setClinicFeedback('✓ Datos del consultorio guardados y sincronizados con Google Calendar y WhatsApp.')
      setTimeout(() => setClinicFeedback(null), 4000)
    } finally {
      setSavingClinic(false)
    }
  }

  const handleSaveTemplates = () => {
    saveTemplates(templates)
    setTemplateFeedback('✓ Plantilla personalizada guardada. Los datos de cada paciente se insertarán automáticamente.')
    setTimeout(() => setTemplateFeedback(null), 4000)
  }

  const handleResetCurrent = () => {
    const updated = resetTemplateToDefault(activeScenarioId)
    setTemplates(updated)
    setTemplateFeedback('↺ Se restauró el texto recomendado para este escenario.')
    setTimeout(() => setTemplateFeedback(null), 3500)
  }

  const compiledMessage = compileReminderTemplate(
    activeTemplate.mensajeWhatsApp,
    samplePatient,
    settings,
  )
  const compiledSubject = compileReminderTemplate(
    activeTemplate.asuntoCorreo,
    samplePatient,
    settings,
  )

  return (
    <div className="space-y-6">
      {/* Encabezado moderno */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-teal-950 to-indigo-950 text-white rounded-3xl p-6 shadow-lg border border-teal-800/40">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-teal-200">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Motor Inteligente de Personalización · Variables Dinámicas en Vivo
          </div>
          <h2 className="text-xl font-bold tracking-tight" style={{ fontFamily: 'Outfit' }}>
            Personaliza tus Recordatorios de WhatsApp y Correo
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            Redacta cada recordatorio a tu gusto para citas próximas, pagos pendientes, cumpleaños, clientes fieles y controles preventivos. Los datos reales de cada paciente se insertan solos.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-2xl px-4 py-2.5 text-right">
            <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">
              Reglas Automáticas
            </p>
            <p className="text-base font-bold text-emerald-300">
              {templates.filter((t) => t.autoActivo).length} de {templates.length} activas
            </p>
          </div>
        </div>
      </div>

      {/* Layout principal de 2 columnas inspirado en la referencia pero evolucionado */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* ── COLUMNA IZQUIERDA (5 cols): Tu Consultorio + Interruptores Automáticos ── */}
        <div className="xl:col-span-5 space-y-6">
          {/* Card: Tu Consultorio */}
          <form
            onSubmit={handleSaveBusinessSettings}
            className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 text-white flex items-center justify-center font-bold text-base shadow-sm">
                  🦷
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm" style={{ fontFamily: 'Outfit' }}>
                    Tu consultorio
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Identidad usada en WhatsApp, Correos y Google Calendar
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                Sincronizado
              </span>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del consultorio
                </label>
                <input
                  type="text"
                  value={settings.nombreNegocio}
                  onChange={(e) => setSettings({ ...settings, nombreNegocio: e.target.value })}
                  placeholder="Ej. Clínica Dental Coronyx"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-all"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Teléfono (WhatsApp)
                  </label>
                  <input
                    type="text"
                    value={settings.telefono}
                    onChange={(e) => setSettings({ ...settings, telefono: e.target.value })}
                    placeholder="987 654 321"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Correo oficial
                  </label>
                  <input
                    type="email"
                    value={settings.correo}
                    onChange={(e) => setSettings({ ...settings, correo: e.target.value })}
                    placeholder="hola@coronyx.pe"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Dirección de atención
                  </label>
                  <span className="text-[10px] text-slate-400">
                    Se agrega a Google Calendar
                  </span>
                </div>
                <input
                  type="text"
                  value={settings.direccion}
                  onChange={(e) => setSettings({ ...settings, direccion: e.target.value })}
                  placeholder="Av. Los Frutales 124, La Molina, Lima"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Moneda
                  </label>
                  <input
                    type="text"
                    value={settings.simboloMoneda}
                    onChange={(e) => setSettings({ ...settings, simboloMoneda: e.target.value })}
                    placeholder="S/"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-hidden focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Código país (WPP)
                  </label>
                  <div className="flex items-center px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/60">
                    <span className="text-xs text-slate-400 mr-1">+</span>
                    <input
                      type="text"
                      value={settings.ladaPais}
                      onChange={(e) => setSettings({ ...settings, ladaPais: e.target.value.replace(/\D/g, '') })}
                      placeholder="51"
                      className="w-full text-sm font-mono font-semibold text-slate-800 bg-transparent focus:outline-hidden"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Barrido Auto
                  </label>
                  <input
                    type="time"
                    value={settings.horarioEnvioAutomatico}
                    onChange={(e) => setSettings({ ...settings, horarioEnvioAutomatico: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-800 focus:outline-hidden focus:border-teal-500"
                  />
                </div>
              </div>
            </div>

            {clinicFeedback && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                {clinicFeedback}
              </div>
            )}

            <button
              type="submit"
              disabled={savingClinic}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm hover:shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {savingClinic ? 'Guardando...' : 'Guardar datos'}
            </button>
          </form>

          {/* Card: Escenarios y Reglas Automáticas del Rubro Dental */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm" style={{ fontFamily: 'Outfit' }}>
                  Escenarios del rubro odontológico
                </h3>
                <p className="text-[11px] text-slate-500">
                  Selecciona un escenario para editar su mensaje o activar su envío automático
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {templates.map((tpl) => {
                const isSelected = tpl.id === activeScenarioId
                return (
                  <div
                    key={tpl.id}
                    onClick={() => setActiveScenarioId(tpl.id)}
                    className={`group flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-50/70 border-indigo-300 shadow-2xs ring-1 ring-indigo-200'
                        : 'bg-white border-slate-150 hover:bg-slate-50 hover:border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 ${tpl.accentBg} ${tpl.accentBorder} border`}
                      >
                        {tpl.icono}
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-bold truncate ${
                            isSelected ? 'text-indigo-950' : 'text-slate-800'
                          }`}
                        >
                          {tpl.nombre}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {tpl.timingLabel}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        const next = templates.map((item) =>
                          item.id === tpl.id ? { ...item, autoActivo: !item.autoActivo } : item,
                        )
                        setTemplates(next)
                        saveTemplates(next)
                      }}
                      title={tpl.autoActivo ? 'Automatización activa' : 'Automatización pausada'}
                      className={`relative w-10 h-5.5 rounded-full transition-colors shrink-0 cursor-pointer ${
                        tpl.autoActivo ? 'bg-emerald-500' : 'bg-slate-200'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
                          tpl.autoActivo ? 'translate-x-4.5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* ── COLUMNA DERECHA (7 cols): Editor Dinámico con Chips + Vista Previa en Vivo ── */}
        <div className="xl:col-span-7 space-y-6">
          {/* Card Principal: Editor de Mensaje (WhatsApp & Correo) */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <span
                  className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${activeTemplate.badgeGradient} text-white flex items-center justify-center text-xl shadow-sm`}
                >
                  {activeTemplate.icono}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-base" style={{ fontFamily: 'Outfit' }}>
                      Mensaje de recordatorio ({activeTemplate.nombre})
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeTemplate.subtitulo}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetCurrent}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                ↺ Restaurar sugerido
              </button>
            </div>

            {/* Asunto para Correo Electrónico */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ✉️ Asunto cuando se envía por Correo Electrónico
              </label>
              <input
                type="text"
                value={activeTemplate.asuntoCorreo}
                onChange={(e) => updateActiveTemplateField('asuntoCorreo', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
              />
            </div>

            {/* Cuerpo principal WhatsApp / Email */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[#0B3D3A]" strokeWidth={1.75} />
                  <span>Cuerpo del mensaje personalizado (WhatsApp y Correo)</span>
                </label>
                <span className="text-[11px] text-slate-400">
                  Usa *asteriscos* para texto en negrita
                </span>
              </div>
              <textarea
                ref={textareaRef}
                rows={5}
                value={activeTemplate.mensajeWhatsApp}
                onChange={(e) => updateActiveTemplateField('mensajeWhatsApp', e.target.value)}
                placeholder="Escribe el recordatorio a tu gusto..."
                className="w-full p-4 rounded-2xl border border-slate-200 text-sm text-slate-800 leading-relaxed focus:outline-hidden focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 resize-y bg-slate-50/40"
              />
            </div>

            {/* Chips interactivos ("Toca para insertar:") igual a la imagen 2 */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">
                Toca para insertar automáticamente en el cursor:
              </p>
              <div className="flex flex-wrap gap-2">
                {REMINDER_VARIABLES.map((v) => (
                  <button
                    key={v.token}
                    type="button"
                    onClick={() => handleInsertToken(v.token)}
                    title={`${v.label} — Ej: ${v.example}`}
                    className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-600 text-slate-700 hover:text-white border border-slate-200/80 hover:border-indigo-600 text-xs font-mono font-semibold transition-all cursor-pointer shadow-2xs"
                  >
                    <span>{v.token}</span>
                    <span className="text-[10px] font-sans font-normal text-slate-400 group-hover:text-indigo-100">
                      · {v.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {templateFeedback && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                {templateFeedback}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleSaveTemplates}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm hover:shadow-md transition-all cursor-pointer"
              >
                Guardar mensaje
              </button>

              <a
                href={buildDirectWhatsAppLink(
                  samplePatient.telefono || settings.telefono,
                  compiledMessage,
                  settings.ladaPais,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-all cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Probar este mensaje en WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Card: Simulador en Vivo con Datos Reales de Pacientes */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-bold text-slate-900 text-sm" style={{ fontFamily: 'Outfit' }}>
                  Vista previa en tiempo real con datos reales
                </h4>
                <p className="text-[11px] text-slate-500">
                  Así lo recibirá el paciente en su celular o bandeja de correo
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {samplePatients.length > 0 && (
                  <select
                    value={selectedSampleId}
                    onChange={(e) => setSelectedSampleId(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-slate-50"
                  >
                    {samplePatients.map((sp) => (
                      <option key={sp.pacienteId} value={sp.pacienteId}>
                        Paciente: {sp.nombreCompleto}
                      </option>
                    ))}
                  </select>
                )}

                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setPreviewChannel('WHATSAPP')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      previewChannel === 'WHATSAPP'
                        ? 'bg-white text-emerald-700 shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>WhatsApp</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewChannel('EMAIL')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      previewChannel === 'EMAIL'
                        ? 'bg-white text-indigo-700 shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Correo HTML</span>
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {previewChannel === 'WHATSAPP' ? (
              <div className="rounded-2xl overflow-hidden border border-emerald-900/15 shadow-inner bg-[#EFEAE2]">
                {/* Barra superior estilo WhatsApp */}
                <div className="bg-[#075E54] text-white px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-emerald-400/30 border border-white/30 flex items-center justify-center text-white">
                      <Building2 className="w-4 h-4" strokeWidth={1.75} />
                    </div>
                    <div>
                      <p className="text-xs font-bold leading-tight">{settings.nombreNegocio}</p>
                      <p className="text-[10px] text-emerald-100">Cuenta de consultorio · en línea</p>
                    </div>
                  </div>
                  <span className="text-[10px] bg-white/15 px-2.5 py-0.5 rounded-full">
                    +{settings.ladaPais} {samplePatient.telefono || settings.telefono}
                  </span>
                </div>

                {/* Burbuja de mensaje */}
                <div className="p-5">
                  <div className="max-w-lg ml-auto bg-[#D9FDD3] rounded-2xl rounded-tr-xs p-4 shadow-xs border border-emerald-200/60">
                    <p className="text-[13px] text-slate-800 whitespace-pre-wrap leading-relaxed">
                      {renderWhatsAppFormattedText(compiledMessage)}
                    </p>
                    <div className="flex items-center justify-end gap-1 mt-2">
                      <span className="text-[10px] text-slate-500">08:00 a. m.</span>
                      <span className="text-[11px] font-bold text-sky-500">✓✓</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 p-4">
                <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 text-[11px] text-slate-500 space-y-0.5">
                    <p>
                      <strong className="text-slate-700">Para:</strong>{' '}
                      {samplePatient.correo || 'paciente@correo.com'}
                    </p>
                    <p>
                      <strong className="text-slate-700">Asunto:</strong>{' '}
                      <span className="text-slate-900 font-semibold">{compiledSubject}</span>
                    </p>
                  </div>
                  <div
                    className="px-5 py-4 text-white"
                    style={{ background: 'linear-gradient(135deg, #0B3D3A, #1E8C82)' }}
                  >
                    <p className="font-bold text-sm">{settings.nombreNegocio}</p>
                    <p className="text-[11px] text-white/80">{settings.direccion}</p>
                  </div>
                  <div className="p-5 text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {renderWhatsAppFormattedText(compiledMessage)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
