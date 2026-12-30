/* Small reusable UI building blocks used across the app. */
import { AlertTriangle, BadgeCheck, Inbox, Loader2, RefreshCw, Sparkles } from 'lucide-react'
import { PRIORITY_STYLES, STATUS_STYLES, categoryMeta } from '../utils/format'

export function Spinner({ size = 18, className = '' }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />
}

export function PageLoader({ label = 'Loading...' }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted">
      <Spinner size={28} className="text-blue-500" />
      <p className="text-sm">{label}</p>
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-blue-500/10 text-blue-500">
        <Icon size={26} />
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-muted">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/5 px-6 py-10 text-center">
      <AlertTriangle className="text-rose-500" />
      <p className="text-sm">{message}</p>
      {onRetry && (
        <button className="btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={14} /> Try again
        </button>
      )}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold sm:text-[1.7rem]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function PriorityBadge({ priority }) {
  return <span className={`badge ${PRIORITY_STYLES[priority] || PRIORITY_STYLES.Low}`}>{priority}</span>
}

export function StatusBadge({ status }) {
  return <span className={`badge ${STATUS_STYLES[status] || STATUS_STYLES.Submitted}`}>{status}</span>
}

export function CategoryTag({ category, verified, size = 'sm' }) {
  const { icon: Icon, color } = categoryMeta(category)
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
      <span className="grid h-6 w-6 place-items-center rounded-lg" style={{ background: `${color}22`, color }}>
        <Icon size={14} />
      </span>
      {category}
      {verified !== undefined && <VerificationMark verified={verified} />}
    </span>
  )
}

/** Shows whether a value is an AI prediction or verified by an admin. */
export function VerificationMark({ verified }) {
  return verified ? (
    <span title="Verified by administrator" className="badge border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
      <BadgeCheck size={12} /> Verified
    </span>
  ) : (
    <span title="AI prediction - not yet verified" className="badge border-blue-500/30 bg-blue-500/10 text-blue-400">
      <Sparkles size={12} /> AI
    </span>
  )
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'blue' }) {
  const tones = {
    blue: 'from-blue-500/20 to-blue-500/0 text-blue-500',
    indigo: 'from-indigo-500/20 to-indigo-500/0 text-indigo-400',
    amber: 'from-amber-500/20 to-amber-500/0 text-amber-500',
    emerald: 'from-emerald-500/20 to-emerald-500/0 text-emerald-500',
    rose: 'from-rose-500/20 to-rose-500/0 text-rose-500',
    cyan: 'from-cyan-500/20 to-cyan-500/0 text-cyan-500',
    violet: 'from-violet-500/20 to-violet-500/0 text-violet-400',
  }
  return (
    <div className="card relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className={`absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br ${tones[tone]} blur-xl`} />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
          <p className="mt-2 font-display text-3xl font-bold">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
        </div>
        {Icon && (
          <div className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${tones[tone]}`}>
            <Icon size={20} />
          </div>
        )}
      </div>
    </div>
  )
}

export function SectionTitle({ icon: Icon, title, action }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        {Icon && <Icon size={18} className="text-blue-500" />}
        {title}
      </h2>
      {action}
    </div>
  )
}

export function ProgressBar({ value, color = '#3b82f6' }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface2">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.min(100, Math.max(0, value * 100))}%`, background: color }}
      />
    </div>
  )
}

export function Modal({ open, onClose, title, children, wide = false }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className={`card w-full animate-fade-in p-6 ${wide ? 'max-w-4xl' : 'max-w-md'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {title && <h3 className="mb-4 text-lg font-semibold">{title}</h3>}
        {children}
      </div>
    </div>
  )
}
