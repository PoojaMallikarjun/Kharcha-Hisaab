import { Eye, EyeOff, FileUp, Lock } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ParseError, parseFile, PasswordRequiredError, savedMappings } from '../lib/parse'
import type { Detection } from '../lib/parse/table'
import { tableToTxns } from '../lib/parse/table'
import { plural } from '../lib/format'
import type { ColumnMapping } from '../lib/types'
import { useStore } from '../state/store'
import { ColumnMapper } from './ColumnMapper'
import { useToast } from './Toasts'
import { Button, Modal } from './ui'

interface Busy {
  name: string
  message: string
  index: number
  total: number
}
interface Importer {
  importFiles: (files: File[]) => void
  busy: Busy | null
}
const Ctx = createContext<Importer>({ importFiles: () => {}, busy: null })
export const useImporter = () => useContext(Ctx)

type PasswordAsk = { name: string; incorrect: boolean; resolve: (p: string | null) => void }
type MappingAsk = { name: string; rows: string[][]; detection: Detection; resolve: (m: ColumnMapping | null) => void }

export function ImporterProvider({ children }: { children: ReactNode }) {
  const { addImport } = useStore()
  const toast = useToast()
  const [busy, setBusy] = useState<Busy | null>(null)
  const [pwAsk, setPwAsk] = useState<PasswordAsk | null>(null)
  const [mapAsk, setMapAsk] = useState<MappingAsk | null>(null)
  const queue = useRef<File[]>([])
  const running = useRef(false)

  const askPassword = (name: string, incorrect: boolean) =>
    new Promise<string | null>((resolve) => setPwAsk({ name, incorrect, resolve }))
  const askMapping = (name: string, rows: string[][], detection: Detection) =>
    new Promise<ColumnMapping | null>((resolve) => setMapAsk({ name, rows, detection, resolve }))

  const run = useCallback(async () => {
    if (running.current) return
    running.current = true
    let done = 0
    while (queue.current.length) {
      const file = queue.current.shift()!
      const total = done + 1 + queue.current.length
      const progress = (message: string) => setBusy({ name: file.name, message, index: done + 1, total })
      progress('Opening…')
      let password: string | undefined
      try {
        for (;;) {
          try {
            const out = await parseFile(file, { password, onProgress: progress })
            let raws
            if (out.kind === 'txns') raws = out.txns
            else {
              let mapping: ColumnMapping | null = out.detection.mapping
              if (!out.detection.confident) {
                setBusy(null)
                mapping = await askMapping(file.name, out.rows, out.detection)
                if (!mapping) break
              }
              raws = tableToTxns(out.rows, mapping)
            }
            if (!raws.length) {
              toast({ tone: 'error', message: `No transactions found in ${file.name}.` })
              break
            }
            const { added, duplicates } = addImport(file.name, raws, out.bank)
            toast({
              message: added
                ? `Imported ${plural(added, 'transaction')} from ${file.name}${duplicates ? ` · ${duplicates} already here` : ''}`
                : `Everything in ${file.name} was already imported.`,
            })
            break
          } catch (e) {
            if (e instanceof PasswordRequiredError) {
              setBusy(null)
              const p = await askPassword(file.name, e.incorrect)
              if (p === null) break
              password = p
              progress('Unlocking…')
              continue
            }
            throw e
          }
        }
      } catch (e) {
        console.error(e)
        toast({
          tone: 'error',
          message: e instanceof ParseError ? e.message : `Couldn't read ${file.name}. Is it a bank statement?`,
        })
      }
      done++
    }
    setBusy(null)
    running.current = false
  }, [addImport, toast])

  const importFiles = useCallback(
    (files: File[]) => {
      if (!files.length) return
      queue.current.push(...files)
      void run()
    },
    [run],
  )

  // Drop a file anywhere on the page.
  const [dragging, setDragging] = useState(false)
  useEffect(() => {
    let depth = 0
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files')
    const enter = (e: DragEvent) => hasFiles(e) && (depth++, setDragging(true))
    const leave = (e: DragEvent) => hasFiles(e) && --depth <= 0 && ((depth = 0), setDragging(false))
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault()
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth = 0
      setDragging(false)
      importFiles(Array.from(e.dataTransfer?.files ?? []))
    }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragleave', leave)
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  }, [importFiles])

  return (
    <Ctx.Provider value={{ importFiles, busy }}>
      {children}

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-accent/10 p-6 backdrop-blur-[2px]">
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-accent bg-surface/80 text-center">
            <FileUp size={40} className="text-accent" />
            <p className="text-xl font-semibold">Drop to import</p>
            <p className="text-sm text-muted">PDF, Excel, CSV or OFX. Processed on this device.</p>
          </div>
        </div>
      )}

      <PasswordDialog
        key={pwAsk ? `${pwAsk.name}:${pwAsk.incorrect}` : 'none'}
        ask={pwAsk}
        onDone={(p) => {
          pwAsk?.resolve(p)
          setPwAsk(null)
        }}
      />

      {mapAsk && (
        <ColumnMapper
          name={mapAsk.name}
          rows={mapAsk.rows}
          detection={mapAsk.detection}
          onCancel={() => {
            mapAsk.resolve(null)
            setMapAsk(null)
          }}
          onConfirm={(m, remember) => {
            if (remember) savedMappings.save(mapAsk.rows, m)
            mapAsk.resolve(m)
            setMapAsk(null)
          }}
        />
      )}
    </Ctx.Provider>
  )
}

function PasswordDialog({ ask, onDone }: { ask: PasswordAsk | null; onDone: (p: string | null) => void }) {
  const [value, setValue] = useState('')
  const [show, setShow] = useState(false)
  return (
    <Modal
      open={!!ask}
      onClose={() => onDone(null)}
      title="This statement is password-protected"
      description={<span className="break-all">{ask?.name}</span>}
    >
      <form
        className="space-y-4 px-6 py-5"
        onSubmit={(e) => {
          e.preventDefault()
          if (value) onDone(value)
        }}
      >
        <div className="flex gap-3 rounded-xl bg-surface-2 p-3 text-sm text-muted">
          <Lock size={16} className="mt-0.5 shrink-0" />
          <p>
            Banks usually lock e-statements with your customer ID, or part of your name and date of birth (for example{' '}
            <span className="font-medium text-ink">RAHU0101</span>). Check the bank's email for the format. The password is used only to open the file here and is never saved.
          </p>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">PDF password</span>
          <div className="relative">
            <input
              autoFocus
              type={show ? 'text' : 'password'}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoComplete="off"
              aria-invalid={ask?.incorrect}
              className="h-11 w-full rounded-xl border border-line bg-surface px-3 pr-11 text-sm outline-none focus:border-accent focus:ring-4 focus:ring-[var(--ring)] aria-invalid:border-danger"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-ink"
            >
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {ask?.incorrect && <span className="mt-1.5 block text-sm text-danger">That password didn't work. Try again.</span>}
        </label>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={() => onDone(null)}>
            Skip this file
          </Button>
          <Button type="submit" variant="primary" disabled={!value}>
            Unlock
          </Button>
        </div>
      </form>
    </Modal>
  )
}
