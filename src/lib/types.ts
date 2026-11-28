/** One row as it came out of a statement, before categorising. Negative amount = money out. */
export interface RawTxn {
  date: string // YYYY-MM-DD
  description: string
  amount: number
  balance?: number
  ref?: string
}

export type CategorySource = 'rule' | 'learned' | 'manual' | 'default'

export interface Transaction extends RawTxn {
  id: string
  merchant: string
  merchantKey: string
  category: string
  categorySource: CategorySource
  fileId: string
}

export type DateOrder = 'DMY' | 'MDY' | 'YMD'

export type ColumnRole =
  | 'date'
  | 'description'
  | 'amount'
  | 'debit'
  | 'credit'
  | 'drcr'
  | 'balance'
  | 'ref'
  | 'ignore'

export interface ColumnMapping {
  headerRow: number // -1 when the file has no header row
  roles: ColumnRole[]
  dateOrder: DateOrder
  /** For a single amount column: flip the sign (cards that show spends as positive). */
  invert: boolean
}

export interface ImportedFile {
  id: string
  name: string
  count: number
  bank?: string
  importedAt: number
}
