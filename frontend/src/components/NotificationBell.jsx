import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { timeAgo } from '../utils/format'

const DOT = { success: 'bg-emerald-500', warning: 'bg-amber-500', info: 'bg-blue-500' }

/** Bell icon with unread count. Polls the backend every 20 seconds. */
export default function NotificationBell() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [data, setData] = useState({ unread: 0, items: [] })
  const ref = useRef(null)

  const load = useCallback(() => {
    api.get('/api/notifications', { params: { limit: 8 } }).then(({ data }) => setData(data)).catch(() => {})
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 20000)
    return () => clearInterval(t)
  }, [load])

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const base = user?.role === 'admin' ? '/admin' : '/student'

  const openItem = async (n) => {
    setOpen(false)
    if (!n.is_read) await api.post(`/api/notifications/${n.id}/read`).catch(() => {})
    load()
    if (n.complaint_id) navigate(`${base}/complaints/${n.complaint_id}`)
  }

  const readAll = async () => {
    await api.post('/api/notifications/read-all').catch(() => {})
    load()
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface2 text-muted transition hover:text-fg"
        aria-label="Notifications"
      >
        <Bell size={18} />
        {data.unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {data.unread > 9 ? '9+' : data.unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-[1200] mt-2 w-[min(92vw,360px)] animate-fade-in overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            <button onClick={readAll} className="flex items-center gap-1 text-xs text-blue-500 hover:underline">
              <CheckCheck size={14} /> Mark all read
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {data.items.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">You're all caught up</p>}
            {data.items.map((n) => (
              <button
                key={n.id}
                onClick={() => openItem(n)}
                className={`flex w-full gap-3 border-b border-line/60 px-4 py-3 text-left transition hover:bg-surface2 ${n.is_read ? 'opacity-60' : ''}`}
              >
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[n.type] || DOT.info}`} />
                <span className="flex-1">
                  <span className="block text-sm font-medium">{n.title}</span>
                  <span className="mt-0.5 block text-xs text-muted">{n.message}</span>
                  <span className="mt-1 block text-[11px] text-muted/80">{timeAgo(n.created_at)}</span>
                </span>
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              setOpen(false)
              navigate(`${base}/notifications`)
            }}
            className="w-full py-2.5 text-center text-xs font-semibold text-blue-500 hover:bg-surface2"
          >
            View all notifications
          </button>
        </div>
      )}
    </div>
  )
}
