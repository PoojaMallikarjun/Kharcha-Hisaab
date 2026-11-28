import Papa from 'papaparse'
import type { ColumnMapping, RawTxn } from '../types'
import { prefs } from '../storage'
import { parseStatementLines } from './lines'
import { parseOfx } from './ofx'
import { detectMapping, headerSignature, tableToTxns, type Detection } from './table'

export type ParseOutcome =
  | { kind: 'txns'; txns: RawTxn[]; bank?: string }
  | { kind: 'table'; rows: string[][]; detection: Detection; bank?: string }

import { ParseError } from './errors'
export { ParseError, PasswordRequiredError } from './errors'

const BANKS: [RegExp, string][] = [
  [/hdfc/i, 'HDFC Bank'],
  [/icici/i, 'ICICI Bank'],
  [/state bank of india|\bsbi\b/i, 'SBI'],
  [/axis/i, 'Axis Bank'],
  [/kotak/i, 'Kotak'],
  [/yes bank/i, 'Yes Bank'],
  [/indusind/i, 'IndusInd'],
  [/idfc/i, 'IDFC First'],
  [/bank of baroda/i, 'Bank of Baroda'],
  [/punjab national/i, 'PNB'],
  [/canara/i, 'Canara Bank'],
  [/union bank/i, 'Union Bank'],
  [/federal bank/i, 'Federal Bank'],
  [/au small/i, 'AU Bank'],
  [/\brbl\b/i, 'RBL Bank'],
  [/bank of india/i, 'Bank of India'],
  [/indian bank/i, 'Indian Bank'],
]

export function detectBank(text: string): string | undefined {
  return BANKS.find(([re]) => re.test(text))?.[1]
}

type SavedMappings = Record<string, ColumnMapping>
export const savedMappings = {
  get: (sig: string) => (sig ? prefs.get<SavedMappings>('mappings', {})[sig] : undefined),
  save(rows: string[][], m: ColumnMapping) {
    if (m.headerRow < 0) return
    const all = prefs.get<SavedMappings>('mappings', {})
    all[headerSignature(rows[m.headerRow])] = m
    prefs.set('mappings', all)
  },
}

const ext = (name: string) => name.toLowerCase().split('.').pop() ?? ''

async function readRows(file: File): Promise<string[][]> {
  const kind = ext(file.name)
  if (kind === 'csv' || kind === 'txt' || kind === 'tsv') {
    const text = await file.text()
    return Papa.parse<string[]>(text.replace(/^﻿/, ''), { skipEmptyLines: true }).data
  }
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true })
  // Pick the sheet that looks most like a statement.
  let best: string[][] = []
  let bestScore = -1
  for (const name of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[name], {
      header: 1,
      raw: false,
      dateNF: 'yyyy-mm-dd',
      defval: '',
      blankrows: false,
    })
    const d = detectMapping(rows)
    const score = (d.confident ? 1e6 : 0) + rows.length
    if (score > bestScore) {
      best = rows
      bestScore = score
    }
  }
  return best
}

export async function parseFile(
  file: File,
  opts: { password?: string; onProgress?: (msg: string) => void } = {},
): Promise<ParseOutcome> {
  const progress = opts.onProgress ?? (() => {})
  const kind = ext(file.name)

  if (kind === 'ofx' || kind === 'qfx') {
    const text = await file.text()
    return { kind: 'txns', txns: parseOfx(text), bank: detectBank(text.slice(0, 3000)) }
  }

  if (kind === 'pdf' || file.type === 'application/pdf') {
    progress('Reading PDF…')
    const { pdfToLines } = await import('./pdf')
    const lines = await pdfToLines(await file.arrayBuffer(), opts.password, progress)
    progress('Finding transactions…')
    const txns = parseStatementLines(lines)
    if (!txns.length)
      throw new ParseError(
        "We couldn't find transactions in this PDF. Try the Excel or CSV download from your net banking, which every bank offers.",
      )
    return { kind: 'txns', txns, bank: detectBank(lines.slice(0, 40).join(' ')) }
  }

  if (['csv', 'txt', 'tsv', 'xls', 'xlsx', 'xlsm', 'ods'].includes(kind)) {
    progress('Reading spreadsheet…')
    const rows = (await readRows(file)).map((r) => r.map((c) => String(c ?? '')))
    if (!rows.length) throw new ParseError('This file is empty.')
    const detection = detectMapping(rows)
    const saved = savedMappings.get(detection.signature)
    if (saved) {
      detection.mapping = { ...saved, headerRow: detection.mapping.headerRow }
      detection.confident = true
    }
    const bank = detectBank(rows.slice(0, 25).flat().join(' '))
    if (detection.confident) {
      const txns = tableToTxns(rows, detection.mapping)
      if (txns.length) return { kind: 'table', rows, detection, bank }
      detection.confident = false
    }
    return { kind: 'table', rows, detection, bank }
  }

  throw new ParseError(`.${kind} files are not supported. Use a PDF, Excel, CSV or OFX statement.`)
}
