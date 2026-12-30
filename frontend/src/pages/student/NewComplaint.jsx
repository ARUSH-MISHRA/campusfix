import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Copy, GitMerge, MapPin, Send, Sparkles, ThumbsUp, Wand2 } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useMeta } from '../../context/MetaContext'
import { useToast } from '../../context/ToastContext'
import AIInsights, { AIHeader } from '../../components/AIInsights'
import CampusMap from '../../components/CampusMap'
import ImageUploader from '../../components/ImageUploader'
import { PageHeader, PageLoader, PriorityBadge, Spinner } from '../../components/ui'

const URGENCY = [
  { value: 'low', label: 'Can wait', hint: 'Minor inconvenience' },
  { value: 'normal', label: 'Normal', hint: 'Needs fixing soon' },
  { value: 'urgent', label: 'Urgent', hint: 'Safety risk / blocks work' },
]

export default function NewComplaint() {
  const { meta } = useMeta()
  const toast = useToast()
  const [params] = useSearchParams()

  const [form, setForm] = useState({ title: '', description: '', location_name: '', urgency: 'normal', category: '' })
  const [picked, setPicked] = useState(null) // [lat, lng]
  const [files, setFiles] = useState([])
  const [categoryTouched, setCategoryTouched] = useState(false)
  const [analysis, setAnalysis] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState({})
  const [created, setCreated] = useState(null)
  const [supported, setSupported] = useState({})
  const debounce = useRef(null)

  // QR code links open this page with ?location=<name>
  useEffect(() => {
    const loc = params.get('location')
    if (loc && meta) {
      const found = meta.locations.find((l) => l.name === loc)
      if (found) {
        setForm((f) => ({ ...f, location_name: found.name }))
        setPicked([found.lat, found.lng])
      }
    }
  }, [params, meta])

  // Live AI analysis while the student types (debounced)
  useEffect(() => {
    clearTimeout(debounce.current)
    if (form.description.trim().length < 15) {
      setAnalysis(null)
      return
    }
    debounce.current = setTimeout(async () => {
      setAnalyzing(true)
      try {
        const { data } = await api.post('/api/ai/analyze', {
          title: form.title,
          description: form.description,
          location_name: form.location_name || null,
          urgency: form.urgency,
        })
        setAnalysis(data)
        if (!categoryTouched) setForm((f) => ({ ...f, category: data.category.category }))
      } catch {
        /* AI preview is optional; ignore errors while typing */
      } finally {
        setAnalyzing(false)
      }
    }, 700)
    return () => clearTimeout(debounce.current)
  }, [form.title, form.description, form.location_name, form.urgency]) // eslint-disable-line react-hooks/exhaustive-deps

  const center = useMemo(() => (meta ? [meta.campus.lat, meta.campus.lng] : null), [meta])

  if (!meta) return <PageLoader />

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const chooseLocation = (name) => {
    setForm({ ...form, location_name: name })
    const loc = meta.locations.find((l) => l.name === name)
    if (loc) setPicked([loc.lat, loc.lng])
  }

  const onMapPick = (p) => {
    setPicked([p.lat, p.lng])
    if (p.name) setForm((f) => ({ ...f, location_name: p.name }))
    else {
      // Choose the nearest known location as the label
      let best = null
      let bestD = Infinity
      for (const l of meta.locations) {
        const d = (l.lat - p.lat) ** 2 + (l.lng - p.lng) ** 2
        if (d < bestD) {
          bestD = d
          best = l
        }
      }
      if (best) setForm((f) => ({ ...f, location_name: f.location_name || `Near ${best.name}` }))
    }
  }

  const validate = () => {
    const e = {}
    if (form.title.trim().length < 5) e.title = 'Title must be at least 5 characters'
    if (form.description.trim().length < 15) e.description = 'Please describe the problem (at least 15 characters)'
    if (!form.location_name) e.location_name = 'Select a location or click on the map'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!validate()) return toast.error('Please fix the highlighted fields')
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('title', form.title.trim())
      fd.append('description', form.description.trim())
      fd.append('location_name', form.location_name)
      fd.append('urgency', form.urgency)
      if (form.category) fd.append('category', form.category)
      if (picked) {
        fd.append('latitude', picked[0])
        fd.append('longitude', picked[1])
      }
      files.forEach((f) => fd.append('images', f))
      const { data } = await api.post('/api/complaints', fd)
      setCreated(data)
      toast.success(`Complaint submitted! Tracking ID ${data.tracking_id}`)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const support = async (dup) => {
    try {
      const { data } = await api.post(`/api/complaints/${dup.id}/upvote`)
      setSupported((s) => ({ ...s, [dup.id]: data.upvoted }))
      toast.success(data.upvoted ? `You supported ${dup.tracking_id}. You'll get its updates.` : 'Support removed')
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  // ---------- Success screen ----------
  if (created) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="card animate-fade-in p-8 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500/15 text-emerald-500">
            <CheckCircle2 size={34} />
          </div>
          <h1 className="mt-4 text-2xl font-bold">Complaint submitted</h1>
          <p className="mt-1 text-sm text-muted">Save your tracking ID to follow the progress.</p>
          <div className="mx-auto mt-6 flex max-w-sm items-center justify-between gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3">
            <span className="font-mono text-xl font-bold tracking-wider">{created.tracking_id}</span>
            <button
              className="btn-ghost btn-sm"
              onClick={() => {
                navigator.clipboard?.writeText(created.tracking_id)
                toast.info('Tracking ID copied')
              }}
            >
              <Copy size={14} /> Copy
            </button>
          </div>
          <div className="mt-6 grid gap-3 text-left sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-surface2 p-3">
              <p className="text-xs text-muted">Category</p>
              <p className="text-sm font-semibold">{created.category}</p>
            </div>
            <div className="rounded-xl border border-line bg-surface2 p-3">
              <p className="text-xs text-muted">AI priority</p>
              <PriorityBadge priority={created.priority} />
            </div>
            <div className="rounded-xl border border-line bg-surface2 p-3">
              <p className="text-xs text-muted">Status</p>
              <p className="text-sm font-semibold">{created.status}</p>
            </div>
          </div>
          {created.ai?.summary && (
            <p className="mt-4 rounded-xl border border-line bg-surface2 p-3 text-left text-sm">
              <span className="font-semibold">AI summary: </span>
              {created.ai.summary}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={`/student/complaints/${created.id}`} className="btn-primary">Track this complaint</Link>
            <button
              className="btn-secondary"
              onClick={() => {
                setCreated(null)
                setForm({ title: '', description: '', location_name: '', urgency: 'normal', category: '' })
                setFiles([])
                setPicked(null)
                setAnalysis(null)
                setCategoryTouched(false)
              }}
            >
              Report another issue
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ---------- Form ----------
  const duplicates = analysis?.duplicates || []
  return (
    <div>
      <PageHeader title="Report an issue" subtitle="Describe the problem. AI will suggest the category and priority as you type." />
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <div className="card space-y-5 p-5">
            <div>
              <label className="label">Title</label>
              <input
                className="input"
                placeholder="e.g. Water leaking from ceiling in library"
                value={form.title}
                onChange={set('title')}
                maxLength={150}
              />
              {errors.title && <p className="mt-1 text-xs text-rose-500">{errors.title}</p>}
            </div>
            <div>
              <label className="label">Description</label>
              <textarea
                className="input min-h-[140px] resize-y"
                placeholder="What is the problem? Since when? Is anyone at risk? (English or Hinglish both work)"
                value={form.description}
                onChange={set('description')}
                maxLength={3000}
              />
              <div className="mt-1 flex justify-between text-xs">
                <span className="text-rose-500">{errors.description}</span>
                <span className="text-muted">{form.description.length}/3000</span>
              </div>
            </div>
            <div>
              <label className="label">How urgent is it?</label>
              <div className="grid grid-cols-3 gap-2">
                {URGENCY.map((u) => (
                  <button
                    type="button"
                    key={u.value}
                    onClick={() => setForm({ ...form, urgency: u.value })}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      form.urgency === u.value ? 'border-blue-500 bg-blue-500/10 ring-2 ring-blue-500/20' : 'border-line bg-surface2 hover:border-blue-500/40'
                    }`}
                  >
                    <span className="block text-sm font-semibold">{u.label}</span>
                    <span className="block text-[11px] text-muted">{u.hint}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label flex items-center justify-between">
                <span>Category</span>
                {analysis && !categoryTouched && (
                  <span className="flex items-center gap-1 normal-case tracking-normal text-blue-400">
                    <Sparkles size={12} /> Suggested by AI
                  </span>
                )}
              </label>
              <select
                className="input"
                value={form.category}
                onChange={(e) => {
                  setCategoryTouched(true)
                  setForm({ ...form, category: e.target.value })
                }}
              >
                <option value="">Let AI decide</option>
                {meta.categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="card space-y-4 p-5">
            <div className="flex items-center justify-between">
              <label className="label mb-0 flex items-center gap-1.5">
                <MapPin size={13} /> Location
              </label>
              <span className="text-xs text-muted">Pick from the list or click on the map</span>
            </div>
            <select className="input" value={meta.locations.some((l) => l.name === form.location_name) ? form.location_name : ''} onChange={(e) => chooseLocation(e.target.value)}>
              <option value="">Select campus location</option>
              {meta.locations.map((l) => (
                <option key={l.id} value={l.name}>{l.name}</option>
              ))}
            </select>
            {form.location_name && !meta.locations.some((l) => l.name === form.location_name) && (
              <input className="input" value={form.location_name} onChange={set('location_name')} placeholder="Describe the spot" />
            )}
            {errors.location_name && <p className="text-xs text-rose-500">{errors.location_name}</p>}
            <CampusMap center={center} locations={meta.locations} picked={picked} onPick={onMapPick} height={300} />
          </div>

          <div className="card p-5">
            <label className="label">Photo evidence (optional)</label>
            <ImageUploader files={files} onChange={setFiles} maxMb={meta.max_upload_mb} onError={toast.error} />
          </div>

          <button className="btn-primary w-full py-3.5 text-base" disabled={submitting}>
            {submitting ? <Spinner /> : <Send size={18} />} Submit complaint
          </button>
        </div>

        {/* AI panel */}
        <div className="space-y-6 lg:col-span-2">
          <div className="card sticky top-20 p-5">
            <AIHeader title="Live AI analysis" right={analyzing && <Spinner size={16} className="text-blue-500" />} />
            {!analysis ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
                <Wand2 className="text-blue-500" />
                Start typing the description (15+ characters) and the AI will analyse it here.
              </div>
            ) : (
              <>
                {duplicates.length > 0 && (
                  <div className="mb-5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                    <p className="flex items-center gap-2 text-sm font-semibold text-amber-500">
                      <GitMerge size={16} /> Similar issue already reported
                    </p>
                    <p className="mt-1 text-xs text-muted">Support it with "Me too" instead of filing a duplicate. You'll get its updates.</p>
                    <div className="mt-3 space-y-2">
                      {duplicates.slice(0, 3).map((d) => (
                        <div key={d.id} className="flex items-center justify-between gap-2 rounded-lg bg-surface p-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{d.title}</p>
                            <p className="text-xs text-muted">
                              {d.tracking_id} · {d.location} · {Math.round(d.similarity * 100)}% similar
                            </p>
                          </div>
                          <button type="button" className={supported[d.id] ? 'btn-success btn-sm' : 'btn-secondary btn-sm'} onClick={() => support(d)}>
                            <ThumbsUp size={13} /> {supported[d.id] ? 'Supported' : 'Me too'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <AIInsights analysis={analysis} />
              </>
            )}
          </div>
        </div>
      </form>
    </div>
  )
}
