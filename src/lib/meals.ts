export const MEALS = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
] as const

export type MealId = (typeof MEALS)[number]['id']

export const mealLabel = (id: MealId) => MEALS.find((m) => m.id === id)?.label ?? 'Snacks'

/** Best guess at which meal is being logged, from the time of day. */
export function mealForNow(now = new Date()): MealId {
  const h = now.getHours() + now.getMinutes() / 60
  if (h >= 4 && h < 10.5) return 'breakfast'
  if (h >= 11 && h < 15) return 'lunch'
  if (h >= 17 && h < 21.5) return 'dinner'
  return 'snacks'
}
