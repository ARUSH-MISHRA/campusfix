import { Link } from 'react-router-dom'
import { Clock, MapPin, ThumbsUp } from 'lucide-react'
import { CategoryTag, PriorityBadge, StatusBadge } from './ui'
import { STATUS_FLOW, slaText, timeAgo } from '../utils/format'

/** Compact clickable card used in complaint lists. */
export default function ComplaintCard({ c, to, action }) {
  const progress = (STATUS_FLOW.indexOf(c.status) + 1) / STATUS_FLOW.length
  const sla = slaText(c.due_at, c.status)
  return (
    <div className="card group p-4 transition hover:border-blue-500/40 hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <Link to={to} className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted">{c.tracking_id}</span>
            <StatusBadge status={c.status} />
            <PriorityBadge priority={c.priority} />
            {c.is_duplicate && <span className="badge border-line text-muted">Merged</span>}
          </div>
          <h3 className="truncate font-semibold transition group-hover:text-blue-500">{c.title}</h3>
          {c.ai_summary && <p className="mt-1 line-clamp-2 text-sm text-muted">{c.ai_summary}</p>}
        </Link>
        {action}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        <CategoryTag category={c.category} />
        <span className="flex items-center gap-1">
          <MapPin size={13} /> {c.location_name}
        </span>
        <span className="flex items-center gap-1">
          <Clock size={13} /> {timeAgo(c.created_at)}
        </span>
        {c.upvotes > 0 && (
          <span className="flex items-center gap-1">
            <ThumbsUp size={13} /> {c.upvotes}
          </span>
        )}
        {sla && <span className={sla.overdue ? 'font-semibold text-rose-500' : ''}>SLA {sla.text}</span>}
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface2">
        <div
          className={`h-full rounded-full ${c.status === 'Resolved' ? 'bg-emerald-500' : 'bg-gradient-to-r from-blue-500 to-indigo-500'}`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>
    </div>
  )
}
