import { describe, expect, it } from 'vitest'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { extractPdfLines } from './parse/pdfText'
import { parseStatementLines } from './parse/lines'

/** Build a one-page PDF with text placed in columns, like a bank statement table. */
function makePdf(rows: [number, number, string][]): Uint8Array {
  const esc = (s: string) => s.replace(/[\\()]/g, (c) => '\\' + c)
  const stream = rows.map(([x, y, t]) => `BT /F1 8 Tf ${x} ${y} Td (${esc(t)}) Tj ET`).join('\n')
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objs.forEach((o, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new TextEncoder().encode(out)
}

describe('PDF text extraction', () => {
  it('rebuilds rows from positioned text and parses them', async () => {
    const row = (y: number, cells: string[]) =>
      cells.map((t, i) => [[30, 80, 330, 400, 460, 530][i], y, t] as [number, number, string]).filter(([, , t]) => t)
    const data = makePdf([
      [30, 760, 'ICICI Bank Statement of Transactions'],
      ...row(730, ['Date', 'Particulars', 'Value Date', 'Withdrawals', 'Deposits', 'Balance']),
      ...row(712, ['01-04-2024', 'UPI/412345678901/Payment/zepto@ybl', '01-04-2024', '312.00', '', '9,688.00']),
      ...row(702, ['', '/YES BANK', '', '', '', '']),
      ...row(690, ['03-04-2024', 'NEFT-SALARY-ACME', '03-04-2024', '', '50,000.00', '59,688.00']),
    ])
    const doc = await getDocument({ data }).promise
    const lines = await extractPdfLines(doc)
    expect(lines[2]).toBe('01-04-2024 UPI/412345678901/Payment/zepto@ybl 01-04-2024 312.00 9,688.00')
    const t = parseStatementLines(lines)
    expect(t.map((x) => [x.date, x.amount])).toEqual([
      ['2024-04-01', -312],
      ['2024-04-03', 50000],
    ])
    expect(t[0].description).toContain('/YES BANK')
  })
})
