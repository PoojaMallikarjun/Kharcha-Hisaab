import type { RawTxn } from '../types'

/** OFX/QFX (SGML or XML). Tags may or may not be closed, so read each value up to the next tag. */
export function parseOfx(text: string): RawTxn[] {
  const blocks = text.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi) ?? []
  const tag = (b: string, name: string) => b.match(new RegExp(`<${name}>([^<\\r\\n]*)`, 'i'))?.[1]?.trim()
  const out: RawTxn[] = []
  for (const b of blocks) {
    const d = tag(b, 'DTPOSTED') ?? tag(b, 'DTUSER')
    const amt = parseFloat((tag(b, 'TRNAMT') ?? '').replace(/,/g, ''))
    if (!d || !/^\d{8}/.test(d) || !isFinite(amt) || amt === 0) continue
    const name = tag(b, 'NAME') ?? ''
    const memo = tag(b, 'MEMO') ?? ''
    out.push({
      date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
      description: [name, memo].filter(Boolean).join(' ') || '(no description)',
      amount: amt,
      ref: tag(b, 'FITID'),
    })
  }
  return out
}
