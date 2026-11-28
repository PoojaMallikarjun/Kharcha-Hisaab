import { FileSpreadsheet, FileText, KeyRound, Loader2, ShieldCheck, Sparkles, Upload } from 'lucide-react'
import { useRef } from 'react'
import { sampleFile } from '../lib/sample'
import { useImporter } from './Importer'
import { Button, cx } from './ui'

export const ACCEPT = '.pdf,.csv,.xls,.xlsx,.xlsm,.ods,.ofx,.qfx,.txt,.tsv'
const BANKS = ['HDFC', 'ICICI', 'SBI', 'Axis', 'Kotak', 'Yes Bank', 'IDFC First', 'IndusInd', 'Bank of Baroda', 'PNB']

export function Landing() {
  const { importFiles, busy } = useImporter()
  const input = useRef<HTMLInputElement>(null)

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
      <div className="mx-auto max-w-2xl text-center animate-rise">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
          <Sparkles size={13} /> Free · No sign-up · Works with Indian banks
        </p>
        <h1 className="mt-5 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">See where your money went.</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted text-balance">
          Upload a bank statement and get every rupee sorted into categories, in seconds. Nothing leaves your device.
        </p>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label="Upload bank statements"
        onClick={() => !busy && input.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !busy && (e.preventDefault(), input.current?.click())}
        className={cx(
          'group mx-auto mt-10 flex max-w-3xl cursor-pointer flex-col items-center rounded-3xl border-2 border-dashed border-line bg-surface px-6 py-12 text-center shadow-card transition animate-rise sm:py-16',
          'hover:border-accent/60 hover:bg-accent-soft/40',
          busy && 'pointer-events-none',
        )}
        style={{ animationDelay: '60ms' }}
      >
        {busy ? (
          <>
            <Loader2 size={40} className="animate-spin text-accent" />
            <p className="mt-5 text-lg font-semibold">
              {busy.total > 1 ? `Importing ${busy.index} of ${busy.total}` : 'Importing'}
            </p>
            <p className="mt-1 max-w-md truncate text-sm text-muted">
              {busy.name} · {busy.message}
            </p>
          </>
        ) : (
          <>
            <span className="flex size-16 items-center justify-center rounded-2xl bg-accent text-accent-ink shadow-lg shadow-accent/20 transition group-hover:scale-105">
              <Upload size={28} />
            </span>
            <p className="mt-6 text-xl font-semibold">Drop your bank statement here</p>
            <p className="mt-1.5 text-sm text-muted">or click to browse. You can pick several files at once.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs font-medium text-muted">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5"><FileText size={14} /> PDF</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5"><FileSpreadsheet size={14} /> Excel (XLS, XLSX)</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5"><FileSpreadsheet size={14} /> CSV</span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5"><FileText size={14} /> OFX</span>
            </div>
          </>
        )}
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            importFiles(Array.from(e.target.files ?? []))
            e.target.value = ''
          }}
        />
      </div>

      <div className="mt-5 text-center animate-rise" style={{ animationDelay: '120ms' }}>
        <Button variant="ghost" onClick={() => importFiles([sampleFile()])} disabled={!!busy}>
          No statement handy? <span className="font-semibold text-accent">Try a sample</span>
        </Button>
      </div>

      <div className="mx-auto mt-12 grid max-w-3xl gap-4 sm:grid-cols-3 animate-rise" style={{ animationDelay: '180ms' }}>
        <Feature icon={<ShieldCheck size={18} />} title="Private by design" text="Files are read in your browser. Nothing is uploaded to any server." />
        <Feature icon={<Sparkles size={18} />} title="Smart categories" text="Knows Swiggy, Zepto, IRCTC, SIPs and UPI. Learns from your fixes." />
        <Feature icon={<KeyRound size={18} />} title="Locked PDFs too" text="Password-protected e-statements and scanned copies both work." />
      </div>

      <div className="mt-12 text-center">
        <p className="text-xs font-medium tracking-wide text-muted uppercase">Built for statements from</p>
        <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-semibold text-muted/80">
          {BANKS.map((b) => (
            <span key={b}>{b}</span>
          ))}
          <span className="font-normal">and most others</span>
        </div>
      </div>
    </main>
  )
}

function Feature({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <span className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">{icon}</span>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </div>
  )
}
