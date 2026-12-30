import { useState } from 'react'
import {
  ChevronDown,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react'
import type { LandingContent } from '../../../types/landing'
import { isValidGoogleMapsEmbed } from '../defaults'

export function cssVarsForPalette(content: LandingContent): React.CSSProperties {
  return {
    '--lp-primary': content.palette.primary,
    '--lp-secondary': content.palette.secondary,
    '--lp-accent': content.palette.accent,
    '--lp-bg': content.palette.background,
    '--lp-text': content.palette.text,
    backgroundColor: content.palette.background,
    color: content.palette.text,
  } as React.CSSProperties
}

export function visibleSectionsInOrder(content: LandingContent) {
  return content.sections.filter((s) => s.visible).map((s) => s.id)
}

export function RatingStars({ rating }: { rating: number }) {
  const safe = Math.max(1, Math.min(5, Math.round(rating || 5)))
  return (
    <div className="flex items-center gap-0.5" aria-label={`${safe} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className="h-4 w-4"
          style={{
            color: n <= safe ? '#F59E0B' : '#CBD5E1',
            fill: n <= safe ? '#F59E0B' : 'transparent',
          }}
        />
      ))}
    </div>
  )
}

export function ExampleTag({ show }: { show?: boolean }) {
  if (!show) return null
  return (
    <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
      Ejemplo (no se publica)
    </span>
  )
}

export function MapAndLocationBlock({
  content,
  roundedClass = 'rounded-2xl',
}: {
  content: LandingContent
  roundedClass?: string
}) {
  const validEmbed = isValidGoogleMapsEmbed(content.location.mapEmbedUrl)
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--lp-secondary)' }} />
          <div>
            <p className="font-semibold">
              {content.location.address || 'Dirección por definir'}
            </p>
            {content.location.city && (
              <p className="text-sm opacity-75">{content.location.city}</p>
            )}
          </div>
        </div>
        {content.location.googleMapsUrl && (
          <a
            href={content.location.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 ${roundedClass}`}
            style={{ backgroundColor: 'var(--lp-primary)' }}
          >
            <ExternalLink className="h-4 w-4" />
            Abrir en Google Maps
          </a>
        )}
      </div>

      <div className={`overflow-hidden border border-black/10 bg-black/5 ${roundedClass}`}>
        {validEmbed ? (
          <iframe
            title="Ubicación en Google Maps"
            src={content.location.mapEmbedUrl}
            className="h-64 w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <div className="flex h-64 flex-col items-center justify-center gap-2 p-6 text-center text-sm opacity-70">
            <MapPin className="h-6 w-6" />
            <span>Agrega el enlace de inserción de Google Maps para mostrar el mapa aquí.</span>
          </div>
        )}
      </div>
    </div>
  )
}

export function HoursList({ content }: { content: LandingContent }) {
  return (
    <ul className="divide-y divide-black/10">
      {content.hours.map((h) => (
        <li key={h.day} className="flex items-center justify-between py-2.5 text-sm">
          <span className="flex items-center gap-2 font-medium">
            <Clock className="h-3.5 w-3.5 opacity-60" />
            {h.day}
          </span>
          <span className={h.closed ? 'text-rose-600 font-medium' : 'opacity-80'}>
            {h.closed ? 'Cerrado' : `${h.open} - ${h.close}`}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function FaqAccordion({ content }: { content: LandingContent }) {
  const [openId, setOpenId] = useState<string | null>(content.faq[0]?.id ?? null)
  if (content.faq.length === 0) return null

  return (
    <div className="divide-y divide-black/10 border-y border-black/10">
      {content.faq.map((item) => {
        const isOpen = openId === item.id
        return (
          <div key={item.id}>
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="flex w-full items-center justify-between gap-4 py-4 text-left font-semibold"
              aria-expanded={isOpen}
            >
              <span className="flex flex-wrap items-center gap-2">
                {item.question}
                <ExampleTag show={item.isExample} />
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {isOpen && <p className="pb-4 text-sm leading-relaxed opacity-80">{item.answer}</p>}
          </div>
        )
      })}
    </div>
  )
}

export function ContactFooterLinks({ content }: { content: LandingContent }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-sm">
      {content.contact.phone && (
        <a
          href={`tel:${content.contact.phone.replace(/[^0-9+]/g, '')}`}
          className="inline-flex items-center gap-1.5 hover:underline"
        >
          <Phone className="h-4 w-4" />
          {content.contact.phone}
        </a>
      )}
      {content.contact.email && (
        <a
          href={`mailto:${content.contact.email}`}
          className="inline-flex items-center gap-1.5 hover:underline"
        >
          <Mail className="h-4 w-4" />
          {content.contact.email}
        </a>
      )}
      {content.contact.instagramUrl && (
        <a
          href={content.contact.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Instagram
        </a>
      )}
      {content.contact.facebookUrl && (
        <a
          href={content.contact.facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Facebook
        </a>
      )}
      {content.contact.tiktokUrl && (
        <a
          href={content.contact.tiktokUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 hover:underline"
        >
          TikTok
        </a>
      )}
    </div>
  )
}

export function ConsentStatusBadge({ confirmed }: { confirmed: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        confirmed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
      }`}
    >
      <ShieldCheck className="h-3 w-3" />
      {confirmed ? 'Consentimiento verificado' : 'Sin consentimiento (oculto al público)'}
    </span>
  )
}
