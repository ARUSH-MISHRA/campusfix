import { useState } from 'react'
import { ImageOff, X } from 'lucide-react'
import { fileUrl } from '../api/client'

/** Shows evidence photos and, if available, "after fix" photos side by side. */
export default function ImageGallery({ images = [] }) {
  const [open, setOpen] = useState(null)
  const evidence = images.filter((i) => i.kind === 'evidence')
  const resolution = images.filter((i) => i.kind === 'resolution')

  if (images.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-dashed border-line px-4 py-6 text-sm text-muted">
        <ImageOff size={18} /> No photos were uploaded
      </div>
    )
  }

  const Grid = ({ items, label, tone }) => (
    <div>
      <p className={`mb-2 text-xs font-semibold uppercase tracking-wide ${tone}`}>{label}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((img) => (
          <button
            key={img.id}
            onClick={() => setOpen(img)}
            className="aspect-[4/3] overflow-hidden rounded-xl border border-line transition hover:ring-2 hover:ring-blue-500"
          >
            <img src={fileUrl(img.url)} alt={label} className="h-full w-full object-cover" loading="lazy" />
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      {evidence.length > 0 && <Grid items={evidence} label="Before · evidence" tone="text-muted" />}
      {resolution.length > 0 && <Grid items={resolution} label="After · fixed" tone="text-emerald-500" />}

      {open && (
        <div className="fixed inset-0 z-[1600] flex items-center justify-center bg-black/85 p-4" onClick={() => setOpen(null)}>
          <button className="absolute right-5 top-5 text-white" aria-label="Close">
            <X size={28} />
          </button>
          <img src={fileUrl(open.url)} alt="Full size" className="max-h-[88vh] max-w-full rounded-xl" />
        </div>
      )}
    </div>
  )
}
