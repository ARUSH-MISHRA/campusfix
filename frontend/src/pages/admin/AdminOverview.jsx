import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  Flame,
  GitMerge,
  Inbox,
  MapPin,
  Star,
  Timer,
  TrendingUp,
} from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { DonutChart, SimpleBarChart, TrendChart } from '../../components/Charts'
import { CategoryTag, EmptyState, ErrorState, PageHeader, PageLoader, PriorityBadge, SectionTitle, StatCard, StatusBadge } from '../../components/ui'
import { CATEGORY_META, PRIORITY_COLORS, STATUS_COLORS, formatHours, slaText, timeAgo } from '../../utils/format'

const categoryColors = Object.fromEntries(Object.entries(CATEGORY_META).map(([k, v]) => [k, v.color]))

export default function AdminOverview() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setError('')
    api
      .get('/api/admin/overview')
      .then(({ data }) => setData(data))
      .catch((e) => setError(errorMessage(e)))
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 30000) // keep dashboard live during the demo
    return () => clearInterval(t)
  }, [load])

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!data) return <PageLoader label="Loading dashboard..." />
  const k = data.kpis

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin overview"
        subtitle="Real-time view of campus issues, priorities and team performance"
        actions={
          <Link to="/admin/complaints?status=Open" className="btn-primary">
            <Inbox size={16} /> Open queue ({k.pending})
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Inbox} label="Total complaints" value={k.total} hint={`${k.resolution_rate}% resolved`} tone="blue" />
        <StatCard icon={Clock} label="Pending" value={k.pending} hint="Not yet resolved" tone="amber" />
        <StatCard icon={CheckCircle2} label="Resolved" value={k.resolved} hint={`Avg. ${formatHours(k.avg_resolution_hours)}`} tone="emerald" />
        <StatCard icon={Flame} label="High priority" value={k.high_priority} hint={`${k.critical_open} critical open`} tone="rose" />
        <StatCard icon={Timer} label="SLA overdue" value={k.overdue} hint="Past resolution deadline" tone="rose" />
        <StatCard icon={GitMerge} label="Possible duplicates" value={k.duplicates_flagged} hint="Flagged by AI" tone="violet" />
        <StatCard icon={Star} label="Student rating" value={k.avg_rating ? `${k.avg_rating}/5` : '-'} hint="Average after resolution" tone="amber" />
        <StatCard
          icon={Brain}
          label="AI agreement"
          value={k.ai_verified_accuracy !== null ? `${k.ai_verified_accuracy}%` : '-'}
          hint={`Admin agreed with AI category (${k.ai_verified_count} verified)`}
          tone="cyan"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <SectionTitle icon={TrendingUp} title="Monthly trend" />
          <TrendChart data={data.monthly} />
        </div>
        <div className="card p-5">
          <SectionTitle title="Status breakdown" />
          <DonutChart data={data.by_status} colors={STATUS_COLORS} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <SectionTitle title="Complaints by category" />
          <SimpleBarChart data={data.by_category} colors={categoryColors} horizontal height={300} />
        </div>
        <div className="card p-5">
          <SectionTitle title="Open complaints by priority" />
          <SimpleBarChart data={data.by_priority} colors={PRIORITY_COLORS} height={300} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <SectionTitle
            icon={AlertTriangle}
            title="Needs attention (critical or overdue)"
            action={
              <Link to="/admin/complaints?overdue=1" className="flex items-center gap-1 text-sm text-blue-500 hover:underline">
                View overdue <ArrowRight size={14} />
              </Link>
            }
          />
          {data.urgent.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Nothing urgent" message="No critical or overdue complaints right now." />
          ) : (
            <div className="divide-y divide-line">
              {data.urgent.map((c) => {
                const sla = slaText(c.due_at, c.status)
                return (
                  <Link key={c.id} to={`/admin/complaints/${c.id}`} className="flex items-center gap-3 py-3 transition hover:opacity-80">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{c.title}</p>
                      <p className="text-xs text-muted">
                        {c.tracking_id} · {c.location_name}
                      </p>
                    </div>
                    <PriorityBadge priority={c.priority} />
                    <StatusBadge status={c.status} />
                    {sla && <span className={`hidden w-28 text-right text-xs sm:block ${sla.overdue ? 'font-semibold text-rose-500' : 'text-muted'}`}>{sla.text}</span>}
                  </Link>
                )
              })}
            </div>
          )}
        </div>
        <div className="card p-5">
          <SectionTitle
            icon={MapPin}
            title="Problem hotspots"
            action={<Link to="/admin/map" className="text-sm text-blue-500 hover:underline">Map</Link>}
          />
          {data.hotspots.length === 0 && <p className="text-sm text-muted">No open complaints.</p>}
          <ul className="space-y-3">
            {data.hotspots.map((h, i) => (
              <li key={h.location} className="flex items-center gap-3">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-rose-500/10 text-xs font-bold text-rose-500">{i + 1}</span>
                <span className="flex-1 text-sm">{h.location}</span>
                <span className="text-sm font-semibold">{h.count}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="p-5 pb-0">
            <SectionTitle
              title="Department performance"
              action={<Link to="/admin/analytics" className="text-sm text-blue-500 hover:underline">Details</Link>}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-y border-line bg-surface2/60">
                <tr>
                  <th className="table-head">Department</th>
                  <th className="table-head">Open</th>
                  <th className="table-head">Resolved</th>
                  <th className="table-head">Avg. time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.departments.map((d) => (
                  <tr key={d.id}>
                    <td className="table-cell font-medium">{d.name}</td>
                    <td className="table-cell">{d.pending}</td>
                    <td className="table-cell">{d.resolved}</td>
                    <td className="table-cell text-muted">{formatHours(d.avg_resolution_hours)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card p-5">
          <SectionTitle title="Latest complaints" />
          <div className="divide-y divide-line">
            {data.recent.map((c) => (
              <Link key={c.id} to={`/admin/complaints/${c.id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                <CategoryTag category={c.category} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{c.title}</p>
                  <p className="text-xs text-muted">{timeAgo(c.created_at)}</p>
                </div>
                <StatusBadge status={c.status} />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
