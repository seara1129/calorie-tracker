import { CartesianGrid, ComposedChart, Line, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDayMonth, formatShortDay } from '../lib/dates'
import { formatKg } from '../lib/format'
import type { TrendPoint } from '../lib/trend'

// Marks: trend = 2px ink line; weigh-ins = 8px grey dots (#8A8C7E, 3.4:1 on white) with a 2px white ring.
const INK = '#141613'
const DOT = '#8A8C7E'
const GRID = '#E7E8E0'
const AXIS_TEXT = '#5F6154'

interface Props {
  points: TrendPoint[]
  from: number
  to: number
}

interface TipProps {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: unknown }>
}

function WeightTip({ active, payload }: TipProps) {
  const p = payload?.[0]?.payload as TrendPoint | undefined
  if (!active || !p) return null
  return (
    <div className="rounded-2xl bg-ink px-3.5 py-2.5 text-[13px] text-cream shadow-lift">
      <p className="font-semibold">{formatShortDay(p.day)}</p>
      <p className="tnum">Trend {formatKg(p.trend)} kg</p>
      <p className="tnum text-cream/75">Weigh-in {formatKg(p.kg)} kg</p>
    </div>
  )
}

/** Four evenly spaced day ticks across the range. */
function ticksFor(from: number, to: number) {
  const step = (to - from) / 3
  return [0, 1, 2, 3].map((i) => {
    const d = new Date(from + step * i)
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  })
}

/** 3–5 evenly spaced round kg values spanning the data (steps of 0.5, 1, 2 or 5 kg). */
function kgScale(values: number[]): { lo: number; hi: number; ticks: number[] } {
  const min = Math.min(...values) - 0.3
  const max = Math.max(...values) + 0.3
  const step = [0.5, 1, 2, 5, 10].find((s) => (max - min) / s <= 4) ?? 10
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(Math.round(v * 10) / 10)
  return { lo, hi, ticks }
}

/** Raw daily weigh-ins as dots, the 7-day trend as a line. */
export function WeightChart({ points, from, to }: Props) {
  const { lo, hi, ticks } = kgScale(points.flatMap((p) => [p.kg, p.trend]))
  const first = points[0]
  const last = points[points.length - 1]

  const summary =
    first && last
      ? `Weight chart: trend ${formatKg(first.trend)} kg on ${formatDayMonth(first.day)}, ${formatKg(last.trend)} kg on ${formatDayMonth(last.day)}; ${points.length} weigh-ins in this range.`
      : 'Weight chart: no weigh-ins in this range.'

  return (
    <div role="img" aria-label={summary}>
      <ComposedChart
        responsive
        style={{ width: '100%', height: 220 }}
        data={points}
        margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
        accessibilityLayer={false}
      >
        <CartesianGrid vertical={false} stroke={GRID} strokeWidth={1} />
        <XAxis
          dataKey="t"
          type="number"
          domain={[from, to]}
          ticks={ticksFor(from, to)}
          tickFormatter={(t: number) => formatDayMonth(t)}
          allowDataOverflow
          axisLine={false}
          tickLine={false}
          tick={{ fill: AXIS_TEXT, fontSize: 12 }}
          tickMargin={8}
        />
        <YAxis
          domain={[lo, hi]}
          ticks={ticks}
          tickFormatter={(v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1))}
          axisLine={false}
          tickLine={false}
          tick={{ fill: AXIS_TEXT, fontSize: 12 }}
          width={40}
        />
        <Tooltip content={(props) => <WeightTip {...(props as TipProps)} />} cursor={{ stroke: INK, strokeWidth: 1 }} isAnimationActive={false} />
        <Scatter dataKey="kg" fill={DOT} stroke="#ffffff" strokeWidth={2} isAnimationActive={false} />
        <Line
          dataKey="trend"
          type="monotone"
          stroke={INK}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          dot={false}
          activeDot={{ r: 5, fill: INK, stroke: '#ffffff', strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </ComposedChart>
    </div>
  )
}

/** Legend under the chart: two series, so identity is never colour alone. */
export function WeightLegend() {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 px-1 text-[13px] text-muted">
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-full ring-2 ring-white" style={{ background: DOT }} />
        Daily weigh-in
      </span>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: INK }} />
        Trend (7-day average)
      </span>
    </div>
  )
}
