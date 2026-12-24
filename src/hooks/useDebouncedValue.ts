import { useEffect, useState } from "react"

/**
 * Retrasa la actualización de un valor de búsqueda rápido (`delayMs`)
 * para evitar filtrados costosos y re-renders masivos en cada pulsación de tecla.
 */
export function useDebouncedValue<T>(value: T, delayMs = 160): T {
  const [debounced, setDebounced] = useState<T>(value)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(value)
    }, delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}
