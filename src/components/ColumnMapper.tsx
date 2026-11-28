import { AlertTriangle, ArrowRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDate, formatINR, plural } from '../lib/format'
import type { Detection } from '../lib/parse/table'
import { tableToTxns } from '../lib/parse/table'
import type { ColumnMapping, ColumnRole, DateOrder } from '../lib/types'
import { Button, Modal, Segmented, Select, cx } from './ui'

const ROLE_LABELS: Record<ColumnRole, string> = {
  date: 'Date',
  description: 'Description',
  debit: 'Money out (debit)',
  credit: 'Money in (credit)',
  amount: 'Amount (+/-)',
  drcr: 'Dr / Cr marker',
  balance: 'Balance',
  ref: 'Reference no.',
  ignore: 'Skip',
}
const UNIQUE: ColumnRole[] = ['date', 'description', 'debit', 'credit', 'amount', 'drcr', 'balance', 'ref']

/**
 * Shown only when we could not recognise the file's columns. The user tags each column,
 * sees the parsed result update live, and we remember the layout for next time.
 */
export function ColumnMapper({
  name,
  rows,
  detection,
  onConfirm,
  onCancel,
}: {
  name: string
  rows: string[][]
  detection: Detection
  onConfirm: (m: ColumnMapping, remember: boolean) => void
  onCancel: () => void
}) {
  const width = Math.max(...rows.slice(0, 200).map((r) => r.length))
  const [m, setM] = useState<ColumnMapping>(() => ({
    ...detection.mapping,
    roles: Array.from({ length: width }, (_, i) => detection.mapping.roles[i] ?? 'ignore'),
  }))
  const [remember, setRemember] = useState(true)

  const preview = useMemo(() => tableToTxns(rows, m), [rows, m])
  const missing = [
    !m.roles.includes('date') && 'a date column',
    !m.roles.includes('description') && 'a description column',
    !m.roles.some((r) => r === 'amount' || r === 'debit' || r === 'credit') && 'an amount, debit or credit column',
  ].filter(Boolean) as string[]

  const setRole = (col: number, role: ColumnRole) =>
    setM((cur) => ({
      ...cur,
      roles: cur.roles.map((r, i) => (i === col ? role : UNIQUE.includes(role) && r === role ? 'ignore' : r)),
    }))

  // Show the rows around the header so people can see what they are mapping.
  const start = Math.max(0, m.headerRow)
  const sample = rows.slice(start, start + 9)
  const hasAmountCol = m.roles.includes('amount') && !m.roles.includes('debit') && !m.roles.includes('credit')

  return (
    <Modal
      open
      wide
      onClose={onCancel}
      title="Help us read this statement"
      description={
        <>
          We didn't recognise the columns in <span className="font-medium text-ink">{name}</span>. Tell us what each column
          holds. We'll remember this layout for next time.
        </>
      }
    >
      <div className="space-y-5 px-6 py-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-muted">Header row</span>
            <Select
              size="sm"
              value={m.headerRow}
              onChange={(e) => setM({ ...m, headerRow: +e.target.value })}
              wrapperClassName="max-w-72"
            >
              <option value={-1}>No header</option>
              {rows.slice(0, 40).map((r, i) => (
                <option key={i} value={i}>
                  Row {i + 1}: {r.filter(Boolean).join(' · ').slice(0, 50) || '(empty)'}
                </option>
              ))}
            </Select>
          </label>
          <div className="flex items-center gap-2">
            <span className="text-muted">Dates are</span>
            <Segmented<DateOrder>
              label="Date format"
              value={m.dateOrder}
              onChange={(dateOrder) => setM({ ...m, dateOrder })}
              options={[
                { value: 'DMY', label: 'DD/MM/YY' },
                { value: 'MDY', label: 'MM/DD/YY' },
                { value: 'YMD', label: 'YYYY-MM-DD' },
              ]}
            />
          </div>
          {hasAmountCol && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={m.invert} onChange={(e) => setM({ ...m, invert: e.target.checked })} className="size-4 accent-[var(--accent)]" />
              <span>Spends are shown as positive numbers</span>
            </label>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-max text-sm">
            <thead>
              <tr className="bg-surface-2">
                {m.roles.map((role, i) => (
                  <th key={i} className="border-b border-line p-2 text-left font-normal">
                    <Select
                      size="sm"
                      wrapperClassName="w-full"
                      aria-label={`Column ${i + 1}`}
                      value={role}
                      onChange={(e) => setRole(i, e.target.value as ColumnRole)}
                      className={cx(
                        'min-w-40',
                        role === 'ignore' ? '!text-muted' : '!border-accent/40 !bg-accent-soft !text-accent',
                      )}
                    >
                      {(Object.keys(ROLE_LABELS) as ColumnRole[]).map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </Select>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sample.map((r, ri) => (
                <tr key={ri} className={cx(ri === 0 && m.headerRow >= 0 && 'font-semibold')}>
                  {m.roles.map((role, ci) => (
                    <td
                      key={ci}
                      className={cx(
                        'max-w-64 truncate border-b border-line px-3 py-2',
                        role === 'ignore' && 'text-muted/60',
                      )}
                    >
                      {r[ci]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5 text-sm">
            <span className="font-medium">Preview</span>
            <span className="text-muted">{plural(preview.length, 'transaction')} found</span>
          </div>
          {missing.length ? (
            <p className="flex items-center gap-2 px-4 py-4 text-sm text-muted">
              <AlertTriangle size={16} className="text-amber-500" />
              Pick {missing.join(' and ')} to continue.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {preview.slice(0, 4).map((t, i) => (
                <li key={i} className="flex items-center gap-4 px-4 py-2.5 text-sm">
                  <span className="w-24 shrink-0 text-muted">{formatDate(t.date)}</span>
                  <span className="min-w-0 flex-1 truncate">{t.description}</span>
                  <span className={cx('num shrink-0 font-medium', t.amount > 0 && 'text-pos')}>
                    {t.amount > 0 ? '+' : '−'}
                    {formatINR(Math.abs(t.amount))}
                  </span>
                </li>
              ))}
              {!preview.length && <li className="px-4 py-4 text-sm text-muted">No rows match yet. Check the header row and date format.</li>}
            </ul>
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-[var(--accent)]" />
            Remember this layout for future statements
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!!missing.length || !preview.length} onClick={() => onConfirm(m, remember)}>
              Import {preview.length ? plural(preview.length, 'transaction') : ''}
              <ArrowRight size={16} />
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
