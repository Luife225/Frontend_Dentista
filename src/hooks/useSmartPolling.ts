import { useEffect, useRef } from "react"

export interface SmartPollingOptions {
  /** Si es false, suspende el temporizador por completo (default: true). */
  enabled?: boolean
  /** Ejecutar inmediatamente al montar o cambiar dependencias (default: true). */
  immediate?: boolean
  /** Tiempo mínimo en ms desde la última ejecución para refrescar al volver de pestaña oculta (default: 3000). */
  minResumeGapMs?: number
}

/**
 * Sondeo inteligente consciente de visibilidad (`document.hidden`):
 * - Pausa las peticiones cuando la pestaña está minimizada u oculta.
 * - Impide peticiones solapadas si una respuesta anterior sigue en vuelo (`inFlightRef`).
 * - Refresca automáticamente cuando el usuario regresa a la pestaña (`visibilitychange`).
 */
export function useSmartPolling(
  task: () => void | Promise<void>,
  intervalMs: number,
  options: SmartPollingOptions = {},
): void {
  const { enabled = true, immediate = true, minResumeGapMs = 3000 } = options
  const taskRef = useRef(task)
  taskRef.current = task

  useEffect(() => {
    if (!enabled || intervalMs <= 0) return

    let disposed = false
    let inFlight = false
    let lastRunAt = 0

    const execute = async (forceEvenIfHidden = false) => {
      if (disposed || inFlight) return
      if (!forceEvenIfHidden && typeof document !== "undefined" && document.hidden) {
        return
      }
      inFlight = true
      lastRunAt = Date.now()
      try {
        await taskRef.current()
      } finally {
        inFlight = false
      }
    }

    if (immediate) {
      void execute(true)
    }

    const timer = window.setInterval(() => {
      void execute(false)
    }, intervalMs)

    const onVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        if (Date.now() - lastRunAt >= minResumeGapMs) {
          void execute(false)
        }
      }
    }

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange)
    }

    return () => {
      disposed = true
      window.clearInterval(timer)
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange)
      }
    }
  }, [enabled, intervalMs, immediate, minResumeGapMs])
}
