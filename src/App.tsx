import { Moon, ShieldCheck, Sun, Trash2 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { ImporterProvider } from './components/Importer'
import { Landing } from './components/Landing'
import { ToastProvider } from './components/Toasts'
import { Button, Modal } from './components/ui'
import { prefs } from './lib/storage'
import { StoreProvider, useStore } from './state/store'

// Charts are the heaviest part of the app; load them only once there is something to show.
const Dashboard = lazy(() => import('./components/Dashboard').then((m) => ({ default: m.Dashboard })))

function Header() {
  const { txns, clearAll } = useStore()
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const [confirm, setConfirm] = useState(false)
  const toggle = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    prefs.set('theme', next ? 'dark' : 'light')
    setDark(next)
  }
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <a href="/" className="flex items-center gap-2.5" aria-label="Kharcha home">
          <img src="/favicon.svg" alt="" className="size-8" />
          <span className="text-lg font-semibold tracking-tight">Kharcha</span>
        </a>
        <div className="flex items-center gap-1 sm:gap-2">
          <span
            className="hidden items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-muted md:inline-flex"
            title="As a guest, your data stays in this browser tab and is cleared when you close it."
          >
            <ShieldCheck size={14} className="text-pos" /> Guest · data stays on this device
          </span>
          {txns.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setConfirm(true)}>
              <Trash2 size={15} /> <span className="hidden sm:inline">Clear data</span>
            </Button>
          )}
          <button
            onClick={toggle}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="flex size-9 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink cursor-pointer"
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Clear all data?" description="This removes every imported statement and transaction from this browser. Your category fixes are kept.">
        <div className="flex justify-end gap-2 px-6 py-5">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            className="!bg-danger !text-white"
            onClick={() => {
              clearAll()
              setConfirm(false)
            }}
          >
            Clear data
          </Button>
        </div>
      </Modal>
    </header>
  )
}

function Body() {
  const { txns } = useStore()
  if (!txns.length) return <Landing />
  return (
    <Suspense fallback={<div className="mx-auto mt-24 size-8 animate-spin rounded-full border-2 border-line border-t-accent" />}>
      <Dashboard />
    </Suspense>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <StoreProvider>
        <ImporterProvider>
          <Header />
          <Body />
        </ImporterProvider>
      </StoreProvider>
    </ToastProvider>
  )
}
