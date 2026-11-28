import { ArrowDownUp, Download, Search, Sparkles, X } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { categoryOf } from '../lib/categories'
import { formatDate, formatINR, plural } from '../lib/format'
import type { Transaction } from '../lib/types'
import { useStore } from '../state/store'
import { CategoryIcon } from './CategoryIcon'
import { CategoryPicker } from './CategoryPicker'
import { useToast } from './Toasts'
import { Button, Card, Segmented, cx } from './ui'

type Flow = 'all' | 'out' | 'in'
type Sort = 'date' | 'amount'

function exportCsv(rows: Transaction[]) {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`
  const lines = [
    'Date,Merchant,Category,Amount,Description',
    ...rows.map((t) => [t.date, esc(t.merchant), esc(categoryOf(t.category).label), t.amount.toFixed(2), esc(t.description)].join(',')),
  ]
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'kharcha-transactions.csv' })
  a.click()
  URL.revokeObjectURL(url)
}

export function TransactionList({
  txns,
  category,
  onClearCategory,
}: {
  txns: Transaction[]
  category: string | null
  onClearCategory: () => void
}) {
  const { setCategory } = useStore()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query.trim().toLowerCase())
  const [flow, setFlow] = useState<Flow>('all')
  const [sort, setSort] = useState<Sort>('date')
  const [limit, setLimit] = useState(60)

  const rows = useMemo(() => {
    const list = txns.filter(
      (t) =>
        (!category || t.category === category) &&
        (flow === 'all' || (flow === 'out' ? t.amount < 0 : t.amount > 0)) &&
        (!q || t.merchant.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || categoryOf(t.category).label.toLowerCase().includes(q)),
    )
    return list.sort((a, b) => (sort === 'date' ? b.date.localeCompare(a.date) : Math.abs(b.amount) - Math.abs(a.amount)))
  }, [txns, category, flow, q, sort])

  const change = (t: Transaction, id: string) => {
    const { others, undo } = setCategory(t.id, id)
    const label = categoryOf(id).label
    toast({
      message: others ? (
        <>
          Moved to {label}, along with {plural(others, 'other transaction')} from <b>{t.merchant}</b>. Future ones will be too.
        </>
      ) : (
        <>
          Moved to {label}. We'll remember this for <b>{t.merchant}</b>.
        </>
      ),
      action: { label: 'Undo', run: undo },
    })
  }

  // Group by day when sorted by date: easier to scan than repeating the date on every row.
  const shown = rows.slice(0, limit)
  const total = rows.reduce((a, t) => a + t.amount, 0)

  return (
    <Card className="lg:col-span-3 overflow-hidden">
      <div className="space-y-3 border-b border-line p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">Transactions</h2>
            <p className="num mt-0.5 text-sm text-muted">
              {plural(rows.length, 'transaction')} · net {total < 0 ? '−' : '+'}
              {formatINR(Math.abs(total), false)}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => exportCsv(rows)} disabled={!rows.length} title="Download these transactions as CSV">
            <Download size={15} /> <span className="hidden sm:inline">Export</span>
          </Button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search merchant, narration or category"
              aria-label="Search transactions"
              className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-9 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-[var(--ring)]"
            />
            {query && (
              <button onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink">
                <X size={15} />
              </button>
            )}
          </label>
          <div className="flex items-center gap-2">
            <Segmented<Flow>
              label="Direction"
              value={flow}
              onChange={setFlow}
              options={[
                { value: 'all', label: 'All' },
                { value: 'out', label: 'Out' },
                { value: 'in', label: 'In' },
              ]}
            />
            <Button
              size="sm"
              variant="ghost"
              className="h-10"
              onClick={() => setSort((s) => (s === 'date' ? 'amount' : 'date'))}
              title="Change sort order"
            >
              <ArrowDownUp size={15} /> {sort === 'date' ? 'Newest' : 'Largest'}
            </Button>
          </div>
        </div>
        {category && (
          <button
            onClick={onClearCategory}
            className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft py-1 pl-2.5 pr-2 text-xs font-semibold text-accent cursor-pointer"
          >
            {categoryOf(category).label} <X size={13} />
          </button>
        )}
      </div>

      {rows.length ? (
        <ul className="lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto">
          {shown.map((t, i) => {
            const newDay = sort === 'date' && (i === 0 || shown[i - 1].date !== t.date)
            return (
              <li key={t.id}>
                {newDay && (
                  <div className="sticky top-0 z-[1] border-b border-line bg-surface-2/90 px-5 py-1.5 text-xs font-semibold text-muted backdrop-blur">
                    {formatDate(t.date)}
                  </div>
                )}
                <div className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0 hover:bg-surface-2/50">
                  <CategoryIcon id={t.category} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                      <span className="truncate">{t.merchant}</span>
                      {t.categorySource === 'learned' && (
                        <Sparkles size={12} className="shrink-0 text-accent" aria-label="Category learned from your earlier choice" />
                      )}
                    </p>
                    <p className="truncate text-xs text-muted" title={t.description}>
                      {sort === 'amount' && <span className="font-medium">{formatDate(t.date)} · </span>}
                      {t.description}
                    </p>
                    <div className="mt-1.5 sm:hidden">
                      <CategoryPicker value={t.category} onChange={(id) => change(t, id)} learned={t.categorySource === 'learned'} />
                    </div>
                  </div>
                  <div className="hidden w-48 shrink-0 sm:block">
                    <CategoryPicker value={t.category} onChange={(id) => change(t, id)} learned={t.categorySource === 'learned'} />
                  </div>
                  <span className={cx('num w-28 shrink-0 text-right text-sm font-semibold', t.amount > 0 ? 'text-pos' : 'text-ink')}>
                    {t.amount > 0 ? '+' : '−'}
                    {formatINR(Math.abs(t.amount))}
                  </span>
                </div>
              </li>
            )
          })}
          {rows.length > limit && (
            <li className="border-t border-line p-3 text-center">
              <Button variant="ghost" onClick={() => setLimit((l) => l + 100)}>
                Show more ({(rows.length - limit).toLocaleString('en-IN')} left)
              </Button>
            </li>
          )}
        </ul>
      ) : (
        <div className="px-5 py-14 text-center">
          <p className="font-medium">No transactions match</p>
          <p className="mt-1 text-sm text-muted">Try a different search or clear the filters.</p>
        </div>
      )}
    </Card>
  )
}
