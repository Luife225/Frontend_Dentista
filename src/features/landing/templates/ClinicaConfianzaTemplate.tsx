import {
  Award,
  CheckCircle2,
  Clock,
  Images,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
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

export function ClinicaConfianzaTemplate({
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
            className="relative overflow-hidden"
            style={{
              background: `radial-gradient(circle at 85% 15%, ${content.palette.accent}26, transparent 48%), radial-gradient(circle at 10% 85%, ${content.palette.secondary}14, transparent 42%)`,
            }}
          >
            <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
              <div className="grid items-center gap-12 md:grid-cols-12">
                <div className="space-y-6 md:col-span-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold"
                      style={{
                        backgroundColor: `${content.palette.secondary}1A`,
                        color: 'var(--lp-primary)',
                      }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--lp-secondary)' }} />
                      Atención odontológica profesional
                    </span>
                    <ExampleTag show={isPreview && content.hero.isExample} />
                  </div>

                  <h1
                    className="text-3xl font-bold leading-[1.12] tracking-tight md:text-5xl"
                    style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
                  >
                    {content.hero.valueProposition || content.hero.clinicName}
                  </h1>

                  {content.hero.subtitle && (
                    <p className="max-w-xl text-base leading-relaxed opacity-80 md:text-lg">
                      {content.hero.subtitle}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {waHref ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:opacity-95"
                        style={{ backgroundColor: 'var(--lp-primary)' }}
                      >
                        <MessageCircle className="h-4 w-4" />
                        {content.hero.ctaLabel || 'Agendar cita'}
                      </a>
                    ) : (
                      <span
                        className="inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white opacity-75"
                        style={{ backgroundColor: 'var(--lp-primary)' }}
                      >
                        {content.hero.ctaLabel || 'Agendar cita'}
                      </span>
                    )}
                    {content.contact.phone && (
                      <a
                        href={`tel:${content.contact.phone.replace(/[^0-9+]/g, '')}`}
                        className="inline-flex items-center gap-2 rounded-xl border border-black/15 bg-white px-5 py-3.5 text-sm font-semibold shadow-sm transition hover:bg-slate-50"
                      >
                        <Phone className="h-4 w-4" style={{ color: 'var(--lp-secondary)' }} />
                        {content.contact.phone}
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium opacity-75">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--lp-secondary)' }} />
                      Diagnóstico claro
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--lp-secondary)' }} />
                      Atención puntual
                    </span>
                    {content.location.city && (
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--lp-secondary)' }} />
                        {content.location.city}
                      </span>
                    )}
                  </div>
                </div>

                <div className="md:col-span-6">
                  <LandingCarousel
                    variant="classic"
                    ariaLabel="Galería de portada"
                    items={content.hero.slides}
                    emptyState={
                      <div
                        className="flex h-80 flex-col items-center justify-center rounded-2xl border border-black/10 p-8 text-center shadow-inner md:h-[420px]"
                        style={{
                          background: `linear-gradient(135deg, ${content.palette.primary}18, ${content.palette.accent}35)`,
                        }}
                      >
                        <Sparkles className="mb-3 h-8 w-8" style={{ color: 'var(--lp-secondary)' }} />
                        <p
                          className="text-2xl font-bold"
                          style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
                        >
                          {content.hero.clinicName}
                        </p>
                        <p className="mt-2 max-w-xs text-sm opacity-75">
                          Sube fotos en el carrusel de portada para mostrar tu clínica desde el primer segundo.
                        </p>
                      </div>
                    }
                    renderItem={(slide) => {
                      const url = resolveImageUrl(slide.imageAssetId)
                      return (
                        <div className="relative h-80 w-full bg-slate-100 md:h-[420px]">
                          {url ? (
                            <img
                              src={url}
                              alt={slide.alt || content.hero.clinicName}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-sm opacity-60">
                              Imagen pendiente
                            </div>
                          )}
                          {slide.caption && (
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-5 text-sm font-medium text-white">
                              {slide.caption}
                            </div>
                          )}
                        </div>
                      )
                    }}
                  />
                </div>
              </div>
            </div>
          </section>
        )

      case 'trust':
        if (content.certifications.length === 0) return null
        return (
          <section
            key="trust"
            className="border-y border-black/10 bg-white/80 py-7 backdrop-blur-sm"
          >
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-6 px-5">
              {content.certifications.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center gap-3 rounded-xl border border-black/5 bg-white px-4 py-2.5 shadow-sm"
                >
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${content.palette.secondary}18` }}
                  >
                    <Award className="h-5 w-5" style={{ color: 'var(--lp-secondary)' }} />
                  </div>
                  <div className="text-sm">
                    <span className="font-semibold">{c.title}</span>
                    {c.issuer && <span className="opacity-70"> · {c.issuer}</span>}
                    {c.year && <span className="opacity-60"> ({c.year})</span>}
                    <div className="mt-0.5">
                      <ExampleTag show={isPreview && c.isExample} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )

      case 'services':
        if (content.services.length === 0) return null
        return (
          <section key="services" id="servicios" className="mx-auto max-w-6xl px-5 py-16">
            <div className="max-w-2xl">
              <p
                className="text-xs font-bold uppercase tracking-widest"
                style={{ color: 'var(--lp-secondary)' }}
              >
                Especialidades
              </p>
              <h2
                className="mt-1 text-2xl font-bold md:text-4xl"
                style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
              >
                Servicios odontológicos
              </h2>
            </div>

            <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {content.services.map((s) => {
                const img = resolveImageUrl(s.imageAssetId)
                return (
                  <article
                    key={s.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                  >
                    {img ? (
                      <div className="overflow-hidden">
                        <img
                          src={img}
                          alt={s.title}
                          className="h-48 w-full object-cover transition duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      </div>
                    ) : (
                      <div
                        className="h-2 w-full"
                        style={{
                          background: `linear-gradient(90deg, ${content.palette.primary}, ${content.palette.accent})`,
                        }}
                      />
                    )}
                    <div className="flex flex-1 flex-col gap-2.5 p-6">
                      <ExampleTag show={isPreview && s.isExample} />
                      <h3
                        className="text-lg font-bold"
                        style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
                      >
                        {s.title}
                      </h3>
                      <p className="text-sm leading-relaxed opacity-75">{s.description}</p>
                      <div className="mt-auto flex items-center justify-between border-t border-black/5 pt-4 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1 opacity-70">
                          <Clock className="h-3.5 w-3.5" />
                          {s.duration || 'Evaluación previa'}
                        </span>
                        <span
                          className="rounded-lg px-2.5 py-1"
                          style={{
                            backgroundColor: `${content.palette.secondary}18`,
                            color: 'var(--lp-primary)',
                          }}
                        >
                          {s.priceLabel || 'Consultar'}
                        </span>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )

      case 'gallery':
        if (galleryItems.length === 0 && !isPreview) return null
        return (
          <section key="gallery" id="galeria" className="mx-auto max-w-6xl px-5 py-16">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p
                  className="text-xs font-bold uppercase tracking-widest"
                  style={{ color: 'var(--lp-secondary)' }}
                >
                  Instalaciones y equipamiento
                </p>
                <h2
                  className="mt-1 text-2xl font-bold md:text-4xl"
                  style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
                >
                  Nuestra clínica en imágenes
                </h2>
              </div>
            </div>
            <LandingCarousel
              variant="classic"
              ariaLabel="Carrusel de imágenes de la clínica"
              items={galleryItems}
              emptyState={
                <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-black/20 bg-white/60 p-8 text-center">
                  <Images className="mb-2 h-7 w-7 opacity-40" />
                  <p className="text-sm font-semibold opacity-75">Carrusel de imágenes vacío</p>
                  <p className="mt-1 text-xs opacity-60">
                    Agrega fotos en la pestaña «Carrusel» para mostrar tus consultorios, equipos o promociones.
                  </p>
                </div>
              }
              renderItem={(item) => {
                const url = resolveImageUrl(item.imageAssetId)
                return (
                  <div className="relative h-72 w-full bg-slate-100 md:h-[460px]">
                    {url ? (
                      <img
                        src={url}
                        alt={item.title || 'Imagen de la clínica'}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm opacity-60">
                        Sube una imagen para esta diapositiva
                      </div>
                    )}
                    {(item.title || item.caption) && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-6 text-white">
                        {item.title && (
                          <h3 className="text-lg font-bold" style={{ fontFamily: 'Outfit, sans-serif' }}>
                            {item.title}
                          </h3>
                        )}
                        {item.caption && <p className="mt-1 text-sm text-white/85">{item.caption}</p>}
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
          <section key="team" id="equipo" className="mx-auto max-w-6xl px-5 py-16">
            <p
              className="text-xs font-bold uppercase tracking-widest"
              style={{ color: 'var(--lp-secondary)' }}
            >
              Especialistas
            </p>
            <h2
              className="mt-1 text-2xl font-bold md:text-4xl"
              style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
            >
              Nuestro equipo médico
            </h2>
            <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {content.team.map((m) => {
                const img = resolveImageUrl(m.imageAssetId)
                return (
                  <article
                    key={m.id}
                    className="flex flex-col rounded-2xl border border-black/10 bg-white p-6 shadow-sm transition hover:shadow-md"
                  >
                    <div className="flex items-center gap-4">
                      {img ? (
                        <img
                          src={img}
                          alt={m.name}
                          className="h-18 w-18 rounded-2xl object-cover ring-2 ring-black/5"
                          loading="lazy"
                        />
                      ) : (
                        <div
                          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white"
                          style={{ backgroundColor: 'var(--lp-secondary)' }}
                        >
                          {m.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <h3 className="font-bold">{m.name}</h3>
                        <p className="text-xs font-semibold" style={{ color: 'var(--lp-secondary)' }}>
                          {m.role}
                        </p>
                        {m.credentials && (
                          <span className="mt-1 inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                            {m.credentials}
                          </span>
                        )}
                      </div>
                    </div>
                    {m.bio && <p className="mt-4 text-sm leading-relaxed opacity-75">{m.bio}</p>}
                    <div className="mt-2">
                      <ExampleTag show={isPreview && m.isExample} />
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
          <section key="cases" id="casos" className="mx-auto max-w-6xl px-5 py-16">
            <p
              className="text-xs font-bold uppercase tracking-widest"
              style={{ color: 'var(--lp-secondary)' }}
            >
              Resultados reales
            </p>
            <h2
              className="mt-1 mb-8 text-2xl font-bold md:text-4xl"
              style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
            >
              Casos clínicos (Antes y después)
            </h2>
            <LandingCarousel
              variant="classic"
              ariaLabel="Casos antes y después"
              items={visibleCases}
              renderItem={(cs) => {
                const before = resolveImageUrl(cs.beforeAssetId)
                const after = resolveImageUrl(cs.afterAssetId)
                return (
                  <div className="grid gap-6 bg-white p-6 md:grid-cols-12">
                    <div className="grid grid-cols-2 gap-3 md:col-span-7">
                      <div className="relative overflow-hidden rounded-xl bg-slate-100">
                        {before ? (
                          <img src={before} alt={`Antes: ${cs.title}`} className="h-60 w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-60 items-center justify-center text-xs opacity-60">Sin foto</div>
                        )}
                        <span className="absolute left-2.5 top-2.5 rounded-md bg-black/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">Antes</span>
                      </div>
                      <div className="relative overflow-hidden rounded-xl bg-slate-100">
                        {after ? (
                          <img src={after} alt={`Después: ${cs.title}`} className="h-60 w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-60 items-center justify-center text-xs opacity-60">Sin foto</div>
                        )}
                        <span className="absolute left-2.5 top-2.5 rounded-md px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white" style={{ backgroundColor: 'var(--lp-primary)' }}>Después</span>
                      </div>
                    </div>
                    <div className="flex flex-col justify-center gap-2.5 md:col-span-5">
                      {isPreview && <ConsentStatusBadge confirmed={cs.patientConsentConfirmed} />}
                      <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--lp-secondary)' }}>
                        {cs.treatment}
                      </span>
                      <h3 className="text-2xl font-bold" style={{ fontFamily: 'Outfit, sans-serif' }}>{cs.title}</h3>
                      <p className="text-sm leading-relaxed opacity-75">{cs.description}</p>
                    </div>
                  </div>
                )
              }}
            />
          </section>
        )

      case 'reviews':
        if (content.reviews.length === 0) return null
        return (
          <section key="reviews" id="resenas" className="mx-auto max-w-5xl px-5 py-16">
            <div className="mb-8 text-center">
              <p
                className="text-xs font-bold uppercase tracking-widest"
                style={{ color: 'var(--lp-secondary)' }}
              >
                Testimonios
              </p>
              <h2
                className="mt-1 text-2xl font-bold md:text-4xl"
                style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
              >
                Lo que opinan nuestros pacientes
              </h2>
            </div>
            <LandingCarousel
              variant="classic"
              ariaLabel="Reseñas de pacientes"
              items={content.reviews}
              renderItem={(r) => (
                <div className="bg-white p-8 text-center md:p-10">
                  <div className="flex justify-center">
                    <RatingStars rating={r.rating} />
                  </div>
                  <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed opacity-85">
                    “{r.comment}”
                  </p>
                  <p className="mt-5 text-sm font-bold">{r.authorName}</p>
                  {r.source && <p className="text-xs opacity-60">{r.source}</p>}
                  <div className="mt-2">
                    <ExampleTag show={isPreview && r.isExample} />
                  </div>
                </div>
              )}
            />
          </section>
        )

      case 'location':
        return (
          <section key="location" id="ubicacion" className="mx-auto max-w-6xl px-5 py-16">
            <p
              className="text-xs font-bold uppercase tracking-widest"
              style={{ color: 'var(--lp-secondary)' }}
            >
              Visítanos
            </p>
            <h2
              className="mt-1 mb-7 text-2xl font-bold md:text-4xl"
              style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
            >
              Ubicación
            </h2>
            <div className="rounded-2xl border border-black/10 bg-white p-6 shadow-sm">
              <MapAndLocationBlock content={content} roundedClass="rounded-xl" />
            </div>
          </section>
        )

      case 'hours':
        return (
          <section key="hours" className="mx-auto max-w-6xl px-5 py-10">
            <div className="rounded-2xl border border-black/10 bg-white p-6 shadow-sm md:p-8">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <h2
                  className="text-xl font-bold md:text-2xl"
                  style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
                >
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
          <section key="faq" id="faq" className="mx-auto max-w-4xl px-5 py-16">
            <div className="mb-8 text-center">
              <h2
                className="text-2xl font-bold md:text-4xl"
                style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}
              >
                Preguntas frecuentes
              </h2>
            </div>
            <div className="rounded-2xl border border-black/10 bg-white px-6 py-2 shadow-sm">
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
      <header className="sticky top-0 z-30 border-b border-black/10 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            {logoUrl && (
              <img src={logoUrl} alt={content.hero.clinicName} className="h-9 w-auto rounded-lg object-contain" />
            )}
            <span className="text-base font-bold tracking-tight" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}>
              {content.hero.clinicName}
            </span>
          </div>
          <nav className="hidden items-center gap-6 text-sm font-medium opacity-80 md:flex">
            {isVisible('services') && <a href="#servicios" className="hover:opacity-100">Servicios</a>}
            {isVisible('gallery') && (galleryItems.length > 0 || isPreview) && (
              <a href="#galeria" className="hover:opacity-100">Galería</a>
            )}
            {isVisible('team') && <a href="#equipo" className="hover:opacity-100">Equipo</a>}
            {isVisible('location') && <a href="#ubicacion" className="hover:opacity-100">Ubicación</a>}
            {isVisible('faq') && <a href="#faq" className="hover:opacity-100">FAQ</a>}
          </nav>
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-90"
              style={{ backgroundColor: 'var(--lp-primary)' }}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Agendar
            </a>
          )}
        </div>
      </header>

      <main>{sections.map((s) => renderSection(s))}</main>

      <footer className="mt-12 border-t border-black/10 bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-base font-bold" style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--lp-primary)' }}>
              {content.hero.clinicName}
            </p>
            <p className="mt-0.5 text-xs opacity-65">{content.location.address}</p>
          </div>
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
