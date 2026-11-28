import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId, type Entry, type Food } from './db'
import { refFromFood } from './foods'
import type { MealId } from '../lib/meals'
import { factorFor, scale, type AmountUnit, type FoodRef, type Nutrients } from '../lib/nutrition'

function totalsFor(ref: FoodRef, amount: number, amountUnit: AmountUnit): Nutrients {
  const factor = factorFor(ref, amount, amountUnit)
  if (factor === null) throw new Error(`Can't log ${amountUnit} of this food`)
  return scale(ref.per, factor)
}

/** Log a My Foods item and bump its usage so it rises to the top of the list. */
export async function logFood(food: Food, day: string, meal: MealId, amount: number, amountUnit: AmountUnit): Promise<Entry> {
  const ref = refFromFood(food)
  const now = Date.now()
  const entry: Entry = {
    id: newId(),
    day,
    meal,
    kind: 'food',
    name: food.name,
    foodId: food.id,
    amount,
    amountUnit,
    ref,
    ...totalsFor(ref, amount, amountUnit),
    createdAt: now,
    updatedAt: now,
  }
  await db.transaction('rw', db.entries, db.foods, async () => {
    await db.entries.add(entry)
    await bumpUsage(food.id, 1, now)
  })
  return entry
}

async function bumpUsage(foodId: string, by: 1 | -1, now?: number) {
  await db.foods
    .where('id')
    .equals(foodId)
    .modify((f) => {
      f.useCount = Math.max(0, f.useCount + by)
      if (now) f.lastUsedAt = now
    })
}

/** Undo a just-logged entry, including the usage bump it gave its food. */
export async function undoLog(entry: Entry) {
  await db.transaction('rw', db.entries, db.foods, async () => {
    await db.entries.delete(entry.id)
    if (entry.foodId) await bumpUsage(entry.foodId, -1)
  })
}

/** Quick add: just energy (and optionally macros). Not saved to My Foods. */
export async function logQuick(day: string, meal: MealId, nutrients: Nutrients, name?: string): Promise<Entry> {
  const now = Date.now()
  const ref: FoodRef = { basis: 'serving', unit: 'g', per: nutrients }
  const entry: Entry = {
    id: newId(),
    day,
    meal,
    kind: 'quick',
    name: name?.trim() || 'Quick add',
    amount: 1,
    amountUnit: 'serving',
    ref,
    ...nutrients,
    createdAt: now,
    updatedAt: now,
  }
  await db.entries.add(entry)
  return entry
}

/** Change amount, unit or meal; nutrition is rescaled from the entry's own snapshot. */
export async function updateEntry(entry: Entry, changes: { amount: number; amountUnit: AmountUnit; meal: MealId }) {
  await db.entries.update(entry.id, {
    ...changes,
    ...totalsFor(entry.ref, changes.amount, changes.amountUnit),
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

export function useEntry(id: string | undefined): Entry | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.entries.get(id)) ?? null) : null), [id])
}
