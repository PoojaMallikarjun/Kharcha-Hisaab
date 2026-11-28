export interface ParsedAmount {
  value: number // as written; negative only if the text itself says so
  marker?: 'cr' | 'dr'
}

const AMOUNT = /^(-)?\(?(-)?((?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d{1,2})?)\)?(-)?$/

/**
 * Parse "1,23,456.78", "₹ 500", "(250.00)", "1,000.00 Cr", "-45.5", "300.00Dr".
 * Returns null for anything that is not clearly an amount.
 */
export function parseAmount(input: string): ParsedAmount | null {
  let s = input.trim().toLowerCase()
  if (!s) return null
  let marker: ParsedAmount['marker']
  const mk = s.match(/\s*\(?(cr|dr|credit|debit)\)?\.?$/)
  if (mk) {
    marker = mk[1].startsWith('c') ? 'cr' : 'dr'
    s = s.slice(0, mk.index).trim()
  }
  s = s.replace(/^(₹|rs\.?|inr)\s*/, '').replace(/\s+/g, '')
  const m = s.match(AMOUNT)
  if (!m) return null
  const neg = Boolean(m[1] || m[2] || m[4] || (s.startsWith('(') && s.endsWith(')')))
  const value = parseFloat(m[3].replace(/,/g, ''))
  if (!isFinite(value)) return null
  return { value: neg ? -value : value, marker }
}

/** Strict check used by the PDF line parser: needs paise ("12.00") so cheque/ref numbers are not mistaken for amounts. */
export function isMoneyToken(token: string): boolean {
  return /^-?\(?(?:\d{1,3}(?:,\d{2,3})+|\d+)\.\d{2}\)?(?:cr|dr)?$/i.test(token.replace(/^(₹|rs\.?|inr)/i, ''))
}
