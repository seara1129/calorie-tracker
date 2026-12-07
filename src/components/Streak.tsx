import { Flame } from 'lucide-react'
import { Card } from './ui'
import { useToast } from './Toast'
import { useLoggedDays } from '../db/entries'
import { cx, formatInt } from '../lib/format'
import { loggingStreak, type Streak } from '../lib/guardrails'

const days = (n: number) => `${formatInt(n)} ${n === 1 ? 'day' : 'days'}`

export function useStreak(today: string): Streak | undefined {
  const logged = useLoggedDays()
  return logged ? loggingStreak(logged, today) : undefined
}

/**
 * Small pill for the Today header: days in a row with anything logged. Lime once today counts.
 * Tapping explains it. Rewards logging, not eating less.
 */
export function StreakBadge({ today }: { today: string }) {
  const streak = useStreak(today)
  const toast = useToast()
  if (!streak || streak.current < 2) return null
  const { current, loggedToday, best } = streak

  const message = loggedToday
    ? `${days(current)} in a row with food logged. ${current >= best ? 'Your best run yet.' : `Your best is ${days(best)}.`}`
    : `${days(current)} in a row. Log anything today to make it ${formatInt(current + 1)}.`

  return (
    <button
      type="button"
      onClick={() => toast({ message })}
      aria-label={`Logging streak: ${days(current)}${loggedToday ? '' : ', today not logged yet'}`}
      className={cx(
        'tnum inline-flex h-12 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold transition-transform duration-150 active:scale-95',
        loggedToday ? 'bg-lime' : 'bg-card shadow-soft',
      )}
    >
      <Flame size={18} strokeWidth={2} aria-hidden />
      {formatInt(current)}
    </button>
  )
}

/** Progress card: current and best logging runs, with encouraging wording. */
export function StreakCard({ today }: { today: string }) {
  const streak = useStreak(today)
  if (!streak || streak.best === 0) return null
  const { current, loggedToday, best } = streak

  const title = current > 0 ? `${days(current)} logged in a row` : 'Start a new run today'
  const note =
    current > 0 && !loggedToday
      ? 'Log anything today to keep it going.'
      : current > 0 && current >= best
        ? 'Your best run yet. Every logged day counts, whatever the total.'
        : `Your best is ${days(best)}. Every logged day counts, whatever the total.`

  return (
    <Card className="flex items-center gap-3.5 p-4">
      <span aria-hidden className={cx('grid size-12 shrink-0 place-items-center rounded-full', current > 0 ? 'bg-lime' : 'bg-cream')}>
        <Flame size={20} strokeWidth={1.8} />
      </span>
      <p className="min-w-0 flex-1">
        <span className="block text-[16px] leading-snug font-semibold">{title}</span>
        <span className="block text-[14px] text-muted">{note}</span>
      </p>
    </Card>
  )
}
