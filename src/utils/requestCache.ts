/**
 * Utilidad ligera de deduplicación de peticiones concurrentes (in-flight)
 * y caché en memoria de corta duración (TTL) para evitar tormentas HTTP
 * cuando múltiples componentes solicitan el mismo catálogo simultáneamente.
 */

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const ttlStore = new Map<string, CacheEntry<unknown>>()
const inFlightStore = new Map<string, Promise<unknown>>()

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false
  const name = (err as { name?: string }).name
  return name === "AbortError"
}

/**
 * Ejecuta `fetcher` reutilizando cualquier promesa idéntica en vuelo y
 * cacheando el resultado exitoso durante `ttlMs` milisegundos.
 * Si se provee `options.signal`, permite cancelar la espera del consumidor
 * sin romper a otros consumidores concurrentes si comparten caché.
 */
export async function dedupeAndCache<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
  options?: { forceRefresh?: boolean; signal?: AbortSignal },
): Promise<T> {
  const signal = options?.signal
  if (signal?.aborted) {
    throw new DOMException("Petición cancelada", "AbortError")
  }

  const now = Date.now()
  if (!options?.forceRefresh && ttlMs > 0) {
    const cached = ttlStore.get(key)
    if (cached && cached.expiresAt > now) {
      return cached.value as T
    }
  }

  let sharedPromise = inFlightStore.get(key) as Promise<T> | undefined
  if (!sharedPromise || options?.forceRefresh) {
    sharedPromise = fetcher()
      .then((res) => {
        if (ttlMs > 0) {
          ttlStore.set(key, { value: res, expiresAt: Date.now() + ttlMs })
        }
        return res
      })
      .finally(() => {
        if (inFlightStore.get(key) === sharedPromise) {
          inFlightStore.delete(key)
        }
      })
    inFlightStore.set(key, sharedPromise)
  }

  if (!signal) {
    return sharedPromise
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException("Petición cancelada", "AbortError"))
    }
    if (signal.aborted) {
      onAbort()
      return
    }
    signal.addEventListener("abort", onAbort, { once: true })
    sharedPromise!
      .then((val) => {
        signal.removeEventListener("abort", onAbort)
        resolve(val)
      })
      .catch((err) => {
        signal.removeEventListener("abort", onAbort)
        reject(err)
      })
  })
}

/**
 * Invalida todas las entradas de caché y promesas en vuelo cuya clave
 * comience con alguno de los prefijos indicados (ej. tras POST/PUT/PATCH/DELETE).
 */
export function invalidateRequestCache(...prefixes: string[]): void {
  if (prefixes.length === 0) {
    ttlStore.clear()
    inFlightStore.clear()
    return
  }
  for (const key of Array.from(ttlStore.keys())) {
    if (prefixes.some((p) => key.startsWith(p))) {
      ttlStore.delete(key)
    }
  }
  for (const key of Array.from(inFlightStore.keys())) {
    if (prefixes.some((p) => key.startsWith(p))) {
      inFlightStore.delete(key)
    }
  }
}
