import data from '../data/met.json'
import { matchesQuery } from '../db/foods'

export interface Activity {
  code: string
  met: number
  group: string
  name: string
  description: string
}

export const ACTIVITIES: Activity[] = data.activities
export const MET_SOURCE: string = data.source

export const ACTIVITY_GROUPS = [...new Set(ACTIVITIES.map((a) => a.group))]

export const activityByCode = (code: string | undefined) => ACTIVITIES.find((a) => a.code === code)

export function searchActivities(query: string): Activity[] {
  return ACTIVITIES.filter((a) => matchesQuery(`${a.name} ${a.group} ${a.description}`, query))
}

/** Used for estimates until there is a weigh-in. */
export const FALLBACK_WEIGHT_KG = 70

/** Compendium estimate: kcal = MET × body weight (kg) × hours. */
export const estimateKcal = (met: number, kg: number, minutes: number) => (met * kg * minutes) / 60
