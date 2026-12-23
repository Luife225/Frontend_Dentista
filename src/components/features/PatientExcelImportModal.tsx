import { useRef, useState } from "react"
import {
  X,
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  RefreshCw,
} from "lucide-react"
import {
  downloadPatientsExcelTemplate,
  previewPatientsExcelImport,
  confirmPatientsExcelImport,
  type PatientImportPreviewResponse,
  type PatientImportConfirmResponse,
} from "../../services/patientService"

interface Props {
  onClose: () => void
  onImported: (count: number) => void
}

type RowFilter = "ALL" | "VALIDA" | "ERROR" | "DUPLICADO"

export default function PatientExcelImportModal({ onClose, onImported }: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [downloadingTpl, setDownloadingTpl] = useState(false)
  const [validating, setValidating] = useState(false)
  const [importing, setImporting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [preview, setPreview] = useState<PatientImportPreviewResponse | null>(null)
  const [confirmResult, setConfirmResult] = useState<PatientImportConfirmResponse | null>(null)
  const [rowFilter, setRowFilter] = useState<RowFilter>("ALL")

  async function handleDownloadTemplate() {
    setErrorMsg(null)
    setDownloadingTpl(true)
    try {
      await downloadPatientsExcelTemplate()
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo descargar la plantilla Excel.")
    } finally {
      setDownloadingTpl(false)
    }
  }

  async function processSelectedFile(file: File | null) {
    if (!file) return
    setErrorMsg(null)
    setConfirmResult(null)
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setErrorMsg("Solo se admiten archivos Excel con extensión .xlsx.")
      return
    }
    setSelectedFile(file)
    setValidating(true)
    try {
      const res = await previewPatientsExcelImport(file)
      setPreview(res)
      setRowFilter("ALL")
    } catch (err: any) {
      setPreview(null)
      setErrorMsg(err?.message || "No se pudo validar el archivo Excel.")
    } finally {
      setValidating(false)
    }
  }

  async function handleConfirmImport() {
    if (!selectedFile || !preview || preview.validRows === 0) return
    setErrorMsg(null)
    setImporting(true)
    try {
      const res = await confirmPatientsExcelImport(selectedFile)
      setConfirmResult(res)
      onImported(res.importedCount)
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo completar la carga masiva.")
    } finally {
      setImporting(false)
    }
  }

  function handleReset() {
    setSelectedFile(null)
    setPreview(null)
    setConfirmResult(null)
    setErrorMsg(null)
    setRowFilter("ALL")
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const filteredRows =
    preview?.rows.filter((r) => rowFilter === "ALL" || r.status === rowFilter) ?? []

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#0B3D3A] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-white" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">
                Carga Masiva de Pacientes (Excel .xlsx)
              </h2>
              <p className="text-xs text-emerald-100 mt-0.5">
                Valida campos obligatorios, formatos y duplicados antes de guardar en la base de datos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Paso 1: Plantilla + Selector de archivo */}
          {!confirmResult && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Descargar plantilla */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
                <div>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-[#0B3D3A]">
                    Paso 1
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-2">
                    Descarga la plantilla oficial
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Incluye encabezados obligatorios, listas desplegables (DNI/CE, tipo de sangre, seguro) y hoja de instrucciones.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={downloadingTpl}
                  className="h-9 px-3.5 rounded-lg border border-[#0B3D3A] text-[#0B3D3A] hover:bg-[#0B3D3A] hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {downloadingTpl ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" strokeWidth={2} />
                  )}
                  <span>Descargar Plantilla (.xlsx)</span>
                </button>
              </div>

              {/* Zona de subida */}
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDragging(false)
                  const dropped = e.dataTransfer.files?.[0] ?? null
                  void processSelectedFile(dropped)
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`md:col-span-2 rounded-xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center transition-colors cursor-pointer ${
                  isDragging
                    ? "border-[#0B3D3A] bg-emerald-50/70"
                    : "border-slate-300 hover:border-[#0B3D3A] bg-white"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  onChange={(e) => void processSelectedFile(e.target.files?.[0] ?? null)}
                />
                {validating ? (
                  <>
                    <Loader2 className="w-8 h-8 text-[#0B3D3A] animate-spin mb-2" />
                    <p className="text-sm font-semibold text-slate-800">
                      Validando filas y verificando duplicados...
                    </p>
                  </>
                ) : (
                  <>
                    <div className="w-11 h-11 rounded-full bg-emerald-50 text-[#0B3D3A] flex items-center justify-center mb-2">
                      <Upload className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {selectedFile
                        ? `Archivo cargado: ${selectedFile.name}`
                        : "Arrastra tu archivo Excel (.xlsx) aquí o haz clic para seleccionar"}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Máximo 10 MB · Nada se guarda hasta que revises y confirmes la previsualización
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Error banner */}
          {errorMsg && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-rose-800">
              <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <p className="text-xs font-medium">{errorMsg}</p>
            </div>
          )}

          {/* Resultado de importación completada */}
          {confirmResult && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#0B3D3A] text-white flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                ¡Carga masiva completada exitosamente!
              </h3>
              <p className="text-sm text-slate-700">
                Se registraron <strong>{confirmResult.importedCount}</strong> paciente(s) nuevo(s) desde{" "}
                <span className="font-mono text-xs">{confirmResult.fileName}</span>.
                {(confirmResult.skippedErrorCount > 0 || confirmResult.skippedDuplicateCount > 0) && (
                  <>
                    {" "}
                    Se omitieron {confirmResult.skippedDuplicateCount} duplicado(s) y{" "}
                    {confirmResult.skippedErrorCount} fila(s) con errores.
                  </>
                )}
              </p>
              <div className="pt-2 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Cargar otro archivo</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-5 rounded-lg bg-[#0B3D3A] hover:bg-[#0F524E] text-white text-xs font-semibold cursor-pointer"
                >
                  Ver pacientes importados
                </button>
              </div>
            </div>
          )}

          {/* Paso 2: Previsualización y reporte de errores */}
          {preview && !confirmResult && (
            <div className="space-y-4">
              {/* KPIs resumen */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Total filas</p>
                  <p className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                    {preview.totalRows}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                  <p className="text-[11px] font-semibold uppercase text-emerald-700">Listas para guardar</p>
                  <p className="text-xl font-bold text-emerald-800 tabular-nums mt-0.5">
                    {preview.validRows}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                  <p className="text-[11px] font-semibold uppercase text-amber-700">Duplicados</p>
                  <p className="text-xl font-bold text-amber-800 tabular-nums mt-0.5">
                    {preview.duplicateRows}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                  <p className="text-[11px] font-semibold uppercase text-rose-700">Con errores</p>
                  <p className="text-xl font-bold text-rose-800 tabular-nums mt-0.5">
                    {preview.errorRows}
                  </p>
                </div>
              </div>

              {/* Advertencias */}
              {preview.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 space-y-1">
                  {preview.warnings.map((w, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-amber-900 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Filtros */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                  {(
                    [
                      ["ALL", `Todas (${preview.totalRows})`],
                      ["VALIDA", `Válidas (${preview.validRows})`],
                      ["DUPLICADO", `Duplicados (${preview.duplicateRows})`],
                      ["ERROR", `Errores (${preview.errorRows})`],
                    ] as Array<[RowFilter, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setRowFilter(key)}
                      className={`h-7 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        rowFilter === key
                          ? "bg-white text-[#0B3D3A] shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs font-semibold text-slate-600 hover:text-[#0B3D3A] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Cambiar archivo</span>
                </button>
              </div>

              {/* Tabla de previsualización */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-72">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                      <tr className="text-[11px] uppercase text-slate-600 font-semibold">
                        <th className="px-3 py-2.5">Fila</th>
                        <th className="px-3 py-2.5">Estado</th>
                        <th className="px-3 py-2.5">Documento</th>
                        <th className="px-3 py-2.5">Paciente</th>
                        <th className="px-3 py-2.5">Nacimiento</th>
                        <th className="px-3 py-2.5">Contacto</th>
                        <th className="px-3 py-2.5">Observaciones / Errores</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                            No hay filas en esta categoría.
                          </td>
                        </tr>
                      ) : (
                        filteredRows.map((row) => (
                          <tr
                            key={row.rowNumber}
                            className={
                              row.status === "ERROR"
                                ? "bg-rose-50/40"
                                : row.status === "DUPLICADO"
                                  ? "bg-amber-50/40"
                                  : "bg-white"
                            }
                          >
                            <td className="px-3 py-2 font-mono text-slate-500">#{row.rowNumber}</td>
                            <td className="px-3 py-2">
                              {row.status === "VALIDA" && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                                  <CheckCircle2 className="w-3 h-3" /> Válida
                                </span>
                              )}
                              {row.status === "DUPLICADO" && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                                  <AlertTriangle className="w-3 h-3" /> Duplicado
                                </span>
                              )}
                              {row.status === "ERROR" && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800">
                                  <XCircle className="w-3 h-3" /> Error
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-800 whitespace-nowrap">
                              {row.tipoDocumento} {row.numeroDocumento || "—"}
                            </td>
                            <td className="px-3 py-2 font-semibold text-slate-900">
                              {[row.nombres, row.apellidos].filter(Boolean).join(" ") || "—"}
                            </td>
                            <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                              {row.fechaNacimiento || "—"}
                            </td>
                            <td className="px-3 py-2 text-slate-600">
                              <div>{row.telefono || "—"}</div>
                              {row.correo && <div className="text-[11px] text-slate-500">{row.correo}</div>}
                            </td>
                            <td className="px-3 py-2">
                              {row.errors.length === 0 ? (
                                <span className="text-emerald-700 font-medium">
                                  Lista para importar ({row.ciudad} · {row.seguro})
                                </span>
                              ) : (
                                <ul className="list-disc pl-4 space-y-0.5 text-rose-700">
                                  {row.errors.map((err, idx) => (
                                    <li key={idx}>{err}</li>
                                  ))}
                                </ul>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {!confirmResult && (
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              {preview
                ? preview.validRows > 0
                  ? `Solo se guardarán las ${preview.validRows} fila(s) válidas; los errores y duplicados se omitirán.`
                  : "Corrige los errores en tu archivo Excel y vuelve a subirlo para importar."
                : "Descarga la plantilla oficial y sube tu archivo .xlsx para iniciar la validación."}
            </p>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!preview || preview.validRows === 0 || importing || validating}
                onClick={handleConfirmImport}
                className="h-9 px-5 rounded-lg bg-[#0B3D3A] hover:bg-[#0F524E] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {importing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {importing
                    ? "Importando pacientes..."
                    : preview
                      ? `Importar ${preview.validRows} paciente(s)`
                      : "Confirmar importación"}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
