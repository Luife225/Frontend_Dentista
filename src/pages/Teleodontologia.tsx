import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  Video,
  RefreshCw,
  ExternalLink,
  Link2,
  FileText,
  Clock,
  AlertTriangle,
  Calendar,
} from "lucide-react"
import { useAuth } from "../contexts/AuthContext"
import {
  getAppointmentsByDoctor,
  updateTeleconsultationLink,
} from "../services/appointmentService"
import { startAppointmentAttention } from "../services/clinicalEncounterService"
import type { Appointment } from "../types/appointment"
import { formatLimaDate, formatLimaTime } from "../utils/appointmentRules"
import DeviceCheck from "../components/features/DeviceCheck"

const openStates = ["PROGRAMADA", "CONFIRMADA", "REPROGRAMADA", "EN_ATENCION"]

export default function Teleodontologia() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState("")
  const [filter, setFilter] = useState<"ACTIVAS" | "CERRADAS" | "TODAS">("ACTIVAS")
  const [editing, setEditing] = useState<string | null>(null)
  const [link, setLink] = useState("")

  async function load() {
    setLoading(true)
    setError("")
    try {
      if (!user?.usuarioClinicaId)
        throw new Error("La sesión no tiene un odontólogo asociado")

      const now = Date.now()
      const data = await getAppointmentsByDoctor(
        user.usuarioClinicaId,
        new Date(now - 30 * 86400000).toISOString(),
        new Date(now + 90 * 86400000).toISOString(),
      )
      setAppointments(data.filter((a) => a.modalidad === "VIRTUAL"))
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [user?.usuarioClinicaId])

  const visible = useMemo(
    () =>
      appointments.filter(
        (a) =>
          filter === "TODAS" ||
          (filter === "ACTIVAS"
            ? openStates.includes(a.estado)
            : !openStates.includes(a.estado)),
      ),
    [appointments, filter],
  )

  const nextTeleconsultation = useMemo(() => {
    return appointments
      .filter((a) => openStates.includes(a.estado))
      .sort((a, b) => new Date(a.inicioEn).getTime() - new Date(b.inicioEn).getTime())[0]
  }, [appointments])

  const handleOpenClinicalRecord = async (a: Appointment) => {
    setBusy(a.id)
    setError("")
    try {
      if (openStates.includes(a.estado)) await startAppointmentAttention(a.id)
      navigate(
        `/app/pacientes?pacienteId=${a.pacienteId}&citaId=${a.id}&tab=historia${
          openStates.includes(a.estado) ? "&atender=true" : ""
        }`,
      )
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy("")
    }
  }

  return (
    <div className="p-5 space-y-5 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#B8F2C2] text-[#0D3B2E]">
            Cabina de Consulta Virtual
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1.5" style={{ fontFamily: "Outfit" }}>
            Teleodontología
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Gestiona tus consultas por videollamada, verifica cámara/micrófono y abre la historia clínica en paralelo.
          </p>
        </div>
        <button
          disabled={loading}
          className="h-9 px-4 rounded-full bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
          onClick={load}
        >
          <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Actualizar</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-700 p-3.5 rounded-xl text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{error}</span>
        </div>
      )}

      {/* Hero Row: Próxima Teleconsulta (7 cols) + Probador de Dispositivos (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 bg-[#111827] text-white rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B8F2C2] inline-flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5" strokeWidth={2} />
                <span>Próxima Teleconsulta</span>
              </span>
              {nextTeleconsultation && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/10 text-slate-200">
                  {nextTeleconsultation.estado}
                </span>
              )}
            </div>

            {nextTeleconsultation ? (
              <div className="mt-3 space-y-1">
                <h2 className="text-xl font-bold tracking-tight" style={{ fontFamily: "Outfit" }}>
                  {nextTeleconsultation.pacienteNombreCompleto}
                </h2>
                <p className="text-xs text-slate-300 inline-flex items-center gap-2 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[#B8F2C2]" strokeWidth={1.75} />
                  <span>
                    {formatLimaDate(nextTeleconsultation.inicioEn)} ·{" "}
                    {formatLimaTime(nextTeleconsultation.inicioEn)}–{formatLimaTime(nextTeleconsultation.finEn)} (Lima)
                  </span>
                </p>
                <p className="text-xs text-slate-400 pt-1">
                  {nextTeleconsultation.motivo || "Evaluación odontológica virtual"}
                </p>
              </div>
            ) : (
              <div className="mt-4">
                <p className="text-sm font-semibold text-white">Sin teleconsultas activas próximas</p>
                <p className="text-xs text-slate-400 mt-1">
                  Cuando agendes una cita en modalidad Virtual desde la Agenda, aparecerá aquí lista para iniciar.
                </p>
              </div>
            )}
          </div>

          {nextTeleconsultation && (
            <div className="flex flex-wrap items-center gap-2.5 mt-5 pt-4 border-t border-white/10">
              {nextTeleconsultation.enlaceTeleconsulta ? (
                <a
                  href={nextTeleconsultation.enlaceTeleconsulta}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-4 bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Unirse a la reunión</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(nextTeleconsultation.id)
                    setLink("")
                  }}
                  className="h-9 px-4 bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Asignar enlace Meet / Zoom</span>
                </button>
              )}
              <button
                type="button"
                disabled={!!busy}
                onClick={() => handleOpenClinicalRecord(nextTeleconsultation)}
                className="h-9 px-4 bg-white/10 hover:bg-white/20 text-white rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Abrir historia clínica</span>
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <DeviceCheck />
        </div>
      </div>

      {/* Lista de Teleconsultas */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <h2 className="font-bold text-base text-slate-900 tabular-nums" style={{ fontFamily: "Outfit" }}>
            Todas las Teleconsultas ({visible.length})
          </h2>
          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-full">
            {(["ACTIVAS", "CERRADAS", "TODAS"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`h-7 px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  filter === tab ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab === "ACTIVAS" ? "Activas" : tab === "CERRADAS" ? "Cerradas" : "Todas"}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p role="status" className="text-xs text-slate-500 py-8 text-center">
            Cargando teleconsultas…
          </p>
        ) : visible.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            No hay teleconsultas en este período (30 días anteriores y 90 siguientes).
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visible.map((a) => {
              const isOpen = openStates.includes(a.estado)
              return (
                <li key={a.id} className="py-4 space-y-3">
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div>
                      <h3 className="font-semibold text-sm text-slate-900">{a.pacienteNombreCompleto}</h3>
                      <p className="text-xs text-slate-500 inline-flex items-center gap-1.5 mt-0.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
                        <span>
                          {formatLimaDate(a.inicioEn)} · {formatLimaTime(a.inicioEn)}–{formatLimaTime(a.finEn)} (Lima)
                        </span>
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                        isOpen ? "bg-[#B8F2C2] text-[#0D3B2E]" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {a.estado}
                    </span>
                  </div>

                  {a.enlaceTeleconsulta ? (
                    <a
                      href={a.enlaceTeleconsulta}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0B3D3A] text-xs font-medium underline break-all inline-flex items-center gap-1"
                    >
                      <Link2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>{a.enlaceTeleconsulta}</span>
                    </a>
                  ) : (
                    <p className="text-amber-700 text-xs font-medium">
                      Enlace pendiente de asignación. El paciente verá esta misma condición.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {a.enlaceTeleconsulta && isOpen && (
                      <a
                        href={a.enlaceTeleconsulta}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3.5 bg-[#111827] hover:bg-slate-800 text-white rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Unirse a la reunión</span>
                      </a>
                    )}
                    {isOpen && (
                      <button
                        disabled={!!busy}
                        className="h-8 px-3.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        onClick={() => {
                          setEditing(a.id)
                          setLink(a.enlaceTeleconsulta || "")
                        }}
                      >
                        <Link2 className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
                        <span>Asignar o cambiar enlace</span>
                      </button>
                    )}
                    <button
                      disabled={!!busy}
                      className="h-8 px-3.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      onClick={() => handleOpenClinicalRecord(a)}
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
                      <span>{isOpen ? "Atender y registrar historia" : "Consultar historia clínica"}</span>
                    </button>
                  </div>

                  {editing === a.id && (
                    <form
                      className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3"
                      onSubmit={async (e) => {
                        e.preventDefault()
                        setBusy(a.id)
                        setError("")
                        try {
                          const updated = await updateTeleconsultationLink(a.id, link.trim())
                          setAppointments((as) => as.map((v) => (v.id === updated.id ? updated : v)))
                          setEditing(null)
                        } catch (err: any) {
                          setError(err.message)
                        } finally {
                          setBusy("")
                        }
                      }}
                    >
                      <label className="block text-xs font-semibold text-slate-700">
                        Enlace de reunión
                        <input
                          required
                          type="url"
                          maxLength={500}
                          className="mt-1 border border-slate-200 rounded-xl px-3 py-2 text-xs w-full bg-white focus:outline-none focus:ring-2 focus:ring-[#B8F2C2]"
                          value={link}
                          onChange={(e) => setLink(e.target.value)}
                          placeholder="https://meet.google.com/abc-defg-hij"
                        />
                      </label>
                      <p className="text-xs text-slate-500">
                        Crea una reunión con la cuenta autorizada de la clínica y pega su enlace. Al guardarlo quedará
                        disponible en el portal del paciente.
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          disabled={!!busy}
                          className="h-8 px-4 bg-[#111827] hover:bg-slate-800 text-white rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Guardar enlace
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(null)}
                          disabled={!!busy}
                          className="h-8 px-3.5 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <a
                          href="https://meet.google.com/new"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-[#0B3D3A] underline inline-flex items-center gap-1 ml-auto"
                        >
                          <span>Crear reunión en Meet</span>
                          <ExternalLink className="w-3 h-3" strokeWidth={2} />
                        </a>
                      </div>
                    </form>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
