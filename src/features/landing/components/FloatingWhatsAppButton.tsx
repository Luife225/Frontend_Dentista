import { MessageCircle } from 'lucide-react'
import { buildWhatsAppHref } from '../defaults'

interface FloatingWhatsAppButtonProps {
  phone: string
  message: string
  isPreview?: boolean
}

export function FloatingWhatsAppButton({
  phone,
  message,
  isPreview = false,
}: FloatingWhatsAppButtonProps) {
  const href = buildWhatsAppHref(phone, message)
  if (!href) return null

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribir por WhatsApp"
      className={`${isPreview ? 'sticky bottom-4 ml-auto mr-4' : 'fixed bottom-5 right-5 z-40'} inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-xl transition hover:scale-105 hover:bg-[#1ebe5d]`}
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  )
}
