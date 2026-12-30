import { useEffect, useRef, useState } from 'react'
import { Camera, X } from 'lucide-react'

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp']

/** Lets the user pick up to `max` images with previews and client-side validation. */
export default function ImageUploader({ files, onChange, max = 3, maxMb = 5, onError }) {
  const inputRef = useRef(null)
  const [previews, setPreviews] = useState([])

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f))
    setPreviews(urls)
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [files])

  const addFiles = (list) => {
    const next = [...files]
    for (const f of list) {
      if (!ALLOWED.includes(f.type)) {
        onError?.(`${f.name}: only JPG, PNG or WEBP images are allowed`)
        continue
      }
      if (f.size > maxMb * 1024 * 1024) {
        onError?.(`${f.name}: image must be smaller than ${maxMb} MB`)
        continue
      }
      if (next.length >= max) {
        onError?.(`You can upload up to ${max} images`)
        break
      }
      next.push(f)
    }
    onChange(next)
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        {previews.map((src, i) => (
          <div key={src} className="group relative aspect-square overflow-hidden rounded-xl border border-line">
            <img src={src} alt="preview" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(files.filter((_, idx) => idx !== i))}
              className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white opacity-90 hover:bg-rose-600"
              aria-label="Remove image"
            >
              <X size={14} />
            </button>
          </div>
        ))}
        {files.length < max && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              addFiles(Array.from(e.dataTransfer.files))
            }}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line text-muted transition hover:border-blue-500 hover:text-blue-500"
          >
            <Camera size={22} />
            <span className="text-xs font-medium">Add photo</span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => {
          addFiles(Array.from(e.target.files || []))
          e.target.value = ''
        }}
      />
      <p className="mt-2 text-xs text-muted">
        Up to {max} photos · JPG, PNG or WEBP · max {maxMb} MB each
      </p>
    </div>
  )
}
