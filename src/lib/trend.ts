import { fromDayKey } from './dates'

/** 7-day exponential moving average: alpha = 2 / (N + 1). */
const ALPHA = 2 / (7 + 1)
const DAY_MS = 86_400_000

export interface TrendPoint {
  day: string
  /** Local midnight, epoch ms (for the chart's time axis). */
  t: number
  kg: number
  trend: number
}

/**
 * Smooths daily weigh-ins (sorted by day). Missing days are bridged by applying the daily
 * smoothing once per elapsed day, so a gap moves the trend as far as that many days would.
 */
export function withTrend(weights: Array<{ day: string; kg: number }>): TrendPoint[] {
  let trend: number | undefined
  let prev = 0
  return weights.map((w) => {
    const t = fromDayKey(w.day).getTime()
    if (trend === undefined) trend = w.kg
    else {
      const days = Math.max(1, Math.round((t - prev) / DAY_MS))
      const a = 1 - (1 - ALPHA) ** days
      trend += a * (w.kg - trend)
    }
    prev = t
    return { day: w.day, t, kg: w.kg, trend }
  })
}

/** Trend as of a day: the last point on or before it. */
export function trendOn(points: readonly TrendPoint[], day: string): number | undefined {
  let found: number | undefined
  for (const p of points) {
    if (p.day > day) break
    found = p.trend
  }
  return found
}
