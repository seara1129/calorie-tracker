import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Scale } from 'lucide-react'
import { CheckInNotes } from '../components/CheckInNotes'
import { ListRow } from '../components/ListRow'
import { StreakCard } from '../components/Streak'
import { WeightChart, WeightLegend } from '../components/WeightChart'
import { WeightSheet } from '../components/WeightSheet'
import { Segmented } from '../components/fields'
import { Card, EmptyState, IconButton, PrimaryButton, ScreenTitle, SectionHeader } from '../components/ui'
import { useDayTotals } from '../db/entries'
import { useExercisesBetween } from '../db/exercises'
import { useEnergyUnit, useTargets } from '../db/settings'
import { useWeights } from '../db/weights'
import { addDays, daysBetween, formatShortDay, formatWeekRange, fromDayKey, weekStartOf } from '../lib/dates'
import { cx, formatInt, formatKg } from '../lib/format'
import { energyNumber, formatEnergy, scale, sum, type EnergyUnit } from '../lib/nutrition'
import { trendOn, withTrend, type TrendPoint } from '../lib/trend'

type Range = '1M' | '3M' | 'All'
const RANGE_DAYS: Record<Exclude<Range, 'All'>, number> = { '1M': 30, '3M': 91 }

/** Signed kg change, "−0.4 kg" / "+0.2 kg" / "0.0 kg". */
const formatChange = (kg: number) => `${kg > 0.05 ? '+' : kg < -0.05 ? '−' : ''}${formatKg(Math.abs(kg))} kg`

export default function ProgressScreen({ today }: { today: string }) {
  const weights = useWeights()
  const unit = useEnergyUnit()
  const points = useMemo(() => withTrend(weights ?? []), [weights])
  const [weightDay, setWeightDay] = useState<string | null>(null)

  return (
    <div className="flex flex-col gap-7 pt-14">
      <ScreenTitle lead="Progress," soft="the" accent="long view" />

      {weights && weights.length === 0 ? (
        <div className="flex flex-col gap-4">
          <EmptyState icon={<Scale size={22} strokeWidth={1.8} />} title="Start your weight trend">
            Log a weigh-in most mornings. Daily numbers jump around with water; the smoothed trend shows where you’re really heading.
          </EmptyState>
          <PrimaryButton onClick={() => setWeightDay(today)}>Log today’s weight</PrimaryButton>
        </div>
      ) : (
        weights && <WeightSection points={points} today={today} onLog={setWeightDay} />
      )}

      <CheckInNotes today={today} kinds={['fastLoss']} />

      <WeeklySummary today={today} unit={unit} points={points} />
      <StreakCard today={today} />

      <WeightSheet day={weightDay} onClose={() => setWeightDay(null)} />
    </div>
  )
}

function WeightSection({ points, today, onLog }: { points: TrendPoint[]; today: string; onLog: (day: string) => void }) {
  const [range, setRange] = useState<Range>('1M')
  const to = fromDayKey(today).getTime()
  const firstT = points[0]?.t ?? to
  const rangeStart = range === 'All' ? firstT : Math.max(firstT, to - RANGE_DAYS[range] * 86_400_000)
  // Keep at least a week visible so a few early weigh-ins don't fill the width.
  const from = Math.min(rangeStart, to - 7 * 86_400_000)
  const shown = points.filter((p) => p.t >= from && p.t <= to)

  const trendNow = trendOn(points, today)
  const trendWeekAgo = trendOn(points, addDays(today, -7))
  const change = trendNow !== undefined && trendWeekAgo !== undefined ? trendNow - trendWeekAgo : undefined
  const last = points[points.length - 1]
  const hasToday = last?.day === today
  const recent = [...points].reverse().slice(0, 7)

  return (
    <section className="flex flex-col gap-3">
      <Card className="flex flex-col gap-4 px-4 pt-4 pb-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[19px] font-semibold tracking-[-0.01em]">Weight</h2>
          <Segmented
            label="Range"
            options={[
              { value: '1M', label: '1M' },
              { value: '3M', label: '3M' },
              { value: 'All', label: 'All' },
            ]}
            value={range}
            onChange={setRange}
          />
        </div>

        {trendNow !== undefined && (
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <p className="flex flex-col">
              <span className="flex items-baseline gap-1.5">
                <span className="tnum text-[48px] leading-none font-bold tracking-[-0.04em]">{formatKg(trendNow)}</span>
                <span className="text-[15px] text-muted">kg trend</span>
              </span>
              {last && (
                <span className="mt-1.5 text-[14px] text-muted">
                  Last weigh-in {formatKg(last.kg)} kg · {formatShortDay(last.day)}
                </span>
              )}
            </p>
            {change !== undefined && (
              <p className="tnum rounded-full bg-cream px-3.5 py-1.5 text-[14px] font-medium">{formatChange(change)} in 7 days</p>
            )}
          </div>
        )}

        <WeightChart points={shown} from={from} to={to} />
        <WeightLegend />
        <PrimaryButton onClick={() => onLog(today)}>{hasToday ? 'Edit today’s weight' : 'Log today’s weight'}</PrimaryButton>
      </Card>

      <SectionHeader title="Recent weigh-ins" />
      <Card className="divide-y divide-line">
        {recent.map((p) => (
          <ListRow
            key={p.day}
            compact
            leading={<Scale size={18} strokeWidth={1.8} />}
            leadingClassName="bg-peach size-10"
            title={`${formatKg(p.kg)} kg`}
            subtitle={`${formatShortDay(p.day)} · trend ${formatKg(p.trend)} kg`}
            value={<ChevronRight size={20} strokeWidth={1.8} className="text-muted" aria-hidden />}
            onClick={() => onLog(p.day)}
            ariaLabel={`${formatShortDay(p.day)}: ${formatKg(p.kg)} kg, trend ${formatKg(p.trend)} kg. Edit`}
          />
        ))}
      </Card>
    </section>
  )
}

function WeeklySummary({ today, unit, points }: { today: string; unit: EnergyUnit; points: TrendPoint[] }) {
  const thisWeek = weekStartOf(today)
  const [start, setStart] = useState(thisWeek)
  const end = addDays(start, 6)
  const totals = useDayTotals(start, end)
  const exercises = useExercisesBetween(start, end)
  const { targets, isSet } = useTargets()

  const logged = Object.values(totals ?? {}).filter((t) => t.count > 0)
  const avg = logged.length ? scale(sum(logged), 1 / logged.length) : null
  const daysSoFar = start === thisWeek ? daysBetween(start, today) + 1 : 7
  const burned = (exercises ?? []).reduce((a, e) => a + e.kcal, 0)
  const minutes = (exercises ?? []).reduce((a, e) => a + e.minutes, 0)
  const sessions = exercises?.length ?? 0

  const trendEnd = trendOn(points, end < today ? end : today)
  const trendBefore = trendOn(points, addDays(start, -1))
  const change = trendEnd !== undefined && trendBefore !== undefined ? trendEnd - trendBefore : undefined

  const title = start === thisWeek ? 'This week' : start === addDays(thisWeek, -7) ? 'Last week' : `Week of ${formatWeekRange(start).split(' – ')[0]}`

  return (
    <section className="flex flex-col gap-3" aria-labelledby="week-title">
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 id="week-title" className="text-[19px] font-semibold tracking-[-0.01em]" aria-live="polite">
            {title}
          </h2>
          <p className="tnum text-[14px] text-muted">{formatWeekRange(start)}</p>
        </div>
        <div className="flex gap-2">
          <IconButton label="Previous week" tone="white" size="sm" onClick={() => setStart(addDays(start, -7))}>
            <ChevronLeft size={20} strokeWidth={1.8} aria-hidden />
          </IconButton>
          <IconButton label="Next week" tone="white" size="sm" disabled={start >= thisWeek} onClick={() => setStart(addDays(start, 7))}>
            <ChevronRight size={20} strokeWidth={1.8} aria-hidden />
          </IconButton>
        </div>
      </div>

      <Card className="flex flex-col gap-4 p-4">
        <div>
          <p className="text-[14px] text-muted">Average per logged day</p>
          <p className="flex items-baseline gap-1.5">
            <span className="tnum text-[36px] leading-tight font-bold tracking-[-0.03em]">{avg ? energyNumber(avg.kcal, unit) : '–'}</span>
            <span className="text-[15px] text-muted">{unit}</span>
          </p>
          <Meter
            label="Energy"
            value={avg?.kcal ?? 0}
            target={targets.kcal}
            text={avg ? `${Math.round((avg.kcal / targets.kcal) * 100)}% of your ${formatEnergy(targets.kcal, unit)}${isSet ? '' : ' placeholder'} target` : 'Nothing logged this week'}
          />
        </div>
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          {(['protein', 'carbs', 'fat'] as const).map((k) => (
            <Meter
              key={k}
              label={k[0]!.toUpperCase() + k.slice(1)}
              value={avg?.[k] ?? 0}
              target={targets[k]}
              showLabel
              text={`${formatInt(avg?.[k] ?? 0)} / ${formatInt(targets[k])} g`}
            />
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-2.5">
        <Stat tone="bg-mist" label="Days logged" value={`${logged.length}`} note={`of ${daysSoFar}`} />
        <Stat tone="bg-sage" label="Exercise" value={energyNumber(burned, unit)} note={`${unit} · ${sessions} ${sessions === 1 ? 'session' : 'sessions'}${minutes ? ` · ${formatInt(minutes)} min` : ''}`} />
        <Stat tone="bg-peach" label="Trend" value={change !== undefined ? formatChange(change).replace(' kg', '') : '–'} note={change !== undefined ? 'kg this week' : 'needs weigh-ins'} />
      </div>
    </section>
  )
}

/** Value against target. Over target fills the bar in the same calm ink: no warning colours. */
function Meter({ label, value, target, text, showLabel = false }: { label: string; value: number; target: number; text: string; showLabel?: boolean }) {
  const pct = target > 0 ? Math.min(value / target, 1) : 0
  return (
    <div className="flex flex-col gap-1.5">
      {showLabel ? (
        <p className="flex justify-between text-[14px]">
          <span className="font-medium">{label}</span>
          <span className="tnum text-muted">{text}</span>
        </p>
      ) : null}
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={Math.round(target)}
        aria-valuenow={Math.round(value)}
        aria-valuetext={text}
        className="h-2 overflow-hidden rounded-full bg-cream"
      >
        <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${pct * 100}%` }} />
      </div>
      {!showLabel && <p className="text-[14px] text-muted">{text}</p>}
    </div>
  )
}

function Stat({ tone, label, value, note }: { tone: string; label: string; value: string; note: string }) {
  return (
    <p className={cx('flex min-w-0 flex-col rounded-tile p-3.5', tone)}>
      <span className="text-[13px] leading-tight text-muted">{label}</span>
      <span className="tnum mt-1.5 text-[24px] leading-none font-bold tracking-[-0.03em]">{value}</span>
      <span className="mt-1 text-[12px] leading-snug text-muted">{note}</span>
    </p>
  )
}
