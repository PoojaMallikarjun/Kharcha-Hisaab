const inr2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

/** ₹1,23,456.78 (Indian digit grouping). */
export const formatINR = (n: number, decimals = true) => (decimals ? inr2 : inr0).format(n)

/** ₹1.2Cr, ₹4.5L, ₹12K for chart axes and tight spaces. */
export function compactINR(n: number): string {
  const a = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  const fmt = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.?0+$/, '')
  if (a >= 1e7) return `${sign}₹${fmt(a / 1e7)}Cr`
  if (a >= 1e5) return `${sign}₹${fmt(a / 1e5)}L`
  if (a >= 1e3) return `${sign}₹${fmt(a / 1e3)}K`
  return `${sign}₹${a.toFixed(0)}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-03-05" -> "5 Mar 2026" */
export function formatDate(iso: string, withYear = true): string {
  const [y, m, d] = iso.split('-').map(Number)
  return withYear ? `${d} ${MONTHS[m - 1]} ${y}` : `${d} ${MONTHS[m - 1]}`
}

/** "2026-03" -> "Mar 2026" */
export function monthLabel(ym: string, short = false): string {
  const [y, m] = ym.split('-').map(Number)
  return short ? `${MONTHS[m - 1]} '${String(y).slice(2)}` : `${MONTHS[m - 1]} ${y}`
}

export const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`
