import { useEffect, useMemo, useState } from "react"
import {
  Download,
  RefreshCw,
  AlertTriangle,
  Check,
  Printer,
  MessageSquare,
  Banknote,
  Smartphone,
  CreditCard,
  Building2,
  Plus,
} from "lucide-react"
import { useAuth } from "../contexts/AuthContext"
import { escapeHtml } from "../utils/securityHelpers"
import {
  fetchPatientsFromApi,
  type BackendPatientDto,
} from "../services/patientService"
import { getAppointmentsByPatient } from "../services/appointmentService"
import type { Appointment } from "../types/appointment"
import {
  listCharges,
  createCharge,
  payCharge,
  voidCharge,
  voidPayment,
  type CashCharge,
} from "../services/businessService"
import { formatLimaDate, toLimaDateString } from "../utils/appointmentRules"
import exportCsv from "../utils/exportCsv"
import PatientDirectReminderModal from "../components/features/PatientDirectReminderModal"
import type { PatientCrmItem } from "../services/smartReminderService"

const money = (v: number) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(v)

const fieldCls =
  "w-full border border-emerald-950/10 rounded-2xl px-3.5 py-2 text-xs bg-[#F8FBFA] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#B8F2C2] transition-all"

const QUICK_SERVICES = [
  { label: "Consulta", concepto: "Consulta odontológica y diagnóstico", importe: "60.00" },
  { label: "Profilaxis", concepto: "Profilaxis y destartraje ultrasónico", importe: "120.00" },
  { label: "Resina", concepto: "Restauración estética con resina", importe: "150.00" },
  { label: "Extracción", concepto: "Extracción dental simple", importe: "140.00" },
  { label: "Ortodoncia", concepto: "Control mensual de ortodoncia", importe: "100.00" },
  { label: "Endodoncia", concepto: "Tratamiento de conducto (Endodoncia)", importe: "380.00" },
] as const

const PAYMENT_METHODS = [
  { id: "EFECTIVO", label: "Efectivo", Icon: Banknote },
  { id: "YAPE", label: "Yape", Icon: Smartphone },
  { id: "PLIN", label: "Plin", Icon: Smartphone },
  { id: "TARJETA", label: "Tarjeta", Icon: CreditCard },
  { id: "TRANSFERENCIA", label: "Transf.", Icon: Building2 },
] as const

function openPrintableReceipt(charge: CashCharge) {
  const validPayments = charge.pagos.filter((p) => !p.anulado)
  const rows = validPayments
    .map(
      (p) => `
      <tr>
        <td>#${escapeHtml(p.id)}</td>
        <td>${escapeHtml(formatLimaDate(p.fechaCreacion))}</td>
        <td>${escapeHtml(p.medio)}</td>
        <td>${escapeHtml(p.referencia || "—")}</td>
        <td style="text-align:right;font-weight:700;">${escapeHtml(money(Number(p.importe)))}</td>
      </tr>`
    )
    .join("")

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Comprobante Interno Cargo #${escapeHtml(charge.id)} — CORONYX</title>
  <style>
    body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0f172a; margin: 28px; background: #fff; }
    .card { max-width: 680px; margin: 0 auto; border: 1px solid #d9f4f2; border-radius: 20px; padding: 24px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0B3D3A; padding-bottom: 14px; margin-bottom: 18px; }
    .brand { font-size: 20px; font-weight: 800; color: #0B3D3A; letter-spacing: 0.04em; }
    .pill { display: inline-block; padding: 4px 12px; border-radius: 999px; background: #B8F2C2; color: #0D3B2E; font-weight: 700; font-size: 11px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #f4faf7; padding: 14px; border-radius: 14px; font-size: 12px; margin-bottom: 18px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 18px; }
    th { text-align: left; padding: 8px; background: #f8fafc; border-bottom: 1px solid #cbd5e1; font-size: 11px; text-transform: uppercase; color: #475569; }
    td { padding: 8px; border-bottom: 1px solid #f1f5f9; }
    .totals { display: flex; justify-content: flex-end; gap: 24px; font-size: 13px; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    .disclaimer { font-size: 10px; color: #64748b; margin-top: 18px; text-align: center; }
    @media print { body { margin: 10px; } .card { border: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="brand">CORONYX Dental</div>
        <div style="font-size:12px;color:#475569;margin-top:4px;">Constancia Interna de Atención y Cobros</div>
      </div>
      <div style="text-align:right;">
        <span class="pill">Cargo #${escapeHtml(charge.id)} · ${escapeHtml(charge.estado)}</span>
        <div style="font-size:11px;color:#64748b;margin-top:6px;">Emitido: ${escapeHtml(new Date().toLocaleString("es-PE"))}</div>
      </div>
    </div>

    <div class="grid">
      <div><strong>Paciente:</strong><br/>${escapeHtml(charge.pacienteNombre)}</div>
      <div><strong>Concepto:</strong><br/>${escapeHtml(charge.concepto)}</div>
    </div>

    <table>
      <thead>
        <tr><th>Pago</th><th>Fecha</th><th>Medio</th><th>Referencia</th><th style="text-align:right;">Importe</th></tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="5" style="text-align:center;color:#64748b;">Sin abonos registrados aún.</td></tr>'}
      </tbody>
    </table>

    <div class="totals">
      <div>Total Cargo: <strong>${money(Number(charge.importe))}</strong></div>
      <div>Pagado: <strong style="color:#059669;">${money(Number(charge.pagado))}</strong></div>
      <div>Saldo: <strong style="color:${Number(charge.saldo) > 0 ? "#d97706" : "#059669"};">${money(Number(charge.saldo))}</strong></div>
    </div>

    <p class="disclaimer">
      Documento interno de control clínico. No constituye comprobante electrónico tributario (boleta/factura SUNAT).
    </p>
  </div>
  <script>window.onload = () => { setTimeout(() => window.print(), 220); };</script>
</body>
</html>`

  const win = window.open("", "_blank", "width=800,height=720")
  if (win) {
    win.opener = null
    win.document.open()
    win.document.write(html)
    win.document.close()
  }
}

export default function Caja() {
  const { role } = useAuth()
  const admin = role === "ADMIN_CLINICA"

  const [charges, setCharges] = useState<CashCharge[]>([])
  const [patients, setPatients] = useState<BackendPatientDto[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [selected, setSelected] = useState("")
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDIENTE" | "PAGADO" | "ANULADO">("ALL")
  const [date, setDate] = useState(toLimaDateString(new Date().toISOString()))
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const [form, setForm] = useState({
    pacienteId: "",
    citaId: "",
    concepto: "",
    importe: "",
  })

  const [payment, setPayment] = useState({
    importe: "",
    medio: "YAPE",
    referencia: "",
  })

  const [action, setAction] = useState<{
    type: "cargo" | "pago"
    id: string
  } | null>(null)

  const [reason, setReason] = useState("")
  const [reminderTarget, setReminderTarget] = useState<PatientCrmItem | null>(null)

  // Mantener la clave cuando falla la red permite reintentar sin cobrar dos veces.
  const [chargeKey, setChargeKey] = useState(crypto.randomUUID())
  const [paymentKey, setPaymentKey] = useState(crypto.randomUUID())

  async function load() {
    setLoading(true)
    setError("")
    try {
      const [cs, ps] = await Promise.all([listCharges(), fetchPatientsFromApi()])
      setCharges(cs)
      setPatients(ps)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  useEffect(() => {
    let active = true
    setAppointments([])
    if (form.pacienteId)
      getAppointmentsByPatient(form.pacienteId)
        .then((cs) => {
          if (active) setAppointments(cs)
        })
        .catch((e) => {
          if (active) setError(e.message)
        })
    return () => {
      active = false
    }
  }, [form.pacienteId])

  const current = charges.find((c) => c.id === selected)

  const filtered = useMemo(() => {
    return charges.filter((c) => {
      const matchesText = `${c.pacienteNombre} ${c.concepto} ${c.id}`
        .toLowerCase()
        .includes(query.toLowerCase())
      if (!matchesText) return false
      if (statusFilter === "PENDIENTE") return Number(c.saldo) > 0 && c.estado !== "ANULADO"
      if (statusFilter === "PAGADO") return Number(c.saldo) <= 0 && c.estado !== "ANULADO"
      if (statusFilter === "ANULADO") return c.estado === "ANULADO"
      return true
    })
  }, [charges, query, statusFilter])

  const dailyPayments = useMemo(
    () =>
      charges
        .flatMap((c) =>
          c.pagos.map((p) => ({
            ...p,
            paciente: c.pacienteNombre,
            concepto: c.concepto,
          }))
        )
        .filter((p) => toLimaDateString(p.fechaCreacion) === date),
    [charges, date]
  )

  const validDailyCount = dailyPayments.filter((p) => !p.anulado).length
  const collected =
    dailyPayments
      .filter((p) => !p.anulado)
      .reduce((s, p) => s + Math.round(Number(p.importe) * 100), 0) / 100

  const pendingChargesCount = charges.filter((c) => Number(c.saldo) > 0 && c.estado !== "ANULADO").length
  const outstanding =
    charges.reduce((s, c) => s + Math.round(Number(c.saldo) * 100), 0) / 100

  async function run(work: () => Promise<CashCharge>, success: string) {
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const updated = await work()
      setCharges((cs) => [updated, ...cs.filter((c) => c.id !== updated.id)])
      setSelected(updated.id)
      setNotice(success)
      return true
    } catch (e: any) {
      setError(e.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const handleExportDailyCsv = () => {
    exportCsv(`caja-${date}.csv`, [
      ["Pago", "Cargo", "Fecha", "Paciente", "Concepto", "Importe PEN", "Medio", "Referencia", "Anulado", "Motivo"],
      ...dailyPayments.map((p) => [
        p.id,
        p.cargoId,
        p.fechaCreacion,
        p.paciente,
        p.concepto,
        p.importe,
        p.medio,
        p.referencia,
        p.anulado ? "Sí" : "No",
        p.motivoAnulacion,
      ]),
    ])
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <div className="rounded-[28px] p-4 sm:p-6 space-y-5 bg-[radial-gradient(ellipse_at_top_right,#DCF6EA_0%,#F4FAF7_46%,#F8FAFC_100%)] border border-emerald-950/[0.06]">
        {/* Editorial POS Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1
                className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Caja y Cobros POS
              </h1>
              <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#B8F2C2] text-[#0D3B2E]">
                {charges.length} cargo(s)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Punto de cobro clínico en soles, abonos parciales, comprobante imprimible y recordatorios WhatsApp.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={loading}
              onClick={handleExportDailyCsv}
              className="h-9 px-4 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.75} />
              <span>Exportar CSV ({date})</span>
            </button>
            <button
              type="button"
              disabled={loading || busy}
              onClick={load}
              className="h-9 px-4 rounded-full bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Actualizar</span>
            </button>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div role="alert" className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <p role="status" className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#0D3B2E] text-xs font-semibold flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-700 shrink-0" strokeWidth={2} />
            <span>{notice}</span>
          </p>
        )}

        {/* Bento KPI Row */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white/95 rounded-[24px] border border-emerald-950/[0.06] shadow-[0_10px_28px_-18px_rgba(11,61,58,0.14)] p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-400">Cobrado en la fecha</p>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#B8F2C2] text-[#0D3B2E]">
                {validDailyCount} abono(s)
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-[#0B3D3A] mt-2" style={{ fontFamily: "Outfit" }}>
              {money(collected)}
            </p>
          </div>

          <div className="bg-white/95 rounded-[24px] border border-emerald-950/[0.06] shadow-[0_10px_28px_-18px_rgba(11,61,58,0.14)] p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-400">Saldo total pendiente</p>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                {pendingChargesCount} por cobrar
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-amber-700 mt-2" style={{ fontFamily: "Outfit" }}>
              {money(outstanding)}
            </p>
          </div>

          <div className="bg-white/95 rounded-[24px] border border-emerald-950/[0.06] shadow-[0_10px_28px_-18px_rgba(11,61,58,0.14)] p-5 flex flex-col justify-between gap-2">
            <label className="text-xs font-semibold text-slate-400 block">
              Fecha del corte de caja (Lima)
              <input
                type="date"
                className={`${fieldCls} mt-1.5`}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          </div>
        </div>

        {/* Main POS Grid: Nuevo Cargo (4 cols) + Listado de Cargos (8 cols) */}
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* POS Nuevo Cargo */}
          <form
            className="lg:col-span-5 bg-white/95 rounded-[26px] border border-emerald-950/[0.06] shadow-[0_12px_32px_-18px_rgba(11,61,58,0.14)] p-5 space-y-3.5"
            onSubmit={async (e) => {
              e.preventDefault()
              if (
                await run(
                  () =>
                    createCharge({
                      ...form,
                      citaId: form.citaId || undefined,
                      solicitudId: chargeKey,
                    }),
                  "Cargo registrado en caja"
                )
              ) {
                setForm({ pacienteId: "", citaId: "", concepto: "", importe: "" })
                setChargeKey(crypto.randomUUID())
              }
            }}
          >
            <div>
              <h2 className="font-bold text-base text-[#0F172A]" style={{ fontFamily: "Outfit" }}>
                Nuevo Cargo Clínico
              </h2>
              <p className="text-[11px] text-slate-400">Elige un servicio rápido o ingresa un concepto personalizado.</p>
            </div>

            {/* Botones rápidos POS */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Servicios frecuentes (1 clic)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_SERVICES.map((srv) => (
                  <button
                    key={srv.label}
                    type="button"
                    onClick={() =>
                      setForm((f) => ({ ...f, concepto: srv.concepto, importe: srv.importe }))
                    }
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F4FAF7] hover:bg-[#B8F2C2] text-[#0D3B2E] border border-emerald-900/10 transition-colors cursor-pointer"
                  >
                    {srv.label} · S/{Number(srv.importe)}
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-xs font-semibold text-slate-600">
              Paciente
              <select
                required
                className={`${fieldCls} mt-1`}
                value={form.pacienteId}
                onChange={(e) => {
                  setForm((f) => ({ ...f, pacienteId: e.target.value, citaId: "" }))
                  setChargeKey(crypto.randomUUID())
                }}
              >
                <option value="">Seleccionar paciente</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombres} {p.apellidos} · {p.numeroDocumento}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-slate-600">
              Cita vinculada (opcional)
              <select
                className={`${fieldCls} mt-1`}
                value={form.citaId}
                onChange={(e) => setForm((f) => ({ ...f, citaId: e.target.value }))}
              >
                <option value="">Sin cita vinculada</option>
                {appointments.map((a) => (
                  <option key={a.id} value={a.id}>
                    #{a.id} · {formatLimaDate(a.inicioEn)} · {a.estado}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="col-span-2 block text-xs font-semibold text-slate-600">
                Concepto
                <input
                  required
                  maxLength={200}
                  placeholder="Ej. Profilaxis dental"
                  className={`${fieldCls} mt-1`}
                  value={form.concepto}
                  onChange={(e) => setForm((f) => ({ ...f, concepto: e.target.value }))}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Importe S/
                <input
                  required
                  type="number"
                  min="0.01"
                  max="9999999999.99"
                  step="0.01"
                  placeholder="0.00"
                  className={`${fieldCls} mt-1 font-mono font-bold`}
                  value={form.importe}
                  onChange={(e) => setForm((f) => ({ ...f, importe: e.target.value }))}
                />
              </label>
            </div>

            <button
              className="w-full h-9 rounded-full bg-[#111827] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              disabled={busy || loading}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              <span>{busy ? "Registrando..." : "Registrar cargo en caja"}</span>
            </button>
          </form>

          {/* Listado de Cargos con barra de progreso */}
          <div className="lg:col-span-7 bg-white/95 rounded-[26px] border border-emerald-950/[0.06] shadow-[0_12px_32px_-18px_rgba(11,61,58,0.14)] p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base text-[#0F172A]" style={{ fontFamily: "Outfit" }}>
                Cuentas y Cargos ({filtered.length})
              </h2>
              <div className="flex items-center gap-1 bg-[#F4FAF7] p-1 rounded-full border border-emerald-950/[0.06]">
                {(
                  [
                    { id: "ALL", label: "Todos" },
                    { id: "PENDIENTE", label: "Pendientes" },
                    { id: "PAGADO", label: "Pagados" },
                    { id: "ANULADO", label: "Anulados" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                      statusFilter === tab.id
                        ? "bg-[#B8F2C2] text-[#0D3B2E]"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <input
              className={fieldCls}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por paciente, concepto o número de cargo..."
            />

            {loading ? (
              <p className="p-8 text-center text-xs text-slate-400" role="status">
                Cargando movimientos de caja…
              </p>
            ) : filtered.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">
                No hay cargos registrados con este criterio.
              </p>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {filtered.map((c) => {
                  const total = Math.max(0.01, Number(c.importe))
                  const paid = Number(c.pagado)
                  const balance = Number(c.saldo)
                  const pct = Math.min(100, Math.round((paid / total) * 100))
                  const isSel = selected === c.id
                  const isVoid = c.estado === "ANULADO"
                  const isPaid = !isVoid && balance <= 0

                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        isSel
                          ? "bg-[#F2FBF6] border-emerald-400/70 shadow-2xs"
                          : "bg-[#F8FBFA]/70 border-transparent hover:bg-slate-50 hover:border-slate-200/80"
                      }`}
                      onClick={() => {
                        setSelected(c.id)
                        setPayment({
                          importe: String(c.saldo),
                          medio: "YAPE",
                          referencia: "",
                        })
                        setPaymentKey(crypto.randomUUID())
                        setAction(null)
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-slate-800 truncate">
                              {c.pacienteNombre}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isVoid
                                  ? "bg-slate-200 text-slate-600"
                                  : isPaid
                                    ? "bg-[#B8F2C2] text-[#0D3B2E]"
                                    : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {isVoid ? "ANULADO" : isPaid ? "PAGADO" : "PENDIENTE"}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            #{c.id} · {c.concepto}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-xs font-extrabold text-slate-900 font-mono">
                            {money(Number(c.importe))}
                          </p>
                          <p className={`text-[10px] font-semibold ${balance > 0 && !isVoid ? "text-amber-700" : "text-emerald-700"}`}>
                            {isVoid ? "Anulado" : balance > 0 ? `Saldo ${money(balance)}` : "Saldado ✓"}
                          </p>
                        </div>
                      </div>

                      {!isVoid && (
                        <div className="mt-2.5 flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isPaid ? "bg-emerald-500" : "bg-amber-400"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-mono text-slate-400">{pct}%</span>
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Detalle del Cargo Seleccionado + Abonos POS + Comprobante Imprimible */}
        {current && (
          <section className="bg-white/95 rounded-[26px] border border-emerald-950/[0.06] shadow-[0_14px_38px_-20px_rgba(11,61,58,0.16)] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-bold text-base text-[#0F172A]" style={{ fontFamily: "Outfit" }}>
                    Cargo #{current.id} · {current.concepto}
                  </h2>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F4FAF7] text-[#0D3B2E] border border-emerald-900/10">
                    {current.estado}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  <strong>{current.pacienteNombre}</strong> · Pagado:{" "}
                  <span className="font-semibold text-emerald-700">{money(Number(current.pagado))}</span> · Saldo:{" "}
                  <span className="font-semibold text-amber-700">{money(Number(current.saldo))}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openPrintableReceipt(current)}
                  className="h-9 px-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-600" strokeWidth={1.75} />
                  <span>Comprobante / PDF</span>
                </button>
                {Number(current.saldo) > 0 && current.estado !== "ANULADO" && (
                  <button
                    type="button"
                    onClick={() => {
                      const pInfo = patients.find((px) => String(px.id) === String(current.pacienteId))
                      setReminderTarget({
                        pacienteId: String(current.pacienteId),
                        nombres: pInfo?.nombres || current.pacienteNombre,
                        apellidos: pInfo?.apellidos || "",
                        nombreCompleto: current.pacienteNombre,
                        numeroDocumento: pInfo?.numeroDocumento || "",
                        telefono: pInfo?.telefono || "",
                        correo: pInfo?.correo || "",
                        totalCitas: 1,
                        citasCompletadas: 1,
                        saldoPendiente: Number(current.saldo),
                        cargosPendientesCount: 1,
                        conceptoPendiente: current.concepto,
                        esCumpleanosHoy: false,
                        esClienteFiel: false,
                        nivelFidelidad: "REGULAR",
                        requiereRecallPreventivo: false,
                        escenarioRecomendado: "PAGO_PENDIENTE",
                        etiquetasInteligentes: ["Saldo pendiente"],
                      })
                    }}
                    className="h-9 px-4 rounded-full bg-[#B8F2C2] hover:bg-[#a3ebb0] text-[#0D3B2E] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Recordar pago (WhatsApp / Correo)</span>
                  </button>
                )}
              </div>
            </div>

            {/* Formulario POS de Abono */}
            {Number(current.saldo) > 0 && current.estado !== "ANULADO" && (
              <form
                className="p-4 rounded-2xl bg-[#F4FAF7] border border-emerald-950/[0.06] space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (
                    await run(
                      () =>
                        payCharge(current.id, {
                          ...payment,
                          solicitudId: paymentKey,
                        }),
                      "Abono registrado correctamente"
                    )
                  ) {
                    setPaymentKey(crypto.randomUUID())
                    setPayment((p) => ({ ...p, importe: "", referencia: "" }))
                  }
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0D3B2E]">
                    Registrar Abono POS
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPayment((p) => ({ ...p, importe: String(current.saldo) }))}
                      className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50 cursor-pointer"
                    >
                      Saldo completo ({money(Number(current.saldo))})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPayment((p) => ({
                          ...p,
                          importe: (Math.round(Number(current.saldo) * 50) / 100).toFixed(2),
                        }))
                      }
                      className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50 cursor-pointer"
                    >
                      50%
                    </button>
                  </div>
                </div>

                {/* Selector Visual de Medio de Pago */}
                <div className="grid grid-cols-5 gap-2">
                  {PAYMENT_METHODS.map(({ id, label, Icon }) => {
                    const active = payment.medio === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPayment((p) => ({ ...p, medio: id }))}
                        className={`h-9 px-2 rounded-xl text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                          active
                            ? "bg-[#111827] text-white border-[#111827]"
                            : "bg-white text-slate-600 border-slate-200 hover:border-emerald-500"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{label}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="grid sm:grid-cols-3 gap-3 items-end">
                  <label className="text-xs font-semibold text-slate-600">
                    Monto a abonar (S/)
                    <input
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      max={current.saldo}
                      className={`${fieldCls} mt-1 bg-white font-mono font-bold`}
                      value={payment.importe}
                      onChange={(e) => setPayment((p) => ({ ...p, importe: e.target.value }))}
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    N° Operación / Referencia
                    <input
                      maxLength={120}
                      placeholder="Ej. Yape 849201"
                      className={`${fieldCls} mt-1 bg-white`}
                      value={payment.referencia}
                      onChange={(e) => setPayment((p) => ({ ...p, referencia: e.target.value }))}
                    />
                  </label>
                  <button
                    className="py-2.5 px-4 rounded-full bg-[#111827] hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
                    disabled={busy}
                  >
                    ✓ Confirmar abono
                  </button>
                </div>
              </form>
            )}

            {/* Historial de abonos del cargo */}
            <div className="divide-y divide-slate-100">
              {current.pagos.length === 0 && (
                <p className="text-xs text-slate-400 py-2">Aún no se registran abonos para este cargo.</p>
              )}
              {current.pagos.map((p) => (
                <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-slate-700">Pago #{p.id}</span>
                    <span className="text-slate-400">{formatLimaDate(p.fechaCreacion)}</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[10px]">
                      {p.medio}
                    </span>
                    <span className={`font-mono font-bold ${p.anulado ? "line-through text-slate-400" : "text-emerald-700"}`}>
                      {money(Number(p.importe))}
                    </span>
                    <span className="text-slate-500">
                      {p.anulado ? `Anulado: ${p.motivoAnulacion}` : p.referencia || "Registrado"}
                    </span>
                  </div>
                  {admin && !p.anulado && (
                    <button
                      disabled={busy}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-700 underline cursor-pointer"
                      onClick={() => {
                        setAction({ type: "pago", id: p.id })
                        setReason("")
                      }}
                    >
                      Anular pago
                    </button>
                  )}
                </div>
              ))}
            </div>

            {admin && current.estado !== "ANULADO" && Number(current.pagado) === 0 && (
              <button
                disabled={busy}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 underline cursor-pointer"
                onClick={() => {
                  setAction({ type: "cargo", id: current.id })
                  setReason("")
                }}
              >
                Anular cargo completo
              </button>
            )}

            {action && (
              <form
                className="bg-rose-50 border border-rose-200 p-4 rounded-2xl space-y-2.5"
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (
                    await run(
                      () =>
                        action.type === "cargo"
                          ? voidCharge(action.id, reason)
                          : voidPayment(action.id, reason),
                      "Anulación registrada"
                    )
                  )
                    setAction(null)
                }}
              >
                <label className="block text-xs font-semibold text-rose-900">
                  Motivo obligatorio de anulación
                  <input
                    required
                    maxLength={500}
                    className={`${fieldCls} mt-1 bg-white`}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    className="px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    disabled={busy}
                  >
                    Confirmar anulación
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setAction(null)}
                    className="px-4 py-1.5 rounded-full bg-white border border-rose-200 text-xs font-semibold text-rose-800 cursor-pointer"
                  >
                    Volver
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        <p className="text-[11px] text-slate-400">
          Registro interno de cobros. Los pagos se registran después de recibirlos; el sistema no procesa tarjetas ni
          emite comprobantes electrónicos tributarios.
        </p>
      </div>

      {reminderTarget && (
        <PatientDirectReminderModal
          patient={reminderTarget}
          initialScenario="PAGO_PENDIENTE"
          initialChannel="WHATSAPP"
          onClose={() => setReminderTarget(null)}
          onDispatched={(msg) => setNotice(msg)}
        />
      )}
    </div>
  )
}
