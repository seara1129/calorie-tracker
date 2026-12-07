import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId, type Entry, type Food, type LoggedItem } from './db'
import { refFromFood } from './foods'
import type { MealId } from '../lib/meals'
import { currentServing, factorFor, scale, withServing, type AmountUnit, type FoodRef, type Measure, type Nutrients } from '../lib/nutrition'

function totalsFor(ref: FoodRef, amount: number, amountUnit: AmountUnit): Nutrients {
  const factor = factorFor(ref, amount, amountUnit)
  if (factor === null) throw new Error(`Can't log ${amountUnit} of this food`)
  return scale(ref.per, factor)
}

interface LastUse {
  now: number
  amount: number
  unit: AmountUnit
  /** The size picked, for foods with database measures. */
  serving?: Measure | null
}

/** Count a use of a food; on +1 also remember the amount (and size) for next time's one-tap log. */
async function bumpUsage(foodId: string, by: 1 | -1, last?: LastUse) {
  await db.foods
    .where('id')
    .equals(foodId)
    .modify((f) => {
      f.useCount = Math.max(0, f.useCount + by)
      if (last) {
        f.lastUsedAt = last.now
        f.lastAmount = last.amount
        f.lastUnit = last.unit
        if (last.serving && f.measures?.length) {
          f.servingSize = last.serving.size
          f.servingName = last.serving.name
        }
      }
    })
}

/** A food's ref, with a different size picked from its measures if given. */
const refWith = (food: Food, serving?: Measure | null) => (serving ? withServing(refFromFood(food), serving) : refFromFood(food))

function makeEntry(item: LoggedItem, day: string, meal: MealId, createdAt: number): Entry {
  return {
    id: newId(),
    day,
    meal,
    kind: item.kind,
    name: item.name,
    foodId: item.foodId,
    amount: item.amount,
    amountUnit: item.amountUnit,
    ref: item.ref,
    ...totalsFor(item.ref, item.amount, item.amountUnit),
    createdAt,
    updatedAt: createdAt,
  }
}

/**
 * Log a My Foods item and bump its usage so it rises to the top of the list. `serving` is the size
 * picked for a food with database measures ("large apple"); the food remembers it for next time.
 */
export async function logFood(
  food: Food,
  day: string,
  meal: MealId,
  amount: number,
  amountUnit: AmountUnit,
  serving?: Measure | null,
): Promise<Entry> {
  const now = Date.now()
  const ref = refWith(food, serving)
  const entry = makeEntry({ kind: 'food', name: food.name, foodId: food.id, amount, amountUnit, ref }, day, meal, now)
  await db.transaction('rw', db.entries, db.foods, async () => {
    await db.entries.add(entry)
    await bumpUsage(food.id, 1, { now, amount, unit: amountUnit, serving })
  })
  return entry
}

/**
 * Log several items at once (a saved meal, "log again", a recent item). Items linked to a food in
 * My Foods use that food's current values when they still fit the amount; otherwise their snapshot.
 */
export async function logItems(items: LoggedItem[], day: string, meal: MealId): Promise<Entry[]> {
  const start = Date.now()
  const entries: Entry[] = []
  await db.transaction('rw', db.entries, db.foods, async () => {
    for (const [i, item] of items.entries()) {
      let resolved = item
      const food = item.kind === 'food' && item.foodId ? await db.foods.get(item.foodId) : undefined
      // A database food keeps the size this item was logged in ("2 large apples"), not the last one used.
      const serving = food?.measures?.length && item.amountUnit === 'serving' ? currentServing(item.ref) : null
      if (food && food.archived === 0) {
        const ref = refWith(food, serving)
        if (factorFor(ref, item.amount, item.amountUnit) !== null) resolved = { ...item, name: food.name, ref }
      }
      // Stagger timestamps so the day keeps the items in their original order.
      const entry = makeEntry(resolved, day, meal, start + i)
      entries.push(entry)
      if (food) await bumpUsage(food.id, 1, { now: start, amount: item.amount, unit: item.amountUnit, serving })
    }
    await db.entries.bulkAdd(entries)
  })
  return entries
}

/** Undo just-logged entries, including the usage bumps they gave their foods. */
export async function undoLog(entries: Entry | Entry[]) {
  const list = Array.isArray(entries) ? entries : [entries]
  await db.transaction('rw', db.entries, db.foods, async () => {
    await db.entries.bulkDelete(list.map((e) => e.id))
    for (const e of list) if (e.foodId) await bumpUsage(e.foodId, -1)
  })
}

/** Quick add: just energy (and optionally macros). Not saved to My Foods. */
export async function logQuick(day: string, meal: MealId, nutrients: Nutrients, name?: string): Promise<Entry> {
  const entry = makeEntry(quickItem(nutrients, name), day, meal, Date.now())
  await db.entries.add(entry)
  return entry
}

export function quickItem(nutrients: Nutrients, name?: string): LoggedItem {
  return {
    kind: 'quick',
    name: name?.trim() || 'Quick add',
    amount: 1,
    amountUnit: 'serving',
    ref: { basis: 'serving', unit: 'g', per: nutrients },
  }
}

export function entryToItem(e: Entry): LoggedItem {
  return { kind: e.kind, name: e.name, foodId: e.foodId, amount: e.amount, amountUnit: e.amountUnit, ref: e.ref }
}

/** Change amount, unit or meal; nutrition is rescaled from the entry's own snapshot. */
export async function updateEntry(
  entry: Entry,
  { serving, ...changes }: { amount: number; amountUnit: AmountUnit; meal: MealId; serving?: Measure | null },
) {
  const ref = serving ? withServing(entry.ref, serving) : entry.ref
  await db.entries.update(entry.id, {
    ...changes,
    ref,
    ...totalsFor(ref, changes.amount, changes.amountUnit),
    updatedAt: Date.now(),
  })
}

/** Edit a quick-add entry (its numbers are the whole entry). */
export async function updateQuickEntry(entry: Entry, values: { nutrients: Nutrients; name: string; meal: MealId }) {
  await db.entries.update(entry.id, {
    ...values.nutrients,
    name: values.name.trim() || 'Quick add',
    meal: values.meal,
    ref: { ...entry.ref, per: values.nutrients },
    updatedAt: Date.now(),
  })
}

export async function deleteEntry(id: string) {
  await db.entries.delete(id)
}

/** Put a deleted entry back exactly as it was (for Undo). */
export async function restoreEntry(entry: Entry) {
  await db.entries.put(entry)
}

/** Entries for one day in the order they were logged. */
export function useDayEntries(day: string): Entry[] | undefined {
  return useLiveQuery(() => db.entries.where('day').equals(day).sortBy('createdAt'), [day])
}

export interface RecentItem {
  key: string
  item: LoggedItem
  kcal: number
}

/** The most recently logged distinct items, each with the amount it was last logged at. */
export function useRecentItems(limit = 6): RecentItem[] | undefined {
  return useLiveQuery(async () => {
    const latest = await db.entries.orderBy('createdAt').reverse().limit(200).toArray()
    const seen = new Set<string>()
    const out: RecentItem[] = []
    for (const e of latest) {
      const key = e.kind === 'food' && e.foodId ? `f:${e.foodId}` : `q:${e.name.toLowerCase()}:${Math.round(e.kcal)}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ key, item: entryToItem(e), kcal: e.kcal })
      if (out.length >= limit) break
    }
    return out
  }, [limit])
}

export interface DayTotal extends Nutrients {
  count: number
}

/** Totals per day between two day keys (inclusive), for History and the weekly summary. */
export function useDayTotals(from: string, to: string): Record<string, DayTotal> | undefined {
  return useLiveQuery(async () => {
    const rows = await db.entries.where('day').between(from, to, true, true).toArray()
    const out: Record<string, DayTotal> = {}
    for (const e of rows) {
      const t = (out[e.day] ??= { kcal: 0, protein: 0, carbs: 0, fat: 0, count: 0 })
      t.kcal += e.kcal
      t.protein += e.protein
      t.carbs += e.carbs
      t.fat += e.fat
      t.count += 1
    }
    return out
  }, [from, to])
}

/** Every day with at least one food entry, oldest first (for streaks). */
export function useLoggedDays(): string[] | undefined {
  return useLiveQuery(async () => (await db.entries.orderBy('day').uniqueKeys()) as string[], [])
}
