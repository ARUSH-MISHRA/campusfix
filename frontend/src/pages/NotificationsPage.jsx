import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { EmptyState, ErrorState, PageHeader, PageLoader } from '../components/ui'
import { formatDate, timeAgo } from '../utils/format'

const DOT = { success: 'bg-emerald-500', warning: 'bg-amber-500', info: 'bg-blue-500' }

export default function NotificationsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const base = user?.role === 'admin' ? '/admin' : '/student'

  const load = useCallback(() => {
    setError('')
    api
      .get('/api/notifications', { params: { limit: 200 } })
      .then(({ data }) => setData(data))
      .catch((e) => setError(errorMessage(e)))
  }, [])

  useEffect(load, [load])

  const open = async (n) => {
    if (!n.is_read) await api.post(`/api/notifications/${n.id}/read`).catch(() => {})
    if (n.complaint_id) navigate(`${base}/complaints/${n.complaint_id}`)
    else load()
  }

  const readAll = async () => {
    await api.post('/api/notifications/read-all').catch(() => {})
    load()
  }

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={data ? `${data.unread} unread` : 'Updates about your complaints'}
        actions={
          <button className="btn-secondary" onClick={readAll}>
            <CheckCheck size={16} /> Mark all as read
          </button>
        }
      />
      {error && <ErrorState message={error} onRetry={load} />}
      {!data && !error && <PageLoader />}
      {data && data.items.length === 0 && (
        <EmptyState icon={Bell} title="No notifications yet" message="You'll be notified here whenever a complaint is updated." />
      )}
      {data && data.items.length > 0 && (
        <div className="card divide-y divide-line overflow-hidden">
          {data.items.map((n) => (
            <button
              key={n.id}
              onClick={() => open(n)}
              className={`flex w-full gap-4 px-5 py-4 text-left transition hover:bg-surface2 ${n.is_read ? 'opacity-60' : ''}`}
            >
              <span className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[n.type] || DOT.info}`} />
              <span className="flex-1">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{n.title}</span>
                  <span className="text-xs text-muted" title={formatDate(n.created_at)}>
                    {timeAgo(n.created_at)}
                  </span>
                </span>
                <span className="mt-1 block text-sm text-muted">{n.message}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
