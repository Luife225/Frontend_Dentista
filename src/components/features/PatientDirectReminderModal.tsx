import { useState, useEffect } from 'react'
import { Smartphone, Mail, MessageSquare, Send } from 'lucide-react'
import {
  REMINDER_VARIABLES,
  getSavedTemplates,
  getMessagingSettings,
  compileReminderTemplate,
  dispatchSmartReminder,
  type PatientCrmItem,
  type ReminderScenarioId,
  type ScenarioTemplateConfig,
} from '../../services/smartReminderService'

interface PatientDirectReminderModalProps {
  patient: PatientCrmItem
  initialScenario?: ReminderScenarioId
  initialChannel?: 'WHATSAPP' | 'EMAIL'
  onClose: () => void
  onDispatched?: (summary: string) => void
}

export default function PatientDirectReminderModal({
  patient,
  initialScenario,
  initialChannel = 'WHATSAPP',
  onClose,
  onDispatched,
}: PatientDirectReminderModalProps) {
  const templates = getSavedTemplates()
  const settings = getMessagingSettings()

  const [scenarioId, setScenarioId] = useState<ReminderScenarioId>(
    initialScenario || patient.escenarioRecomendado || 'CITA_PROXIMA',
  )
  const [channel, setChannel] = useState<'WHATSAPP' | 'EMAIL' | 'AMBOS'>(initialChannel)
  const [phone, setPhone] = useState(patient.telefono || '')
  const [email, setEmail] = useState(patient.correo || '')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)

  useEffect(() => {
    const tpl: ScenarioTemplateConfig =
      templates.find((t) => t.id === scenarioId) || templates[0]
    setSubject(compileReminderTemplate(tpl.asuntoCorreo, patient, settings))
    setMessage(compileReminderTemplate(tpl.mensajeWhatsApp, patient, settings))
  }, [scenarioId, patient])

  const handleDispatch = async (targetChannel: 'WHATSAPP' | 'EMAIL' | 'AMBOS') => {
    setSending(true)
    setStatusNotice(null)
    try {
      const result = await dispatchSmartReminder({
        pacienteId: patient.pacienteId,
        escenario: scenarioId,
        canal: targetChannel,
        asunto: subject,
        mensaje: message,
        correoDestino: email,
        telefonoDestino: phone,
      })

      if (targetChannel === 'WHATSAPP' || targetChannel === 'AMBOS') {
        if (!result.whatsappSentServerSide && result.whatsappUrl) {
          window.open(result.whatsappUrl, '_blank', 'noopener,noreferrer')
        }
      }

      if (targetChannel === 'EMAIL' || targetChannel === 'AMBOS') {
        if (!result.emailSentServerSide && result.mailtoUrl) {
          window.location.href = result.mailtoUrl
        }
      }

      const portalNote = result.persistedInPortal
        ? ' + notificación registrada en su Portal de Paciente'
        : ''
      const msg = `✓ Recordatorio preparado/enviado a ${patient.nombreCompleto}${portalNote}.`
      setStatusNotice(msg)
      onDispatched?.(msg)
    } finally {
      setSending(false)
    }
  }

  const initials = patient.nombreCompleto
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-3xl w-full overflow-hidden my-auto">
        {/* Header del paciente con contexto inteligente */}
        <div className="bg-gradient-to-r from-slate-900 via-teal-900 to-indigo-950 text-white px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center font-bold text-base shrink-0">
              {initials || 'PC'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-base truncate" style={{ fontFamily: 'Outfit' }}>
                  {patient.nombreCompleto}
                </h3>
                {patient.etiquetasInteligentes.map((tag) => (
                  <span
                    key={tag}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-400/30"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <p className="text-xs text-slate-300 mt-0.5 truncate">
                {patient.totalCitas} {patient.totalCitas === 1 ? 'cita registrada' : 'citas registradas'}
                {patient.saldoPendiente > 0
                  ? ` · Saldo pendiente: ${settings.simboloMoneda} ${patient.saldoPendiente.toFixed(2)}`
                  : ' · Sin deudas pendientes'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm font-bold transition-colors cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Selector rápido de escenario */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">
              1. Elige el motivo del recordatorio personalizado:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {templates.map((tpl) => {
                const active = tpl.id === scenarioId
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setScenarioId(tpl.id)}
                    className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-indigo-50 border-indigo-400 text-indigo-950 shadow-2xs ring-1 ring-indigo-300'
                        : 'bg-slate-50/70 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-base">{tpl.icono}</span>
                      <span className="text-[11px] font-bold leading-tight line-clamp-2">
                        {tpl.nombre.replace('Recordatorio de ', '').replace('Aviso de ', '')}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Datos de contacto destino */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 mb-1">
                <Smartphone className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
                <span>WhatsApp del paciente (+{settings.ladaPais})</span>
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. 987654321"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-800 focus:outline-hidden focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 mb-1">
                <Mail className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
                <span>Correo electrónico del paciente</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="paciente@correo.com"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-hidden focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Asunto y Mensaje ya compilados con los datos reales del paciente */}
          <div className="space-y-3 bg-slate-50 rounded-2xl border border-slate-200/80 p-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Asunto (para Correo y Bandeja del Paciente)
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-indigo-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-600">
                  Mensaje personalizado listo para enviar
                </label>
                <span className="text-[10px] text-emerald-700 font-semibold">
                  ✓ Datos reales insertados automáticamente
                </span>
              </div>
              <textarea
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full p-3.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 leading-relaxed focus:outline-hidden focus:border-indigo-500"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {REMINDER_VARIABLES.slice(0, 6).map((v) => (
                  <span
                    key={v.token}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-400"
                  >
                    {v.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {statusNotice && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              {statusNotice}
            </div>
          )}

          {/* Botonera de envío directo multicanal */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cerrar
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={sending || !email.trim()}
                onClick={() => {
                  setChannel('EMAIL')
                  void handleDispatch('EMAIL')
                }}
                className="px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-all cursor-pointer disabled:opacity-45 flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Enviar por Correo</span>
              </button>

              <button
                type="button"
                disabled={sending || !phone.trim()}
                onClick={() => {
                  setChannel('WHATSAPP')
                  void handleDispatch('WHATSAPP')
                }}
                className="h-9 px-4 rounded-full bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Enviar por WhatsApp</span>
              </button>

              {phone.trim() && email.trim() && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => {
                    setChannel('AMBOS')
                    void handleDispatch('AMBOS')
                  }}
                  className="h-9 px-4 rounded-full bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Enviar Ambos ({channel === 'AMBOS' && sending ? '...' : 'WPP + Email'})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
