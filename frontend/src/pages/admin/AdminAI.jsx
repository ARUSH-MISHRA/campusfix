import { useCallback, useEffect, useState } from 'react'
import { BookOpen, Brain, Database, FlaskConical, Gauge, RefreshCw, Sparkles } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useToast } from '../../context/ToastContext'
import AIInsights, { AIHeader } from '../../components/AIInsights'
import { SimpleBarChart } from '../../components/Charts'
import { ErrorState, PageHeader, PageLoader, SectionTitle, Spinner, StatCard } from '../../components/ui'
import { CATEGORY_META, formatDate } from '../../utils/format'

const categoryColors = Object.fromEntries(Object.entries(CATEGORY_META).map(([k, v]) => [k, v.color]))

const EXAMPLES = [
  'Sparks are coming from the socket in hostel room 210 and there is a burning smell',
  'Library ke andar chhat se pani tapak raha hai, books geeli ho rahi hain',
  'The dustbin near the canteen is overflowing since 3 days and dogs spread the garbage',
  'One chair in classroom 104 is slightly broken, minor issue',
]

export default function AdminAI() {
  const toast = useToast()
  const [info, setInfo] = useState(null)
  const [error, setError] = useState('')
  const [training, setTraining] = useState(false)
  const [text, setText] = useState(EXAMPLES[0])
  const [result, setResult] = useState(null)
  const [testing, setTesting] = useState(false)

  const load = useCallback(() => {
    setError('')
    api
      .get('/api/ai/model-info')
      .then(({ data }) => setInfo(data))
      .catch((e) => setError(errorMessage(e)))
  }, [])

  useEffect(load, [load])

  const retrain = async () => {
    setTraining(true)
    try {
      const { data } = await api.post('/api/ai/retrain')
      setInfo(data)
      toast.success(`Model retrained on ${data.n_samples} samples`)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setTraining(false)
    }
  }

  const test = async () => {
    if (text.trim().length < 5) return toast.error('Type a longer complaint')
    setTesting(true)
    try {
      const { data } = await api.post('/api/ai/analyze', { title: '', description: text, urgency: 'normal' })
      setResult(data)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setTesting(false)
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />
  if (!info) return <PageLoader label="Loading model info..." />

  const classData = Object.entries(info.class_counts || {}).map(([name, count]) => ({ name, count }))

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI model"
        subtitle="How the complaint AI works, how accurate it is, and a live playground"
        actions={
          <button className="btn-primary" onClick={retrain} disabled={training}>
            {training ? <Spinner /> : <RefreshCw size={16} />} Retrain with verified data
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={Gauge}
          label="Cross-validated accuracy"
          value={info.cv_accuracy ? `${Math.round(info.cv_accuracy * 100)}%` : '-'}
          hint={`${info.cv_folds}-fold stratified CV (category model)`}
          tone="cyan"
        />
        <StatCard icon={Database} label="Training samples" value={info.n_samples} hint={`${info.seed_samples} seed + ${info.verified_category_samples} admin-verified`} tone="blue" />
        <StatCard icon={Brain} label="Categories" value={classData.length} hint="Output classes" tone="indigo" />
        <StatCard icon={Sparkles} label="Last trained" value={info.trained_at ? formatDate(info.trained_at).split(',')[0] : '-'} hint={info.trained_at ? formatDate(info.trained_at) : ''} tone="violet" />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="card p-5 lg:col-span-3">
          <SectionTitle icon={BookOpen} title="Methods used" />
          <div className="space-y-3">
            {[
              ['Complaint classification', info.methods?.classification],
              ['Priority prediction', info.methods?.priority],
              ['Duplicate detection', info.methods?.duplicates],
              ['Summarisation', info.methods?.summary],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-line bg-surface2 p-3">
                <p className="text-sm font-semibold">{k}</p>
                <p className="text-sm text-muted">{v}</p>
              </div>
            ))}
            <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 text-sm">
              <p className="font-semibold">Learning from admins</p>
              <p className="text-muted">
                Every time an admin verifies or corrects a category or priority, that complaint becomes labelled training data. Click
                “Retrain” to include it. The models run fully offline with scikit-learn, so no paid API key is needed.
              </p>
            </div>
          </div>
        </div>
        <div className="card p-5 lg:col-span-2">
          <SectionTitle title="Training data per category" />
          <SimpleBarChart data={classData} colors={categoryColors} horizontal height={320} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <SectionTitle icon={FlaskConical} title="AI playground" />
          <textarea className="input min-h-[130px]" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type any complaint in English or Hinglish" />
          <div className="mt-3 flex flex-wrap gap-2">
            {EXAMPLES.map((ex, i) => (
              <button key={i} className="badge border-line text-muted hover:text-fg" onClick={() => setText(ex)}>
                Example {i + 1}
              </button>
            ))}
          </div>
          <button className="btn-primary mt-4 w-full" onClick={test} disabled={testing}>
            {testing ? <Spinner /> : <Sparkles size={16} />} Analyse
          </button>
        </div>
        <div className="card p-5">
          <AIHeader title="Prediction" />
          {result ? <AIInsights analysis={result} /> : <p className="text-sm text-muted">Run the playground to see the model output.</p>}
        </div>
      </div>
    </div>
  )
}
