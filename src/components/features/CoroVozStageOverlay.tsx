import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { findCoroVozElement } from '../../utils/coroVozDomRegistry'

export interface CoroVozStageState {
  active: boolean
  targetId: string | null
  caption: string
  clickSeq: number
}

interface RectBox {
  top: number
  left: number
  width: number
  height: number
}

export default function CoroVozStageOverlay({
  stage,
  onDismiss,
}: {
  stage: CoroVozStageState
  onDismiss: () => void
}) {
  const cursorRef = useRef<HTMLDivElement | null>(null)
  const rippleRef = useRef<HTMLSpanElement | null>(null)
  const posRef = useRef({ x: typeof window !== 'undefined' ? window.innerWidth - 110 : 600, y: typeof window !== 'undefined' ? window.innerHeight - 110 : 500 })
  const [box, setBox] = useState<RectBox | null>(null)

  // Measure and follow active DOM target across scroll/resize/route transitions
  useEffect(() => {
    if (!stage.active || !stage.targetId) {
      setBox(null)
      return
    }

    let frame = 0
    let attempts = 0
    let scrolled = false

    const update = () => {
      const el = findCoroVozElement(stage.targetId!)
      if (!el) {
        if (attempts++ < 25) {
          frame = window.requestAnimationFrame(update)
        } else {
          setBox(null)
        }
        return
      }

      if (!scrolled) {
        scrolled = true
        const initial = el.getBoundingClientRect()
        const outOfView =
          initial.top < 56 ||
          initial.bottom > window.innerHeight - 56 ||
          initial.left < 0 ||
          initial.right > window.innerWidth
        if (outOfView) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
        }
      }

      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        const pad = 6
        const nextBox: RectBox = {
          top: Math.max(4, rect.top - pad),
          left: Math.max(4, rect.left - pad),
          width: rect.width + pad * 2,
          height: rect.height + pad * 2,
        }
        setBox(nextBox)

        if (cursorRef.current) {
          const targetX = Math.min(window.innerWidth - 36, Math.max(16, rect.left + Math.min(rect.width * 0.62, 140)))
          const targetY = Math.min(window.innerHeight - 36, Math.max(16, rect.top + rect.height * 0.58))
          posRef.current = { x: targetX, y: targetY }
          gsap.to(cursorRef.current, {
            x: targetX,
            y: targetY,
            duration: 0.68,
            ease: 'power3.out',
            overwrite: 'auto',
          })
        }
      }
    }

    update()
    const onScrollOrResize = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(update)
    }
    window.addEventListener('resize', onScrollOrResize)
    window.addEventListener('scroll', onScrollOrResize, true)
    const retryTimer = window.setTimeout(update, 260)

    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(retryTimer)
      window.removeEventListener('resize', onScrollOrResize)
      window.removeEventListener('scroll', onScrollOrResize, true)
    }
  }, [stage.active, stage.targetId])

  // Set initial cursor position when mounting active stage
  useEffect(() => {
    if (stage.active && cursorRef.current) {
      gsap.set(cursorRef.current, { x: posRef.current.x, y: posRef.current.y })
    }
  }, [stage.active])

  // Animate click pulse whenever clickSeq increments
  useEffect(() => {
    if (!stage.active || stage.clickSeq === 0) return
    if (cursorRef.current) {
      gsap.fromTo(
        cursorRef.current,
        { scale: 1 },
        { scale: 0.84, duration: 0.13, yoyo: true, repeat: 1, ease: 'power2.inOut' },
      )
    }
    if (rippleRef.current) {
      gsap.fromTo(
        rippleRef.current,
        { scale: 0.35, opacity: 0.95 },
        { scale: 2.3, opacity: 0, duration: 0.55, ease: 'power2.out' },
      )
    }
  }, [stage.active, stage.clickSeq])

  if (!stage.active) return null

  const tooltipBelow = box ? box.top + box.height + 76 < window.innerHeight : true
  const tooltipTop = box ? (tooltipBelow ? box.top + box.height + 10 : Math.max(10, box.top - 58)) : 18
  const tooltipLeft = box ? Math.min(Math.max(12, box.left), Math.max(12, window.innerWidth - 340)) : 18

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[70] pointer-events-none overflow-hidden select-none"
    >
      {/* Spotlight highlight frame */}
      {box && (
        <div
          className="fixed rounded-2xl border-2 border-cyan-400 transition-all duration-300 ease-out"
          style={{
            top: box.top,
            left: box.left,
            width: box.width,
            height: box.height,
            boxShadow: '0 0 0 4px rgba(34, 211, 238, 0.22), 0 0 28px rgba(6, 182, 212, 0.35)',
          }}
        />
      )}

      {/* Floating guide caption pill */}
      {stage.caption && box && (
        <div
          className="fixed max-w-xs rounded-xl bg-slate-900/95 text-white px-3.5 py-2 text-xs shadow-xl border border-cyan-400/40 flex items-center gap-2.5 pointer-events-auto"
          style={{ top: tooltipTop, left: tooltipLeft }}
        >
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shrink-0" />
          <span className="leading-snug font-medium">{stage.caption}</span>
          <button
            type="button"
            onClick={onDismiss}
            title="Ocultar resaltado de guía"
            className="ml-1 text-white/50 hover:text-white text-[11px] font-bold px-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Animated CoroVoz Ghost Cursor */}
      <div
        ref={cursorRef}
        className="fixed top-0 left-0 will-change-transform"
        style={{ transform: `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)` }}
      >
        <span
          ref={rippleRef}
          className="absolute -top-3 -left-3 w-7 h-7 rounded-full border-2 border-cyan-400 opacity-0 pointer-events-none"
        />
        <svg
          width="26"
          height="26"
          viewBox="0 0 26 26"
          fill="none"
          className="drop-shadow-[0_4px_10px_rgba(11,61,58,0.45)]"
        >
          <path
            d="M3.2 2.4L22.4 10.6C23.5 11.1 23.4 12.7 22.2 13.1L14.2 15.5L10.8 23.1C10.3 24.2 8.7 24.1 8.3 22.9L2.1 3.7C1.8 2.7 2.4 2.0 3.2 2.4Z"
            fill="#0D9488"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
        <span
          className="ml-3 -mt-1 inline-flex items-center gap-1 rounded-full bg-teal-700 text-white text-[10px] font-bold px-2.5 py-0.5 shadow-md border border-teal-300/40 tracking-wide"
          style={{ fontFamily: 'Outfit, sans-serif' }}
        >
          CoroVoz
        </span>
      </div>
    </div>
  )
}
