const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar day as YYYY-MM-DD. This is the key every log entry is stored under. */
export function toDayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

export const todayKey = () => toDayKey(new Date())

export function isDayKey(s: string | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && toDayKey(fromDayKey(s)) === s
}

export function addDays(key: string, n: number): string {
  const d = fromDayKey(key)
  d.setDate(d.getDate() + n)
  return toDayKey(d)
}

const dmy = new Intl.DateTimeFormat('en-AU', { day: '2-digit', month: '2-digit', year: 'numeric' })
const weekday = new Intl.DateTimeFormat('en-AU', { weekday: 'long' })

/** 29/11/2026 */
export const formatDMY = (key: string) => dmy.format(fromDayKey(key))

const longDay = new Intl.DateTimeFormat('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })
const monthYear = new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric' })

/** "Sunday 6 December" */
export const formatLongDay = (key: string) => longDay.format(fromDayKey(key))

const shortDay = new Intl.DateTimeFormat('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })
const dayMonth = new Intl.DateTimeFormat('en-AU', { day: 'numeric', month: 'short' })

/** "Sat 5 Dec" */
export const formatShortDay = (key: string) => shortDay.format(fromDayKey(key))

/** "5 Dec", from a day key or epoch ms. */
export const formatDayMonth = (d: string | number) => dayMonth.format(typeof d === 'number' ? new Date(d) : fromDayKey(d))

/** Monday of the week containing a day. */
export function weekStartOf(key: string): string {
  const d = fromDayKey(key)
  return addDays(key, -((d.getDay() + 6) % 7))
}

/** "30 Nov – 6 Dec" */
export const formatWeekRange = (start: string) => `${formatDayMonth(start)} – ${formatDayMonth(addDays(start, 6))}`

/** Whole days from a to b (b later = positive). */
export const daysBetween = (a: string, b: string) => Math.round((fromDayKey(b).getTime() - fromDayKey(a).getTime()) / 86_400_000)

// Months are keyed YYYY-MM.
export const monthKeyOf = (dayKey: string) => dayKey.slice(0, 7)

export function isMonthKey(s: string | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}$/.test(s)) return false
  const m = Number(s.slice(5))
  return m >= 1 && m <= 12
}

export function addMonths(monthKey: string, n: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  const d = new Date(y ?? 1970, (m ?? 1) - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

/** "December 2026" */
export const formatMonth = (monthKey: string) => monthYear.format(fromDayKey(`${monthKey}-01`))

/** First and last day keys of a month. */
export function monthRange(monthKey: string): [string, string] {
  const first = fromDayKey(`${monthKey}-01`)
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
  return [toDayKey(first), toDayKey(last)]
}

/** Calendar cells for a month, Monday first; null pads the first and last weeks. */
export function monthCells(monthKey: string): Array<string | null> {
  const [first, last] = monthRange(monthKey)
  const lead = (fromDayKey(first).getDay() + 6) % 7
  const days = Number(last.slice(8))
  const cells: Array<string | null> = Array.from({ length: lead }, () => null)
  for (let d = 1; d <= days; d++) cells.push(`${monthKey}-${pad(d)}`)
  while (cells.length % 7) cells.push(null)
  return cells
}

/** "Today", "Yesterday", or the weekday name. */
export function relativeDayLabel(key: string): string {
  const t = todayKey()
  if (key === t) return 'Today'
  if (key === addDays(t, -1)) return 'Yesterday'
  return weekday.format(fromDayKey(key))
}

/** "today", "yesterday" or "5 days ago", from epoch ms. */
export function daysAgoLabel(ms: number): string {
  const n = daysBetween(toDayKey(new Date(ms)), todayKey())
  if (n <= 0) return 'today'
  if (n === 1) return 'yesterday'
  return `${n} days ago`
}
