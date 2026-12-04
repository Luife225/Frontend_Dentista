import { useCallback, useEffect, useRef, useState } from 'react'
import { transcribeCoroVoz } from '../services/coroVozService'
import { encodeCoroVozWav } from '../utils/coroVozAudio'

interface SpeechRecognitionAlternativeLike {
  transcript: string
  confidence: number
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  length: number
  [index: number]: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number
  results: {
    length: number
    [index: number]: SpeechRecognitionResultLike
  }
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

function isBraveBrowser(): boolean {
  if (typeof navigator === 'undefined') return false
  return Boolean((navigator as unknown as { brave?: unknown }).brave)
}

export interface UseLiveDictationOptions {
  lang?: string
  onFinalTranscript?: (text: string) => void
}

/**
 * Hook de dictado por turno / Push-to-Talk:
 * - En Chrome/Edge usa Web Speech API en tiempo real (es-PE).
 * - En Brave (que bloquea Google Speech API) o navegadores sin SpeechRecognition,
 *   graba solo mientras presionas el micrófono y transcribe con Whisper local (/corovoz/transcribir).
 */
export function useLiveDictation(options: UseLiveDictationOptions = {}) {
  const { lang = 'es-PE', onFinalTranscript } = options
  const [supported] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    const hasMic = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices) && typeof AudioContext !== 'undefined'
    return Boolean(getSpeechRecognitionCtor() || hasMic)
  })
  const [listening, setListening] = useState<boolean>(false)
  const [transcribing, setTranscribing] = useState<boolean>(false)
  const [interimText, setInterimText] = useState<string>('')
  const [error, setError] = useState<string>('')

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const onFinalRef = useRef(onFinalTranscript)
  const finalBufferRef = useRef<string>('')
  const combinedBufferRef = useRef<string>('')
  const manualStopRef = useRef<boolean>(false)
  const preferBackendRef = useRef<boolean>(isBraveBrowser() || !getSpeechRecognitionCtor())

  // Refs para grabación WAV fallback (Brave / Push-to-Talk)
  const wavSessionRef = useRef<{
    stream: MediaStream
    ctx: AudioContext
    source: MediaStreamAudioSourceNode
    processor: ScriptProcessorNode
    chunks: Float32Array[]
    sampleRate: number
  } | null>(null)

  useEffect(() => {
    onFinalRef.current = onFinalTranscript
  }, [onFinalTranscript])

  const stopWavAndTranscribe = useCallback(async (shouldTranscribe: boolean) => {
    const sess = wavSessionRef.current
    wavSessionRef.current = null
    setListening(false)
    setInterimText('')
    if (!sess) return

    try {
      sess.processor.disconnect()
      sess.source.disconnect()
      sess.stream.getTracks().forEach((t) => t.stop())
      void sess.ctx.close().catch(() => {})
    } catch {
      // Ignorar errores de limpieza
    }

    if (!shouldTranscribe) return
    const totalSamples = sess.chunks.reduce((acc, c) => acc + c.length, 0)
    if (totalSamples < sess.sampleRate * 0.2) {
      setError('Grabación muy corta. Mantén presionado mientras hablas.')
      return
    }

    setTranscribing(true)
    setInterimText('Transcribiendo tu voz...')
    try {
      const wavBlob = encodeCoroVozWav(sess.chunks, sess.sampleRate)
      const res = await transcribeCoroVoz(wavBlob)
      const text = (res?.text || '').trim()
      if (text) {
        onFinalRef.current?.(text)
      } else {
        setError('No se entendió voz clara. Acércate al micrófono e intenta de nuevo.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo transcribir la voz.')
    } finally {
      setTranscribing(false)
      setInterimText('')
    }
  }, [])

  const startWavRecording = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
      setError('Tu navegador no permite acceso al micrófono.')
      return
    }
    setError('')
    setInterimText('Grabando solo tu voz (suelta para transcribir)...')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      const ctx = new AudioContext()
      await ctx.resume()
      const source = ctx.createMediaStreamSource(stream)
      const processor = ctx.createScriptProcessor(4096, 1, 1)
      const chunks: Float32Array[] = []

      processor.onaudioprocess = (ev) => {
        const channel = ev.inputBuffer.getChannelData(0)
        chunks.push(new Float32Array(channel))
      }

      source.connect(processor)
      processor.connect(ctx.destination)

      wavSessionRef.current = {
        stream,
        ctx,
        source,
        processor,
        chunks,
        sampleRate: ctx.sampleRate,
      }
      setListening(true)
    } catch (cause) {
      const name = cause instanceof Error ? cause.name : ''
      if (name === 'NotAllowedError') {
        setError('Permiso de micrófono denegado en el navegador.')
      } else {
        setError('No se pudo abrir el micrófono.')
      }
      setInterimText('')
      setListening(false)
    }
  }, [])

  const stop = useCallback(() => {
    manualStopRef.current = true
    if (wavSessionRef.current) {
      void stopWavAndTranscribe(true)
      return
    }
    const rec = recognitionRef.current
    if (rec) {
      try {
        rec.stop()
      } catch {
        // Ignorar
      }
    }
  }, [stopWavAndTranscribe])

  const start = useCallback(
    (holdMode: boolean = false) => {
      if (transcribing) return
      if (preferBackendRef.current) {
        void startWavRecording()
        return
      }

      const Ctor = getSpeechRecognitionCtor()
      if (!Ctor) {
        preferBackendRef.current = true
        void startWavRecording()
        return
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          // Ignorar
        }
        recognitionRef.current = null
      }

      setError('')
      setInterimText('')
      finalBufferRef.current = ''
      combinedBufferRef.current = ''
      manualStopRef.current = false

      const rec = new Ctor()
      rec.lang = lang
      rec.continuous = holdMode
      rec.interimResults = true
      rec.maxAlternatives = 1

      rec.onstart = () => {
        setListening(true)
      }

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = ''
        let finals = ''
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i]
          const text = result[0]?.transcript || ''
          if (result.isFinal) {
            finals += `${text} `
          } else {
            interim += text
          }
        }
        finalBufferRef.current = finals.trim()
        const combined = `${finalBufferRef.current} ${interim}`.trim()
        combinedBufferRef.current = combined
        setInterimText(combined)
      }

      rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'aborted') return
        if (event.error === 'network' || event.error === 'service-not-allowed') {
          // Brave u otros navegadores bloquean el servidor de Google Speech API -> cambiar a Whisper local
          preferBackendRef.current = true
          try {
            rec.abort()
          } catch {
            // Ignorar
          }
          recognitionRef.current = null
          setListening(false)
          void startWavRecording()
          return
        }
        if (event.error === 'no-speech') {
          setError('No se detectó voz cercana. Acércate al micrófono e intenta de nuevo.')
        } else if (event.error === 'not-allowed') {
          setError('Permiso de micrófono denegado en el navegador.')
        } else {
          setError('No se pudo transcribir el audio en vivo.')
        }
      }

      rec.onend = () => {
        setListening(false)
        recognitionRef.current = null
        const finalText = (finalBufferRef.current || (manualStopRef.current ? combinedBufferRef.current : '')).trim()
        setInterimText('')
        finalBufferRef.current = ''
        combinedBufferRef.current = ''
        if (finalText) {
          onFinalRef.current?.(finalText)
        }
      }

      recognitionRef.current = rec
      try {
        rec.start()
      } catch {
        recognitionRef.current = null
        setListening(false)
        preferBackendRef.current = true
        void startWavRecording()
      }
    },
    [lang, startWavRecording, transcribing]
  )

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort()
      } catch {
        // Ignorar
      }
      if (wavSessionRef.current) {
        void stopWavAndTranscribe(false)
      }
    }
  }, [stopWavAndTranscribe])

  return {
    supported,
    listening,
    transcribing,
    interimText,
    error,
    clearError: () => setError(''),
    start,
    stop,
  }
}
