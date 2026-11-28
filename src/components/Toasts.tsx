import { CheckCircle2, AlertCircle, X } from 'lucide-react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

interface Toast {
  id: number
  message: ReactNode
  tone?: 'success' | 'error'
  action?: { label: string; run: () => void }
}

const Ctx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {})
export const useToast = () => useContext(Ctx)

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id))
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = nextId++
    setToasts((cur) => [...cur.slice(-2), { ...t, id }])
    setTimeout(() => dismiss(id), t.action ? 7000 : 4500)
  }, [])

  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl bg-[#111827] px-4 py-3 text-sm text-white shadow-2xl animate-rise dark:bg-[#e8ebf1] dark:text-[#0b0d12]"
          >
            {t.tone === 'error' ? (
              <AlertCircle size={18} className="shrink-0 text-red-400 dark:text-red-600" />
            ) : (
              <CheckCircle2 size={18} className="shrink-0 text-green-400 dark:text-green-600" />
            )}
            <div className="min-w-0 flex-1">{t.message}</div>
            {t.action && (
              <button
                onClick={() => {
                  t.action!.run()
                  dismiss(t.id)
                }}
                className="shrink-0 rounded-md px-2 py-1 font-semibold text-indigo-300 hover:bg-white/10 dark:text-indigo-600 dark:hover:bg-black/5"
              >
                {t.action.label}
              </button>
            )}
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="shrink-0 opacity-60 hover:opacity-100">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
