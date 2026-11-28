import { ArrowDownLeft, ArrowUpRight, CalendarDays, FileText, Loader2, PiggyBank, Plus, Receipt, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { categoryOf } from '../lib/categories'
import { formatDate, formatINR, monthLabel, plural } from '../lib/format'
import { useStore } from '../state/store'
import { CategoryBreakdown, MonthlyChart, type CategoryTotal, type MonthTotal } from './Charts'
import { CategoryIcon } from './CategoryIcon'
import { useImporter } from './Importer'
import { ACCEPT } from './Landing'
import { TransactionList } from './TransactionList'
import { Button, Card, CardHeader, Select, cx } from './ui'

export function Dashboard() {
  const { txns, files, removeFile } = useStore()
  const { importFiles, busy } = useImporter()
  const input = useRef<HTMLInputElement>(null)
  const [period, setPeriod] = useState<string>('all')
  const [category, setCategory] = useState<string | null>(null)

  const months = useMemo(() => [...new Set(txns.map((t) => t.date.slice(0, 7)))].sort().reverse(), [txns])
  const activePeriod = period === 'all' || months.includes(period) ? period : 'all'
  const inPeriod = useMemo(
    () => (activePeriod === 'all' ? txns : txns.filter((t) => t.date.startsWith(activePeriod))),
    [txns, activePeriod],
  )

  const stats = useMemo(() => {
    let out = 0
    let inn = 0
    const byCat = new Map<string, CategoryTotal>()
    const byMonth = new Map<string, MonthTotal>()
    const byMerchant = new Map<string, { name: string; total: number; count: number; cats: Map<string, number> }>()
    for (const t of inPeriod) {
      if (t.amount < 0) {
        const a = -t.amount
        out += a
        const c = byCat.get(t.category) ?? { id: t.category, total: 0, count: 0 }
        c.total += a
        c.count++
        byCat.set(t.category, c)
        const m = byMerchant.get(t.merchantKey) ?? { name: t.merchant, total: 0, count: 0, cats: new Map() }
        m.total += a
        m.count++
        m.cats.set(t.category, (m.cats.get(t.category) ?? 0) + a)
        byMerchant.set(t.merchantKey, m)
      } else inn += t.amount
    }
    for (const t of txns) {
      const k = t.date.slice(0, 7)
      const m = byMonth.get(k) ?? { month: k, in: 0, out: 0 }
      if (t.amount < 0) m.out += -t.amount
      else m.in += t.amount
      byMonth.set(k, m)
    }
    const dates = inPeriod.map((t) => t.date).sort()
    return {
      out,
      inn,
      categories: [...byCat.values()].sort((a, b) => b.total - a.total),
      months: [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-12),
      merchants: [...byMerchant.values()]
        .filter((m) => m.name !== 'ATM withdrawal')
        .sort((a, b) => b.total - a.total)
        .slice(0, 7)
        .map((m) => ({ ...m, category: [...m.cats.entries()].sort((a, b) => b[1] - a[1])[0][0] })),
      from: dates[0],
      to: dates[dates.length - 1],
      count: inPeriod.length,
    }
  }, [inPeriod, txns])

  const net = stats.inn - stats.out
  const savingsRate = stats.inn > 0 ? Math.round((net / stats.inn) * 100) : null
  const top = stats.categories[0]

  return (
    <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your spending</h1>
          <p className="mt-1 text-sm text-muted">
            {stats.from ? `${formatDate(stats.from)} to ${formatDate(stats.to)}` : 'No transactions in this period'} · {plural(stats.count, 'transaction')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={activePeriod}
            onChange={(e) => {
              setPeriod(e.target.value)
              setCategory(null)
            }}
            aria-label="Period"
            icon={<CalendarDays size={16} />}
            className="shadow-card"
            wrapperClassName="min-w-40"
          >
            <option value="all">All time</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </Select>
          <Button variant="primary" onClick={() => input.current?.click()} disabled={!!busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
            {busy ? 'Importing…' : 'Add statement'}
          </Button>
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
      </div>

      {busy && (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted animate-rise">
          <Loader2 size={14} className="animate-spin text-accent" />
          {busy.name} · {busy.message}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {files.map((f) => (
          <span key={f.id} className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface py-1 pl-3 pr-1 text-xs shadow-card">
            <FileText size={13} className="shrink-0 text-muted" />
            <span className="truncate">
              {f.bank && <span className="font-semibold">{f.bank} · </span>}
              {f.name}
            </span>
            <span className="shrink-0 text-muted">{f.count}</span>
            <button
              onClick={() => removeFile(f.id)}
              aria-label={`Remove ${f.name}`}
              title="Remove this statement"
              className="rounded-full p-1 text-muted hover:bg-surface-2 hover:text-danger cursor-pointer"
            >
              <X size={13} />
            </button>
          </span>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat label="Money out" value={formatINR(stats.out, false)} icon={<ArrowUpRight size={16} />} tone="accent" />
        <Stat label="Money in" value={formatINR(stats.inn, false)} icon={<ArrowDownLeft size={16} />} tone="pos" />
        <Stat
          label={net >= 0 ? 'Saved' : 'Overspent'}
          value={formatINR(Math.abs(net), false)}
          icon={<PiggyBank size={16} />}
          tone={net >= 0 ? 'pos' : 'danger'}
          hint={savingsRate !== null ? `${savingsRate}% of money in` : undefined}
        />
        <Stat
          label="Biggest category"
          value={top ? categoryOf(top.id).label : '—'}
          icon={<Receipt size={16} />}
          tone="muted"
          hint={top ? `${formatINR(top.total, false)} · ${Math.round((top.total / stats.out) * 100)}% of spend` : undefined}
          small
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <CategoryBreakdown data={stats.categories} selected={category} onSelect={setCategory} />
        <MonthlyChart data={stats.months} />
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-5">
        <TransactionList txns={inPeriod} category={category} onClearCategory={() => setCategory(null)} />
        <Card className="lg:col-span-2 lg:sticky lg:top-20">
          <CardHeader title="Top merchants" subtitle="Where you spent the most" />
          <ul className="p-3">
            {stats.merchants.map((m, i) => (
              <li key={m.name} className="flex items-center gap-3 rounded-xl px-2 py-2">
                <span className="num w-4 text-center text-xs font-semibold text-muted">{i + 1}</span>
                <CategoryIcon id={m.category} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{m.name}</span>
                  <span className="block text-xs text-muted">{plural(m.count, 'payment')}</span>
                </span>
                <span className="num text-sm font-semibold">{formatINR(m.total, false)}</span>
              </li>
            ))}
            {!stats.merchants.length && <li className="px-2 py-3 text-sm text-muted">Nothing yet.</li>}
          </ul>
        </Card>
      </div>
    </main>
  )
}

function Stat({
  label,
  value,
  icon,
  tone,
  hint,
  small,
}: {
  label: string
  value: string
  icon: React.ReactNode
  tone: 'accent' | 'pos' | 'danger' | 'muted'
  hint?: string
  small?: boolean
}) {
  const tones = {
    accent: 'bg-accent-soft text-accent',
    pos: 'bg-pos/12 text-pos',
    danger: 'bg-danger/12 text-danger',
    muted: 'bg-surface-2 text-muted',
  }
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className={cx('flex size-7 items-center justify-center rounded-lg', tones[tone])}>{icon}</span>
        {label}
      </div>
      <p className={cx('num mt-3 truncate font-semibold tracking-tight', small ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl')}>{value}</p>
      {hint && <p className="mt-1 truncate text-xs text-muted">{hint}</p>}
    </Card>
  )
}
