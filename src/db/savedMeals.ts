import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId, type Entry, type LoggedItem, type SavedMeal } from './db'
import { logItems, undoLog } from './entries'
import { matchesQuery } from './foods'
import type { MealId } from '../lib/meals'
import { sum, totalsOf, type Nutrients } from '../lib/nutrition'

export async function createSavedMeal(name: string, items: LoggedItem[]): Promise<SavedMeal> {
  const now = Date.now()
  const meal: SavedMeal = {
    id: newId(),
    name: name.trim(),
    items,
    useCount: 0,
    lastUsedAt: 0,
    createdAt: now,
    updatedAt: now,
    archived: 0,
  }
  await db.savedMeals.add(meal)
  return meal
}

export async function updateSavedMeal(id: string, name: string, items: LoggedItem[]) {
  await db.savedMeals.update(id, { name: name.trim(), items, updatedAt: Date.now() })
}

export async function archiveSavedMeal(id: string) {
  await db.savedMeals.update(id, { archived: 1, updatedAt: Date.now() })
}

export async function restoreSavedMeal(id: string) {
  await db.savedMeals.update(id, { archived: 0, updatedAt: Date.now() })
}

async function bumpMeal(id: string, by: 1 | -1, now?: number) {
  await db.savedMeals
    .where('id')
    .equals(id)
    .modify((m) => {
      m.useCount = Math.max(0, m.useCount + by)
      if (now) m.lastUsedAt = now
    })
}

/** Log every item of a saved meal into one meal of a day. */
export async function logSavedMeal(saved: SavedMeal, day: string, meal: MealId): Promise<Entry[]> {
  const entries = await logItems(saved.items, day, meal)
  await bumpMeal(saved.id, 1, Date.now())
  return entries
}

export async function undoSavedMeal(saved: SavedMeal, entries: Entry[]) {
  await undoLog(entries)
  await bumpMeal(saved.id, -1)
}

export const mealTotals = (items: LoggedItem[]): Nutrients => sum(items.map(totalsOf))

/** Saved meals matching the query, most used first. */
export function useSavedMeals(query = ''): SavedMeal[] | undefined {
  return useLiveQuery(async () => {
    const meals = await db.savedMeals.where('archived').equals(0).filter((m) => matchesQuery(m.name, query)).toArray()
    return meals.sort((a, b) => b.useCount - a.useCount || b.lastUsedAt - a.lastUsedAt || a.name.localeCompare(b.name))
  }, [query])
}

export function useSavedMeal(id: string | undefined): SavedMeal | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.savedMeals.get(id)) ?? null) : null), [id])
}
