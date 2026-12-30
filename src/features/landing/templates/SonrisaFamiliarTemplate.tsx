import { Heart, Images, MessageCircle, Phone, Sparkles } from 'lucide-react'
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

export function SonrisaFamiliarTemplate({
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
          <section
            key="hero"
            id="inicio"
            className="mx-auto max-w-5xl px-5 py-12 text-center md:py-16"
          >
            <div
              className="rounded-[2.5rem] px-6 py-12 shadow-sm ring-1 ring-black/5 md:px-12 md:py-16"
              style={{
                background: `radial-gradient(circle at top center, ${content.palette.accent}30, #ffffff 70%)`,
              }}
            >
              <div className="mx-auto max-w-3xl space-y-5">
                <ExampleTag show={isPreview && content.hero.isExample} />
                <div className="flex justify-center">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold shadow-sm"
                    style={{ backgroundColor: `${content.palette.accent}38`, color: 'var(--lp-primary)' }}
                  >
                    <Heart className="h-3.5 w-3.5" />
                    Atención cercana para toda la familia
                  </span>
                </div>
                <h1
                  className="text-3xl font-semibold leading-tight md:text-5xl"
                  style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
                >
                  {content.hero.valueProposition || content.hero.clinicName}
                </h1>
                {content.hero.subtitle && (
                  <p className="mx-auto max-w-2xl text-base leading-relaxed opacity-80 md:text-lg">
                    {content.hero.subtitle}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {waHref ? (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full px-8 py-4 text-sm font-semibold text-white shadow-lg transition hover:scale-105"
                      style={{ backgroundColor: 'var(--lp-secondary)' }}
                    >
                      <MessageCircle className="h-4 w-4" />
                      {content.hero.ctaLabel || 'Conversemos por WhatsApp'}
                    </a>
                  ) : (
                    <span
                      className="inline-flex items-center gap-2 rounded-full px-8 py-4 text-sm font-semibold text-white opacity-70"
                      style={{ backgroundColor: 'var(--lp-secondary)' }}
                    >
                      {content.hero.ctaLabel || 'Conversemos por WhatsApp'}
                    </span>
                  )}
                  {content.contact.phone && (
                    <a
                      href={`tel:${content.contact.phone.replace(/[^0-9+]/g, '')}`}
                      className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-4 text-sm font-semibold shadow-sm ring-1 ring-black/10 transition hover:bg-slate-50"
                    >
                      <Phone className="h-4 w-4" style={{ color: 'var(--lp-secondary)' }} />
                      {content.contact.phone}
                    </a>
                  )}
                </div>
              </div>

              {content.hero.slides.length > 0 && (
                <div className="mt-10">
                  <LandingCarousel
                    variant="cards"
                    ariaLabel="Galería familiar de portada"
                    items={content.hero.slides}
                    renderItem={(slide) => {
                      const url = resolveImageUrl(slide.imageAssetId)
                      return (
                        <div className="relative h-64 rounded-[2rem] bg-white p-2.5 md:h-[400px]">
                          {url ? (
                            <img
                              src={url}
                              alt={slide.alt || content.hero.clinicName}
                              className="h-full w-full rounded-[1.5rem] object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center rounded-[1.5rem] bg-slate-100 text-sm opacity-60">
                              Imagen pendiente
                            </div>
                          )}
                          {slide.caption && (
                            <div className="absolute bottom-6 left-6 rounded-full bg-white/95 px-4 py-1.5 text-xs font-semibold shadow-md">
                              {slide.caption}
                            </div>
                          )}
                        </div>
                      )
                    }}
                  />
                </div>
              )}
            </div>
          </section>
        )

      case 'gallery':
        if (galleryItems.length === 0 && !isPreview) return null
        return (
          <section key="gallery" id="galeria" className="mx-auto max-w-5xl px-5 py-12">
            <div className="mb-8 text-center">
              <span
                className="inline-block rounded-full px-3.5 py-1 text-xs font-semibold"
                style={{ backgroundColor: `${content.palette.accent}35`, color: 'var(--lp-primary)' }}
              >
                Espacios cálidos y modernos
              </span>
              <h2
                className="mt-2 text-2xl font-semibold md:text-4xl"
                style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
              >
                Conoce nuestra clínica
              </h2>
            </div>
            <LandingCarousel
              variant="cards"
              ariaLabel="Carrusel de imágenes familiar"
              items={galleryItems}
              emptyState={
                <div className="flex h-60 flex-col items-center justify-center rounded-[2rem] border border-dashed border-black/15 bg-white/70 p-8 text-center">
                  <Images className="mb-2 h-7 w-7 opacity-40" />
                  <p className="text-sm font-semibold opacity-75">Aún no hay fotos en tu carrusel</p>
                  <p className="mt-1 text-xs opacity-60">
                    Sube fotos desde la pestaña «Carrusel» para acercar tu consultorio a las familias.
                  </p>
                </div>
              }
              renderItem={(item) => {
                const url = resolveImageUrl(item.imageAssetId)
                return (
                  <div className="relative h-72 bg-white p-2.5 md:h-[420px]">
                    {url ? (
                      <img
                        src={url}
                        alt={item.title || 'Espacio clínico'}
                        className="h-full w-full rounded-[1.5rem] object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center rounded-[1.5rem] bg-slate-100 text-sm opacity-60">
                        Sube una foto para esta tarjeta
                      </div>
                    )}
                    {(item.title || item.caption) && (
                      <div className="absolute bottom-6 left-6 right-6 rounded-2xl bg-white/95 p-4 shadow-lg backdrop-blur">
                        {item.title && (
                          <p className="font-semibold" style={{ color: 'var(--lp-primary)' }}>
                            {item.title}
                          </p>
                        )}
                        {item.caption && <p className="mt-0.5 text-xs opacity-75">{item.caption}</p>}
                      </div>
                    )}
                  </div>
                )
              }}
            />
          </section>
        )

      case 'team':
        if (content.team.length === 0) return null
        return (
          <section key="team" id="equipo" className="mx-auto max-w-6xl px-5 py-14">
            <div className="mb-9 text-center">
              <h2
                className="text-2xl font-semibold md:text-4xl"
                style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
              >
                Conoce a quienes cuidan tu sonrisa
              </h2>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {content.team.map((m) => {
                const img = resolveImageUrl(m.imageAssetId)
                return (
                  <article
                    key={m.id}
                    className="rounded-[2rem] bg-white p-7 text-center shadow-sm ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-md"
                  >
                    {img ? (
                      <img
                        src={img}
                        alt={m.name}
                        className="mx-auto h-28 w-28 rounded-full object-cover shadow-md ring-4 ring-white"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        className="mx-auto flex h-28 w-28 items-center justify-center rounded-full text-2xl font-semibold text-white shadow-md"
                        style={{ backgroundColor: 'var(--lp-secondary)' }}
                      >
                        {m.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <h3 className="mt-4 text-lg font-semibold">{m.name}</h3>
                    <p className="text-xs font-semibold" style={{ color: 'var(--lp-secondary)' }}>
                      {m.role}
                    </p>
                    {m.credentials && <p className="mt-0.5 text-[11px] opacity-60">{m.credentials}</p>}
                    {m.bio && <p className="mt-3 text-sm leading-relaxed opacity-75">{m.bio}</p>}
                    <div className="mt-2">
                      <ExampleTag show={isPreview && m.isExample} />
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )

      case 'reviews':
        if (content.reviews.length === 0) return null
        return (
          <section key="reviews" id="resenas" className="mx-auto max-w-4xl px-5 py-14">
            <h2
              className="mb-8 text-center text-2xl font-semibold md:text-4xl"
              style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
            >
              Historias de familias que nos recomiendan
            </h2>
            <LandingCarousel
              variant="cards"
              ariaLabel="Reseñas familiares"
              items={content.reviews}
              renderItem={(r) => (
                <div className="bg-white p-8 md:p-10">
                  <RatingStars rating={r.rating} />
                  <p className="mt-4 text-lg leading-relaxed opacity-90">“{r.comment}”</p>
                  <div className="mt-6 flex items-center justify-between border-t border-black/5 pt-4">
                    <div>
                      <p className="font-semibold">{r.authorName}</p>
                      {r.source && <p className="text-xs opacity-60">{r.source}</p>}
                    </div>
                    <ExampleTag show={isPreview && r.isExample} />
                  </div>
                </div>
              )}
            />
          </section>
        )

      case 'services':
        if (content.services.length === 0) return null
        return (
          <section key="services" id="servicios" className="mx-auto max-w-6xl px-5 py-14">
            <h2
              className="mb-9 text-center text-2xl font-semibold md:text-4xl"
              style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
            >
              Tratamientos pensados para ti
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {content.services.map((s) => {
                const img = resolveImageUrl(s.imageAssetId)
                return (
                  <article
                    key={s.id}
                    className="rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-md"
                  >
                    {img && (
                      <img
                        src={img}
                        alt={s.title}
                        className="mb-4 h-44 w-full rounded-2xl object-cover"
                        loading="lazy"
                      />
                    )}
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 shrink-0" style={{ color: 'var(--lp-secondary)' }} />
                      <h3 className="text-lg font-semibold">{s.title}</h3>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed opacity-75">{s.description}</p>
                    <div className="mt-4 flex items-center justify-between text-xs font-medium opacity-80">
                      <span>{s.duration}</span>
                      <span
                        className="rounded-full px-3.5 py-1 font-semibold"
                        style={{ backgroundColor: `${content.palette.accent}35`, color: 'var(--lp-primary)' }}
                      >
                        {s.priceLabel || 'Consultar'}
                      </span>
                    </div>
                    <div className="mt-2">
                      <ExampleTag show={isPreview && s.isExample} />
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )

      case 'cases':
        if (visibleCases.length === 0) return null
        return (
          <section key="cases" id="casos" className="mx-auto max-w-5xl px-5 py-14">
            <h2
              className="mb-7 text-center text-2xl font-semibold md:text-4xl"
              style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
            >
              Sonrisas transformadas
            </h2>
            <LandingCarousel
              variant="cards"
              ariaLabel="Casos antes y después"
              items={visibleCases}
              renderItem={(cs) => {
                const before = resolveImageUrl(cs.beforeAssetId)
                const after = resolveImageUrl(cs.afterAssetId)
                return (
                  <div className="bg-white p-6 md:p-8">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="relative">
                        {before ? (
                          <img src={before} alt={`Antes: ${cs.title}`} className="h-56 w-full rounded-2xl object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-56 items-center justify-center rounded-2xl bg-slate-100 text-xs opacity-60">Sin foto</div>
                        )}
                        <span className="absolute left-3 top-3 rounded-full bg-black/65 px-3 py-0.5 text-[10px] font-semibold text-white">Antes</span>
                      </div>
                      <div className="relative">
                        {after ? (
                          <img src={after} alt={`Después: ${cs.title}`} className="h-56 w-full rounded-2xl object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-56 items-center justify-center rounded-2xl bg-slate-100 text-xs opacity-60">Sin foto</div>
                        )}
                        <span className="absolute left-3 top-3 rounded-full px-3 py-0.5 text-[10px] font-semibold text-white" style={{ backgroundColor: 'var(--lp-secondary)' }}>Después</span>
                      </div>
                    </div>
                    <div className="mt-5 space-y-1.5">
                      {isPreview && <ConsentStatusBadge confirmed={cs.patientConsentConfirmed} />}
                      <h3 className="text-xl font-semibold">{cs.title}</h3>
                      <p className="text-sm opacity-75">{cs.description}</p>
                    </div>
                  </div>
                )
              }}
            />
          </section>
        )

      case 'trust':
        if (content.certifications.length === 0) return null
        return (
          <section key="trust" className="mx-auto max-w-5xl px-5 py-8">
            <div className="flex flex-wrap justify-center gap-3">
              {content.certifications.map((c) => (
                <div
                  key={c.id}
                  className="rounded-full bg-white px-5 py-2.5 text-xs font-semibold shadow-sm ring-1 ring-black/5"
                >
                  {c.title}
                  {c.issuer ? ` · ${c.issuer}` : ''}
                  {isPreview && c.isExample && ' (Ejemplo)'}
                </div>
              ))}
            </div>
          </section>
        )

      case 'location':
        return (
          <section key="location" id="ubicacion" className="mx-auto max-w-5xl px-5 py-14">
            <h2
              className="mb-7 text-center text-2xl font-semibold md:text-4xl"
              style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
            >
              Encuéntranos
            </h2>
            <div className="rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-black/5">
              <MapAndLocationBlock content={content} roundedClass="rounded-2xl" />
            </div>
          </section>
        )

      case 'hours':
        return (
          <section key="hours" className="mx-auto max-w-3xl px-5 py-10">
            <div className="rounded-[2rem] bg-white p-7 shadow-sm ring-1 ring-black/5">
              <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
                <h2 className="text-xl font-semibold" style={{ color: 'var(--lp-primary)' }}>
                  Horarios de atención
                </h2>
                <ExampleTag show={isPreview && content.hoursIsExample} />
              </div>
              <HoursList content={content} />
            </div>
          </section>
        )

      case 'faq':
        if (content.faq.length === 0) return null
        return (
          <section key="faq" id="faq" className="mx-auto max-w-3xl px-5 py-14">
            <h2
              className="mb-7 text-center text-2xl font-semibold md:text-4xl"
              style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
            >
              Preguntas frecuentes
            </h2>
            <div className="rounded-[2rem] bg-white px-6 py-2 shadow-sm ring-1 ring-black/5">
              <FaqAccordion content={content} />
            </div>
          </section>
        )

      default:
        return null
    }
  }

  return (
    <div style={cssVarsForPalette(content)} className="min-h-screen font-sans">
      <div className="sticky top-3 z-30 mx-auto max-w-5xl px-4">
        <header className="flex items-center justify-between gap-4 rounded-full bg-white/95 px-5 py-2.5 shadow-lg ring-1 ring-black/5 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            {logoUrl && (
              <img src={logoUrl} alt={content.hero.clinicName} className="h-8 w-auto rounded-full object-contain" />
            )}
            <span className="text-sm font-bold" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}>
              {content.hero.clinicName}
            </span>
          </div>
          <nav className="hidden items-center gap-5 text-xs font-semibold opacity-75 md:flex">
            {isVisible('gallery') && (galleryItems.length > 0 || isPreview) && <a href="#galeria">Galería</a>}
            {isVisible('team') && <a href="#equipo">Equipo</a>}
            {isVisible('reviews') && <a href="#resenas">Reseñas</a>}
            {isVisible('services') && <a href="#servicios">Servicios</a>}
            {isVisible('location') && <a href="#ubicacion">Mapa</a>}
          </nav>
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-sm"
              style={{ backgroundColor: 'var(--lp-secondary)' }}
            >
              Cita
            </a>
          )}
        </header>
      </div>

      <main>{sections.map((s) => renderSection(s))}</main>

      <footer className="mt-12 rounded-t-[2.5rem] bg-white py-10 shadow-inner">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-5 text-center">
          <p className="text-base font-semibold" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}>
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
