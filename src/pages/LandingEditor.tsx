import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Monitor,
  Plus,
  Save,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react'
import {
  fetchAdminLandingAssetBlobUrl,
  getLandingEditorState,
  publishLanding,
  saveLandingDraft,
  unpublishLanding,
  updateLandingCaseConsent,
  updateLandingSlug,
} from '../services/landingService'
import { LANDING_TEMPLATES, getTemplateDefinition } from '../features/landing/templates/templateRegistry'
import { SECTION_LABELS } from '../features/landing/defaults'
import { LandingImageUploader } from '../features/landing/components/LandingImageUploader'
import { LandingPalettePicker } from '../features/landing/components/LandingPalettePicker'
import {
  filterDigitsOnly,
  filterPhoneChars,
  filterSlugChars,
  validateEmail,
  validateGoogleMapsLink,
  validateHttpsUrl,
  validateLandingDraft,
  validateMapEmbed,
  validatePhone,
  validateSlug,
  validateWhatsApp,
  validateYear,
} from '../utils/landingValidation'
import type {
  CaseConsentDto,
  LandingContent,
  LandingEditorResponse,
  LandingSectionId,
} from '../types/landing'

type EditorTab =
  | 'design'
  | 'hero'
  | 'services'
  | 'gallery'
  | 'trust'
  | 'team'
  | 'cases'
  | 'reviews'
  | 'location'
  | 'hours'
  | 'contact'
  | 'faq'
  | 'seo'

const EDITOR_TABS: Array<{ id: EditorTab; label: string }> = [
  { id: 'design', label: 'Diseño y secciones' },
  { id: 'hero', label: 'Portada' },
  { id: 'services', label: 'Servicios' },
  { id: 'gallery', label: 'Carrusel' },
  { id: 'trust', label: 'Certificaciones' },
  { id: 'team', label: 'Equipo' },
  { id: 'cases', label: 'Antes/Después' },
  { id: 'reviews', label: 'Reseñas' },
  { id: 'location', label: 'Ubicación' },
  { id: 'hours', label: 'Horarios' },
  { id: 'contact', label: 'Contacto' },
  { id: 'faq', label: 'FAQ' },
  { id: 'seo', label: 'SEO' },
]

function moveItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const next = index + delta
  if (next < 0 || next >= list.length) return list
  const copy = [...list]
  const [item] = copy.splice(index, 1)
  copy.splice(next, 0, item)
  return copy
}

function collectAssetIds(content: LandingContent | null): string[] {
  if (!content) return []
  const ids = new Set<string>()
  if (content.hero.logoAssetId) ids.add(content.hero.logoAssetId)
  content.hero.slides.forEach((s) => s.imageAssetId && ids.add(s.imageAssetId))
  content.services.forEach((s) => s.imageAssetId && ids.add(s.imageAssetId))
  ;(content.gallery ?? []).forEach((g) => g.imageAssetId && ids.add(g.imageAssetId))
  content.team.forEach((t) => t.imageAssetId && ids.add(t.imageAssetId))
  content.cases.forEach((c) => {
    if (c.beforeAssetId) ids.add(c.beforeAssetId)
    if (c.afterAssetId) ids.add(c.afterAssetId)
  })
  if (content.seo.ogImageAssetId) ids.add(content.seo.ogImageAssetId)
  return Array.from(ids)
}

export default function LandingEditor() {
  const [state, setState] = useState<LandingEditorResponse | null>(null)
  const [draft, setDraft] = useState<LandingContent | null>(null)
  const [slugInput, setSlugInput] = useState('')
  const [activeTab, setActiveTab] = useState<EditorTab>('design')
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({})
  const blobRef = useRef<Record<string, string>>({})

  useEffect(() => {
    let active = true
    getLandingEditorState()
      .then((res) => {
        if (!active) return
        setState(res)
        setDraft(res.draft)
        setSlugInput(res.slug)
      })
      .catch((err) => {
        if (!active) return
        setNotice({ type: 'err', text: err instanceof Error ? err.message : 'No se pudo cargar el editor.' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  // Cargar imágenes privadas del borrador vía fetch autenticado (blob URLs)
  const assetIdsKey = useMemo(() => collectAssetIds(draft).sort().join(','), [draft])
  useEffect(() => {
    const ids = assetIdsKey ? assetIdsKey.split(',') : []
    ids.forEach((id) => {
      if (blobRef.current[id]) return
      blobRef.current[id] = 'loading'
      fetchAdminLandingAssetBlobUrl(id)
        .then((url) => {
          blobRef.current[id] = url
          setBlobUrls((prev) => ({ ...prev, [id]: url }))
        })
        .catch(() => {
          delete blobRef.current[id]
        })
    })
  }, [assetIdsKey])

  useEffect(() => {
    return () => {
      Object.values(blobRef.current).forEach((url) => {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url)
      })
    }
  }, [])

  const resolvePreviewImage = (assetId: string) =>
    assetId && blobUrls[assetId]?.startsWith('blob:') ? blobUrls[assetId] : undefined

  const flash = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text })
  }

  const validation = useMemo(
    () => (draft ? validateLandingDraft(draft) : { errors: [], tabsWithErrors: new Set<string>() }),
    [draft],
  )
  const slugError = useMemo(() => (slugInput ? validateSlug(slugInput) : null), [slugInput])

  const handleSaveDraft = async () => {
    if (!draft) return
    if (validation.errors.length > 0) {
      flash('err', `Corrige antes de guardar: ${validation.errors[0]}`)
      return
    }
    setSaving(true)
    setNotice(null)
    try {
      const updated = await saveLandingDraft(draft)
      setState(updated)
      setDraft(updated.draft)
      flash('ok', 'Borrador guardado. Tus cambios aún no afectan la versión publicada.')
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Error al guardar el borrador.')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveSlug = async () => {
    const err = validateSlug(slugInput)
    if (err) {
      flash('err', err)
      return
    }
    setSaving(true)
    setNotice(null)
    try {
      const updated = await updateLandingSlug(slugInput.trim())
      setState(updated)
      setSlugInput(updated.slug)
      flash('ok', `Enlace actualizado a /c/${updated.slug}. El enlace anterior redirigirá automáticamente.`)
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'No se pudo cambiar el enlace.')
    } finally {
      setSaving(false)
    }
  }

  const handlePublish = async () => {
    if (!draft) return
    if (validation.errors.length > 0) {
      flash('err', `Corrige antes de publicar: ${validation.errors[0]}`)
      return
    }
    setSaving(true)
    setNotice(null)
    try {
      await saveLandingDraft(draft)
      const updated = await publishLanding()
      setState(updated)
      setDraft(updated.draft)
      flash('ok', '¡Página publicada correctamente!')
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'No se pudo publicar la landing page.')
    } finally {
      setSaving(false)
    }
  }

  const handleUnpublish = async () => {
    setSaving(true)
    setNotice(null)
    try {
      const updated = await unpublishLanding()
      setState(updated)
      flash('ok', 'Página despublicada. Tus datos siguen guardados en borrador.')
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'No se pudo despublicar.')
    } finally {
      setSaving(false)
    }
  }

  const handleCopyLink = async () => {
    if (!state) return
    const fullUrl = `${window.location.origin}${state.publicPath}`
    try {
      await navigator.clipboard.writeText(fullUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      flash('ok', `Enlace copiado: ${fullUrl}`)
    } catch {
      flash('err', `Copia manualmente: ${fullUrl}`)
    }
  }

  const handleToggleConsent = async (caseId: string, confirmed: boolean) => {
    if (!draft || !state) return
    try {
      const dto: CaseConsentDto = await updateLandingCaseConsent(caseId, confirmed)
      setDraft({
        ...draft,
        cases: draft.cases.map((c) =>
          c.id === caseId ? { ...c, patientConsentConfirmed: dto.confirmed } : c,
        ),
      })
      setState({
        ...state,
        consents: [
          ...state.consents.filter((c) => c.caseId !== caseId),
          dto,
        ],
      })
      flash(
        'ok',
        dto.confirmed
          ? 'Consentimiento registrado con tu usuario y fecha actual.'
          : 'Consentimiento revocado. Este caso no se mostrará al público.',
      )
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'No se pudo actualizar el consentimiento.')
    }
  }

  if (loading || !draft || !state) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Cargando editor de Landing Page...
      </div>
    )
  }

  const activeTemplate = getTemplateDefinition(draft.templateId)
  const PreviewComponent = activeTemplate.Component
  const publicUrl = `${window.location.origin}${state.publicPath}`

  return (
    <div className="space-y-4">
      {/* Barra superior de acciones */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-brand-600" />
            <h1 className="text-lg font-bold text-slate-900">Landing Page de mi clínica</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                state.status === 'PUBLISHED'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {state.status === 'PUBLISHED' ? 'Publicada' : 'Borrador'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Personaliza tu página pública sin tocar código. Los cambios en borrador no afectan la versión publicada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            Guardar borrador
          </button>

          {state.status === 'PUBLISHED' ? (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
              >
                Actualizar publicación
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleUnpublish}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                Despublicar
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Publicar página
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            Copiar enlace
          </button>

          {state.status === 'PUBLISHED' && (
            <a
              href={state.publicPath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800 hover:bg-brand-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Ver pública
            </a>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Split Editor + Vista previa */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* Columna izquierda: Formularios */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-5">
          {/* Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
            {EDITOR_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  activeTab === t.id
                    ? 'bg-brand-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t.label}
                {validation.tabsWithErrors.has(t.id) && (
                  <span
                    className="ml-1.5 inline-block h-2 w-2 rounded-full bg-rose-500 align-middle"
                    title="Esta pestaña tiene campos por corregir"
                  />
                )}
              </button>
            ))}
          </div>

          <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
            {activeTab === 'design' && (
              <div className="space-y-6">
                {/* Enlace público (slug) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Enlace público de tu clínica</label>
                  <div className="flex gap-2">
                    <div className={`flex flex-1 items-center rounded-xl border bg-slate-50 px-3 text-xs ${slugError ? 'border-rose-400' : 'border-slate-200'}`}>
                      <span className="text-slate-400">/c/</span>
                      <input
                        type="text"
                        maxLength={80}
                        value={slugInput}
                        onChange={(e) => setSlugInput(filterSlugChars(e.target.value))}
                        className="w-full bg-transparent py-2 font-medium text-slate-800 outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={saving || Boolean(slugError)}
                      onClick={handleSaveSlug}
                      className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      Cambiar
                    </button>
                  </div>
                  {slugError ? (
                    <p className="text-[11px] font-medium text-rose-600">{slugError}</p>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      Si cambias el enlace, el anterior seguirá funcionando y redirigirá automáticamente. URL: {publicUrl}
                    </p>
                  )}
                </div>

                {/* Plantillas */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700">Plantilla (cambiar no borra tus datos)</p>
                  <div className="grid gap-2.5">
                    {LANDING_TEMPLATES.map((tpl) => {
                      const selected = draft.templateId === tpl.id
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setDraft({ ...draft, templateId: tpl.id })}
                          className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                            selected
                              ? 'border-brand-600 bg-brand-50/50 ring-2 ring-brand-500/20'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div
                            className="flex h-12 w-16 shrink-0 flex-col justify-between rounded-lg border border-black/10 p-1.5"
                            style={{ backgroundColor: tpl.previewBg }}
                          >
                            <div className="h-2 w-8 rounded-sm" style={{ backgroundColor: tpl.previewAccent }} />
                            <div className="grid grid-cols-3 gap-1">
                              <div className="h-2 rounded-sm bg-black/15" />
                              <div className="h-2 rounded-sm bg-black/15" />
                              <div className="h-2 rounded-sm bg-black/15" />
                            </div>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-900">{tpl.name}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">{tpl.description}</p>
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {tpl.tags.map((tag) => (
                                <span key={tag} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Paleta */}
                <LandingPalettePicker
                  palette={draft.palette}
                  onChange={(palette) => setDraft({ ...draft, palette })}
                />

                {/* Orden y visibilidad de secciones */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700">Secciones visibles y orden</p>
                  <ul className="space-y-1.5">
                    {draft.sections.map((sec, idx) => {
                      const meta = SECTION_LABELS[sec.id as LandingSectionId]
                      return (
                        <li
                          key={sec.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800">{meta?.label ?? sec.id}</p>
                            <p className="truncate text-[10px] text-slate-500">{meta?.hint}</p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setDraft({ ...draft, sections: moveItem(draft.sections, idx, -1) })}
                              className="rounded p-1 text-slate-500 hover:bg-white"
                              title="Subir"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDraft({ ...draft, sections: moveItem(draft.sections, idx, 1) })}
                              className="rounded p-1 text-slate-500 hover:bg-white"
                              title="Bajar"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  sections: draft.sections.map((s) =>
                                    s.id === sec.id ? { ...s, visible: !s.visible } : s,
                                  ),
                                })
                              }
                              className={`rounded p-1 ${sec.visible ? 'text-brand-700 hover:bg-brand-50' : 'text-slate-400 hover:bg-white'}`}
                              title={sec.visible ? 'Ocultar' : 'Mostrar'}
                            >
                              {sec.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </div>
            )}

            {activeTab === 'hero' && (
              <div className="space-y-4">
                <LandingImageUploader
                  label="Logo de la clínica"
                  hint="Fondo transparente o blanco recomendado."
                  isLogo
                  assetId={draft.hero.logoAssetId}
                  previewUrl={resolvePreviewImage(draft.hero.logoAssetId)}
                  onUploaded={(id) => setDraft({ ...draft, hero: { ...draft.hero, logoAssetId: id } })}
                  onRemoved={() => setDraft({ ...draft, hero: { ...draft.hero, logoAssetId: '' } })}
                  onNotice={(m) => flash('ok', m)}
                />
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Nombre de la clínica</span>
                  <input
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    value={draft.hero.clinicName}
                    onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, clinicName: e.target.value, isExample: false } })}
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Propuesta de valor (titular principal)</span>
                  <textarea
                    rows={2}
                    placeholder="Ej.: Recupera tu sonrisa con odontología clara y sin dolor en Trujillo"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    value={draft.hero.valueProposition}
                    onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, valueProposition: e.target.value, isExample: false } })}
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Subtítulo</span>
                  <textarea
                    rows={2}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    value={draft.hero.subtitle}
                    onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, subtitle: e.target.value, isExample: false } })}
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-700">Texto del botón principal (abre WhatsApp)</span>
                  <input
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    value={draft.hero.ctaLabel}
                    onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, ctaLabel: e.target.value } })}
                  />
                </label>

                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">Carrusel de portada</span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          hero: {
                            ...draft.hero,
                            slides: [
                              ...draft.hero.slides,
                              { id: `slide-${Date.now()}`, imageAssetId: '', alt: '', caption: '', isExample: false },
                            ],
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <Plus className="h-3 w-3" /> Agregar foto
                    </button>
                  </div>
                  {draft.hero.slides.map((sl, idx) => (
                    <div key={sl.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                      <div className="flex justify-between">
                        <span className="text-[11px] font-semibold text-slate-500">Slide {idx + 1}</span>
                        <div className="flex gap-1">
                          <button type="button" onClick={() => setDraft({ ...draft, hero: { ...draft.hero, slides: moveItem(draft.hero.slides, idx, -1) } })}><ArrowUp className="h-3.5 w-3.5" /></button>
                          <button type="button" onClick={() => setDraft({ ...draft, hero: { ...draft.hero, slides: moveItem(draft.hero.slides, idx, 1) } })}><ArrowDown className="h-3.5 w-3.5" /></button>
                          <button type="button" className="text-rose-500" onClick={() => setDraft({ ...draft, hero: { ...draft.hero, slides: draft.hero.slides.filter((x) => x.id !== sl.id) } })}><Trash2 className="h-3.5 w-3.5" /></button>
                        </div>
                      </div>
                      <LandingImageUploader
                        label="Imagen"
                        assetId={sl.imageAssetId}
                        previewUrl={resolvePreviewImage(sl.imageAssetId)}
                        onUploaded={(id) =>
                          setDraft({
                            ...draft,
                            hero: {
                              ...draft.hero,
                              slides: draft.hero.slides.map((x) => (x.id === sl.id ? { ...x, imageAssetId: id } : x)),
                            },
                          })
                        }
                        onRemoved={() =>
                          setDraft({
                            ...draft,
                            hero: {
                              ...draft.hero,
                              slides: draft.hero.slides.map((x) => (x.id === sl.id ? { ...x, imageAssetId: '' } : x)),
                            },
                          })
                        }
                      />
                      <input
                        placeholder="Texto breve sobre la foto (opcional)"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                        value={sl.caption}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            hero: {
                              ...draft.hero,
                              slides: draft.hero.slides.map((x) => (x.id === sl.id ? { ...x, caption: e.target.value } : x)),
                            },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'services' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      services: [
                        ...draft.services,
                        { id: `srv-${Date.now()}`, title: '', description: '', priceLabel: 'Consultar', duration: '45 min', imageAssetId: '', isExample: false },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Agregar servicio
                </button>
                {draft.services.map((s, idx) => (
                  <div key={s.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Servicio {idx + 1} {s.isExample ? '· EJEMPLO (no se publicará)' : ''}
                      </span>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => setDraft({ ...draft, services: moveItem(draft.services, idx, -1) })}><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => setDraft({ ...draft, services: moveItem(draft.services, idx, 1) })}><ArrowDown className="h-3.5 w-3.5" /></button>
                        <button type="button" className="text-rose-500" onClick={() => setDraft({ ...draft, services: draft.services.filter((x) => x.id !== s.id) })}><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                    <input className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Nombre del servicio" value={s.title} onChange={(e) => setDraft({ ...draft, services: draft.services.map((x) => x.id === s.id ? { ...x, title: e.target.value, isExample: false } : x) })} />
                    <textarea rows={2} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Descripción clara para el paciente" value={s.description} onChange={(e) => setDraft({ ...draft, services: draft.services.map((x) => x.id === s.id ? { ...x, description: e.target.value, isExample: false } : x) })} />
                    <div className="grid grid-cols-2 gap-2">
                      <input className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Precio (ej. Desde S/ 120)" value={s.priceLabel} onChange={(e) => setDraft({ ...draft, services: draft.services.map((x) => x.id === s.id ? { ...x, priceLabel: e.target.value, isExample: false } : x) })} />
                      <input className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Duración (ej. 45 min)" value={s.duration} onChange={(e) => setDraft({ ...draft, services: draft.services.map((x) => x.id === s.id ? { ...x, duration: e.target.value, isExample: false } : x) })} />
                    </div>
                    <LandingImageUploader
                      label="Foto del servicio (opcional)"
                      assetId={s.imageAssetId}
                      previewUrl={resolvePreviewImage(s.imageAssetId)}
                      onUploaded={(id) => setDraft({ ...draft, services: draft.services.map((x) => x.id === s.id ? { ...x, imageAssetId: id } : x) })}
                      onRemoved={() => setDraft({ ...draft, services: draft.services.map((x) => x.id === s.id ? { ...x, imageAssetId: '' } : x) })}
                    />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'gallery' && (
              <div className="space-y-3">
                <p className="text-[11px] text-slate-500">
                  Sube fotos de tu clínica, sala de espera, equipamiento o promociones. Puedes reordenarlas o pausar el avance automático en la landing.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      gallery: [
                        ...(draft.gallery ?? []),
                        { id: `gal-${Date.now()}`, imageAssetId: '', title: '', caption: '', isExample: false },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" /> Agregar imagen al carrusel
                </button>
                {(draft.gallery ?? []).map((g, idx) => (
                  <div key={g.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Imagen {idx + 1}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({ ...draft, gallery: moveItem(draft.gallery ?? [], idx, -1) })
                          }
                          title="Subir"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({ ...draft, gallery: moveItem(draft.gallery ?? [], idx, 1) })
                          }
                          title="Bajar"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          className="text-rose-500"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              gallery: (draft.gallery ?? []).filter((x) => x.id !== g.id),
                            })
                          }
                          title="Eliminar"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <LandingImageUploader
                      label="Fotografía"
                      hint="Formato horizontal recomendado (16:9)."
                      assetId={g.imageAssetId}
                      previewUrl={resolvePreviewImage(g.imageAssetId)}
                      onUploaded={(id) =>
                        setDraft({
                          ...draft,
                          gallery: (draft.gallery ?? []).map((x) =>
                            x.id === g.id ? { ...x, imageAssetId: id } : x,
                          ),
                        })
                      }
                      onRemoved={() =>
                        setDraft({
                          ...draft,
                          gallery: (draft.gallery ?? []).map((x) =>
                            x.id === g.id ? { ...x, imageAssetId: '' } : x,
                          ),
                        })
                      }
                      onNotice={(m) => flash('ok', m)}
                    />
                    <input
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      placeholder="Título corto (ej. Sala de radiología digital)"
                      value={g.title}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          gallery: (draft.gallery ?? []).map((x) =>
                            x.id === g.id ? { ...x, title: e.target.value, isExample: false } : x,
                          ),
                        })
                      }
                    />
                    <input
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      placeholder="Descripción breve (opcional)"
                      value={g.caption}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          gallery: (draft.gallery ?? []).map((x) =>
                            x.id === g.id ? { ...x, caption: e.target.value, isExample: false } : x,
                          ),
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'trust' && (
              <div className="space-y-3">
                <p className="text-[11px] text-amber-700">Agrega solo certificaciones o colegiaturas reales. Los elementos de ejemplo se excluyen automáticamente al publicar.</p>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, certifications: [...draft.certifications, { id: `cert-${Date.now()}`, title: '', issuer: '', year: '2026', isExample: false }] })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Agregar certificación
                </button>
                {draft.certifications.map((c) => (
                  <div key={c.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <div className="flex justify-between">
                      <span className="text-[11px] font-semibold text-slate-500">{c.isExample ? 'EJEMPLO (no se publicará)' : 'Certificación real'}</span>
                      <button type="button" className="text-rose-500" onClick={() => setDraft({ ...draft, certifications: draft.certifications.filter((x) => x.id !== c.id) })}><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                    <input className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Título o acreditación" value={c.title} onChange={(e) => setDraft({ ...draft, certifications: draft.certifications.map((x) => x.id === c.id ? { ...x, title: e.target.value, isExample: false } : x) })} />
                    <div className="grid grid-cols-3 gap-2">
                      <input className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Institución" value={c.issuer} onChange={(e) => setDraft({ ...draft, certifications: draft.certifications.map((x) => x.id === c.id ? { ...x, issuer: e.target.value, isExample: false } : x) })} />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs ${validateYear(c.year) ? 'border-rose-400' : 'border-slate-200'}`}
                        placeholder="Año (ej. 2024)"
                        value={c.year}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            certifications: draft.certifications.map((x) =>
                              x.id === c.id ? { ...x, year: filterDigitsOnly(e.target.value, 4), isExample: false } : x,
                            ),
                          })
                        }
                      />
                    </div>
                    {validateYear(c.year) && (
                      <p className="text-[11px] text-rose-600">{validateYear(c.year)}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'team' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, team: [...draft.team, { id: `team-${Date.now()}`, name: '', role: '', bio: '', credentials: '', imageAssetId: '', isExample: false }] })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Agregar profesional
                </button>
                {draft.team.map((m) => (
                  <div key={m.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <div className="flex justify-between">
                      <span className="text-[11px] font-semibold text-slate-500">{m.isExample ? 'EJEMPLO (no se publicará)' : 'Integrante'}</span>
                      <button type="button" className="text-rose-500" onClick={() => setDraft({ ...draft, team: draft.team.filter((x) => x.id !== m.id) })}><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                    <input className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Nombre completo" value={m.name} onChange={(e) => setDraft({ ...draft, team: draft.team.map((x) => x.id === m.id ? { ...x, name: e.target.value, isExample: false } : x) })} />
                    <div className="grid grid-cols-2 gap-2">
                      <input className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Especialidad" value={m.role} onChange={(e) => setDraft({ ...draft, team: draft.team.map((x) => x.id === m.id ? { ...x, role: e.target.value, isExample: false } : x) })} />
                      <input className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Colegiatura (ej. COP 12345)" value={m.credentials} onChange={(e) => setDraft({ ...draft, team: draft.team.map((x) => x.id === m.id ? { ...x, credentials: e.target.value, isExample: false } : x) })} />
                    </div>
                    <textarea rows={2} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Reseña breve" value={m.bio} onChange={(e) => setDraft({ ...draft, team: draft.team.map((x) => x.id === m.id ? { ...x, bio: e.target.value, isExample: false } : x) })} />
                    <LandingImageUploader
                      label="Foto"
                      assetId={m.imageAssetId}
                      previewUrl={resolvePreviewImage(m.imageAssetId)}
                      onUploaded={(id) => setDraft({ ...draft, team: draft.team.map((x) => x.id === m.id ? { ...x, imageAssetId: id } : x) })}
                      onRemoved={() => setDraft({ ...draft, team: draft.team.map((x) => x.id === m.id ? { ...x, imageAssetId: '' } : x) })}
                    />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'cases' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-emerald-900">
                  <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
                  Por privacidad, las fotos de pacientes <strong>solo se muestran públicamente</strong> si confirmas su consentimiento. Queda registrado quién lo confirmó y cuándo.
                </div>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, cases: [...draft.cases, { id: `case-${Date.now()}`, title: '', treatment: '', description: '', beforeAssetId: '', afterAssetId: '', patientConsentConfirmed: false, isExample: false }] })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Agregar caso antes/después
                </button>
                {draft.cases.map((cs, idx) => {
                  const audit = state.consents.find((c) => c.caseId === cs.id)
                  return (
                    <div key={cs.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                      <div className="flex justify-between">
                        <span className="text-[11px] font-semibold text-slate-500">Caso {idx + 1}</span>
                        <button type="button" className="text-rose-500" onClick={() => setDraft({ ...draft, cases: draft.cases.filter((x) => x.id !== cs.id) })}><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                      <input className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Título del caso" value={cs.title} onChange={(e) => setDraft({ ...draft, cases: draft.cases.map((x) => x.id === cs.id ? { ...x, title: e.target.value } : x) })} />
                      <input className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Tratamiento realizado" value={cs.treatment} onChange={(e) => setDraft({ ...draft, cases: draft.cases.map((x) => x.id === cs.id ? { ...x, treatment: e.target.value } : x) })} />
                      <textarea rows={2} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Resumen breve" value={cs.description} onChange={(e) => setDraft({ ...draft, cases: draft.cases.map((x) => x.id === cs.id ? { ...x, description: e.target.value } : x) })} />
                      <LandingImageUploader
                        label="Foto ANTES"
                        assetId={cs.beforeAssetId}
                        previewUrl={resolvePreviewImage(cs.beforeAssetId)}
                        onUploaded={(id) => setDraft({ ...draft, cases: draft.cases.map((x) => x.id === cs.id ? { ...x, beforeAssetId: id } : x) })}
                        onRemoved={() => setDraft({ ...draft, cases: draft.cases.map((x) => x.id === cs.id ? { ...x, beforeAssetId: '' } : x) })}
                      />
                      <LandingImageUploader
                        label="Foto DESPUÉS"
                        assetId={cs.afterAssetId}
                        previewUrl={resolvePreviewImage(cs.afterAssetId)}
                        onUploaded={(id) => setDraft({ ...draft, cases: draft.cases.map((x) => x.id === cs.id ? { ...x, afterAssetId: id } : x) })}
                        onRemoved={() => setDraft({ ...draft, cases: draft.cases.map((x) => x.id === cs.id ? { ...x, afterAssetId: '' } : x) })}
                      />
                      <label className="flex items-start gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                        <input
                          type="checkbox"
                          checked={cs.patientConsentConfirmed}
                          onChange={(e) => handleToggleConsent(cs.id, e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>
                          Confirmo que tengo el <strong>consentimiento expreso del paciente</strong> para publicar estas imágenes.
                          {audit?.confirmed && audit.confirmedAt && (
                            <span className="mt-0.5 block text-[10px] text-emerald-700">
                              Confirmado el {new Date(audit.confirmedAt).toLocaleString('es-PE')}
                            </span>
                          )}
                        </span>
                      </label>
                    </div>
                  )
                })}
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="space-y-3">
                <p className="text-[11px] text-amber-700">Publica únicamente reseñas reales. Los elementos de ejemplo se descartan automáticamente al publicar.</p>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, reviews: [...draft.reviews, { id: `rev-${Date.now()}`, authorName: '', rating: 5, comment: '', source: 'Google', isExample: false }] })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Agregar reseña
                </button>
                {draft.reviews.map((r) => (
                  <div key={r.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <div className="flex justify-between">
                      <span className="text-[11px] font-semibold text-slate-500">{r.isExample ? 'EJEMPLO (no se publicará)' : 'Reseña real'}</span>
                      <button type="button" className="text-rose-500" onClick={() => setDraft({ ...draft, reviews: draft.reviews.filter((x) => x.id !== r.id) })}><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Nombre del paciente" value={r.authorName} onChange={(e) => setDraft({ ...draft, reviews: draft.reviews.map((x) => x.id === r.id ? { ...x, authorName: e.target.value, isExample: false } : x) })} />
                      <select className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs" value={r.rating} onChange={(e) => setDraft({ ...draft, reviews: draft.reviews.map((x) => x.id === r.id ? { ...x, rating: Number(e.target.value), isExample: false } : x) })}>
                        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
                      </select>
                    </div>
                    <textarea rows={2} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Comentario" value={r.comment} onChange={(e) => setDraft({ ...draft, reviews: draft.reviews.map((x) => x.id === r.id ? { ...x, comment: e.target.value, isExample: false } : x) })} />
                    <input className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Fuente (ej. Google)" value={r.source} onChange={(e) => setDraft({ ...draft, reviews: draft.reviews.map((x) => x.id === r.id ? { ...x, source: e.target.value, isExample: false } : x) })} />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'location' && (
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Dirección completa</span>
                  <input className="w-full rounded-xl border border-slate-200 px-3 py-2" value={draft.location.address} onChange={(e) => setDraft({ ...draft, location: { ...draft.location, address: e.target.value, isExample: false } })} />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Ciudad</span>
                  <input className="w-full rounded-xl border border-slate-200 px-3 py-2" value={draft.location.city} onChange={(e) => setDraft({ ...draft, location: { ...draft.location, city: e.target.value, isExample: false } })} />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Enlace de inserción de Google Maps (HTTPS)</span>
                  <input
                    type="url"
                    maxLength={1000}
                    className={`w-full rounded-xl border px-3 py-2 ${validateMapEmbed(draft.location.mapEmbedUrl) ? 'border-rose-400' : 'border-slate-200'}`}
                    placeholder="https://www.google.com/maps/embed?pb=..."
                    value={draft.location.mapEmbedUrl}
                    onChange={(e) => setDraft({ ...draft, location: { ...draft.location, mapEmbedUrl: e.target.value } })}
                  />
                  {validateMapEmbed(draft.location.mapEmbedUrl) ? (
                    <span className="block text-[11px] font-medium text-rose-600">{validateMapEmbed(draft.location.mapEmbedUrl)}</span>
                  ) : (
                    <span className="block text-[11px] text-slate-400">En Google Maps → Compartir → Incorporar un mapa → copia solo el valor de <code>src="..."</code>.</span>
                  )}
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Enlace directo a Google Maps</span>
                  <input
                    type="url"
                    maxLength={600}
                    className={`w-full rounded-xl border px-3 py-2 ${validateGoogleMapsLink(draft.location.googleMapsUrl) ? 'border-rose-400' : 'border-slate-200'}`}
                    placeholder="https://maps.app.goo.gl/..."
                    value={draft.location.googleMapsUrl}
                    onChange={(e) => setDraft({ ...draft, location: { ...draft.location, googleMapsUrl: e.target.value } })}
                  />
                  {validateGoogleMapsLink(draft.location.googleMapsUrl) && (
                    <span className="block text-[11px] font-medium text-rose-600">{validateGoogleMapsLink(draft.location.googleMapsUrl)}</span>
                  )}
                </label>
              </div>
            )}

            {activeTab === 'hours' && (
              <div className="space-y-3 text-xs">
                <label className="flex items-center gap-2 rounded-xl bg-amber-50 p-2.5 text-amber-900">
                  <input
                    type="checkbox"
                    checked={!draft.hoursIsExample}
                    onChange={(e) => setDraft({ ...draft, hoursIsExample: !e.target.checked })}
                  />
                  <span>Confirmo que estos horarios son los reales de mi clínica</span>
                </label>
                {draft.hours.map((h, idx) => {
                  const invalidRange = !h.closed && h.open && h.close && h.open >= h.close
                  return (
                    <div key={h.day} className="space-y-1">
                      <div className="grid grid-cols-12 items-center gap-2">
                        <span className="col-span-3 font-medium">{h.day}</span>
                        <input type="time" disabled={h.closed} className={`col-span-3 rounded-lg border px-2 py-1 disabled:opacity-40 ${invalidRange ? 'border-rose-400' : 'border-slate-200'}`} value={h.open} onChange={(e) => setDraft({ ...draft, hoursIsExample: false, hours: draft.hours.map((x, i) => i === idx ? { ...x, open: e.target.value } : x) })} />
                        <input type="time" disabled={h.closed} className={`col-span-3 rounded-lg border px-2 py-1 disabled:opacity-40 ${invalidRange ? 'border-rose-400' : 'border-slate-200'}`} value={h.close} onChange={(e) => setDraft({ ...draft, hoursIsExample: false, hours: draft.hours.map((x, i) => i === idx ? { ...x, close: e.target.value } : x) })} />
                        <label className="col-span-3 flex items-center gap-1 text-[11px]">
                          <input type="checkbox" checked={h.closed} onChange={(e) => setDraft({ ...draft, hoursIsExample: false, hours: draft.hours.map((x, i) => i === idx ? { ...x, closed: e.target.checked } : x) })} />
                          Cerrado
                        </label>
                      </div>
                      {invalidRange && (
                        <p className="text-[11px] font-medium text-rose-600">
                          La hora de cierre debe ser posterior a la de apertura.
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {activeTab === 'contact' && (
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">WhatsApp (solo números con código de país)</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={15}
                    className={`w-full rounded-xl border px-3 py-2 ${validateWhatsApp(draft.contact.whatsappNumber) ? 'border-rose-400' : 'border-slate-200'}`}
                    placeholder="51987654321"
                    value={draft.contact.whatsappNumber}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        contact: {
                          ...draft.contact,
                          whatsappNumber: filterDigitsOnly(e.target.value, 15),
                          isExample: false,
                        },
                      })
                    }
                  />
                  {validateWhatsApp(draft.contact.whatsappNumber) ? (
                    <span className="block text-[11px] font-medium text-rose-600">{validateWhatsApp(draft.contact.whatsappNumber)}</span>
                  ) : (
                    <span className="block text-[11px] text-slate-400">Solo dígitos, sin signos ni espacios (8 a 15 dígitos).</span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Mensaje predefinido de WhatsApp</span>
                  <textarea
                    rows={2}
                    maxLength={240}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                    value={draft.contact.whatsappMessage}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, whatsappMessage: e.target.value, isExample: false } })}
                  />
                  <span className="block text-right text-[10px] text-slate-400">{draft.contact.whatsappMessage.length}/240</span>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Teléfono</span>
                  <input
                    type="tel"
                    inputMode="tel"
                    maxLength={25}
                    placeholder="+51 987 654 321"
                    className={`w-full rounded-xl border px-3 py-2 ${validatePhone(draft.contact.phone) ? 'border-rose-400' : 'border-slate-200'}`}
                    value={draft.contact.phone}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        contact: {
                          ...draft.contact,
                          phone: filterPhoneChars(e.target.value, 25),
                          isExample: false,
                        },
                      })
                    }
                  />
                  {validatePhone(draft.contact.phone) && (
                    <span className="block text-[11px] font-medium text-rose-600">{validatePhone(draft.contact.phone)}</span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Correo electrónico</span>
                  <input
                    type="email"
                    maxLength={180}
                    placeholder="contacto@tuclinica.pe"
                    className={`w-full rounded-xl border px-3 py-2 ${validateEmail(draft.contact.email) ? 'border-rose-400' : 'border-slate-200'}`}
                    value={draft.contact.email}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, email: e.target.value.trim(), isExample: false } })}
                  />
                  {validateEmail(draft.contact.email) && (
                    <span className="block text-[11px] font-medium text-rose-600">{validateEmail(draft.contact.email)}</span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Instagram (https://)</span>
                  <input
                    type="url"
                    maxLength={600}
                    placeholder="https://instagram.com/tuclinica"
                    className={`w-full rounded-xl border px-3 py-2 ${validateHttpsUrl(draft.contact.instagramUrl, 'Instagram', 'instagram.com') ? 'border-rose-400' : 'border-slate-200'}`}
                    value={draft.contact.instagramUrl}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, instagramUrl: e.target.value } })}
                  />
                  {validateHttpsUrl(draft.contact.instagramUrl, 'Instagram', 'instagram.com') && (
                    <span className="block text-[11px] font-medium text-rose-600">{validateHttpsUrl(draft.contact.instagramUrl, 'Instagram', 'instagram.com')}</span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Facebook (https://)</span>
                  <input
                    type="url"
                    maxLength={600}
                    placeholder="https://facebook.com/tuclinica"
                    className={`w-full rounded-xl border px-3 py-2 ${validateHttpsUrl(draft.contact.facebookUrl, 'Facebook', 'facebook.com') ? 'border-rose-400' : 'border-slate-200'}`}
                    value={draft.contact.facebookUrl}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, facebookUrl: e.target.value } })}
                  />
                  {validateHttpsUrl(draft.contact.facebookUrl, 'Facebook', 'facebook.com') && (
                    <span className="block text-[11px] font-medium text-rose-600">{validateHttpsUrl(draft.contact.facebookUrl, 'Facebook', 'facebook.com')}</span>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">TikTok (https://)</span>
                  <input
                    type="url"
                    maxLength={600}
                    placeholder="https://tiktok.com/@tuclinica"
                    className={`w-full rounded-xl border px-3 py-2 ${validateHttpsUrl(draft.contact.tiktokUrl, 'TikTok', 'tiktok.com') ? 'border-rose-400' : 'border-slate-200'}`}
                    value={draft.contact.tiktokUrl}
                    onChange={(e) => setDraft({ ...draft, contact: { ...draft.contact, tiktokUrl: e.target.value } })}
                  />
                  {validateHttpsUrl(draft.contact.tiktokUrl, 'TikTok', 'tiktok.com') && (
                    <span className="block text-[11px] font-medium text-rose-600">{validateHttpsUrl(draft.contact.tiktokUrl, 'TikTok', 'tiktok.com')}</span>
                  )}
                </label>
              </div>
            )}

            {activeTab === 'faq' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, faq: [...draft.faq, { id: `faq-${Date.now()}`, question: '', answer: '', isExample: false }] })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" /> Agregar pregunta
                </button>
                {draft.faq.map((f) => (
                  <div key={f.id} className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <div className="flex justify-between">
                      <span className="text-[11px] font-semibold text-slate-500">{f.isExample ? 'EJEMPLO (no se publicará)' : 'Pregunta'}</span>
                      <button type="button" className="text-rose-500" onClick={() => setDraft({ ...draft, faq: draft.faq.filter((x) => x.id !== f.id) })}><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                    <input className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Pregunta" value={f.question} onChange={(e) => setDraft({ ...draft, faq: draft.faq.map((x) => x.id === f.id ? { ...x, question: e.target.value, isExample: false } : x) })} />
                    <textarea rows={2} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs" placeholder="Respuesta" value={f.answer} onChange={(e) => setDraft({ ...draft, faq: draft.faq.map((x) => x.id === f.id ? { ...x, answer: e.target.value, isExample: false } : x) })} />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'seo' && (
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Título para Google y WhatsApp</span>
                  <input maxLength={120} className="w-full rounded-xl border border-slate-200 px-3 py-2" value={draft.seo.title} onChange={(e) => setDraft({ ...draft, seo: { ...draft.seo, title: e.target.value } })} />
                  <span className="block text-right text-[10px] text-slate-400">{draft.seo.title.length}/120</span>
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Descripción corta (máx. 160-220 caracteres)</span>
                  <textarea maxLength={220} rows={3} className="w-full rounded-xl border border-slate-200 px-3 py-2" value={draft.seo.description} onChange={(e) => setDraft({ ...draft, seo: { ...draft.seo, description: e.target.value } })} />
                  <span className="block text-right text-[10px] text-slate-400">{draft.seo.description.length}/220</span>
                </label>
                <LandingImageUploader
                  label="Imagen al compartir (Open Graph)"
                  hint="Recomendado 1200x630 px."
                  assetId={draft.seo.ogImageAssetId}
                  previewUrl={resolvePreviewImage(draft.seo.ogImageAssetId)}
                  onUploaded={(id) => setDraft({ ...draft, seo: { ...draft.seo, ogImageAssetId: id } })}
                  onRemoved={() => setDraft({ ...draft, seo: { ...draft.seo, ogImageAssetId: '' } })}
                />
              </div>
            )}
          </div>
        </div>

        {/* Columna derecha: Vista previa en vivo */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-slate-100 p-3 shadow-sm xl:col-span-7">
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-600">
              Vista previa en vivo · {activeTemplate.name}
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setPreviewMode('desktop')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  previewMode === 'desktop' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" /> Escritorio
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('mobile')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  previewMode === 'mobile' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" /> Móvil
              </button>
            </div>
          </div>

          <div className="flex flex-1 justify-center overflow-auto rounded-xl border border-slate-200 bg-white">
            <div
              className={`max-h-[72vh] overflow-y-auto transition-all duration-300 ${
                previewMode === 'mobile' ? 'my-3 w-[375px] rounded-[2rem] border-8 border-slate-800 shadow-2xl' : 'w-full'
              }`}
            >
              <PreviewComponent
                content={draft}
                resolveImageUrl={resolvePreviewImage}
                isPreview={true}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
