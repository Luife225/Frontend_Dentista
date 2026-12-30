import { Images, MessageCircle, Phone } from 'lucide-react'
import type { LandingSectionId, LandingTemplateProps } from '../../../types/landing'
import { buildWhatsAppHref } from '../defaults'
import { LandingCarousel } from '../components/LandingCarousel'
import { FloatingWhatsAppButton } from '../components/FloatingWhatsAppButton'
import {
  ConsentStatusBadge,
  ContactFooterLinks,
  cssVarsForPalette,
  ExampleTag,
  FaqAccordion,
  HoursList,
  MapAndLocationBlock,
  RatingStars,
  visibleSectionsInOrder,
} from './LandingSectionParts'

export function EsteticaPremiumTemplate({
  content,
  resolveImageUrl,
  isPreview = false,
}: LandingTemplateProps) {
  const logoUrl = resolveImageUrl(content.hero.logoAssetId)
  const waHref = buildWhatsAppHref(content.contact.whatsappNumber, content.contact.whatsappMessage)
  const sections = visibleSectionsInOrder(content)
  const isVisible = (id: LandingSectionId) => sections.includes(id)
  const visibleCases = isPreview
    ? content.cases
    : content.cases.filter((c) => c.patientConsentConfirmed)
  const galleryItems = content.gallery ?? []

  const renderSection = (id: LandingSectionId) => {
    switch (id) {
      case 'hero':
        return (
          <section key="hero" id="inicio" className="relative min-h-[76vh] overflow-hidden bg-stone-950 text-white">
            <header className="absolute inset-x-0 top-0 z-30 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
              <div className="flex items-center gap-3">
                {logoUrl && <img src={logoUrl} alt={content.hero.clinicName} className="h-8 w-auto object-contain" />}
                <span
                  className="text-lg uppercase tracking-[0.22em]"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  {content.hero.clinicName}
                </span>
              </div>
              <nav className="hidden items-center gap-7 text-[11px] uppercase tracking-[0.22em] text-white/85 md:flex">
                {isVisible('cases') && <a href="#casos" className="hover:text-white">Resultados</a>}
                {isVisible('gallery') && (galleryItems.length > 0 || isPreview) && (
                  <a href="#galeria" className="hover:text-white">Galería</a>
                )}
                {isVisible('services') && <a href="#servicios" className="hover:text-white">Tratamientos</a>}
                {isVisible('location') && <a href="#ubicacion" className="hover:text-white">Estudio</a>}
              </nav>
            </header>

            {content.hero.slides.length > 0 ? (
              <div className="relative min-h-[76vh]">
                <LandingCarousel
                  variant="editorial"
                  overlayControls
                  ariaLabel="Portada editorial"
                  items={content.hero.slides}
                  renderItem={(slide) => {
                    const url = resolveImageUrl(slide.imageAssetId)
                    return (
                      <div className="relative min-h-[76vh] w-full bg-stone-900">
                        {url && (
                          <img
                            src={url}
                            alt={slide.alt || content.hero.clinicName}
                            className="absolute inset-0 h-full w-full object-cover opacity-60"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/45" />
                      </div>
                    )
                  }}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 mx-auto max-w-6xl px-6 pb-16 pt-28">
                  <div className="pointer-events-auto max-w-3xl">
                    <ExampleTag show={isPreview && content.hero.isExample} />
                    <h1
                      className="mt-3 text-4xl font-medium leading-[1.06] md:text-6xl"
                      style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                    >
                      {content.hero.valueProposition || content.hero.clinicName}
                    </h1>
                    {content.hero.subtitle && (
                      <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/85 md:text-base">
                        {content.hero.subtitle}
                      </p>
                    )}
                    <div className="mt-8 flex flex-wrap items-center gap-4">
                      {waHref && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 border border-white/75 bg-white/10 px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-white backdrop-blur transition hover:bg-white hover:text-stone-900"
                        >
                          <MessageCircle className="h-4 w-4" />
                          {content.hero.ctaLabel || 'Solicitar valoración'}
                        </a>
                      )}
                      {content.contact.phone && (
                        <a
                          href={`tel:${content.contact.phone.replace(/[^0-9+]/g, '')}`}
                          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-white/80 hover:text-white"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {content.contact.phone}
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div
                className="flex min-h-[76vh] items-end"
                style={{
                  background: `linear-gradient(135deg, #1c1917 0%, ${content.palette.primary} 100%)`,
                }}
              >
                <div className="mx-auto w-full max-w-6xl px-6 pb-16 pt-32">
                  <ExampleTag show={isPreview && content.hero.isExample} />
                  <h1
                    className="mt-3 max-w-3xl text-4xl font-medium leading-[1.06] md:text-6xl"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    {content.hero.valueProposition || content.hero.clinicName}
                  </h1>
                  {content.hero.subtitle && (
                    <p className="mt-5 max-w-xl text-sm leading-relaxed text-white/85 md:text-base">
                      {content.hero.subtitle}
                    </p>
                  )}
                  <div className="mt-8">
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 border border-white/75 px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-white hover:text-stone-900"
                      >
                        <MessageCircle className="h-4 w-4" />
                        {content.hero.ctaLabel || 'Solicitar valoración'}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        )

      case 'gallery':
        if (galleryItems.length === 0 && !isPreview) return null
        return (
          <section key="gallery" id="galeria" className="mx-auto max-w-6xl px-6 py-20">
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.28em]"
              style={{ color: 'var(--lp-accent)' }}
            >
              Atmósfera & Tecnología
            </p>
            <h2
              className="mt-2 mb-10 text-3xl font-medium md:text-5xl"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: 'var(--lp-primary)' }}
            >
              Galería del estudio
            </h2>
            <LandingCarousel
              variant="editorial"
              ariaLabel="Galería editorial del estudio"
              items={galleryItems}
              emptyState={
                <div className="flex h-64 flex-col items-center justify-center border border-dashed border-black/20 p-8 text-center">
                  <Images className="mb-2 h-6 w-6 opacity-40" />
                  <p className="text-sm font-medium opacity-75">Galería sin fotografías aún</p>
                  <p className="mt-1 text-xs opacity-60">
                    Agrega fotos en la pestaña «Carrusel» para presentar tu estudio en formato panorámico.
                  </p>
                </div>
              }
              renderItem={(item) => {
                const url = resolveImageUrl(item.imageAssetId)
                return (
                  <div className="grid gap-6 py-8 md:grid-cols-12 md:items-center">
                    <div className="md:col-span-8">
                      {url ? (
                        <img
                          src={url}
                          alt={item.title || 'Galería'}
                          className="h-72 w-full object-cover md:h-[460px]"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-72 items-center justify-center bg-black/5 text-xs opacity-60 md:h-[460px]">
                          Sube una fotografía panorámica
                        </div>
                      )}
                    </div>
                    <div className="space-y-3 md:col-span-4 md:pl-4">
                      <div className="h-[1px] w-10" style={{ backgroundColor: 'var(--lp-accent)' }} />
                      {item.title && (
                        <h3
                          className="text-3xl font-medium"
                          style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                        >
                          {item.title}
                        </h3>
                      )}
                      {item.caption && (
                        <p className="text-sm leading-relaxed opacity-75">{item.caption}</p>
                      )}
                    </div>
                  </div>
                )
              }}
            />
          </section>
        )

      case 'cases':
        if (visibleCases.length === 0) return null
        return (
          <section key="cases" id="casos" className="mx-auto max-w-6xl px-6 py-20">
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.28em]"
              style={{ color: 'var(--lp-accent)' }}
            >
              Portafolio Clínico
            </p>
            <h2
              className="mt-2 mb-10 text-3xl font-medium md:text-5xl"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: 'var(--lp-primary)' }}
            >
              Casos antes y después
            </h2>
            <LandingCarousel
              variant="editorial"
              ariaLabel="Casos estéticos"
              items={visibleCases}
              renderItem={(cs) => {
                const before = resolveImageUrl(cs.beforeAssetId)
                const after = resolveImageUrl(cs.afterAssetId)
                return (
                  <div className="grid gap-8 py-8 md:grid-cols-12">
                    <div className="grid grid-cols-2 gap-4 md:col-span-8">
                      <div className="relative bg-black/5">
                        {before ? (
                          <img src={before} alt={`Antes: ${cs.title}`} className="h-72 w-full object-cover md:h-96" loading="lazy" />
                        ) : (
                          <div className="flex h-72 items-center justify-center text-xs opacity-60">Sin imagen</div>
                        )}
                        <span className="absolute bottom-3 left-3 bg-black/75 px-3 py-1 text-[10px] uppercase tracking-widest text-white">Antes</span>
                      </div>
                      <div className="relative bg-black/5">
                        {after ? (
                          <img src={after} alt={`Después: ${cs.title}`} className="h-72 w-full object-cover md:h-96" loading="lazy" />
                        ) : (
                          <div className="flex h-72 items-center justify-center text-xs opacity-60">Sin imagen</div>
                        )}
                        <span className="absolute bottom-3 left-3 px-3 py-1 text-[10px] uppercase tracking-widest text-white" style={{ backgroundColor: 'var(--lp-primary)' }}>Después</span>
                      </div>
                    </div>
                    <div className="flex flex-col justify-center gap-3 md:col-span-4">
                      {isPreview && <ConsentStatusBadge confirmed={cs.patientConsentConfirmed} />}
                      <p className="text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--lp-secondary)' }}>
                        {cs.treatment}
                      </p>
                      <h3
                        className="text-3xl font-medium"
                        style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                      >
                        {cs.title}
                      </h3>
                      <p className="text-sm leading-relaxed opacity-75">{cs.description}</p>
                    </div>
                  </div>
                )
              }}
            />
          </section>
        )

      case 'services':
        if (content.services.length === 0) return null
        return (
          <section key="services" id="servicios" className="mx-auto max-w-6xl px-6 py-16">
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.28em]"
              style={{ color: 'var(--lp-accent)' }}
            >
              Menú de Especialidad
            </p>
            <h2
              className="mt-2 mb-10 text-3xl font-medium md:text-5xl"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: 'var(--lp-primary)' }}
            >
              Tratamientos seleccionados
            </h2>
            <div className="divide-y divide-black/15 border-y border-black/15">
              {content.services.map((s, idx) => (
                <div key={s.id} className="grid items-center gap-4 py-7 md:grid-cols-12">
                  <span className="font-mono text-xs tracking-widest opacity-45 md:col-span-1">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="md:col-span-4">
                    <h3
                      className="text-2xl font-medium"
                      style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                    >
                      {s.title}
                    </h3>
                    <ExampleTag show={isPreview && s.isExample} />
                  </div>
                  <p className="text-sm leading-relaxed opacity-75 md:col-span-5">{s.description}</p>
                  <div className="text-right text-xs uppercase tracking-[0.18em] md:col-span-2">
                    {s.priceLabel || 'Consultar'}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )

      case 'team':
        if (content.team.length === 0) return null
        return (
          <section key="team" id="equipo" className="mx-auto max-w-6xl px-6 py-16">
            <h2
              className="mb-10 text-3xl font-medium md:text-5xl"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: 'var(--lp-primary)' }}
            >
              Especialistas
            </h2>
            <div className="grid gap-8 md:grid-cols-3">
              {content.team.map((m) => {
                const img = resolveImageUrl(m.imageAssetId)
                return (
                  <article key={m.id} className="space-y-3">
                    {img ? (
                      <img src={img} alt={m.name} className="h-80 w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-64 items-center justify-center bg-black/5 text-3xl opacity-30" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>
                        {m.name.slice(0, 1)}
                      </div>
                    )}
                    <h3
                      className="text-2xl font-medium"
                      style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                    >
                      {m.name}
                    </h3>
                    <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--lp-secondary)' }}>
                      {m.role}
                    </p>
                    <p className="text-sm leading-relaxed opacity-75">{m.bio}</p>
                    <ExampleTag show={isPreview && m.isExample} />
                  </article>
                )
              })}
            </div>
          </section>
        )

      case 'reviews':
        if (content.reviews.length === 0) return null
        return (
          <section key="reviews" id="resenas" className="mx-auto max-w-4xl px-6 py-16 text-center">
            <LandingCarousel
              variant="editorial"
              ariaLabel="Testimonios editoriales"
              items={content.reviews}
              renderItem={(r) => (
                <div className="px-4 py-10">
                  <div className="flex justify-center">
                    <RatingStars rating={r.rating} />
                  </div>
                  <blockquote
                    className="mt-6 text-2xl italic leading-relaxed md:text-4xl"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    “{r.comment}”
                  </blockquote>
                  <p className="mt-6 text-xs uppercase tracking-[0.22em] opacity-70">
                    {r.authorName} {r.source ? `· ${r.source}` : ''}
                  </p>
                  <div className="mt-2">
                    <ExampleTag show={isPreview && r.isExample} />
                  </div>
                </div>
              )}
            />
          </section>
        )

      case 'trust':
        if (content.certifications.length === 0) return null
        return (
          <section key="trust" className="mx-auto max-w-6xl px-6 py-10">
            <div className="flex flex-wrap gap-6 border-t border-black/15 pt-8 text-xs uppercase tracking-[0.2em] opacity-75">
              {content.certifications.map((c) => (
                <span key={c.id}>
                  {c.title}
                  {c.year ? ` (${c.year})` : ''}
                </span>
              ))}
            </div>
          </section>
        )

      case 'location':
        return (
          <section key="location" id="ubicacion" className="mx-auto max-w-6xl px-6 py-16">
            <h2
              className="mb-8 text-3xl font-medium md:text-4xl"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: 'var(--lp-primary)' }}
            >
              Ubicación
            </h2>
            <MapAndLocationBlock content={content} roundedClass="rounded-none" />
          </section>
        )

      case 'hours':
        return (
          <section key="hours" className="mx-auto max-w-4xl px-6 py-10">
            <h2
              className="mb-4 text-2xl font-medium md:text-3xl"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: 'var(--lp-primary)' }}
            >
              Horarios
            </h2>
            <HoursList content={content} />
          </section>
        )

      case 'faq':
        if (content.faq.length === 0) return null
        return (
          <section key="faq" id="faq" className="mx-auto max-w-4xl px-6 py-16">
            <h2
              className="mb-8 text-3xl font-medium md:text-4xl"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: 'var(--lp-primary)' }}
            >
              Preguntas frecuentes
            </h2>
            <FaqAccordion content={content} />
          </section>
        )

      default:
        return null
    }
  }

  return (
    <div style={cssVarsForPalette(content)} className="min-h-screen font-sans">
      <main>{sections.map((s) => renderSection(s))}</main>

      <footer className="mt-16 border-t border-black/15 py-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 md:flex-row md:items-center md:justify-between">
          <p
            className="text-xl uppercase tracking-[0.22em]"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: 'var(--lp-primary)' }}
          >
            {content.hero.clinicName}
          </p>
          <ContactFooterLinks content={content} />
        </div>
      </footer>

      {isVisible('contact') && (
        <FloatingWhatsAppButton
          phone={content.contact.whatsappNumber}
          message={content.contact.whatsappMessage}
          isPreview={isPreview}
        />
      )}
    </div>
  )
}
