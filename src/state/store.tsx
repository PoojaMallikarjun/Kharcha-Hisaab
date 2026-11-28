import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ruleCategory } from '../lib/categorize'
import { cleanMerchant, merchantKey } from '../lib/merchant'
import { prefs, sessionData } from '../lib/storage'
import type { ImportedFile, RawTxn, Transaction } from '../lib/types'

/** Learned categories are keyed by direction too: a refund from Amazon is not a purchase from Amazon. */
type Learned = Record<string, string>
const learnKey = (t: { merchantKey: string; amount: number }) => `${t.amount < 0 ? 'out' : 'in'}:${t.merchantKey}`

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
const dedupeKey = (t: RawTxn) => `${t.date}|${t.amount.toFixed(2)}|${t.description.toLowerCase()}|${t.balance ?? ''}`

export function buildTransactions(raws: RawTxn[], fileId: string, learned: Learned): Transaction[] {
  return raws.map((r) => {
    const merchant = cleanMerchant(r.description)
    const key = merchantKey(merchant)
    const fromUser = learned[learnKey({ merchantKey: key, amount: r.amount })]
    const rule = ruleCategory(r.description, r.amount)
    return {
      ...r,
      id: uid(),
      merchant,
      merchantKey: key,
      category: fromUser ?? rule.category,
      categorySource: fromUser ? 'learned' : rule.source,
      fileId,
    }
  })
}

interface Store {
  txns: Transaction[]
  files: ImportedFile[]
  addImport: (name: string, raws: RawTxn[], bank?: string) => { added: number; duplicates: number }
  removeFile: (id: string) => void
  /** Sets the category and applies it to the same merchant. Returns how many others changed and an undo. */
  setCategory: (id: string, category: string) => { others: number; undo: () => void }
  clearAll: () => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [txns, setTxns] = useState<Transaction[]>(() => sessionData.get('txns', []))
  const [files, setFiles] = useState<ImportedFile[]>(() => sessionData.get('files', []))

  // Imports run back to back from async code, so read the latest list from a ref, not a stale closure.
  const txnsRef = useRef(txns)
  useLayoutEffect(() => {
    txnsRef.current = txns
  }, [txns])

  useEffect(() => sessionData.set('txns', txns), [txns])
  useEffect(() => sessionData.set('files', files), [files])

  const addImport = useCallback<Store['addImport']>(
    (name, raws, bank) => {
      const seen = new Set(txnsRef.current.map(dedupeKey))
      const fresh = raws.filter((r) => {
        const k = dedupeKey(r)
        if (seen.has(k)) return false
        seen.add(k)
        return true
      })
      const id = uid()
      const built = buildTransactions(fresh, id, prefs.get<Learned>('learned', {}))
      if (built.length) {
        txnsRef.current = [...txnsRef.current, ...built]
        setTxns(txnsRef.current)
        setFiles((cur) => [...cur, { id, name, count: built.length, bank, importedAt: Date.now() }])
      }
      return { added: built.length, duplicates: raws.length - fresh.length }
    },
    [],
  )

  const removeFile = useCallback((id: string) => {
    setTxns((cur) => cur.filter((t) => t.fileId !== id))
    setFiles((cur) => cur.filter((f) => f.id !== id))
  }, [])

  const setCategory = useCallback<Store['setCategory']>(
    (id, category) => {
      const target = txns.find((t) => t.id === id)
      if (!target) return { others: 0, undo: () => {} }
      const before = txns
      const learned = prefs.get<Learned>('learned', {})
      const k = learnKey(target)
      const prevLearned = learned[k]
      learned[k] = category
      prefs.set('learned', learned)

      let others = 0
      const next = txns.map((t) => {
        if (t.id === id) return { ...t, category, categorySource: 'manual' as const }
        // Same merchant, same direction, not hand-set by the user: follow the new choice.
        if (learnKey(t) === k && t.categorySource !== 'manual' && t.category !== category) {
          others++
          return { ...t, category, categorySource: 'learned' as const }
        }
        return t
      })
      setTxns(next)
      return {
        others,
        undo: () => {
          setTxns(before)
          const l = prefs.get<Learned>('learned', {})
          if (prevLearned) l[k] = prevLearned
          else delete l[k]
          prefs.set('learned', l)
        },
      }
    },
    [txns],
  )

  const clearAll = useCallback(() => {
    setTxns([])
    setFiles([])
    sessionData.clear()
  }, [])

  const value = useMemo(
    () => ({ txns, files, addImport, removeFile, setCategory, clearAll }),
    [txns, files, addImport, removeFile, setCategory, clearAll],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
