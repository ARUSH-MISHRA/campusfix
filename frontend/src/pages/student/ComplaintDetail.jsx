import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, Calendar, Copy, MapPin, MessageSquare, Star, ThumbsUp, Timer } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useMeta } from '../../context/MetaContext'
import { useToast } from '../../context/ToastContext'
import AIInsights, { AIHeader } from '../../components/AIInsights'
import CampusMap from '../../components/CampusMap'
import ImageGallery from '../../components/ImageGallery'
import StarRating from '../../components/StarRating'
import { HistoryList, StatusStepper } from '../../components/StatusTimeline'
import { CategoryTag, ErrorState, PageLoader, PriorityBadge, SectionTitle, Spinner, StatusBadge, VerificationMark } from '../../components/ui'
import { formatDate, slaText } from '../../utils/format'

export default function ComplaintDetail() {
  const { id } = useParams()
  const { meta } = useMeta()
  const toast = useToast()
  const [c, setC] = useState(null)
  const [error, setError] = useState('')
  const [rating, setRating] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    setError('')
    api
      .get(`/api/complaints/${id}`)
      .then(({ data }) => setC(data))
      .catch((e) => setError(errorMessage(e)))
  }, [id])

  useEffect(load, [load])

  const center = useMemo(
    () => (c?.latitude ? [c.latitude, c.longitude] : meta ? [meta.campus.lat, meta.campus.lng] : null),
    [c, meta],
  )

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!c) return <PageLoader />

  const sla = slaText(c.due_at, c.status)
  const canRate = c.is_mine && c.status === 'Resolved' && !c.rating && !c.is_duplicate

  const submitRating = async () => {
    if (!rating) return toast.error('Please select a star rating')
    setSaving(true)
    try {
      const { data } = await api.post(`/api/complaints/${c.id}/feedback`, { rating, feedback })
      setC(data)
      toast.success('Thank you for your feedback!')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const toggleUpvote = async () => {
    try {
      const { data } = await api.post(`/api/complaints/${c.id}/upvote`)
      setC({ ...c, upvotes: data.upvotes, has_upvoted: data.upvoted })
      toast.success(data.upvoted ? 'Marked "Me too". You will get updates.' : 'Support removed')
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <div className="space-y-6">
      <Link to={c.is_mine ? '/student/complaints' : '/student/feed'} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={16} /> Back
      </Link>

      <div className="card p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <button
                className="flex items-center gap-1.5 rounded-lg border border-line bg-surface2 px-2.5 py-1 font-mono text-xs"
                onClick={() => {
                  navigator.clipboard?.writeText(c.tracking_id)
                  toast.info('Tracking ID copied')
                }}
              >
                {c.tracking_id} <Copy size={12} />
              </button>
              <StatusBadge status={c.status} />
              <PriorityBadge priority={c.priority} />
              <VerificationMark verified={c.priority_verified} />
            </div>
            <h1 className="text-2xl font-bold">{c.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
              <CategoryTag category={c.category} verified={c.category_verified} />
              <span className="flex items-center gap-1.5"><MapPin size={15} /> {c.location_name}</span>
              <span className="flex items-center gap-1.5"><Calendar size={15} /> {formatDate(c.created_at)}</span>
              {c.department && <span className="flex items-center gap-1.5"><Building2 size={15} /> {c.department}</span>}
              {sla && (
                <span className={`flex items-center gap-1.5 ${sla.overdue ? 'font-semibold text-rose-500' : ''}`}>
                  <Timer size={15} /> SLA {sla.text}
                </span>
              )}
            </div>
          </div>
          {!c.is_mine && c.status !== 'Resolved' && (
            <button onClick={toggleUpvote} className={c.has_upvoted ? 'btn-success' : 'btn-secondary'}>
              <ThumbsUp size={16} /> {c.has_upvoted ? 'You supported this' : 'Me too'} · {c.upvotes}
            </button>
          )}
          {c.is_mine && c.upvotes > 0 && (
            <span className="badge border-blue-500/30 bg-blue-500/10 text-blue-400">
              <ThumbsUp size={12} /> {c.upvotes} students face this too
            </span>
          )}
        </div>
        <div className="mt-6">
          <StatusStepper status={c.status} />
        </div>
      </div>

      {c.duplicate_of && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
          This complaint was merged with{' '}
          <Link to={`/student/complaints/${c.duplicate_of.id}`} className="font-semibold text-blue-500 hover:underline">
            {c.duplicate_of.tracking_id}
          </Link>{' '}
          because it is the same issue. Follow that complaint for updates.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-5">
            <SectionTitle title="Description" />
            <p className="whitespace-pre-line text-sm leading-relaxed">{c.description}</p>
          </div>

          {c.admin_remarks && (
            <div className="card border-blue-500/30 p-5">
              <SectionTitle icon={MessageSquare} title="Remarks from administration" />
              <p className="text-sm">{c.admin_remarks}</p>
            </div>
          )}

          <div className="card p-5">
            <SectionTitle title="Photos" />
            <ImageGallery images={c.images} />
          </div>

          {(canRate || c.rating) && (
            <div className="card p-5">
              <SectionTitle icon={Star} title={c.rating ? 'Your rating' : 'Rate the fix'} />
              {c.rating ? (
                <div>
                  <StarRating value={c.rating} readOnly />
                  {c.feedback && <p className="mt-2 text-sm text-muted">"{c.feedback}"</p>}
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-muted">How satisfied are you with how this issue was resolved?</p>
                  <StarRating value={rating} onChange={setRating} />
                  <textarea
                    className="input min-h-[80px]"
                    placeholder="Optional comment"
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    maxLength={1000}
                  />
                  <button className="btn-primary" onClick={submitRating} disabled={saving}>
                    {saving && <Spinner />} Submit rating
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="card p-5">
            <SectionTitle title="Timeline" />
            <HistoryList history={c.history} />
          </div>
        </div>

        <div className="space-y-6">
          <div className="card p-5">
            <AIHeader />
            <AIInsights stored={c.ai} compact />
          </div>
          {center && (
            <div className="card p-5">
              <SectionTitle icon={MapPin} title="Location" />
              <CampusMap center={center} complaints={c.latitude ? [c] : []} height={240} zoom={17} linkBase="/student/complaints" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
