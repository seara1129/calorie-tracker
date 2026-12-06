import { useLiveQuery } from 'dexie-react-hooks'
import { db, type WeighIn } from './db'
import { round } from '../lib/nutrition'

/** Save the weigh-in for a day (replacing any). Returns what was there before, for Undo. */
export async function setWeight(day: string, kg: number): Promise<WeighIn | undefined> {
  const now = Date.now()
  const before = await db.weights.get(day)
  await db.weights.put({ day, kg: round(kg, 2), createdAt: before?.createdAt ?? now, updatedAt: now })
  return before
}

export async function deleteWeight(day: string) {
  await db.weights.delete(day)
}

/** Put back a previous weigh-in, or remove the day's if there wasn't one. */
export async function restoreWeight(day: string, previous: WeighIn | undefined) {
  if (previous) await db.weights.put(previous)
  else await db.weights.delete(day)
}

/** All weigh-ins, oldest first. */
export function useWeights(): WeighIn[] | undefined {
  return useLiveQuery(() => db.weights.orderBy('day').toArray(), [])
}

export function useWeight(day: string): WeighIn | null | undefined {
  return useLiveQuery(async () => (await db.weights.get(day)) ?? null, [day])
}

/** The latest weigh-in on or before a day (for exercise estimates). */
export function useWeightAsOf(day: string): WeighIn | null | undefined {
  return useLiveQuery(async () => (await db.weights.where('day').belowOrEqual(day).last()) ?? null, [day])
}
