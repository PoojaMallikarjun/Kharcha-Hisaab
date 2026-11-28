import type { RawTxn } from '../types'
import { isMoneyToken, parseAmount } from './amounts'
import { detectDateOrder, matchDate } from './dates'
import { signFromBalance } from './table'

/**
 * Turns text lines (from a PDF or OCR) into transactions.
 * A transaction line starts with a date and ends with one to three amounts
 * (amount, or amount + balance, or debit + credit + balance). Lines without a
 * date continue the narration of the line above, which is how HDFC, SBI and
 * ICICI PDFs wrap long UPI descriptions.
 */

const NOISE =
  /^(page\s*\d+|page no|statement of (account|transactions)|account (no|number|name|type|summary)|customer (id|name)|ifsc|micr|branch|generated (on|by)|this is a (computer|system)|registered office|nomination|^\*{3,}|-{5,}|_{5,})/i
const HEADER_WORDS = /(narration|description|particulars|remarks|details)/i
const CREDIT_HINT =
  /(\bcr\b|upi\/cr|\/cr\/|neft\s*cr|imps\s*cr|by transfer|by clg|salary|\bsal\b|refund|reversal|\brev\b|cashback|interest|int\.?\s*pd|dividend|deposit)/i
const BALANCE_LINE = /(opening|closing) balance|balance (b\/f|brought forward)/i

interface Pending {
  date: string
  text: string[]
  amounts: string[]
}

function splitTrailingAmounts(line: string): { text: string; amounts: string[] } {
  const tokens = line.split(/\s+/).filter(Boolean)
  const amounts: string[] = []
  while (tokens.length) {
    const last = tokens[tokens.length - 1]
    if (/^(cr|dr)\.?$/i.test(last) && tokens.length > 1 && isMoneyToken(tokens[tokens.length - 2])) {
      amounts.unshift(tokens[tokens.length - 2] + ' ' + last)
      tokens.splice(-2)
    } else if (isMoneyToken(last)) {
      amounts.unshift(last)
      tokens.pop()
    } else break
    if (amounts.length === 4) break
  }
  let text = tokens.join(' ')
  // A value date or cheque/ref number often sits right before the amounts.
  text = text.replace(/\s+\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}$/, '').replace(/\s+\d{1,2}[- ][A-Za-z]{3}[- ]\d{2,4}$/, '')
  return { text: text.trim(), amounts }
}

export function parseStatementLines(lines: string[]): RawTxn[] {
  const clean = lines.map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const order = detectDateOrder(clean)
  const pending: Pending[] = []
  let cur: Pending | null = null
  let opening: number | undefined

  for (const line of clean) {
    if (BALANCE_LINE.test(line)) {
      const { amounts } = splitTrailingAmounts(line)
      if (/opening|b\/f|brought/i.test(line) && amounts.length && opening === undefined) {
        const a = parseAmount(amounts[amounts.length - 1])
        if (a) opening = a.marker === 'dr' ? -Math.abs(a.value) : a.value
      }
      cur = null
      continue
    }
    if (NOISE.test(line) || (HEADER_WORDS.test(line) && /date/i.test(line) && !/\d\.\d{2}/.test(line))) {
      cur = null
      continue
    }

    // Some statements put a serial number before the date ("12 01/04/2024 ...").
    let dm = matchDate(line, order)
    let body = line
    if (!dm) {
      const sn = line.match(/^\d{1,4}\s+/)
      if (sn) {
        dm = matchDate(line.slice(sn[0].length), order)
        if (dm) body = line.slice(sn[0].length)
      }
    }

    if (dm) {
      let rest = body.slice(dm.length).trim()
      const dm2 = matchDate(rest, order) // value date right after the txn date
      if (dm2) rest = rest.slice(dm2.length).trim()
      const { text, amounts } = splitTrailingAmounts(rest)
      cur = { date: dm.iso, text: text ? [text] : [], amounts }
      pending.push(cur)
    } else if (cur) {
      const { text, amounts } = splitTrailingAmounts(line)
      if (!cur.amounts.length && amounts.length) {
        cur.amounts = amounts
        if (text) cur.text.push(text)
      } else if (!amounts.length && text && cur.text.join(' ').length < 250) {
        cur.text.push(text)
      } else {
        cur = null // a totals row or something else we do not understand
      }
    }
  }

  const out: RawTxn[] = []
  for (const p of pending) {
    const parsed = p.amounts.map((a) => parseAmount(a)).filter((a): a is NonNullable<typeof a> => a !== null)
    if (!parsed.length) continue
    const description = p.text.join(' ').replace(/\s+/g, ' ').trim() || '(no description)'

    let balance: number | undefined
    let amt = parsed[0]
    let direction: 1 | -1 | 0 = 0
    if (parsed.length >= 2) {
      const b = parsed[parsed.length - 1]
      balance = b.marker === 'dr' ? -Math.abs(b.value) : b.value
      const moves = parsed.slice(0, -1)
      if (moves.length >= 2) {
        // Debit and credit columns, one of them 0.00.
        const [dr, cr] = moves
        if (dr.value !== 0 && cr.value === 0) direction = -1
        else if (cr.value !== 0 && dr.value === 0) direction = 1
        amt = dr.value !== 0 ? dr : cr
      } else amt = moves[0]
    }
    if (amt.value === 0) continue
    if (amt.marker) direction = amt.marker === 'cr' ? 1 : -1
    else if (amt.value < 0) direction = -1
    if (direction === 0) direction = CREDIT_HINT.test(description) ? 1 : -1
    out.push({ date: p.date, description, amount: direction * Math.abs(amt.value), balance })
  }

  // The running balance is the most reliable signal, so let it correct the guesses above.
  if (out.some((t) => t.balance !== undefined)) signFromBalance(out, opening)
  return out
}
