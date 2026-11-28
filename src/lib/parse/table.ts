import type { ColumnMapping, ColumnRole, RawTxn } from '../types'
import { parseAmount } from './amounts'
import { detectDateOrder, parseDate } from './dates'

const norm = (s: unknown) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Guess what a header cell means. Returns the role and a priority (higher wins on ties). */
export function roleOfHeader(cell: string): { role: ColumnRole; priority: number } | null {
  const h = norm(cell)
  if (!h || h.length > 40) return null
  const t = new Set(h.split(' '))
  const has = (...w: string[]) => w.some((x) => t.has(x))

  if (has('balance', 'bal')) return { role: 'balance', priority: 2 }
  if ((has('dr', 'debit') && has('cr', 'credit')) || h === 'type' || h === 'transaction type' || h === 'txn type')
    return { role: 'drcr', priority: 2 }
  if (has('withdrawal', 'withdrawals', 'debit', 'debits', 'dr') || h.includes('paid out') || h.includes('money out'))
    return { role: 'debit', priority: 2 }
  if (has('deposit', 'deposits', 'credit', 'credits', 'cr') || h.includes('paid in') || h.includes('money in'))
    return { role: 'credit', priority: 2 }
  if (has('date', 'dt')) return { role: 'date', priority: has('value') ? 1 : 2 }
  if (has('amount', 'amt')) return { role: 'amount', priority: 2 }
  if (has('narration', 'description', 'particulars', 'remarks', 'details', 'memo', 'payee', 'narrative', 'beneficiary'))
    return { role: 'description', priority: 2 }
  if (has('ref', 'chq', 'cheque', 'reference', 'utr', 'instrument')) return { role: 'ref', priority: 2 }
  return null
}

function rolesFromHeader(row: string[]): ColumnRole[] {
  const roles: ColumnRole[] = row.map(() => 'ignore')
  const best = new Map<ColumnRole, { i: number; p: number }>()
  row.forEach((cell, i) => {
    const r = roleOfHeader(cell)
    if (!r) return
    const cur = best.get(r.role)
    if (!cur || r.priority > cur.p) best.set(r.role, { i, p: r.priority })
  })
  for (const [role, { i }] of best) roles[i] = role
  return roles
}

const isUsable = (roles: ColumnRole[]) =>
  roles.includes('date') &&
  roles.includes('description') &&
  (roles.includes('amount') || roles.includes('debit') || roles.includes('credit'))

export interface Detection {
  mapping: ColumnMapping
  /** True when the header row named every column we need, so we can import without asking. */
  confident: boolean
  signature: string
}

export const headerSignature = (row: string[]) => row.map(norm).filter(Boolean).join('|')

/** Find the header row (Indian bank exports have 10-20 lines of account details first) and map columns. */
export function detectMapping(rows: string[][]): Detection {
  let bestRow = -1
  let bestScore = 0
  for (let r = 0; r < Math.min(rows.length, 60); r++) {
    const roles = rolesFromHeader(rows[r])
    const score = roles.filter((x) => x !== 'ignore').length + (isUsable(roles) ? 10 : 0)
    if (score > bestScore) {
      bestScore = score
      bestRow = r
    }
  }

  if (bestRow >= 0 && bestScore >= 10) {
    const roles = rolesFromHeader(rows[bestRow])
    const dateCol = roles.indexOf('date')
    const dateOrder = detectDateOrder(rows.slice(bestRow + 1, bestRow + 200).map((r) => r[dateCol] ?? ''))
    return {
      mapping: { headerRow: bestRow, roles, dateOrder, invert: false },
      confident: true,
      signature: headerSignature(rows[bestRow]),
    }
  }
  return { mapping: inferFromContent(rows), confident: false, signature: '' }
}

/** No recognisable header: guess from what the cells look like. The user confirms in the column mapper. */
function inferFromContent(rows: string[][]): ColumnMapping {
  const width = Math.max(0, ...rows.map((r) => r.length))
  const sample = rows.filter((r) => r.some((c) => parseDate(c))).slice(0, 80)
  const stats = Array.from({ length: width }, (_, c) => {
    const vals = sample.map((r) => (r[c] ?? '').trim()).filter(Boolean)
    const n = vals.length || 1
    return {
      date: vals.filter((v) => parseDate(v)).length / n,
      num: vals.filter((v) => parseAmount(v)).length / n,
      len: vals.reduce((a, v) => a + v.length, 0) / n,
      filled: vals.length / (sample.length || 1),
    }
  })
  const roles: ColumnRole[] = Array(width).fill('ignore')
  const dateCol = stats.reduce((b, s, i) => (s.date > (stats[b]?.date ?? 0) ? i : b), 0)
  if (stats[dateCol]?.date > 0.5) roles[dateCol] = 'date'
  const textCols = stats
    .map((s, i) => ({ ...s, i }))
    .filter((s) => roles[s.i] === 'ignore' && s.num < 0.5 && s.date < 0.5)
  const desc = textCols.sort((a, b) => b.len - a.len)[0]
  if (desc) roles[desc.i] = 'description'
  const numCols = stats.map((s, i) => ({ ...s, i })).filter((s) => roles[s.i] === 'ignore' && s.num > 0.5)
  if (numCols.length === 1) roles[numCols[0].i] = 'amount'
  else if (numCols.length === 2) {
    roles[numCols[0].i] = 'amount'
    roles[numCols[1].i] = 'balance'
  } else if (numCols.length >= 3) {
    const last3 = numCols.slice(-3)
    roles[last3[0].i] = 'debit'
    roles[last3[1].i] = 'credit'
    roles[last3[2].i] = 'balance'
  }
  const order = detectDateOrder(sample.map((r) => r[dateCol] ?? ''))
  return { headerRow: -1, roles, dateOrder: order, invert: false }
}

const SKIP_DESC = /^(opening|closing) balance|^b\/?f$|^c\/?f$|brought forward|carried forward|^total|statement summary/i

/** Apply a mapping to the rows. Rows without a valid date are skipped, or appended as wrapped narration. */
export function tableToTxns(rows: string[][], m: ColumnMapping): RawTxn[] {
  const col = (role: ColumnRole) => m.roles.indexOf(role)
  const [cDate, cDesc, cAmt, cDr, cCr, cType, cBal, cRef] = (
    ['date', 'description', 'amount', 'debit', 'credit', 'drcr', 'balance', 'ref'] as ColumnRole[]
  ).map(col)
  const cell = (r: string[], c: number) => (c >= 0 ? String(r[c] ?? '').trim() : '')

  const out: RawTxn[] = []
  const markers: (string | undefined)[] = []
  let opening: number | undefined
  for (const r of rows.slice(m.headerRow + 1)) {
    const date = parseDate(cell(r, cDate), m.dateOrder)
    const desc = cell(r, cDesc).replace(/\s+/g, ' ')
    if (!date) {
      // Wrapped narration: a row with only text continues the previous transaction.
      const prev = out[out.length - 1]
      const onlyText = desc && !cell(r, cAmt) && !cell(r, cDr) && !cell(r, cCr) && !cell(r, cBal)
      if (prev && onlyText && prev.description.length < 300) prev.description += ' ' + desc
      continue
    }
    if (SKIP_DESC.test(desc)) {
      const b = parseAmount(cell(r, cBal)) ?? parseAmount(cell(r, cAmt))
      if (/^opening|^b\/?f|brought/i.test(desc) && b && opening === undefined) opening = b.value
      continue
    }

    let amount: number | null = null
    let marker: string | undefined
    if (cDr >= 0 || cCr >= 0) {
      const dr = Math.abs(parseAmount(cell(r, cDr))?.value ?? 0)
      const cr = Math.abs(parseAmount(cell(r, cCr))?.value ?? 0)
      if (dr || cr) amount = cr - dr
    }
    if (amount === null && cAmt >= 0) {
      const a = parseAmount(cell(r, cAmt))
      if (a && a.value !== 0) {
        const type = norm(cell(r, cType))
        marker = a.marker ?? (/^(cr|c|credit|deposit)/.test(type) ? 'cr' : /^(dr|d|debit|withdrawal)/.test(type) ? 'dr' : undefined)
        amount = marker === 'cr' ? Math.abs(a.value) : marker === 'dr' ? -Math.abs(a.value) : a.value
      }
    }
    if (amount === null || amount === 0) continue
    const bal = parseAmount(cell(r, cBal))
    out.push({
      date,
      description: desc || '(no description)',
      amount,
      balance: bal ? (bal.marker === 'dr' ? -Math.abs(bal.value) : bal.value) : undefined,
      ref: cell(r, cRef) || undefined,
    })
    markers.push(marker)
  }

  // Single unsigned amount column: use the running balance to work out direction.
  const unsigned = cAmt >= 0 && cDr < 0 && cCr < 0 && markers.every((x) => !x)
  if (unsigned && out.some((t) => t.balance !== undefined)) signFromBalance(out, opening)
  if (m.invert && cAmt >= 0 && cDr < 0 && cCr < 0) out.forEach((t) => (t.amount = -t.amount))
  return out
}

/** Fix signs using balance deltas. Works for oldest-first and newest-first statements. */
export function signFromBalance(txns: RawTxn[], opening?: number) {
  if (!txns.length) return
  const desc = txns[0].date > txns[txns.length - 1].date
  const list = desc ? [...txns].reverse() : txns
  // The first row has no previous balance unless the statement printed an opening balance.
  let prev = opening
  for (const t of list) {
    if (prev !== undefined && t.balance !== undefined) {
      const delta = Math.round((t.balance - prev) * 100) / 100
      if (Math.abs(Math.abs(delta) - Math.abs(t.amount)) < 0.01) t.amount = Math.sign(delta) * Math.abs(t.amount)
    }
    prev = t.balance
  }
}
