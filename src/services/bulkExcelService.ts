import { API_BASE_URL, getAuthHeaders } from './apiClient';

// ── Types: Inventario (BIEN&SERVICIOS) ───────────────────────────────────────

export interface InventoryImportRowDto {
  rowNumber: number;
  status: 'VALIDA' | 'ERROR' | 'DUPLICADO' | 'OMITIDA_SERVICIO';
  codigo: string;
  unidadMedida: string;
  descripcion: string;
  precioUnitario: number;
  categoria: string;
  presentacion: string;
  clasificacion: string;
  tipoItem: 'INSUMO_FISICO' | 'SERVICIO_PROCEDIMIENTO';
  stockInicial: number;
  proveedor: string;
  errors: string[];
}

export interface InventoryImportPreviewResponse {
  fileName: string;
  sheetName: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  duplicateRows: number;
  omittedServices: number;
  warnings: string[];
  rows: InventoryImportRowDto[];
}

export interface InventoryImportConfirmResponse {
  fileName: string;
  sheetName: string;
  loteId: string;
  totalRows: number;
  importedRows: number;
  skippedErrorRows: number;
  skippedDuplicateRows: number;
  skippedServiceRows: number;
  rows: InventoryImportRowDto[];
}

// ── Types: Proveedores ───────────────────────────────────────────────────────

export interface SupplierDto {
  id: string;
  ruc: string;
  razonSocial: string;
  agenteRetenedor: boolean;
  direccion: string | null;
  telefono: string | null;
  contacto: string | null;
  correo: string | null;
  lugarEntrega: string | null;
  plazoEntrega: string | null;
  formaPago: string | null;
  departamento: string | null;
  rubro: string | null;
  activo: boolean;
}

export interface SupplierImportRowDto {
  rowNumber: number;
  status: 'VALIDA' | 'ERROR' | 'DUPLICADO';
  ruc: string;
  razonSocial: string;
  agenteRetenedor: boolean;
  direccion: string;
  telefono: string;
  contacto: string;
  correo: string;
  lugarEntrega: string;
  plazoEntrega: string;
  formaPago: string;
  departamento: string;
  rubro: string;
  errors: string[];
}

export interface SupplierImportPreviewResponse {
  fileName: string;
  sheetName: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  duplicateRows: number;
  warnings: string[];
  rows: SupplierImportRowDto[];
}

export interface SupplierImportConfirmResponse {
  fileName: string;
  sheetName: string;
  totalRows: number;
  importedRows: number;
  skippedErrorRows: number;
  skippedDuplicateRows: number;
  importedSuppliers: SupplierDto[];
  rows: SupplierImportRowDto[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function triggerBlobDownload(blob: Blob, fallbackFilename: string, contentDisposition?: string | null) {
  let filename = fallbackFilename;
  if (contentDisposition) {
    const match = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(contentDisposition);
    if (match?.[1]) {
      filename = decodeURIComponent(match[1].replace(/"/g, '').trim());
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function extractErrorMessage(response: Response, fallback: string): Promise<string> {
  const text = await response.text();
  try {
    const parsed = JSON.parse(text);
    return parsed.message || parsed.error || fallback;
  } catch {
    return text || fallback;
  }
}

function getBearerOnlyHeaders(): HeadersInit {
  const raw = getAuthHeaders() as Record<string, string>;
  const headers: Record<string, string> = {};
  if (raw.Authorization) {
    headers.Authorization = raw.Authorization;
  }
  return headers;
}

// ── Inventario Excel API ─────────────────────────────────────────────────────

export async function downloadInventoryExcelTemplate(): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/inventario/excel/template`, {
    method: 'GET',
    headers: getBearerOnlyHeaders(),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, `Error descargando plantilla (${res.status})`));
  triggerBlobDownload(await res.blob(), 'plantilla_inventario_coronyx.xlsx', res.headers.get('content-disposition'));
}

export async function exportInventoryExcel(): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/inventario/excel/export`, {
    method: 'GET',
    headers: getBearerOnlyHeaders(),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, `Error exportando inventario (${res.status})`));
  const today = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(await res.blob(), `inventario_bienes_servicios_${today}.xlsx`, res.headers.get('content-disposition'));
}

export async function previewInventoryExcelImport(file: File, includeServices = false): Promise<InventoryImportPreviewResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE_URL}/inventario/excel/preview?includeServices=${includeServices}`, {
    method: 'POST',
    headers: getBearerOnlyHeaders(),
    body: formData,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, `Error validando inventario (${res.status})`));
  return res.json();
}

export async function confirmInventoryExcelImport(file: File, includeServices = false): Promise<InventoryImportConfirmResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE_URL}/inventario/excel/import?includeServices=${includeServices}`, {
    method: 'POST',
    headers: getBearerOnlyHeaders(),
    body: formData,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, `Error importando inventario (${res.status})`));
  return res.json();
}

// ── Proveedores Excel API ────────────────────────────────────────────────────

export async function fetchSuppliers(): Promise<SupplierDto[]> {
  const res = await fetch(`${API_BASE_URL}/proveedores`, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, `Error listando proveedores (${res.status})`));
  return res.json();
}

export async function downloadSuppliersExcelTemplate(): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/proveedores/excel/template`, {
    method: 'GET',
    headers: getBearerOnlyHeaders(),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, `Error descargando plantilla de proveedores (${res.status})`));
  triggerBlobDownload(await res.blob(), 'plantilla_proveedores_coronyx.xlsx', res.headers.get('content-disposition'));
}

export async function exportSuppliersExcel(): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/proveedores/excel/export`, {
    method: 'GET',
    headers: getBearerOnlyHeaders(),
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, `Error exportando proveedores (${res.status})`));
  const today = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(await res.blob(), `proveedores_coronyx_${today}.xlsx`, res.headers.get('content-disposition'));
}

export async function previewSuppliersExcelImport(file: File): Promise<SupplierImportPreviewResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE_URL}/proveedores/excel/preview`, {
    method: 'POST',
    headers: getBearerOnlyHeaders(),
    body: formData,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, `Error validando proveedores (${res.status})`));
  return res.json();
}

export async function confirmSuppliersExcelImport(file: File): Promise<SupplierImportConfirmResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE_URL}/proveedores/excel/import`, {
    method: 'POST',
    headers: getBearerOnlyHeaders(),
    body: formData,
  });
  if (!res.ok) throw new Error(await extractErrorMessage(res, `Error importando proveedores (${res.status})`));
  return res.json();
}
