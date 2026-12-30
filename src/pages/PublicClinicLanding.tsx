import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { fetchPublicLanding, getPublicLandingAssetUrl } from '../services/landingService'
import { getTemplateDefinition } from '../features/landing/templates/templateRegistry'
import { LandingSeoHead } from '../features/landing/components/LandingSeoHead'
import type { LandingContent } from '../types/landing'

export default function PublicClinicLanding() {
  const { slug = '' } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [content, setContent] = useState<LandingContent | null>(null)
  const [resolvedSlug, setResolvedSlug] = useState(slug)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    fetchPublicLanding(slug)
      .then((res) => {
        if (!active) return
        if (res.redirectToSlug) {
          navigate(`/c/${res.redirectToSlug}`, { replace: true })
          return
        }
        if (!res.published || !res.content) {
          setError('Esta página aún no ha sido publicada.')
          return
        }
        setResolvedSlug(res.slug)
        setContent(res.content)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Página no disponible.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [slug, navigate])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Cargando página de la clínica...
      </div>
    )
  }

  if (error || !content) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
        <h1 className="text-2xl font-bold text-slate-800">Página no disponible</h1>
        <p className="mt-2 max-w-md text-sm text-slate-500">
          {error || 'No encontramos la clínica que estás buscando.'}
        </p>
      </div>
    )
  }

  const template = getTemplateDefinition(content.templateId)
  const TemplateComponent = template.Component
  const resolveImageUrl = (assetId: string) =>
    assetId ? getPublicLandingAssetUrl(resolvedSlug, assetId) : undefined

  const ogAssetId = content.seo.ogImageAssetId || content.hero.logoAssetId
  const ogImageUrl = ogAssetId ? getPublicLandingAssetUrl(resolvedSlug, ogAssetId) : undefined

  return (
    <>
      <LandingSeoHead content={content} slug={resolvedSlug} ogImageUrl={ogImageUrl} />
      <TemplateComponent content={content} resolveImageUrl={resolveImageUrl} isPreview={false} />
    </>
  )
}
