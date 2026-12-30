import { Wrench } from 'lucide-react'

export default function Logo({ size = 'md' }) {
  const big = size === 'lg'
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`grid place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/30 ${
          big ? 'h-11 w-11' : 'h-9 w-9'
        }`}
      >
        <Wrench size={big ? 22 : 18} />
      </div>
      <div className="leading-tight">
        <p className={`font-display font-extrabold ${big ? 'text-xl' : 'text-base'}`}>
          CampusFix <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">AI</span>
        </p>
        <p className="text-[10px] uppercase tracking-[0.18em] text-muted">Smart Campus</p>
      </div>
    </div>
  )
}
