import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PlusCircle, Search } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import ComplaintCard from '../../components/ComplaintCard'
import { EmptyState, ErrorState, PageHeader, PageLoader } from '../../components/ui'
import { STATUS_FLOW } from '../../utils/format'

const TABS = ['All', ...STATUS_FLOW]

export default function MyComplaints() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('All')
  const [q, setQ] = useState('')

  const load = useCallback(() => {
    setError('')
    api
      .get('/api/complaints/mine')
      .then(({ data }) => setItems(data))
      .catch((e) => setError(errorMessage(e)))
  }, [])

  useEffect(load, [load])

  const filtered = useMemo(() => {
    if (!items) return []
    const term = q.trim().toLowerCase()
    return items.filter(
      (c) =>
        (tab === 'All' || c.status === tab) &&
        (!term || [c.title, c.tracking_id, c.location_name, c.category].join(' ').toLowerCase().includes(term)),
    )
  }, [items, tab, q])

  return (
    <div>
      <PageHeader
        title="My complaints"
        subtitle="Complete history of everything you have reported"
        actions={
          <Link to="/student/new" className="btn-primary">
            <PlusCircle size={18} /> New complaint
          </Link>
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => {
            const count = items ? (t === 'All' ? items.length : items.filter((c) => c.status === t).length) : 0
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  tab === t ? 'border-blue-500 bg-blue-500/15 text-blue-400' : 'border-line text-muted hover:text-fg'
                }`}
              >
                {t} <span className="opacity-70">({count})</span>
              </button>
            )
          })}
        </div>
        <div className="relative w-full lg:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search title, ID, location..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!items && !error && <PageLoader />}
      {items && filtered.length === 0 && (
        <EmptyState
          title={items.length === 0 ? 'You have not reported anything yet' : 'No complaints match this filter'}
          message={items.length === 0 ? 'Report your first campus issue and track it here.' : 'Try another status or search term.'}
          action={items.length === 0 && <Link to="/student/new" className="btn-primary">Report an issue</Link>}
        />
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((c) => (
          <ComplaintCard key={c.id} c={c} to={`/student/complaints/${c.id}`} />
        ))}
      </div>
    </div>
  )
}
