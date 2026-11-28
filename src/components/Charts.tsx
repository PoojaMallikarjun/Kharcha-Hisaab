import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { categoryOf } from '../lib/categories'
import { compactINR, formatINR, monthLabel } from '../lib/format'
import { CategoryIcon } from './CategoryIcon'
import { Card, CardHeader, cx } from './ui'

export interface CategoryTotal {
  id: string
  total: number
  count: number
}

export function CategoryBreakdown({
  data,
  selected,
  onSelect,
}: {
  data: CategoryTotal[]
  selected: string | null
  onSelect: (id: string | null) => void
}) {
  const [hover, setHover] = useState<string | null>(null)
  const total = data.reduce((a, d) => a + d.total, 0)
  const focus = hover ?? selected
  const focused = data.find((d) => d.id === focus)

  return (
    <Card className="lg:col-span-3">
      <CardHeader title="Where it went" subtitle="Money out by category. Click one to filter transactions." />
      {data.length ? (
        <div className="grid items-center gap-4 p-5 sm:grid-cols-[220px_1fr]">
          <div className="relative mx-auto size-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="total"
                  nameKey="id"
                  innerRadius={72}
                  outerRadius={104}
                  paddingAngle={data.length > 1 ? 1.5 : 0}
                  stroke="none"
                  isAnimationActive={false}
                  onMouseEnter={(d) => setHover((d as unknown as CategoryTotal).id)}
                  onMouseLeave={() => setHover(null)}
                  onClick={(d) => {
                    const id = (d as unknown as CategoryTotal).id
                    onSelect(selected === id ? null : id)
                  }}
                >
                  {data.map((d) => (
                    <Cell
                      key={d.id}
                      fill={categoryOf(d.id).color}
                      opacity={focus && focus !== d.id ? 0.25 : 1}
                      className="cursor-pointer outline-none transition-opacity"
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="max-w-[130px] truncate text-xs text-muted">{focused ? categoryOf(focused.id).label : 'Total spent'}</span>
              <span className="num mt-0.5 text-xl font-semibold tracking-tight">{formatINR((focused ?? { total }).total, false)}</span>
              {focused && <span className="num text-xs text-muted">{((focused.total / total) * 100).toFixed(1)}%</span>}
            </div>
          </div>

          <ul className="space-y-0.5">
            {data.slice(0, 8).map((d) => {
              const c = categoryOf(d.id)
              const pct = (d.total / total) * 100
              return (
                <li key={d.id}>
                  <button
                    onClick={() => onSelect(selected === d.id ? null : d.id)}
                    onMouseEnter={() => setHover(d.id)}
                    onMouseLeave={() => setHover(null)}
                    aria-pressed={selected === d.id}
                    className={cx(
                      'flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition cursor-pointer',
                      selected === d.id ? 'bg-accent-soft' : 'hover:bg-surface-2',
                    )}
                  >
                    <CategoryIcon id={d.id} size={30} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-medium">{c.label}</span>
                        <span className="num shrink-0 font-medium">{formatINR(d.total, false)}</span>
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <span className="block h-full rounded-full" style={{ width: `${Math.max(pct, 1.5)}%`, background: c.color }} />
                        </span>
                        <span className="num w-10 shrink-0 text-right text-xs text-muted">{pct.toFixed(0)}%</span>
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
            {data.length > 8 && (
              <li className="px-2 pt-1 text-xs text-muted">
                + {data.length - 8} more:{' '}
                {data
                  .slice(8)
                  .map((d) => categoryOf(d.id).label)
                  .join(', ')}
              </li>
            )}
          </ul>
        </div>
      ) : (
        <p className="p-5 text-sm text-muted">No money out in this period.</p>
      )}
    </Card>
  )
}

export interface MonthTotal {
  month: string
  in: number
  out: number
}

export function MonthlyChart({ data }: { data: MonthTotal[] }) {
  const avgOut = data.length ? data.reduce((a, d) => a + d.out, 0) / data.length : 0
  return (
    <Card className="lg:col-span-2 flex flex-col">
      <CardHeader
        title="Month by month"
        subtitle={data.length > 1 ? <>Average spend <span className="num font-medium text-ink">{formatINR(avgOut, false)}</span> a month</> : 'Money in and out'}
      />
      <div className="flex items-center gap-4 px-5 pt-3 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-accent" /> Money out</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-pos/70" /> Money in</span>
      </div>
      <div className="min-h-[240px] flex-1 px-2 pb-3 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={3} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="month"
              tickFormatter={(m) => monthLabel(m, true)}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 12 }}
            />
            <YAxis
              tickFormatter={compactINR}
              tickLine={false}
              axisLine={false}
              width={52}
              tick={{ fill: 'var(--muted)', fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: 'var(--surface-2)' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="rounded-xl border border-line bg-surface px-3 py-2 text-sm shadow-xl">
                    <p className="mb-1 font-semibold">{monthLabel(String(label))}</p>
                    <p className="num flex justify-between gap-6"><span className="text-muted">Out</span>{formatINR(Number(payload.find((p) => p.dataKey === 'out')?.value ?? 0), false)}</p>
                    <p className="num flex justify-between gap-6"><span className="text-muted">In</span>{formatINR(Number(payload.find((p) => p.dataKey === 'in')?.value ?? 0), false)}</p>
                  </div>
                ) : null
              }
            />
            <Bar dataKey="out" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            <Bar dataKey="in" fill="var(--pos)" fillOpacity={0.7} radius={[6, 6, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
