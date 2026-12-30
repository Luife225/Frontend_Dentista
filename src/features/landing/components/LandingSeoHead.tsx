import { useEffect } from 'react'
import type { LandingContent } from '../../../types/landing'

interface LandingSeoHeadProps {
  content: LandingContent
  slug: string
  ogImageUrl?: string
}

function setMeta(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

export function LandingSeoHead({ content, slug, ogImageUrl }: LandingSeoHeadProps) {
  useEffect(() => {
    const title = content.seo.title || content.hero.clinicName || 'Clínica Odontológica'
    const description = content.seo.description || content.hero.valueProposition || ''
    document.title = title

    setMeta('meta[name="description"]', 'name', 'description', description)
    setMeta('meta[property="og:title"]', 'property', 'og:title', title)
    setMeta('meta[property="og:description"]', 'property', 'og:description', description)
    setMeta('meta[property="og:type"]', 'property', 'og:type', 'website')
    setMeta('meta[property="og:url"]', 'property', 'og:url', `${window.location.origin}/c/${slug}`)
    if (ogImageUrl) {
      setMeta('meta[property="og:image"]', 'property', 'og:image', ogImageUrl)
    }

    const scriptId = 'coronyx-landing-jsonld'
    let script = document.getElementById(scriptId) as HTMLScriptElement | null
    if (!script) {
      script = document.createElement('script')
      script.id = scriptId
      script.type = 'application/ld+json'
      document.head.appendChild(script)
    }
    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Dentist',
      name: content.hero.clinicName,
      description,
      url: `${window.location.origin}/c/${slug}`,
    }
    if (ogImageUrl) jsonLd.image = ogImageUrl
    if (content.contact.phone) jsonLd.telephone = content.contact.phone
    if (content.location.address || content.location.city) {
      jsonLd.address = {
        '@type': 'PostalAddress',
        streetAddress: content.location.address,
        addressLocality: content.location.city,
      }
    }
    script.textContent = JSON.stringify(jsonLd)

    return () => {
      const existing = document.getElementById(scriptId)
      if (existing) existing.remove()
    }
  }, [content, slug, ogImageUrl])

  return null
}
