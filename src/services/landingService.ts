import { API_BASE_URL, apiClient, getJwtToken } from './apiClient'
import type {
  CaseConsentDto,
  LandingAssetDto,
  LandingContent,
  LandingEditorResponse,
  PublicLandingResponse,
} from '../types/landing'

function resolveApiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`
}

export async function getLandingEditorState(): Promise<LandingEditorResponse> {
  return apiClient<LandingEditorResponse>('/clinic/landing')
}

export async function saveLandingDraft(draft: LandingContent): Promise<LandingEditorResponse> {
  return apiClient<LandingEditorResponse>('/clinic/landing/draft', {
    method: 'PUT',
    body: JSON.stringify({ draft }),
  })
}

export async function updateLandingSlug(slug: string): Promise<LandingEditorResponse> {
  return apiClient<LandingEditorResponse>('/clinic/landing/slug', {
    method: 'PUT',
    body: JSON.stringify({ slug }),
  })
}

export async function updateLandingCaseConsent(
  caseId: string,
  confirmed: boolean,
): Promise<CaseConsentDto> {
  return apiClient<CaseConsentDto>(`/clinic/landing/cases/${encodeURIComponent(caseId)}/consent`, {
    method: 'POST',
    body: JSON.stringify({ confirmed }),
  })
}

export async function publishLanding(): Promise<LandingEditorResponse> {
  return apiClient<LandingEditorResponse>('/clinic/landing/publish', {
    method: 'POST',
  })
}

export async function unpublishLanding(): Promise<LandingEditorResponse> {
  return apiClient<LandingEditorResponse>('/clinic/landing/unpublish', {
    method: 'POST',
  })
}

export async function uploadLandingAsset(file: File): Promise<LandingAssetDto> {
  const formData = new FormData()
  formData.append('file', file)
  return apiClient<LandingAssetDto>('/clinic/landing/assets', {
    method: 'POST',
    body: formData,
  })
}

export async function deleteLandingAsset(
  publicId: string,
): Promise<{ deleted: boolean; pendingDelete: boolean; message: string }> {
  return apiClient(`/clinic/landing/assets/${encodeURIComponent(publicId)}`, {
    method: 'DELETE',
  })
}

/**
 * Descarga una imagen privada de borrador usando el Bearer token y devuelve un blob: URL
 * para mostrarla de forma segura en la vista previa del administrador.
 */
export async function fetchAdminLandingAssetBlobUrl(publicId: string): Promise<string> {
  const token = getJwtToken()
  const url = resolveApiUrl(`/clinic/landing/assets/${encodeURIComponent(publicId)}`)
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) {
    throw new Error('No se pudo cargar la imagen de vista previa.')
  }
  const blob = await res.blob()
  return URL.createObjectURL(blob)
}

export async function fetchPublicLanding(slug: string): Promise<PublicLandingResponse> {
  const url = resolveApiUrl(`/public/landings/${encodeURIComponent(slug)}`)
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error('Esta página no está disponible o aún no ha sido publicada.')
  }
  return res.json()
}

export function getPublicLandingAssetUrl(slug: string, publicId: string): string {
  return resolveApiUrl(
    `/public/landings/${encodeURIComponent(slug)}/assets/${encodeURIComponent(publicId)}`,
  )
}
