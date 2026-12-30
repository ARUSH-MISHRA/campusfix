import { useState } from 'react'
import { Star } from 'lucide-react'

export default function StarRating({ value = 0, onChange, size = 26, readOnly = false }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={readOnly}
          onMouseEnter={() => !readOnly && setHover(n)}
          onClick={() => onChange?.(n)}
          className={`transition ${readOnly ? 'cursor-default' : 'hover:scale-110'}`}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
        >
          <Star size={size} className={n <= shown ? 'fill-amber-400 text-amber-400' : 'text-line'} />
        </button>
      ))}
    </div>
  )
}
