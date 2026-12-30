import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  Camera,
  Calendar,
  GitMerge,
  Mail,
  MapPin,
  MessageSquare,
  RefreshCw,
  Star,
  ThumbsUp,
  Timer,
  User,
} from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useMeta } from '../../context/MetaContext'
import { useToast } from '../../context/ToastContext'
import AIInsights, { AIHeader } from '../../components/AIInsights'
import CampusMap from '../../components/CampusMap'
import ImageGallery from '../../components/ImageGallery'
import StarRating from '../../components/StarRating'
import { HistoryList, StatusStepper } from '../../components/StatusTimeline'
import {
  CategoryTag,
  ErrorState,
  Modal,
  PageLoader,
  PriorityBadge,
  SectionTitle,
  Spinner,
  StatusBadge,
  VerificationMark,
} from '../../components/ui'
import { formatDate, slaText } from '../../utils/format'

export default function AdminComplaintDetail() {
  const { id } = useParams()
  const { meta } = useMeta()
  const toast = useToast()
  const fileRef = useRef(null)
  const [c, setC] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [review, setReview] = useState({ category: '', priority: '' })
  const [assign, setAssign] = useState({ department_id: '', note: '' })
  const [statusForm, setStatusForm] = useState({ status: '', note: '' })
  const [remarks, setRemarks] = useState('')
  const [mergeTarget, setMergeTarget] = useState(null)

  const hydrate = useCallback(
    (data) => {
      setC(data)
      setReview({ category: data.category, priority: data.priority })
      setStatusForm({ status: data.status, note: '' })
      setRemarks(data.admin_remarks || '')
      const suggested = meta?.departments.find((d) => d.name === (data.department || data.suggested_department))
      setAssign({ department_id: suggested ? String(suggested.id) : '', note: '' })
    },
    [meta],
  )

  const load = useCallback(() => {
    setError('')
    api
      .get(`/api/admin/complaints/${id}`)
      .then(({ data }) => hydrate(data))
      .catch((e) => setError(errorMessage(e)))
  }, [id, hydrate])

  useEffect(load, [load])

  const center = useMemo(
    () => (c?.latitude ? [c.latitude, c.longitude] : meta ? [meta.campus.lat, meta.campus.lng] : null),
    [c, meta],
  )

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!c || !meta) return <PageLoader />

  /** Runs an admin action, refreshes the detail (similar complaints included) and shows a toast. */
  const run = async (key, request, successMsg) => {
    setBusy(key)
    try {
      await request()
      const { data } = await api.get(`/api/admin/complaints/${id}`)
      hydrate(data)
      toast.success(successMsg)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy('')
    }
  }

  const saveReview = () =>
    run(
      'review',
      () =>
        api.patch(`/api/admin/complaints/${c.id}`, {
          category: review.category,
          priority: review.priority,
          verify_category: true,
          verify_priority: true,
        }),
      'Category and priority verified',
    )

  const doAssign = () => {
    if (!assign.department_id) return toast.error('Choose a department')
    run(
      'assign',
      () => api.post(`/api/admin/complaints/${c.id}/assign`, { department_id: Number(assign.department_id), note: assign.note || null }),
      'Department assigned and student notified',
    )
  }

  const updateStatus = () => {
    if (statusForm.status === c.status) return toast.info('Status is unchanged')
    run(
      'status',
      () => api.patch(`/api/admin/complaints/${c.id}`, { status: statusForm.status, note: statusForm.note || null }),
      `Status changed to ${statusForm.status}`,
    )
  }

  const saveRemarks = () =>
    run('remarks', () => api.patch(`/api/admin/complaints/${c.id}`, { admin_remarks: remarks }), 'Remarks saved')

  const uploadFix = (file) => {
    if (!file) return
    const fd = new FormData()
    fd.append('image', file)
    run('photo', () => api.post(`/api/admin/complaints/${c.id}/resolution-image`, fd), '"After" photo uploaded')
  }

  const confirmMerge = () =>
    run(
      'merge',
      () => api.post(`/api/admin/complaints/${c.id}/mark-duplicate`, { duplicate_of_id: mergeTarget.id }),
      `Merged into ${mergeTarget.tracking_id}`,
    ).then(() => setMergeTarget(null))

  const sla = slaText(c.due_at, c.status)
  const isAIChanged = c.ai.category && c.ai.category !== c.category

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/admin/complaints" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
          <ArrowLeft size={16} /> All complaints
        </Link>
        <button className="btn-ghost btn-sm" onClick={load}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Header */}
      <div className="card p-5 sm:p-6">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-line bg-surface2 px-2.5 py-1 font-mono text-xs">{c.tracking_id}</span>
          <StatusBadge status={c.status} />
          <PriorityBadge priority={c.priority} />
          {c.upvotes > 0 && (
            <span className="badge border-blue-500/30 bg-blue-500/10 text-blue-400">
              <ThumbsUp size={12} /> {c.upvotes} "Me too"
            </span>
          )}
          {c.overdue && <span className="badge border-rose-500/40 bg-rose-500/15 text-rose-500"><Timer size={12} /> SLA overdue</span>}
        </div>
        <h1 className="text-2xl font-bold">{c.title}</h1>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
          <CategoryTag category={c.category} verified={c.category_verified} />
          <span className="flex items-center gap-1.5"><MapPin size={15} /> {c.location_name}</span>
          <span className="flex items-center gap-1.5"><Calendar size={15} /> {formatDate(c.created_at)}</span>
          <span className="flex items-center gap-1.5"><Building2 size={15} /> {c.department || 'Not assigned'}</span>
          {sla && <span className={`flex items-center gap-1.5 ${sla.overdue ? 'font-semibold text-rose-500' : ''}`}><Timer size={15} /> {sla.text}</span>}
        </div>
        <div className="mt-6"><StatusStepper status={c.status} /></div>
      </div>

      {c.duplicate_of && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
          Merged as a duplicate of{' '}
          <Link className="font-semibold text-blue-500 hover:underline" to={`/admin/complaints/${c.duplicate_of.id}`}>{c.duplicate_of.tracking_id}</Link>.
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        {/* Left: information */}
        <div className="space-y-6 xl:col-span-2">
          <div className="card p-5">
            <SectionTitle title="Description" />
            <p className="whitespace-pre-line text-sm leading-relaxed">{c.description}</p>
            <p className="mt-3 text-xs text-muted">Student-selected urgency: <span className="font-semibold capitalize text-fg">{c.urgency}</span></p>
          </div>

          {/* Duplicate detection */}
          <div className="card p-5">
            <SectionTitle icon={GitMerge} title="AI duplicate check" />
            {c.similar.length === 0 ? (
              <p className="text-sm text-muted">No similar open complaints found.</p>
            ) : (
              <div className="space-y-2">
                {c.similar.map((s) => (
                  <div key={s.id} className="flex flex-col gap-3 rounded-xl border border-line bg-surface2 p-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`badge ${s.label === 'Likely duplicate' ? 'border-rose-500/40 bg-rose-500/10 text-rose-500' : 'border-amber-500/40 bg-amber-500/10 text-amber-500'}`}>
                          {s.label} · {Math.round(s.similarity * 100)}%
                        </span>
                        <Link to={`/admin/complaints/${s.id}`} className="font-mono text-xs text-blue-500 hover:underline">{s.tracking_id}</Link>
                        <StatusBadge status={s.status} />
                      </div>
                      <p className="mt-1 truncate text-sm font-medium">{s.title}</p>
                      <p className="text-xs text-muted">
                        {s.location} · text similarity {Math.round(s.text_similarity * 100)}%{s.same_location ? ' · same location' : ''}
                      </p>
                    </div>
                    {!c.duplicate_of && c.status !== 'Resolved' && (
                      <button className="btn-secondary btn-sm" onClick={() => setMergeTarget(s)}>
                        <GitMerge size={13} /> Merge into this
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <SectionTitle
              icon={Camera}
              title="Photos"
              action={
                <>
                  <button className="btn-secondary btn-sm" onClick={() => fileRef.current?.click()} disabled={busy === 'photo'}>
                    {busy === 'photo' ? <Spinner size={14} /> : <Camera size={14} />} Upload "after" photo
                  </button>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { uploadFix(e.target.files?.[0]); e.target.value = '' }} />
                </>
              }
            />
            <ImageGallery images={c.images} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-5">
              <SectionTitle title="Timeline" />
              <HistoryList history={c.history} />
            </div>
            <div className="card p-5">
              <SectionTitle icon={MapPin} title="Location" />
              <CampusMap center={center} complaints={c.latitude ? [c] : []} height={260} zoom={17} />
            </div>
          </div>
        </div>

        {/* Right: actions */}
        <div className="space-y-6">
          <div className="card p-5">
            <SectionTitle icon={BadgeCheck} title="Verify AI prediction" />
            {isAIChanged && (
              <p className="mb-3 rounded-lg bg-surface2 px-3 py-2 text-xs text-muted">
                AI originally predicted <b className="text-fg">{c.ai.category}</b>
                {c.ai.details?.student_changed_category ? ' (student changed it)' : ''}.
              </p>
            )}
            <div className="space-y-3">
              <div>
                <label className="label flex items-center justify-between">Category <VerificationMark verified={c.category_verified} /></label>
                <select className="input" value={review.category} onChange={(e) => setReview({ ...review, category: e.target.value })}>
                  {meta.categories.map((x) => <option key={x}>{x}</option>)}
                </select>
              </div>
              <div>
                <label className="label flex items-center justify-between">Priority <VerificationMark verified={c.priority_verified} /></label>
                <select className="input" value={review.priority} onChange={(e) => setReview({ ...review, priority: e.target.value })}>
                  {meta.priorities.map((x) => <option key={x}>{x}</option>)}
                </select>
              </div>
              <button className="btn-primary w-full" onClick={saveReview} disabled={busy === 'review'}>
                {busy === 'review' ? <Spinner /> : <BadgeCheck size={16} />} Confirm & verify
              </button>
              <p className="text-[11px] text-muted">Verified complaints are used as training data when the AI model is retrained.</p>
            </div>
          </div>

          <div className="card p-5">
            <SectionTitle icon={Building2} title="Assign department" />
            <div className="space-y-3">
              <select className="input" value={assign.department_id} onChange={(e) => setAssign({ ...assign, department_id: e.target.value })}>
                <option value="">Select department</option>
                {meta.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}{d.name === c.suggested_department ? '  (suggested)' : ''}
                  </option>
                ))}
              </select>
              <input className="input" placeholder="Instruction for the team (optional)" value={assign.note} onChange={(e) => setAssign({ ...assign, note: e.target.value })} />
              <button className="btn-secondary w-full" onClick={doAssign} disabled={busy === 'assign'}>
                {busy === 'assign' && <Spinner />} {c.department ? 'Reassign' : 'Assign'}
              </button>
              {c.assignments.length > 0 && (
                <ul className="space-y-1 border-t border-line pt-3 text-xs text-muted">
                  {c.assignments.map((a) => (
                    <li key={a.id}>• {a.department} — {formatDate(a.assigned_at)}{a.note ? ` (${a.note})` : ''}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="card p-5">
            <SectionTitle title="Update status" />
            <div className="space-y-3">
              <select className="input" value={statusForm.status} onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}>
                {meta.statuses.map((s) => <option key={s}>{s}</option>)}
              </select>
              <input className="input" placeholder="Note shown in the timeline (optional)" value={statusForm.note} onChange={(e) => setStatusForm({ ...statusForm, note: e.target.value })} />
              <button className="btn-primary w-full" onClick={updateStatus} disabled={busy === 'status'}>
                {busy === 'status' && <Spinner />} Update status
              </button>
            </div>
          </div>

          <div className="card p-5">
            <SectionTitle icon={MessageSquare} title="Admin remarks" />
            <textarea className="input min-h-[90px]" placeholder="Visible to the student" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={2000} />
            <button className="btn-secondary mt-3 w-full" onClick={saveRemarks} disabled={busy === 'remarks'}>
              {busy === 'remarks' && <Spinner />} Save remarks
            </button>
          </div>

          <div className="card p-5">
            <AIHeader title="AI analysis" />
            <AIInsights stored={c.ai} />
          </div>

          {c.reporter && (
            <div className="card p-5">
              <SectionTitle icon={User} title="Reported by" />
              <p className="font-semibold">{c.reporter.name}</p>
              {c.reporter.student_id && <p className="text-sm text-muted">{c.reporter.student_id}</p>}
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Mail size={14} /> {c.reporter.email}</p>
            </div>
          )}

          {c.rating && (
            <div className="card p-5">
              <SectionTitle icon={Star} title="Student feedback" />
              <StarRating value={c.rating} readOnly size={20} />
              {c.feedback && <p className="mt-2 text-sm text-muted">"{c.feedback}"</p>}
            </div>
          )}
        </div>
      </div>

      <Modal open={Boolean(mergeTarget)} onClose={() => setMergeTarget(null)} title="Merge duplicate complaint?">
        {mergeTarget && (
          <>
            <p className="text-sm text-muted">
              <b className="text-fg">{c.tracking_id}</b> will be closed and linked to <b className="text-fg">{mergeTarget.tracking_id}</b>. The student will be
              notified to follow the original complaint.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setMergeTarget(null)}>Cancel</button>
              <button className="btn-primary" onClick={confirmMerge} disabled={busy === 'merge'}>
                {busy === 'merge' && <Spinner />} Merge
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}
