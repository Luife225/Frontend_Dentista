import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'

export type CarouselVariant = 'classic' | 'cards' | 'editorial'

interface LandingCarouselProps<T> {
  items: T[]
  renderItem: (item: T, index: number) => ReactNode
  variant?: CarouselVariant
  autoPlayMs?: number
  ariaLabel?: string
  emptyState?: ReactNode
  overlayControls?: boolean
}

export function LandingCarousel<T>({
  items,
  renderItem,
  variant = 'classic',
  autoPlayMs = 5000,
  ariaLabel = 'Carrusel',
  emptyState = null,
  overlayControls = false,
}: LandingCarouselProps<T>) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchStartX = useRef<number | null>(null)

  const count = items.length

  useEffect(() => {
    if (index >= count && count > 0) setIndex(0)
  }, [count, index])

  useEffect(() => {
    if (paused || count <= 1 || autoPlayMs <= 0) return
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count)
    }, autoPlayMs)
    return () => window.clearInterval(timer)
  }, [paused, count, autoPlayMs])

  if (count === 0) return <>{emptyState}</>

  const prev = () => setIndex((i) => (i - 1 + count) % count)
  const next = () => setIndex((i) => (i + 1) % count)

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const delta = endX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(delta) > 40) {
      if (delta < 0) next()
      else prev()
    }
  }

  const isEditorial = variant === 'editorial'
  const isCards = variant === 'cards'

  return (
    <div
      className="group relative w-full select-none"
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className={
          overlayControls
            ? 'overflow-hidden'
            : isEditorial
              ? 'overflow-hidden rounded-none border-y border-black/15'
              : isCards
                ? 'overflow-hidden rounded-[2rem] shadow-md ring-1 ring-black/5'
                : 'overflow-hidden rounded-2xl border border-black/10 shadow-lg'
        }
      >
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {items.map((item, i) => (
            <div key={i} className="w-full shrink-0">
              {renderItem(item, i)}
            </div>
          ))}
        </div>
      </div>

      {count > 1 && overlayControls && (
        <>
          <button
            type="button"
            onClick={prev}
            aria-label="Anterior"
            className="absolute left-3 top-1/2 z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/70"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Siguiente"
            className="absolute right-3 top-1/2 z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/70"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute bottom-4 right-5 z-20 flex items-center gap-2 rounded-full bg-black/45 px-3 py-1.5 text-xs text-white backdrop-blur-md">
            <span className="font-mono text-[11px] tracking-wider">
              {String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Reanudar avance automático' : 'Pausar avance automático'}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/15 hover:bg-white/30"
              title={paused ? 'Reanudar' : 'Pausar'}
            >
              {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            </button>
          </div>
        </>
      )}

      {count > 1 && !overlayControls && (
        <div
          className={
            isEditorial
              ? 'mt-5 flex items-center justify-between gap-4'
              : 'mt-4 flex items-center justify-between gap-3 sm:justify-center'
          }
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prev}
              aria-label="Anterior"
              className={
                isEditorial
                  ? 'inline-flex h-10 w-10 items-center justify-center border border-current/25 transition hover:bg-black/5'
                  : isCards
                    ? 'inline-flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-black/5 transition hover:scale-105'
                    : 'inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/15 bg-white shadow-sm transition hover:bg-slate-50'
              }
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={next}
              aria-label="Siguiente"
              className={
                isEditorial
                  ? 'inline-flex h-10 w-10 items-center justify-center border border-current/25 transition hover:bg-black/5'
                  : isCards
                    ? 'inline-flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-black/5 transition hover:scale-105'
                    : 'inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/15 bg-white shadow-sm transition hover:bg-slate-50'
              }
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {isEditorial ? (
            <div className="flex flex-1 items-center gap-3">
              <div className="h-[2px] flex-1 overflow-hidden bg-current/15">
                <div
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${((index + 1) / count) * 100}%`,
                    backgroundColor: 'var(--lp-accent)',
                  }}
                />
              </div>
              <span className="font-mono text-[11px] opacity-65">
                {String(index + 1).padStart(2, '0')}/{String(count).padStart(2, '0')}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5" role="tablist">
              {items.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Ir al elemento ${i + 1}`}
                  onClick={() => setIndex(i)}
                  className={
                    isCards
                      ? `h-2.5 rounded-full transition-all ${i === index ? 'w-8' : 'w-2.5 opacity-35'}`
                      : `h-2 rounded-full transition-all ${i === index ? 'w-7' : 'w-2 opacity-35'}`
                  }
                  style={{
                    backgroundColor: i === index ? 'var(--lp-primary)' : 'var(--lp-text)',
                  }}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Reanudar avance automático' : 'Pausar avance automático'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-current/20 bg-white/80 text-xs shadow-sm transition hover:bg-white"
            title={paused ? 'Reanudar' : 'Pausar'}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
        </div>
      )}
    </div>
  )
}
