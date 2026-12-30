import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Brain, CheckCircle2, Clock, FileText, Inbox, PlusCircle, Search, Star } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import ComplaintCard from '../../components/ComplaintCard'
import { EmptyState, ErrorState, PageLoader, SectionTitle, Spinner, StatCard } from '../../components/ui'
import { timeAgo } from '../../utils/format'

export default function StudentDashboard() {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [complaints, setComplaints] = useState(null)
  const [notes, setNotes] = useState([])
  const [error, setError] = useState('')
  const [trackId, setTrackId] = useState('')
  const [tracking, setTracking] = useState(false)

  const load = useCallback(() => {
    setError('')
    Promise.all([api.get('/api/complaints/mine'), api.get('/api/notifications', { params: { limit: 5 } })])
      .then(([c, n]) => {
        setComplaints(c.data)
        setNotes(n.data.items)
      })
      .catch((e) => setError(errorMessage(e)))
  }, [])

  useEffect(load, [load])

  const track = async (e) => {
    e.preventDefault()
    if (!trackId.trim()) return
    setTracking(true)
    try {
      const { data } = await api.get(`/api/complaints/track/${encodeURIComponent(trackId.trim())}`)
      navigate(`/student/complaints/${data.id}`)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setTracking(false)
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!complaints) return <PageLoader />

  const open = complaints.filter((c) => c.status !== 'Resolved').length
  const resolved = complaints.length - open
  const rated = complaints.filter((c) => c.rating)
  const avgRating = rated.length ? (rated.reduce((s, c) => s + c.rating, 0) / rated.length).toFixed(1) : '-'
  const toRate = complaints.filter((c) => c.status === 'Resolved' && !c.rating && !c.is_duplicate)

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="card relative overflow-hidden p-6 sm:p-8">
        <div className="glow pointer-events-none absolute inset-0" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm text-muted">Hello,</p>
            <h1 className="text-3xl font-bold">{user?.name?.split(' ')[0]} 👋</h1>
            <p className="mt-2 max-w-lg text-sm text-muted">
              Spotted something broken on campus? Report it in under a minute. Our AI will sort it and send it to the right team.
            </p>
            <Link to="/student/new" className="btn-primary mt-5">
              <PlusCircle size={18} /> Report a new issue
            </Link>
          </div>
          <form onSubmit={track} className="w-full max-w-sm rounded-2xl border border-line bg-surface2/80 p-4">
            <p className="mb-2 text-sm font-semibold">Track a complaint</p>
            <div className="flex gap-2">
              <input
                className="input font-mono uppercase"
                placeholder="CFX-2026-0001"
                value={trackId}
                onChange={(e) => setTrackId(e.target.value)}
              />
              <button className="btn-primary px-3" disabled={tracking} aria-label="Track">
                {tracking ? <Spinner /> : <Search size={18} />}
              </button>
            </div>
            <p className="mt-2 text-xs text-muted">Enter the tracking ID you received after submitting.</p>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={FileText} label="My complaints" value={complaints.length} tone="blue" />
        <StatCard icon={Clock} label="In progress" value={open} tone="amber" />
        <StatCard icon={CheckCircle2} label="Resolved" value={resolved} tone="emerald" />
        <StatCard icon={Star} label="Avg. rating given" value={avgRating} tone="violet" />
      </div>

      {toRate.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            <Star size={16} className="mr-1.5 inline text-amber-500" />
            {toRate.length} resolved complaint{toRate.length > 1 ? 's are' : ' is'} waiting for your rating.
          </p>
          <Link to={`/student/complaints/${toRate[0].id}`} className="btn-secondary btn-sm">
            Rate now
          </Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionTitle
            icon={Inbox}
            title="Recent complaints"
            action={
              <Link to="/student/complaints" className="flex items-center gap-1 text-sm text-blue-500 hover:underline">
                View all <ArrowRight size={14} />
              </Link>
            }
          />
          {complaints.length === 0 ? (
            <EmptyState
              title="No complaints yet"
              message="When you report an issue it will appear here with live status tracking."
              action={<Link to="/student/new" className="btn-primary">Report your first issue</Link>}
            />
          ) : (
            <div className="space-y-3">
              {complaints.slice(0, 4).map((c) => (
                <ComplaintCard key={c.id} c={c} to={`/student/complaints/${c.id}`} />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card p-5">
            <SectionTitle title="Latest updates" />
            {notes.length === 0 && <p className="text-sm text-muted">No updates yet.</p>}
            <ul className="space-y-4">
              {notes.map((n) => (
                <li key={n.id} className="flex gap-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.is_read ? 'bg-line' : 'bg-blue-500'}`} />
                  <div>
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted">{n.message}</p>
                    <p className="mt-0.5 text-[11px] text-muted/80">{timeAgo(n.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
                <Brain size={16} />
              </span>
              <p className="font-semibold">How the AI helps</p>
            </div>
            <ul className="space-y-2 text-sm text-muted">
              <li>• Detects the category from your description</li>
              <li>• Estimates how urgent the issue is</li>
              <li>• Writes a short summary for the admin</li>
              <li>• Warns you if someone already reported it</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
