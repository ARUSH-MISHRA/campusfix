import { useCallback, useEffect, useState } from 'react'
import { Megaphone, ThumbsUp } from 'lucide-react'
import api, { errorMessage } from '../../api/client'
import { useMeta } from '../../context/MetaContext'
import { useToast } from '../../context/ToastContext'
import ComplaintCard from '../../components/ComplaintCard'
import { EmptyState, ErrorState, PageHeader, PageLoader } from '../../components/ui'

/** Open issues across campus. Students can add "Me too" instead of filing duplicates. */
export default function CampusFeed() {
  const { meta } = useMeta()
  const toast = useToast()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('')

  const load = useCallback(() => {
    setError('')
    api
      .get('/api/complaints/feed', { params: category ? { category } : {} })
      .then(({ data }) => setItems(data))
      .catch((e) => setError(errorMessage(e)))
  }, [category])

  useEffect(load, [load])

  const vote = async (c) => {
    try {
      const { data } = await api.post(`/api/complaints/${c.id}/upvote`)
      setItems((list) => list.map((x) => (x.id === c.id ? { ...x, upvotes: data.upvotes, has_upvoted: data.upvoted } : x)))
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <div>
      <PageHeader
        title="Campus issues"
        subtitle="Open problems reported by students. Facing the same issue? Click “Me too” to raise its importance."
        actions={
          <select className="input w-56" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {meta?.categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        }
      />
      {error && <ErrorState message={error} onRetry={load} />}
      {!items && !error && <PageLoader />}
      {items && items.length === 0 && <EmptyState icon={Megaphone} title="No open issues" message="Everything looks fine on campus right now." />}
      <div className="grid gap-3 md:grid-cols-2">
        {items?.map((c) => (
          <ComplaintCard
            key={c.id}
            c={c}
            to={`/student/complaints/${c.id}`}
            action={
              c.is_mine ? (
                <span className="badge border-line text-muted">Yours</span>
              ) : (
                <button
                  onClick={() => vote(c)}
                  className={`flex flex-col items-center rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    c.has_upvoted ? 'border-blue-500 bg-blue-500/15 text-blue-400' : 'border-line text-muted hover:border-blue-500/50 hover:text-fg'
                  }`}
                  title="I face this too"
                >
                  <ThumbsUp size={16} />
                  {c.upvotes}
                </button>
              )
            }
          />
        ))}
      </div>
    </div>
  )
}
