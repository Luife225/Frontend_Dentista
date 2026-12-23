import { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  Users,
  Package,
  Truck,
  Loader2,
  Search,
  RefreshCw,
} from 'lucide-react';
import {
  downloadPatientsExcelTemplate,
  exportPatientsExcel,
  previewPatientsExcelImport,
  confirmPatientsExcelImport,
  exportObservedPatientsExcel,
  type PatientImportPreviewResponse,
} from '../services/patientService';
import {
  downloadInventoryExcelTemplate,
  exportInventoryExcel,
  previewInventoryExcelImport,
  confirmInventoryExcelImport,
  downloadSuppliersExcelTemplate,
  exportSuppliersExcel,
  previewSuppliersExcelImport,
  confirmSuppliersExcelImport,
  fetchSuppliers,
  type InventoryImportPreviewResponse,
  type SupplierImportPreviewResponse,
  type SupplierDto,
} from '../services/bulkExcelService';

type BulkTab = 'pacientes' | 'inventario' | 'proveedores';
type StatusFilter = 'ALL' | 'VALIDA' | 'ERROR' | 'DUPLICADO' | 'OMITIDA_SERVICIO';

const MAX_RENDERED_ROWS = 150;

export default function CargaMasiva() {
  const [activeTab, setActiveTab] = useState<BulkTab>('pacientes');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [includeServices, setIncludeServices] = useState(false);
  const [allowWithoutDni, setAllowWithoutDni] = useState(true);

  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingImport, setLoadingImport] = useState(false);
  const [loadingAction, setLoadingAction] = useState<'template' | 'export' | 'observed' | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [patientPreview, setPatientPreview] = useState<PatientImportPreviewResponse | null>(null);
  const [inventoryPreview, setInventoryPreview] = useState<InventoryImportPreviewResponse | null>(null);
  const [supplierPreview, setSupplierPreview] = useState<SupplierImportPreviewResponse | null>(null);

  const [suppliersList, setSuppliersList] = useState<SupplierDto[]>([]);
  const [loadingSuppliers, setLoadingSuppliers] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadSuppliers = async () => {
    setLoadingSuppliers(true);
    try {
      const data = await fetchSuppliers();
      setSuppliersList(data);
    } catch {
      // Silencioso si aún no hay tabla/datos en dev
    } finally {
      setLoadingSuppliers(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'proveedores') {
      void loadSuppliers();
    }
  }, [activeTab]);

  const handleTabChange = (tab: BulkTab) => {
    setActiveTab(tab);
    setErrorMsg(null);
    setSuccessMsg(null);
    setStatusFilter('ALL');
    setSearchTerm('');
  };

  const handleFileSelected = (file: File | null) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.xlsx')) {
      setErrorMsg('Por favor seleccione un archivo Excel válido (.xlsx).');
      return;
    }
    setSelectedFile(file);
    setPatientPreview(null);
    setInventoryPreview(null);
    setSupplierPreview(null);
  };

  const handleDownloadTemplate = async () => {
    setErrorMsg(null);
    setLoadingAction('template');
    try {
      if (activeTab === 'pacientes') await downloadPatientsExcelTemplate();
      else if (activeTab === 'inventario') await downloadInventoryExcelTemplate();
      else await downloadSuppliersExcelTemplate();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo descargar la plantilla.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleExportExcel = async () => {
    setErrorMsg(null);
    setLoadingAction('export');
    try {
      if (activeTab === 'pacientes') await exportPatientsExcel();
      else if (activeTab === 'inventario') await exportInventoryExcel();
      else await exportSuppliersExcel();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo exportar los datos a Excel.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handlePreview = async () => {
    if (!selectedFile) {
      setErrorMsg('Primero seleccione un archivo Excel (.xlsx).');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setStatusFilter('ALL');
    setLoadingPreview(true);
    try {
      if (activeTab === 'pacientes') {
        const res = await previewPatientsExcelImport(selectedFile, allowWithoutDni);
        setPatientPreview(res);
      } else if (activeTab === 'inventario') {
        const res = await previewInventoryExcelImport(selectedFile, includeServices);
        setInventoryPreview(res);
      } else {
        const res = await previewSuppliersExcelImport(selectedFile);
        setSupplierPreview(res);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al analizar el archivo Excel.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleExportObserved = async () => {
    if (!selectedFile) return;
    setErrorMsg(null);
    setLoadingAction('observed');
    try {
      await exportObservedPatientsExcel(selectedFile, allowWithoutDni);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo exportar las filas observadas.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleConfirmImport = async () => {
    if (!selectedFile) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoadingImport(true);
    try {
      if (activeTab === 'pacientes') {
        const res = await confirmPatientsExcelImport(selectedFile, allowWithoutDni);
        setSuccessMsg(
          `Importación completada: ${res.importedCount} paciente(s)/contactos guardados en Coronyx (${res.recoveredIncompleteCount} recuperados CRM sin DNI, ${res.skippedErrorCount} con error y ${res.skippedDuplicateCount} duplicados omitidos).`
        );
        setPatientPreview(null);
      } else if (activeTab === 'inventario') {
        const res = await confirmInventoryExcelImport(selectedFile, includeServices);
        setSuccessMsg(
          `Importación completada (Lote ${res.loteId}): ${res.importedRows} insumo(s) guardados (${res.skippedErrorRows} errores, ${res.skippedDuplicateRows} duplicados, ${res.skippedServiceRows} servicios omitidos).`
        );
        setInventoryPreview(null);
      } else {
        const res = await confirmSuppliersExcelImport(selectedFile);
        setSuccessMsg(
          `Importación completada: ${res.importedRows} proveedor(es) guardados (${res.skippedErrorRows} errores y ${res.skippedDuplicateRows} duplicados omitidos).`
        );
        setSupplierPreview(null);
        await loadSuppliers();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al confirmar la carga masiva.');
    } finally {
      setLoadingImport(false);
    }
  };

  // Resumen actual según pestaña
  const currentSummary = useMemo(() => {
    if (activeTab === 'pacientes' && patientPreview) {
      return {
        total: patientPreview.totalRows,
        valid: patientPreview.validRows,
        errors: patientPreview.errorRows,
        duplicates: patientPreview.duplicateRows,
        omittedServices: 0,
        warnings: patientPreview.warnings,
        sheetInfo: 'Clientes / Pacientes',
      };
    }
    if (activeTab === 'inventario' && inventoryPreview) {
      return {
        total: inventoryPreview.totalRows,
        valid: inventoryPreview.validRows,
        errors: inventoryPreview.errorRows,
        duplicates: inventoryPreview.duplicateRows,
        omittedServices: inventoryPreview.omittedServices,
        warnings: inventoryPreview.warnings,
        sheetInfo: inventoryPreview.sheetName,
      };
    }
    if (activeTab === 'proveedores' && supplierPreview) {
      return {
        total: supplierPreview.totalRows,
        valid: supplierPreview.validRows,
        errors: supplierPreview.errorRows,
        duplicates: supplierPreview.duplicateRows,
        omittedServices: 0,
        warnings: supplierPreview.warnings,
        sheetInfo: supplierPreview.sheetName,
      };
    }
    return null;
  }, [activeTab, patientPreview, inventoryPreview, supplierPreview]);

  const filteredPatientRows = useMemo(() => {
    if (!patientPreview) return [];
    const q = searchTerm.trim().toLowerCase();
    return patientPreview.rows.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.numeroDocumento.toLowerCase().includes(q) ||
        r.nombres.toLowerCase().includes(q) ||
        r.apellidos.toLowerCase().includes(q) ||
        r.telefono.toLowerCase().includes(q)
      );
    });
  }, [patientPreview, statusFilter, searchTerm]);

  const filteredInventoryRows = useMemo(() => {
    if (!inventoryPreview) return [];
    const q = searchTerm.trim().toLowerCase();
    return inventoryPreview.rows.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.codigo.toLowerCase().includes(q) ||
        r.descripcion.toLowerCase().includes(q) ||
        r.categoria.toLowerCase().includes(q)
      );
    });
  }, [inventoryPreview, statusFilter, searchTerm]);

  const filteredSupplierRows = useMemo(() => {
    if (!supplierPreview) return [];
    const q = searchTerm.trim().toLowerCase();
    return supplierPreview.rows.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.ruc.toLowerCase().includes(q) ||
        r.razonSocial.toLowerCase().includes(q) ||
        r.rubro.toLowerCase().includes(q) ||
        r.departamento.toLowerCase().includes(q)
      );
    });
  }, [supplierPreview, statusFilter, searchTerm]);

  const tabMeta: Record<BulkTab, { title: string; subtitle: string; sheetHint: string; requiredFields: string }> = {
    pacientes: {
      title: 'Pacientes / Clientes',
      subtitle: 'Importa y exporta el padrón de pacientes. Compatible con la plantilla Coronyx y la hoja "Clientes (2)" de CEMAFROSALUD.',
      sheetHint: 'Hoja detectada automáticamente: "Plantilla_Pacientes" o "Clientes (2)"',
      requiredFields: 'Obligatorios: RUC / DNI válido (8 u 11 dígitos) y Nombre completo (CLIENTE o Nombres + Apellidos).',
    },
    inventario: {
      title: 'Inventario (BIEN&SERVICIOS)',
      subtitle: 'Carga masiva de insumos, materiales y equipos con códigos y precios unitarios, detectando categorías y servicios CPMS.',
      sheetHint: 'Hoja detectada automáticamente: "BIEN&SERVICIOS"',
      requiredFields: 'Obligatorios: CODIGO único y DESCRIPCION. Opcionales: U.M., Precios Unitario, Categoría, Stock Inicial.',
    },
    proveedores: {
      title: 'Proveedores',
      subtitle: 'Gestiona e importa el directorio de proveedores con validación de RUC SUNAT y soporte de celdas combinadas (Departamento / Rubro).',
      sheetHint: 'Hoja detectada automáticamente: "Proveedores"',
      requiredFields: 'Obligatorios: RUC (11 dígitos) y RAZON SOCIAL. Opcionales: Agente Retenedor, Dirección, Teléfono, Contacto, Correo, Rubro.',
    },
  };

  const renderStatusBadge = (status: string) => {
    if (status === 'VALIDA') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" /> Válida
        </span>
      );
    }
    if (status === 'DUPLICADO') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
          <Copy className="w-3.5 h-3.5" /> Duplicado
        </span>
      );
    }
    if (status === 'OMITIDA_SERVICIO') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
          <AlertTriangle className="w-3.5 h-3.5" /> Servicio CPMS
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
        <XCircle className="w-3.5 h-3.5" /> Error
      </span>
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#0B3D3A] text-white flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Centro de Carga Masiva y Exportación (Excel)</h1>
            <p className="text-sm text-slate-600 mt-1">
              Sube directamente el libro Excel de la clínica (<strong>Clientes</strong>, <strong>BIEN&amp;SERVICIOS</strong>, <strong>Proveedores</strong>) con validación previa o exporta los datos almacenados en Coronyx.
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(
          [
            { id: 'pacientes', label: 'Pacientes / Clientes', icon: Users, desc: 'Hoja Clientes (2)' },
            { id: 'inventario', label: 'Inventario (Bienes y Servicios)', icon: Package, desc: 'Hoja BIEN&SERVICIOS' },
            { id: 'proveedores', label: 'Proveedores', icon: Truck, desc: 'Hoja Proveedores' },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-all ${
                active
                  ? 'bg-[#0B3D3A] text-white border-[#0B3D3A] shadow-md'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#0B3D3A]/40 hover:bg-slate-50'
              }`}
            >
              <div className={`p-2.5 rounded-lg ${active ? 'bg-white/15' : 'bg-slate-100 text-[#0B3D3A]'}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-sm">{tab.label}</div>
                <div className={`text-xs ${active ? 'text-teal-100' : 'text-slate-500'}`}>{tab.desc}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{tabMeta[activeTab].title}</h2>
            <p className="text-sm text-slate-600 mt-0.5">{tabMeta[activeTab].subtitle}</p>
            <p className="text-xs text-slate-500 mt-1">{tabMeta[activeTab].requiredFields}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              disabled={loadingAction !== null}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
            >
              {loadingAction === 'template' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Plantilla .xlsx
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={loadingAction !== null}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 disabled:opacity-50"
            >
              {loadingAction === 'export' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
              Exportar del Sistema
            </button>
          </div>
        </div>

        {/* Upload Zone */}
        <div className="space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0] ?? null;
              handleFileSelected(f);
            }}
            className="border-2 border-dashed border-slate-300 hover:border-[#0B3D3A] rounded-2xl p-6 text-center cursor-pointer transition-colors bg-slate-50/60"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
            />
            <Upload className="w-8 h-8 text-[#0B3D3A] mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">
              {selectedFile ? `Archivo seleccionado: ${selectedFile.name}` : 'Arrastra tu archivo Excel (.xlsx) aquí o haz clic para seleccionar'}
            </p>
            <p className="text-xs text-slate-500 mt-1">{tabMeta[activeTab].sheetHint} · Máximo 10 MB</p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {activeTab === 'pacientes' ? (
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowWithoutDni}
                  onChange={(e) => setAllowWithoutDni(e.target.checked)}
                  className="rounded border-slate-300 text-[#0B3D3A] focus:ring-[#0B3D3A]"
                />
                <span>
                  <strong>Recuperar contactos sin DNI (CRM / Recordatorios)</strong> — rescata contactos con teléfono o correo válido y cumpleaños parcial
                </span>
              </label>
            ) : activeTab === 'inventario' ? (
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeServices}
                  onChange={(e) => setIncludeServices(e.target.checked)}
                  className="rounded border-slate-300 text-[#0B3D3A] focus:ring-[#0B3D3A]"
                />
                Incluir procedimientos y servicios clínicos (códigos CPMS Dxxxx)
              </label>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={handlePreview}
              disabled={!selectedFile || loadingPreview}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B3D3A] text-white text-sm font-semibold hover:bg-[#092f2d] disabled:opacity-50"
            >
              {loadingPreview ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {loadingPreview ? 'Analizando archivo...' : 'Validar y Previsualizar'}
            </button>
          </div>
        </div>

        {/* Alerts */}
        {errorMsg && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
            <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Preview Summary & Table */}
        {currentSummary && (
          <div className="space-y-4 pt-2 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Resultado de Validación — Hoja: <span className="text-[#0B3D3A]">{currentSummary.sheetInfo}</span>
                </h3>
                <p className="text-xs text-slate-500">Solo se guardarán las filas marcadas como Válidas. Ningún dato ha sido guardado todavía.</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeTab === 'pacientes' && patientPreview && (patientPreview.errorRows > 0 || patientPreview.recoveredIncompleteRows > 0) && (
                  <button
                    type="button"
                    onClick={handleExportObserved}
                    disabled={loadingAction !== null}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 disabled:opacity-50"
                  >
                    {loadingAction === 'observed' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    Descargar Excel de Observados
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={currentSummary.valid === 0 || loadingImport}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 shadow-sm"
                >
                  {loadingImport ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {loadingImport ? 'Importando...' : `Confirmar e Importar (${currentSummary.valid} válidas)`}
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className={`grid grid-cols-2 ${activeTab === 'inventario' ? 'md:grid-cols-5' : 'md:grid-cols-4'} gap-3`}>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500 font-medium">Total Analizadas</div>
                <div className="text-2xl font-bold text-slate-900 mt-0.5">{currentSummary.total}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-xs text-emerald-700 font-medium">Listas para Importar</div>
                <div className="text-2xl font-bold text-emerald-800 mt-0.5">{currentSummary.valid}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
                <div className="text-xs text-rose-700 font-medium">Con Errores</div>
                <div className="text-2xl font-bold text-rose-800 mt-0.5">{currentSummary.errors}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-xs text-amber-700 font-medium">Duplicados</div>
                <div className="text-2xl font-bold text-amber-800 mt-0.5">{currentSummary.duplicates}</div>
              </div>
              {activeTab === 'inventario' && (
                <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200">
                  <div className="text-xs text-sky-700 font-medium">Servicios CPMS</div>
                  <div className="text-2xl font-bold text-sky-800 mt-0.5">{currentSummary.omittedServices}</div>
                </div>
              )}
            </div>

            {/* Warnings */}
            {currentSummary.warnings.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-xs space-y-1">
                {currentSummary.warnings.map((w, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Filter & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'ALL', label: 'Todas' },
                    { id: 'VALIDA', label: 'Válidas' },
                    { id: 'ERROR', label: 'Errores' },
                    { id: 'DUPLICADO', label: 'Duplicados' },
                    ...(activeTab === 'inventario' ? [{ id: 'OMITIDA_SERVICIO', label: 'Servicios CPMS' }] : []),
                  ] as { id: StatusFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      statusFilter === f.id
                        ? 'bg-[#0B3D3A] text-white border-[#0B3D3A]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filtrar filas..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B3D3A]"
                />
              </div>
            </div>

            {/* Preview Tables */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-[420px] overflow-y-auto">
              {activeTab === 'pacientes' && patientPreview && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-700 sticky top-0">
                    <tr>
                      <th className="px-3 py-2.5">Fila</th>
                      <th className="px-3 py-2.5">Estado</th>
                      <th className="px-3 py-2.5">Documento</th>
                      <th className="px-3 py-2.5">Nombres y Apellidos</th>
                      <th className="px-3 py-2.5">Cumpleaños</th>
                      <th className="px-3 py-2.5">Teléfono / Ciudad</th>
                      <th className="px-3 py-2.5">Observaciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPatientRows.slice(0, MAX_RENDERED_ROWS).map((row) => (
                      <tr key={row.rowNumber} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono text-slate-500">#{row.rowNumber}</td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap items-center gap-1">
                            {renderStatusBadge(row.status)}
                            {row.status === 'VALIDA' && row.tipoDocumento === 'TEMP' && (
                              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                CRM sin DNI
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-mono">{row.tipoDocumento} {row.numeroDocumento || '—'}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{row.nombres} {row.apellidos}</td>
                        <td className="px-3 py-2 text-slate-600">
                          {row.fechaNacimiento ? row.fechaNacimiento : row.cumpleanosParcial ? `${row.cumpleanosParcial} (sin año)` : '—'}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{row.telefono || '—'} · {row.ciudad}</td>
                        <td className={`px-3 py-2 ${row.errors.length > 0 ? 'text-rose-700' : 'text-emerald-700 font-medium'}`}>
                          {row.errors.join(' | ') || (row.datosIncompletos ? 'OK (completar datos en recepción)' : 'OK')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'inventario' && inventoryPreview && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-700 sticky top-0">
                    <tr>
                      <th className="px-3 py-2.5">Fila</th>
                      <th className="px-3 py-2.5">Estado</th>
                      <th className="px-3 py-2.5">Código</th>
                      <th className="px-3 py-2.5">Descripción</th>
                      <th className="px-3 py-2.5">U.M. / Pres.</th>
                      <th className="px-3 py-2.5">Precio</th>
                      <th className="px-3 py-2.5">Categoría</th>
                      <th className="px-3 py-2.5">Observaciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInventoryRows.slice(0, MAX_RENDERED_ROWS).map((row) => (
                      <tr key={row.rowNumber} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono text-slate-500">#{row.rowNumber}</td>
                        <td className="px-3 py-2">{renderStatusBadge(row.status)}</td>
                        <td className="px-3 py-2 font-mono font-medium">{row.codigo || '—'}</td>
                        <td className="px-3 py-2 text-slate-900 max-w-xs truncate" title={row.descripcion}>{row.descripcion}</td>
                        <td className="px-3 py-2 text-slate-600">{row.unidadMedida} ({row.presentacion})</td>
                        <td className="px-3 py-2 font-mono">S/ {Number(row.precioUnitario || 0).toFixed(2)}</td>
                        <td className="px-3 py-2 text-slate-600">{row.categoria}</td>
                        <td className={`px-3 py-2 ${row.errors.length > 0 ? 'text-rose-700' : 'text-emerald-700 font-medium'}`}>{row.errors.join(' | ') || 'OK'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeTab === 'proveedores' && supplierPreview && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-700 sticky top-0">
                    <tr>
                      <th className="px-3 py-2.5">Fila</th>
                      <th className="px-3 py-2.5">Estado</th>
                      <th className="px-3 py-2.5">RUC</th>
                      <th className="px-3 py-2.5">Razón Social</th>
                      <th className="px-3 py-2.5">Rubro / Depto.</th>
                      <th className="px-3 py-2.5">Contacto / Tel.</th>
                      <th className="px-3 py-2.5">Observaciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSupplierRows.slice(0, MAX_RENDERED_ROWS).map((row) => (
                      <tr key={row.rowNumber} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono text-slate-500">#{row.rowNumber}</td>
                        <td className="px-3 py-2">{renderStatusBadge(row.status)}</td>
                        <td className="px-3 py-2 font-mono">{row.ruc || '—'}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{row.razonSocial}</td>
                        <td className="px-3 py-2 text-slate-600">{row.rubro || '—'} · {row.departamento || '—'}</td>
                        <td className="px-3 py-2 text-slate-600">{row.contacto || '—'} {row.telefono ? `(${row.telefono})` : ''}</td>
                        <td className={`px-3 py-2 ${row.errors.length > 0 ? 'text-rose-700' : 'text-emerald-700 font-medium'}`}>{row.errors.join(' | ') || 'OK'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {((activeTab === 'pacientes' && filteredPatientRows.length > MAX_RENDERED_ROWS) ||
              (activeTab === 'inventario' && filteredInventoryRows.length > MAX_RENDERED_ROWS) ||
              (activeTab === 'proveedores' && filteredSupplierRows.length > MAX_RENDERED_ROWS)) && (
              <p className="text-xs text-slate-500 text-right">
                Mostrando las primeras {MAX_RENDERED_ROWS} filas para mantener fluidez. Al confirmar se importarán todas las {currentSummary.valid} filas válidas.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Directorio actual de Proveedores cuando se está en esa pestaña */}
      {activeTab === 'proveedores' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Proveedores Registrados en Coronyx ({suppliersList.length})</h3>
              <p className="text-xs text-slate-500">Listado actual almacenado en PostgreSQL listo para exportar a Excel.</p>
            </div>
            <button
              type="button"
              onClick={loadSuppliers}
              disabled={loadingSuppliers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingSuppliers ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          </div>

          {suppliersList.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
              Aún no hay proveedores registrados. Sube la hoja <strong>Proveedores</strong> de tu Excel para poblar el directorio automáticamente.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-72 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 sticky top-0">
                  <tr>
                    <th className="px-3 py-2">RUC</th>
                    <th className="px-3 py-2">Razón Social</th>
                    <th className="px-3 py-2">Rubro</th>
                    <th className="px-3 py-2">Departamento</th>
                    <th className="px-3 py-2">Teléfono</th>
                    <th className="px-3 py-2">Forma de Pago</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {suppliersList.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono">{s.ruc}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{s.razonSocial}</td>
                      <td className="px-3 py-2 text-slate-600">{s.rubro || '—'}</td>
                      <td className="px-3 py-2 text-slate-600">{s.departamento || '—'}</td>
                      <td className="px-3 py-2 text-slate-600">{s.telefono || '—'}</td>
                      <td className="px-3 py-2 text-slate-600">{s.formaPago || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
