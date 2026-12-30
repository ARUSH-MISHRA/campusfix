import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Filter, GitMerge, Image as ImageIcon, Search, ThumbsUp, Timer, X } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useMeta } from '../../context/MetaContext'
import { CategoryTag, EmptyState, ErrorState, PageHeader, PageLoader, PriorityBadge, StatusBadge, VerificationMark } from '../../components/ui'
import { slaText, timeAgo } from '../../utils/format'

const FILTER_KEYS = ['status', 'category', 'priority', 'department_id', 'q', 'overdue', 'duplicates']

export default function AdminComplaints() {
  const { meta } = useMeta()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState(params.get('q') || '')

  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || '']))

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const load = useCallback(() => {
    setError('')
    const query = {}
    FILTER_KEYS.forEach((k) => {
      const v = params.get(k)
      if (v) query[k] = k === 'overdue' || k === 'duplicates' ? true : v
    })
    api
      .get('/api/admin/complaints', { params: query })
      .then(({ data }) => setItems(data))
      .catch((e) => setError(errorMessage(e)))
  }, [params])

  useEffect(load, [load])

  // Debounced search box
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get('q') || '') !== search) setFilter('q', search)
    }, 400)
    return () => clearTimeout(t)
  }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  const anyFilter = FILTER_KEYS.some((k) => filters[k])

  return (
    <div>
      <PageHeader title="Complaints" subtitle={items ? `${items.length} complaint${items.length === 1 ? '' : 's'} found` : 'All campus complaints'} />

      <div className="card mb-5 space-y-3 p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input pl-9" placeholder="Search by title, tracking ID, location or description" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[720px]">
            <select className="input" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
              <option value="">All statuses</option>
              <option value="Open">Open (not resolved)</option>
              {meta?.statuses.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select className="input" value={filters.category} onChange={(e) => setFilter('category', e.target.value)}>
              <option value="">All categories</option>
              {meta?.categories.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select className="input" value={filters.priority} onChange={(e) => setFilter('priority', e.target.value)}>
              <option value="">All priorities</option>
              {meta?.priorities.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select className="input" value={filters.department_id} onChange={(e) => setFilter('department_id', e.target.value)}>
              <option value="">All departments</option>
              {meta?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Filter size={14} className="text-muted" />
          <button
            onClick={() => setFilter('overdue', filters.overdue ? '' : '1')}
            className={`badge ${filters.overdue ? 'border-rose-500/40 bg-rose-500/15 text-rose-500' : 'border-line text-muted'}`}
          >
            <Timer size={12} /> SLA overdue
          </button>
          <button
            onClick={() => setFilter('duplicates', filters.duplicates ? '' : '1')}
            className={`badge ${filters.duplicates ? 'border-violet-500/40 bg-violet-500/15 text-violet-400' : 'border-line text-muted'}`}
          >
            <GitMerge size={12} /> Possible duplicates
          </button>
          {anyFilter && (
            <button
              onClick={() => {
                setSearch('')
                setParams({}, { replace: true })
              }}
              className="badge border-line text-muted hover:text-fg"
            >
              <X size={12} /> Clear filters
            </button>
          )}
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!items && !error && <PageLoader />}
      {items && items.length === 0 && <EmptyState title="No complaints found" message="Try changing the filters." />}

      {items && items.length > 0 && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px]">
              <thead className="border-b border-line bg-surface2/60">
                <tr>
                  <th className="table-head">Complaint</th>
                  <th className="table-head">Category</th>
                  <th className="table-head">Priority</th>
                  <th className="table-head">Status</th>
                  <th className="table-head">Department</th>
                  <th className="table-head">SLA</th>
                  <th className="table-head">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((c) => {
                  const sla = slaText(c.due_at, c.status)
                  return (
                    <tr key={c.id} onClick={() => navigate(`/admin/complaints/${c.id}`)} className="cursor-pointer transition hover:bg-surface2/70">
                      <td className="table-cell max-w-xs">
                        <p className="font-mono text-[11px] text-muted">{c.tracking_id}</p>
                        <p className="truncate font-medium">{c.title}</p>
                        <p className="flex items-center gap-3 text-xs text-muted">
                          <span className="truncate">{c.location_name}</span>
                          {c.image_count > 0 && <span className="flex items-center gap-0.5"><ImageIcon size={11} />{c.image_count}</span>}
                          {c.upvotes > 0 && <span className="flex items-center gap-0.5"><ThumbsUp size={11} />{c.upvotes}</span>}
                        </p>
                      </td>
                      <td className="table-cell">
                        <div className="flex flex-col items-start gap-1">
                          <CategoryTag category={c.category} />
                          <VerificationMark verified={c.category_verified} />
                        </div>
                      </td>
                      <td className="table-cell"><PriorityBadge priority={c.priority} /></td>
                      <td className="table-cell"><StatusBadge status={c.status} /></td>
                      <td className="table-cell text-xs text-muted">{c.department || 'Not assigned'}</td>
                      <td className={`table-cell text-xs ${sla?.overdue ? 'font-semibold text-rose-500' : 'text-muted'}`}>
                        {c.status === 'Resolved' ? (c.is_duplicate ? 'Merged' : 'Done') : sla?.text}
                      </td>
                      <td className="table-cell text-xs text-muted">{timeAgo(c.created_at)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
