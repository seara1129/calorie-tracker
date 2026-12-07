import { addDays } from './dates'
import { trendOn, type TrendPoint } from './trend'

/**
 * Healthy guardrails. Streaks reward logging (any amount), never eating less. Two calm notes
 * suggest a doctor's check-in: a very low target, or a fast, sustained drop in the weight trend.
 */

/** Daily targets under this are usually only advised with medical supervision. */
export const LOW_TARGET_KCAL = 1200

/** Losing more than this share of body weight per week, two weeks running, prompts a check-in. */
const FAST_WEEKLY_LOSS = 0.01

export interface Streak {
  /** Days in a row with food logged, up to today (or yesterday while today is still empty). */
  current: number
  loggedToday: boolean
  best: number
}

/** `days`: logged day keys, sorted ascending. */
export function loggingStreak(days: readonly string[], today: string): Streak {
  const set = new Set(days)
  const loggedToday = set.has(today)
  let current = 0
  for (let d = loggedToday ? today : addDays(today, -1); set.has(d); d = addDays(d, -1)) current++

  let best = 0
  let run = 0
  let prev: string | null = null
  for (const day of days) {
    if (day > today) break
    run = prev !== null && addDays(prev, 1) === day ? run + 1 : 1
    best = Math.max(best, run)
    prev = day
  }
  return { current, loggedToday, best: Math.max(best, current) }
}

/**
 * True when the smoothed trend fell by more than 1% in each of the last two weeks. Needs a
 * weigh-in in the past week and at least two in each week, so a gap or one odd reading can't
 * trigger it.
 */
export function fastTrendLoss(points: readonly TrendPoint[], today: string): boolean {
  const last = points[points.length - 1]
  if (!last || last.day < addDays(today, -6)) return false
  const d14 = addDays(today, -14)
  const d7 = addDays(today, -7)
  const inRange = (from: string, to: string) => points.filter((p) => p.day > from && p.day <= to).length
  if (inRange(d14, d7) < 2 || inRange(d7, today) < 2) return false
  const t0 = trendOn(points, d14)
  const t1 = trendOn(points, d7)
  const t2 = trendOn(points, today)
  if (t0 === undefined || t1 === undefined || t2 === undefined) return false
  return (t0 - t1) / t0 > FAST_WEEKLY_LOSS && (t1 - t2) / t1 > FAST_WEEKLY_LOSS
}
