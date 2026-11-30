import { useState, useEffect, useCallback } from 'react'
import {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  type NotificationDto,
} from '../../services/notificationService'
import PatientsCrmTableView from './PatientsCrmTableView'
import ReminderStudioPanel from './ReminderStudioPanel'
import AutomationPilotPanel from './AutomationPilotPanel'

function Icon({ d, className = 'w-4 h-4' }: { d: string; className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
    >
      <path d={d} />
    </svg>
  )
}

function getEventBadge(tipoEvento: string) {
  if (tipoEvento?.includes('CUMPLE')) {
    return {
      label: '🎂 Cumpleaños',
      bg: 'bg-pink-100 text-pink-800',
      icon: 'M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7',
    }
  }
  if (tipoEvento?.includes('PAGO')) {
    return {
      label: '💳 Recordatorio de pago',
      bg: 'bg-amber-100 text-amber-800',
      icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
    }
  }
  if (tipoEvento?.includes('FIEL')) {
    return {
      label: '⭐ Fidelización VIP',
      bg: 'bg-emerald-100 text-emerald-800',
      icon: 'M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z',
    }
  }
  switch (tipoEvento) {
    case 'CITA_PROGRAMADA':
    case 'CITA_CREADA':
    case 'AUTO_CITA_PROXIMA':
    case 'REM_CITA_PROXIMA':
      return {
        label: 'Cita programada',
        bg: 'bg-indigo-100 text-indigo-800',
        icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
      }
    case 'CITA_REPROGRAMADA':
      return {
        label: 'Reprogramación',
        bg: 'bg-amber-100 text-amber-800',
        icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
      }
    case 'CITA_CANCELADA':
      return {
        label: 'Cancelación',
        bg: 'bg-rose-100 text-rose-800',
        icon: 'M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z',
      }
    case 'CITA_APROBADA':
      return {
        label: 'Cita confirmada',
        bg: 'bg-teal-100 text-teal-800',
        icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
      }
    case 'DOCUMENTO_PUBLICADO':
    case 'ARCHIVO_PUBLICADO':
      return {
        label: 'Documento disponible',
        bg: 'bg-purple-100 text-purple-800',
        icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
      }
    default:
      return {
        label: tipoEvento?.replace(/^REM_|^AUTO_/, '') || 'Aviso del sistema',
        bg: 'bg-slate-100 text-slate-700',
        icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
      }
  }
}

type HubSection = 'pilot' | 'crm' | 'studio' | 'inbox'

export default function Notificaciones() {
  const [section, setSection] = useState<HubSection>('pilot')
  const [notifications, setNotifications] = useState<NotificationDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [processingId, setProcessingId] = useState<string | null>(null)

  const loadNotifications = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getMyNotifications()
      setNotifications(data)
      window.dispatchEvent(new Event('coronyx:notifications-read'))
    } catch (err: any) {
      setError(err?.message || 'Error al conectar con la bandeja de notificaciones.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadNotifications()
  }, [loadNotifications])

  const handleMarkAsRead = async (id: string) => {
    setProcessingId(id)
    try {
      const updated = await markAsRead(id)
      setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)))
      window.dispatchEvent(new Event('coronyx:notifications-read'))
    } finally {
      setProcessingId(null)
    }
  }

  const isUnread = (s?: string) => s !== 'LEIDO' && s !== 'LEIDA'

  const handleMarkAll = async () => {
    try {
      await markAllAsRead()
      setNotifications((prev) =>
        prev.map((n) => ({
          ...n,
          estado: 'LEIDO',
          fechaLectura: new Date().toISOString(),
        })),
      )
      window.dispatchEvent(new Event('coronyx:notifications-read'))
    } catch {
      // ignore
    }
  }

  const unreadCount = notifications.filter((n) => isUnread(n.estado)).length

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return isUnread(n.estado)
    if (filter === 'read') return !isUnread(n.estado)
    return true
  })

  return (
    <div className="flex flex-col h-full bg-slate-50/60">
      {/* Sub-navegación moderna superior */}
      <div className="bg-white border-b border-slate-200/80 px-6 pt-3 flex items-center justify-between gap-4 flex-wrap shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSection('pilot')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              section === 'pilot'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>🤖 Piloto Automático 24/7 (Cero Clics)</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          </button>

          <button
            type="button"
            onClick={() => setSection('crm')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              section === 'crm'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>👥 Pacientes y Recordatorios Directos</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('studio')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              section === 'studio'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>✨ Personalizar Mensajes (WhatsApp y Correo)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('inbox')
              void loadNotifications()
            }}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              section === 'inbox'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>🔔 Bandeja y Bitácora</span>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500 text-white">
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Contenido de cada pestaña */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-7xl mx-auto">
          {section === 'pilot' && <AutomationPilotPanel />}

          {section === 'crm' && <PatientsCrmTableView />}

          {section === 'studio' && <ReminderStudioPanel />}

          {section === 'inbox' && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Outfit' }}>
                      Bandeja y Bitácora de Notificaciones
                    </h2>
                    {unreadCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                        {unreadCount} sin leer
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Historial real de avisos automáticos, confirmaciones de citas y envíos personalizados registrados en PostgreSQL.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAll}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors border border-indigo-200 cursor-pointer"
                    >
                      Marcar todas como leídas
                    </button>
                  )}
                  <button
                    onClick={loadNotifications}
                    disabled={loading}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className={loading ? 'animate-spin' : ''}>↻</span>
                    Actualizar
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                <button
                  onClick={() => setFilter('all')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    filter === 'all' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Todas ({notifications.length})
                </button>
                <button
                  onClick={() => setFilter('unread')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    filter === 'unread' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  No leídas ({unreadCount})
                </button>
                <button
                  onClick={() => setFilter('read')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    filter === 'read' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Leídas ({notifications.length - unreadCount})
                </button>
              </div>

              {error && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    <span className="text-lg">⚠️</span>
                    <div>
                      <p className="font-semibold text-sm">Error de comunicación</p>
                      <p className="text-xs text-rose-600 mt-0.5">{error}</p>
                    </div>
                  </div>
                  <button
                    onClick={loadNotifications}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 transition-colors shrink-0 cursor-pointer"
                  >
                    Reintentar
                  </button>
                </div>
              )}

              {loading && !error && (
                <div className="p-12 text-center text-slate-400 font-medium animate-pulse bg-white rounded-2xl border border-slate-100">
                  Cargando notificaciones...
                </div>
              )}

              {!loading && !error && filtered.length === 0 && (
                <div className="p-12 text-center bg-white rounded-3xl border border-slate-200/80 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto text-xl">
                    🔔
                  </div>
                  <p className="text-base font-bold text-slate-800" style={{ fontFamily: 'Outfit' }}>
                    No hay notificaciones en esta vista
                  </p>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Los recordatorios enviados y eventos clínicos aparecerán registrados aquí en tiempo real.
                  </p>
                </div>
              )}

              {!loading && !error && filtered.length > 0 && (
                <div className="space-y-3">
                  {filtered.map((notif) => {
                    const isItemUnread = isUnread(notif.estado)
                    const badge = getEventBadge(notif.tipoEvento)
                    const dateStr = new Date(notif.fechaCreacion).toLocaleString('es-PE', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })

                    return (
                      <div
                        key={notif.id}
                        className={`p-4 rounded-2xl border transition-all ${
                          isItemUnread
                            ? 'bg-white border-indigo-200 shadow-xs ring-1 ring-indigo-100'
                            : 'bg-white/80 border-slate-200/80 opacity-90'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                isItemUnread ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              <Icon d={badge.icon} className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${badge.bg}`}>
                                  {badge.label}
                                </span>
                                {isItemUnread && (
                                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" title="Sin leer" />
                                )}
                                <span className="text-xs text-slate-400 font-mono">{dateStr}</span>
                              </div>
                              <h3 className="font-bold text-sm text-slate-800 mt-1">{notif.titulo}</h3>
                              <p className="text-xs text-slate-600 mt-1 whitespace-pre-wrap leading-relaxed">
                                {notif.cuerpoMensaje}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 flex items-center gap-2">
                            {isItemUnread && (
                              <button
                                onClick={() => handleMarkAsRead(notif.id)}
                                disabled={processingId === notif.id}
                                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                {processingId === notif.id ? 'Marcando...' : 'Marcar como leída'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
