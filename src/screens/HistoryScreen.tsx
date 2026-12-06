import { useEffect } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Card, IconButton, ScreenTitle } from '../components/ui'
import { useDayTotals, type DayTotal } from '../db/entries'
import { useEnergyUnit } from '../db/settings'
import { addMonths, formatLongDay, formatMonth, isMonthKey, monthCells, monthKeyOf, monthRange } from '../lib/dates'
import { cx } from '../lib/format'
import { formatEnergy, fromKcal, type EnergyUnit } from '../lib/nutrition'
import { navigate } from '../lib/router'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

// Remembered for this session, so the History tab returns to the month you were looking at.
let lastMonth: string | undefined

/** "1840", or "10.2k" once five digits wouldn't fit a day cell. */
function compactEnergy(kcal: number, unit: EnergyUnit) {
  const v = Math.round(fromKcal(kcal, unit))
  return v < 10000 ? String(v) : `${(v / 1000).toFixed(1)}k`
}

interface Props {
  param?: string
  today: string
}

/** Month calendar: each day shows whether it was logged and its total. Tap a day to open it. */
export function HistoryScreen({ param, today }: Props) {
  const currentMonth = monthKeyOf(today)
  const month = isMonthKey(param) && param <= currentMonth ? param : (lastMonth ?? currentMonth)
  const [first, last] = monthRange(month)
  const totals = useDayTotals(first, last)
  const unit = useEnergyUnit()

  useEffect(() => {
    lastMonth = month
  }, [month])

  const go = (m: string) => navigate('history', m, { replace: true })

  const logged = Object.entries(totals ?? {}).filter(([, t]) => t.count > 0)
  const average = logged.length ? logged.reduce((a, [, t]) => a + t.kcal, 0) / logged.length : 0

  return (
    <div className="flex flex-col gap-7 pt-14">
      <ScreenTitle lead="History," soft="every day" accent="at a glance" />

      <Card className="px-2 pt-3 pb-2">
        <div className="flex items-center justify-between pr-1 pb-2 pl-3">
          <h2 className="text-[19px] font-semibold tracking-[-0.01em]" aria-live="polite">
            {formatMonth(month)}
          </h2>
          <div className="flex gap-2">
            <IconButton label="Previous month" tone="cream" size="sm" onClick={() => go(addMonths(month, -1))}>
              <ChevronLeft size={20} strokeWidth={1.8} aria-hidden />
            </IconButton>
            <IconButton label="Next month" tone="cream" size="sm" disabled={month >= currentMonth} onClick={() => go(addMonths(month, 1))}>
              <ChevronRight size={20} strokeWidth={1.8} aria-hidden />
            </IconButton>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((d, i) => (
            <span key={i} aria-hidden className="py-1 text-center text-[12px] font-medium text-muted">
              {d}
            </span>
          ))}
          {monthCells(month).map((day, i) =>
            day ? (
              <DayCell key={day} day={day} total={totals?.[day]} today={today} unit={unit} />
            ) : (
              <span key={`pad-${i}`} aria-hidden />
            ),
          )}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-2.5">
        <p className="flex flex-col rounded-tile bg-mist p-4">
          <span className="text-[14px] text-muted">Days logged</span>
          <span className="tnum mt-1 text-[26px] leading-none font-bold tracking-[-0.03em]">{logged.length}</span>
        </p>
        <p className="flex flex-col rounded-tile bg-peach p-4">
          <span className="text-[14px] text-muted">Daily average</span>
          <span className="tnum mt-1 text-[26px] leading-none font-bold tracking-[-0.03em]">
            {logged.length ? formatEnergy(average, unit) : '–'}
          </span>
        </p>
      </div>

      <p className="-mt-3 px-1 text-[14px] text-muted">The average counts logged days only. Tap a day to open it and make changes.</p>
    </div>
  )
}

interface CellProps {
  day: string
  total?: DayTotal
  today: string
  unit: EnergyUnit
}

function DayCell({ day, total, today, unit }: CellProps) {
  const isLogged = !!total && total.count > 0
  const isToday = day === today
  const future = day > today

  return (
    <button
      type="button"
      disabled={future}
      onClick={() => navigate('today', isToday ? undefined : day)}
      aria-current={isToday ? 'date' : undefined}
      aria-label={`${formatLongDay(day)}: ${isLogged ? `${formatEnergy(total.kcal, unit)}, ${total.count} ${total.count === 1 ? 'item' : 'items'}` : 'nothing logged'}`}
      className={cx(
        'flex h-14 min-w-0 flex-col items-center justify-center rounded-2xl transition-transform duration-150 active:scale-95 disabled:active:scale-100',
        isLogged && 'bg-sage',
        isToday && 'ring-2 ring-ink ring-inset',
        future && 'opacity-35',
      )}
    >
      <span className="tnum text-[15px] leading-none font-semibold">{Number(day.slice(8))}</span>
      <span className={cx('tnum mt-1 h-3 text-[12px] leading-none', isLogged ? 'text-muted' : 'text-transparent')}>
        {isLogged ? compactEnergy(total.kcal, unit) : '·'}
      </span>
    </button>
  )
}
