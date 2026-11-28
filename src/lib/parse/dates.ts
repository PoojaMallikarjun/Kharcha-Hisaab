import type { DateOrder } from '../types'

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
}

const pad = (n: number) => String(n).padStart(2, '0')

function build(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCMonth() !== m - 1) return null // 31 Feb etc.
  return `${y}-${pad(m)}-${pad(d)}`
}

const monthOf = (s: string) => MONTHS[s.slice(0, 4).toLowerCase()] ?? MONTHS[s.slice(0, 3).toLowerCase()]

// Anchored at the start so "01/04/2024 10:22" and "01 Apr 2024 UPI/..." both work.
const YMD = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?![\d])/
const NUM = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?![\d])/
const D_MON_Y = /^(\d{1,2})(?:st|nd|rd|th)?[-/ .,]*([A-Za-z]{3,9})[-/ .,']*(\d{4}|\d{2})(?![\d])/
const MON_D_Y = /^([A-Za-z]{3,9})[-/ .]+(\d{1,2})(?:st|nd|rd|th)?[-/ .,]+(\d{4}|\d{2})(?![\d])/

export interface DateMatch {
  iso: string
  length: number // characters consumed, so line parsers can strip the date
}

/** Parse a date at the start of `input`. Indian statements are DMY, which is the default. */
export function matchDate(input: string, order: DateOrder = 'DMY'): DateMatch | null {
  const s = input.trimStart()
  const lead = input.length - s.length
  let m: RegExpMatchArray | null
  let iso: string | null = null

  if ((m = s.match(YMD))) iso = build(+m[1], +m[2], +m[3])
  else if ((m = s.match(NUM))) {
    const [a, b, y] = [+m[1], +m[2], +m[3]]
    iso = order === 'MDY' ? build(y, a, b) : build(y, b, a)
  } else if ((m = s.match(D_MON_Y)) && monthOf(m[2])) iso = build(+m[3], monthOf(m[2]), +m[1])
  else if ((m = s.match(MON_D_Y)) && monthOf(m[1])) iso = build(+m[3], monthOf(m[1]), +m[2])

  return iso && m ? { iso, length: lead + m[0].length } : null
}

export function parseDate(input: string, order: DateOrder = 'DMY'): string | null {
  const s = input.trim()
  if (!s) return null
  // Excel serial dates that slipped through as plain numbers.
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const serial = Math.floor(+s)
    if (serial > 32000 && serial < 80000) {
      const d = new Date(Date.UTC(1899, 11, 30) + serial * 86400000)
      return d.toISOString().slice(0, 10)
    }
  }
  return matchDate(s, order)?.iso ?? null
}

/** Look at a column of numeric dates to decide DMY vs MDY. Defaults to DMY (India). */
export function detectDateOrder(values: string[]): DateOrder {
  let dmy = 0
  let mdy = 0
  for (const v of values) {
    const m = v.trim().match(NUM)
    if (!m) continue
    if (+m[1] > 12) dmy++
    if (+m[2] > 12) mdy++
  }
  return mdy > dmy ? 'MDY' : 'DMY'
}
