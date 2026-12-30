import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

const STYLES = {
  success: { icon: CheckCircle2, cls: 'border-emerald-500/40 text-emerald-400' },
  error: { icon: AlertTriangle, cls: 'border-rose-500/40 text-rose-400' },
  info: { icon: Info, cls: 'border-blue-500/40 text-blue-400' },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const remove = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const push = useCallback(
    (type, message) => {
      const id = Date.now() + Math.random()
      setToasts((t) => [...t.slice(-3), { id, type, message }])
      setTimeout(() => remove(id), 4500)
    },
    [remove],
  )

  // Stable object so components can safely use it inside effects
  const toast = useMemo(
    () => ({
      success: (m) => push('success', m),
      error: (m) => push('error', m),
      info: (m) => push('info', m),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[2000] flex w-[min(92vw,380px)] flex-col gap-2">
        {toasts.map((t) => {
          const { icon: Icon, cls } = STYLES[t.type]
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex animate-slide-in items-start gap-3 rounded-xl border bg-surface p-3.5 shadow-2xl ${cls}`}
            >
              <Icon size={18} className="mt-0.5 shrink-0" />
              <p className="flex-1 text-sm text-fg">{t.message}</p>
              <button onClick={() => remove(t.id)} className="text-muted hover:text-fg" aria-label="Close">
                <X size={16} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
