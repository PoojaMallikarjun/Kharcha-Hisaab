/**
 * Pull a readable merchant name out of an Indian bank narration, e.g.
 *   "UPI-SWIGGY-swiggy@icici-ICIC0000001-412345678901-Payment"   -> "Swiggy"
 *   "TO TRANSFER-UPI/DR/412345678901/RAHUL KUMAR/YESB/rahul@ybl/Pay" -> "Rahul Kumar"
 *   "POS 416021XXXXXX1234 AMAZON PAY IN"                          -> "Amazon"
 *   "ATW-416021XXXXXX1234-S1ANMU01-MUMBAI"                        -> "ATM withdrawal"
 */

const NOISE = new Set(
  (
    'upi dr cr to by from transfer trf neft imps rtgs pos ach nach ecs si me dc mb ib inb net banking netbanking ' +
    'payment pay paid p2m p2a payment from phone sent using paytm upi collect request intent na ' +
    'debit credit card visa mastercard rupay txn ref no mmt bil bill online purchase ecom ' +
    'yesb icic hdfc sbin utib kkbk barb pnb axis ybl okaxis okhdfcbank oksbi okicici paytm apl ' +
    'ltd limited pvt private india in llp co com www the and of'
  ).split(' '),
)

const isCode = (s: string) =>
  /^[A-Z]{4}0[A-Z0-9]{6}$/i.test(s) || // IFSC
  /^[\dX*]{4,}$/i.test(s) || // account, card and reference numbers
  /\d{6,}/.test(s) ||
  /^[A-Z0-9]{2,}\d[A-Z0-9]*$/.test(s) // terminal ids like S1ANMU01

const titleCase = (s: string) =>
  s.toLowerCase().replace(/(^|[\s.&'-])([a-z])/g, (_, p, c) => p + c.toUpperCase())

export function cleanMerchant(description: string): string {
  const d = description.trim()
  if (/^(atw|nwd|eaw|atm|cash wdl|cash withdrawal)\b|atm wdl|atm cash/i.test(d)) return 'ATM withdrawal'

  const segments = d.split(/[/|\\]+|\s-\s|-(?=\S)|(?<=\S)-|\s{2,}/).map((s) => s.trim()).filter(Boolean)
  for (const seg of segments) {
    if (seg.includes('@')) continue // VPA: only used as a last resort below
    const words = seg
      .split(/\s+/)
      .filter((w) => !isCode(w) && !NOISE.has(w.toLowerCase().replace(/[^a-z]/g, '')) && /[a-z]{2,}/i.test(w))
    const name = words.join(' ').replace(/[^\w&.' ]+/g, ' ').replace(/\s+/g, ' ').trim()
    if (name.replace(/[^a-z]/gi, '').length >= 3) return titleCase(name).slice(0, 40)
  }
  const vpa = d.match(/([a-z][a-z0-9._-]{2,})@[a-z]+/i)
  if (vpa && !/^\d+$/.test(vpa[1])) return titleCase(vpa[1].replace(/[._-]+/g, ' '))
  return titleCase(d.replace(/\d{4,}/g, '').replace(/\s+/g, ' ').trim()).slice(0, 40) || 'Unknown'
}

/** Stable key for "same merchant" so a category fix can apply to every transaction from it. */
export const merchantKey = (merchant: string) => merchant.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
