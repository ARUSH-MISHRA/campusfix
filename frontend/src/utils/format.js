import {
  Construction,
  Droplets,
  HelpCircle,
  Lightbulb,
  School,
  ShowerHead,
  Trash2,
  Zap,
} from 'lucide-react'

export const STATUS_FLOW = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved']

export const PRIORITY_STYLES = {
  Low: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
  Medium: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
  High: 'bg-orange-500/10 text-orange-500 border-orange-500/30',
  Critical: 'bg-rose-500/15 text-rose-500 border-rose-500/40',
}
export const PRIORITY_COLORS = { Low: '#64748b', Medium: '#f59e0b', High: '#f97316', Critical: '#f43f5e' }

export const STATUS_STYLES = {
  Submitted: 'bg-sky-500/10 text-sky-400 border-sky-500/30',
  'Under Review': 'bg-violet-500/10 text-violet-400 border-violet-500/30',
  Assigned: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
  'In Progress': 'bg-amber-500/10 text-amber-500 border-amber-500/30',
  Resolved: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
}
export const STATUS_COLORS = {
  Submitted: '#38bdf8',
  'Under Review': '#a78bfa',
  Assigned: '#818cf8',
  'In Progress': '#f59e0b',
  Resolved: '#10b981',
}

export const CATEGORY_META = {
  Electrical: { icon: Zap, color: '#eab308' },
  Streetlights: { icon: Lightbulb, color: '#6366f1' },
  'Water Leakage': { icon: Droplets, color: '#0ea5e9' },
  Washroom: { icon: ShowerHead, color: '#14b8a6' },
  'Waste & Dustbins': { icon: Trash2, color: '#84cc16' },
  'Roads & Pathways': { icon: Construction, color: '#f97316' },
  'Classroom Maintenance': { icon: School, color: '#a855f7' },
  Other: { icon: HelpCircle, color: '#64748b' },
}
export const categoryMeta = (c) => CATEGORY_META[c] || CATEGORY_META.Other

export const CHART_PALETTE = ['#3b82f6', '#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#f97316', '#a855f7', '#f43f5e']

export function formatDate(iso, withTime = true) {
  if (!iso) return '-'
  const d = new Date(iso)
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

export function timeAgo(iso) {
  if (!iso) return ''
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hr${h > 1 ? 's' : ''} ago`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d} day${d > 1 ? 's' : ''} ago`
  const mo = Math.floor(d / 30)
  return `${mo} month${mo > 1 ? 's' : ''} ago`
}

/** "in 5 hrs" / "3 hrs overdue" for SLA deadlines */
export function slaText(dueIso, status) {
  if (!dueIso || status === 'Resolved') return null
  const diffH = (new Date(dueIso).getTime() - Date.now()) / 36e5
  const abs = Math.abs(diffH)
  const txt = abs >= 48 ? `${Math.round(abs / 24)} days` : `${Math.max(1, Math.round(abs))} hrs`
  return diffH < 0 ? { text: `${txt} overdue`, overdue: true } : { text: `due in ${txt}`, overdue: false }
}

export function formatHours(h) {
  if (h === null || h === undefined) return '-'
  if (h < 48) return `${Math.round(h)} hrs`
  return `${(h / 24).toFixed(1)} days`
}

export const pct = (x) => (x === null || x === undefined ? '-' : `${Math.round(x * 100)}%`)
