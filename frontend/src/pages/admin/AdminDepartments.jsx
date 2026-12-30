import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Mail, Star, Timer, User } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { CategoryTag, ErrorState, PageHeader, PageLoader, ProgressBar } from '../../components/ui'
import { formatHours } from '../../utils/format'

export default function AdminDepartments() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setError('')
    api
      .get('/api/admin/departments')
      .then(({ data }) => setItems(data))
      .catch((e) => setError(errorMessage(e)))
  }, [])

  useEffect(load, [load])

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!items) return <PageLoader />

  return (
    <div>
      <PageHeader title="Maintenance departments" subtitle="Teams that receive and resolve complaints" />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {items.map((d) => (
          <div key={d.id} className="card flex flex-col p-5">
            <div className="flex items-start gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-blue-500/20 to-indigo-500/10 text-blue-500">
                <Building2 size={22} />
              </div>
              <div>
                <h3 className="font-semibold">{d.name}</h3>
                <p className="text-xs text-muted">{d.description}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {d.categories.map((c) => <CategoryTag key={c} category={c} />)}
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-surface2 p-2.5">
                <p className="text-lg font-bold">{d.total}</p>
                <p className="text-[11px] text-muted">Assigned</p>
              </div>
              <div className="rounded-xl bg-surface2 p-2.5">
                <p className="text-lg font-bold text-amber-500">{d.pending}</p>
                <p className="text-[11px] text-muted">Pending</p>
              </div>
              <div className="rounded-xl bg-surface2 p-2.5">
                <p className="text-lg font-bold text-emerald-500">{d.resolved}</p>
                <p className="text-[11px] text-muted">Resolved</p>
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>Resolution rate</span>
                <span>{d.resolution_rate}%</span>
              </div>
              <ProgressBar value={d.resolution_rate / 100} color="#10b981" />
            </div>
            <div className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm text-muted">
              <p className="flex items-center gap-2"><User size={14} /> {d.head_name}</p>
              <p className="flex items-center gap-2"><Mail size={14} /> {d.contact_email}</p>
              <p className="flex items-center gap-2"><Timer size={14} /> Avg. resolution: {formatHours(d.avg_resolution_hours)}</p>
              <p className="flex items-center gap-2"><Star size={14} /> Rating: {d.avg_rating ? `${d.avg_rating}/5` : '-'}</p>
              {d.overdue > 0 && <p className="font-semibold text-rose-500">{d.overdue} overdue complaint{d.overdue > 1 ? 's' : ''}</p>}
            </div>
            <Link to={`/admin/complaints?department_id=${d.id}`} className="btn-secondary mt-5">
              View complaints
            </Link>
          </div>
        ))}
      </div>
    </div>
  )
}
