import { Check, ChevronDown, Search } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CATEGORIES, categoryOf } from '../lib/categories'
import { CategoryIcon } from './CategoryIcon'
import { cx } from './ui'

/** A pill showing the category; click to open a searchable list. Rendered in a portal so tables do not clip it. */
export function CategoryPicker({
  value,
  onChange,
  learned,
}: {
  value: string
  onChange: (id: string) => void
  learned?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [pos, setPos] = useState({ top: 0, left: 0, up: false })
  const [active, setActive] = useState(0)
  const btn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const c = categoryOf(value)

  const list = CATEGORIES.filter((x) => x.label.toLowerCase().includes(q.toLowerCase()))

  // Keep the panel pinned to its button while the page scrolls or the phone keyboard resizes the viewport.
  useLayoutEffect(() => {
    if (!open) return
    const place = (e?: Event) => {
      if (!btn.current || (e?.target instanceof Node && panel.current?.contains(e.target))) return
      const r = btn.current.getBoundingClientRect()
      const up = r.bottom + 360 > window.innerHeight && r.top > 360
      const left = Math.min(r.left, window.innerWidth - 272)
      setPos({ top: up ? r.top - 8 : r.bottom + 8, left: Math.max(8, left), up })
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (panel.current?.contains(e.target as Node) || btn.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  const pick = (id: string) => {
    setOpen(false)
    setQ('')
    if (id !== value) onChange(id)
    btn.current?.focus()
  }

  return (
    <>
      <button
        ref={btn}
        onClick={() => {
          setOpen((o) => !o)
          setActive(Math.max(0, CATEGORIES.findIndex((x) => x.id === value)))
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={learned ? 'Category learned from your earlier choice' : 'Change category'}
        className="group inline-flex h-7 max-w-full items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-xs font-medium text-ink transition hover:border-accent/50 hover:bg-surface-2 cursor-pointer"
      >
        <span className="size-2 shrink-0 rounded-full" style={{ background: c.color }} />
        <span className="truncate">{c.label}</span>
        <ChevronDown size={13} className="shrink-0 text-muted transition group-hover:text-ink" />
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            role="listbox"
            className="fixed z-50 w-64 overflow-hidden rounded-xl border border-line bg-surface shadow-2xl animate-rise"
            style={{ top: pos.top, left: pos.left, transform: pos.up ? 'translateY(-100%)' : undefined }}
          >
            <div className="flex items-center gap-2 border-b border-line px-3">
              <Search size={15} className="text-muted" />
              <input
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setActive(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setActive((a) => Math.min(a + 1, list.length - 1))
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setActive((a) => Math.max(a - 1, 0))
                  } else if (e.key === 'Enter' && list[active]) pick(list[active].id)
                  else if (e.key === 'Escape') {
                    setOpen(false)
                    btn.current?.focus()
                  }
                }}
                placeholder="Search categories"
                aria-label="Search categories"
                className="h-10 w-full bg-transparent text-sm outline-none focus-visible:outline-none placeholder:text-muted"
              />
            </div>
            <div className="max-h-72 overflow-y-auto p-1">
              {list.map((x, i) => (
                <button
                  key={x.id}
                  role="option"
                  aria-selected={x.id === value}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(x.id)}
                  className={cx(
                    'flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm cursor-pointer',
                    i === active && 'bg-surface-2',
                  )}
                >
                  <CategoryIcon id={x.id} size={26} />
                  <span className="flex-1 truncate">{x.label}</span>
                  {x.id === value && <Check size={15} className="text-accent" />}
                </button>
              ))}
              {!list.length && <p className="px-3 py-4 text-center text-sm text-muted">No category matches “{q}”</p>}
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
