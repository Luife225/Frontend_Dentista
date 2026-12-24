import { useEffect, useMemo, useState } from "react"
import {
  fetchAvailableSlots,
  type SlotDto,
} from "../services/availabilityService"
import { isAbortError } from "../utils/requestCache"

/** Una respuesta antigua nunca sustituye la disponibilidad del profesional/fecha actual. */
export default function useAppointmentSlots(doctorId: string, date: string) {
  const [result, setResult] = useState<{ key: string ;data: SlotDto[] }>({
    key: "",
    data: [],
  })
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const key = `${doctorId}/${date}`
  useEffect(() => {
    let active = true
    let inFlight = false
    let currentController: AbortController | null = null
    setError("")
    if (!doctorId || !date) {
      setLoading(false)
      return
    }
    const load = async (isPolling = false) => {
      if (isPolling && (inFlight || (typeof document !== "undefined" && document.hidden))) {
        return
      }
      currentController?.abort()
      const controller = new AbortController()
      currentController = controller
      inFlight = true
      if (!isPolling) setLoading(true)
      try {
        const data = await fetchAvailableSlots(doctorId, date, controller.signal)
        if (active && !controller.signal.aborted) {
          setResult({ key, data })
          setError("")
        }
      } catch (err: any) {
        if (isAbortError(err) || controller.signal.aborted) return
        if (active) {
          setResult({ key, data: [] })
          setError(err.message || "No se pudo consultar disponibilidad")
        }
      } finally {
        inFlight = false
        if (active && !controller.signal.aborted) setLoading(false)
      }
    }
    void load(false)
    const timer = window.setInterval(() => void load(true), 20_000)
    const onVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        void load(true)
      }
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      active = false
      currentController?.abort()
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [doctorId, date, key])
  const slots = useMemo(
    () =>
      result.key === key
        ? result.data.map((s) => ({
            time: s.inicio.slice(0, 5),
            endTime: s.fin.slice(0, 5),
            label: `${s.inicio.slice(0, 5)}${
              !s.disponible
                ? ` — ${s.motivoNoDisponible || "No disponible"}`
                : ""
            }`,
            isPast: !s.disponible,
          }))
        : [],
    [result, key],
  )
  return {
    slots,
    loading: loading || (!!doctorId && !!date && result.key !== key),
    error,
    isSunday: !loading && result.key === key && slots.length === 0,
    isSaturday: false,
    allPassed: !loading && slots.length > 0 && slots.every((s) => s.isPast),
    closingTime: slots.length ? slots[slots.length - 1].endTime : "—",
  }
}
