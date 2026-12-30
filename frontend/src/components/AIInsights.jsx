import { Brain, FileText, Gauge, Info, Tags } from 'lucide-react'
import { PRIORITY_COLORS, categoryMeta, pct } from '../utils/format'
import { PriorityBadge, ProgressBar } from './ui'

/**
 * Displays AI output in a consistent way.
 * Accepts either a live analysis from /api/ai/analyze ({category, priority, summary})
 * or a stored complaint's AI data (complaint.ai) via the `stored` prop.
 */
export default function AIInsights({ analysis, stored, compact = false }) {
  // Normalise both shapes into one structure
  const data = analysis
    ? {
        category: analysis.category.category,
        confidence: analysis.category.confidence,
        lowConfidence: analysis.category.low_confidence,
        top: analysis.category.top,
        keywords: analysis.category.keywords,
        priority: analysis.priority.priority,
        score: analysis.priority.score,
        factors: analysis.priority.factors,
        summary: analysis.summary,
      }
    : stored && {
        category: stored.category,
        confidence: stored.confidence,
        lowConfidence: stored.details?.low_confidence,
        top: stored.details?.category_top || [],
        keywords: stored.details?.keywords || [],
        priority: stored.priority,
        score: stored.priority_score,
        factors: stored.details?.priority_factors || [],
        summary: stored.summary,
      }

  if (!data || !data.category) return null
  const { icon: CatIcon, color } = categoryMeta(data.category)

  return (
    <div className="space-y-5">
      {/* Category */}
      <div>
        <p className="label flex items-center gap-1.5">
          <Tags size={13} /> Predicted category
        </p>
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: `${color}22`, color }}>
            <CatIcon size={20} />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <p className="font-semibold">{data.category}</p>
              <p className="text-sm font-semibold text-blue-500">{pct(data.confidence)} confident</p>
            </div>
            <div className="mt-1.5">
              <ProgressBar value={data.confidence || 0} color={color} />
            </div>
          </div>
        </div>
        {data.lowConfidence && (
          <p className="mt-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-500">
            Low confidence: the AI is unsure. Please check the category.
          </p>
        )}
        {!compact && data.top?.length > 1 && (
          <div className="mt-3 space-y-1.5">
            {data.top.slice(1).map((t) => (
              <div key={t.category} className="flex items-center gap-2 text-xs text-muted">
                <span className="w-40 truncate">{t.category}</span>
                <div className="flex-1">
                  <ProgressBar value={t.probability} color="#64748b" />
                </div>
                <span className="w-10 text-right">{pct(t.probability)}</span>
              </div>
            ))}
          </div>
        )}
        {data.keywords?.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-xs text-muted">Words that influenced this prediction:</p>
            <div className="flex flex-wrap gap-1.5">
              {data.keywords.map((k) => (
                <span key={k.term} className="badge border-blue-500/30 bg-blue-500/10 text-blue-400">
                  {k.term}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Priority */}
      <div>
        <p className="label flex items-center gap-1.5">
          <Gauge size={13} /> Predicted priority
        </p>
        <div className="flex items-center gap-3">
          <PriorityBadge priority={data.priority} />
          <div className="flex-1">
            <ProgressBar value={data.score || 0} color={PRIORITY_COLORS[data.priority]} />
          </div>
          <span className="text-xs text-muted">score {data.score?.toFixed(2)}</span>
        </div>
        {!compact && data.factors?.length > 0 && (
          <ul className="mt-3 space-y-1">
            {data.factors.map((f, i) => (
              <li key={i} className="flex items-center justify-between gap-3 text-xs">
                <span className="text-muted">{f.factor}</span>
                <span className={f.impact < 0 ? 'text-emerald-500' : 'text-fg'}>
                  {f.impact > 0 ? '+' : ''}
                  {f.impact}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Summary */}
      {data.summary && (
        <div>
          <p className="label flex items-center gap-1.5">
            <FileText size={13} /> AI summary
          </p>
          <p className="rounded-xl border border-line bg-surface2 p-3 text-sm leading-relaxed">{data.summary}</p>
        </div>
      )}

      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
        <Info size={13} className="mt-0.5 shrink-0" />
        These are machine-learning predictions, not verified facts. An administrator reviews and can correct them.
      </p>
    </div>
  )
}

export function AIHeader({ title = 'AI Insights', right }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
          <Brain size={16} />
        </span>
        {title}
      </h2>
      {right}
    </div>
  )
}
