import { Check } from 'lucide-react'
import { STATUS_FLOW, formatDate } from '../utils/format'

/** Horizontal progress stepper: Submitted -> ... -> Resolved */
export function StatusStepper({ status }) {
  const current = STATUS_FLOW.indexOf(status)
  return (
    <div className="flex items-center">
      {STATUS_FLOW.map((step, i) => {
        const done = i <= current
        return (
          <div key={step} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`grid h-8 w-8 place-items-center rounded-full border-2 text-xs font-bold transition ${
                  done
                    ? 'border-blue-500 bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/30'
                    : 'border-line bg-surface2 text-muted'
                } ${i === current && status !== 'Resolved' ? 'ring-4 ring-blue-500/20' : ''}`}
              >
                {done ? <Check size={15} /> : i + 1}
              </div>
              <span className={`hidden text-center text-[11px] font-medium sm:block ${done ? 'text-fg' : 'text-muted'}`}>
                {step}
              </span>
            </div>
            {i < STATUS_FLOW.length - 1 && (
              <div className={`mx-1 mb-0 h-0.5 flex-1 rounded sm:mb-5 ${i < current ? 'bg-blue-500' : 'bg-line'}`} />
            )}
          </div>
        )
      })}
    </div>
  )
}

/** Vertical list of every status change with who/when/note. */
export function HistoryList({ history = [] }) {
  return (
    <ol className="relative ml-2 border-l border-line">
      {[...history].reverse().map((h, idx) => (
        <li key={h.id} className="mb-5 ml-5 last:mb-0">
          <span
            className={`absolute -left-[7px] mt-1.5 h-3.5 w-3.5 rounded-full border-2 border-surface ${
              idx === 0 ? 'bg-blue-500' : 'bg-line'
            }`}
          />
          <p className="text-sm font-semibold">
            {h.new_status}
            {h.old_status && <span className="font-normal text-muted"> (from {h.old_status})</span>}
          </p>
          {h.note && <p className="mt-0.5 text-sm text-muted">{h.note}</p>}
          <p className="mt-1 text-xs text-muted/80">
            {formatDate(h.created_at)} · by {h.by}
          </p>
        </li>
      ))}
    </ol>
  )
}
