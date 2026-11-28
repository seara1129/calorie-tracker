import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId, type Food } from './db'
import type { FoodRef } from '../lib/nutrition'

export type FoodInput = Pick<Food, 'name' | 'basis' | 'unit' | 'servingSize' | 'servingName' | 'kcal' | 'protein' | 'carbs' | 'fat'> &
  Partial<Pick<Food, 'source' | 'sourceRef' | 'barcode'>>

export async function createFood(input: FoodInput): Promise<Food> {
  const now = Date.now()
  const food: Food = {
    source: 'custom',
    ...input,
    name: input.name.trim(),
    servingName: input.servingName?.trim() || undefined,
    id: newId(),
    useCount: 0,
    lastUsedAt: 0,
    createdAt: now,
    updatedAt: now,
    archived: 0,
  }
  await db.foods.add(food)
  return food
}

export async function updateFood(id: string, input: FoodInput) {
  await db.foods.update(id, {
    ...input,
    name: input.name.trim(),
    servingName: input.servingName?.trim() || undefined,
    updatedAt: Date.now(),
  })
}

/** Remove from My Foods. Logged entries keep their own snapshot, so history is unaffected. */
export async function archiveFood(id: string) {
  await db.foods.update(id, { archived: 1, updatedAt: Date.now() })
}

export async function restoreFood(id: string) {
  await db.foods.update(id, { archived: 0, updatedAt: Date.now() })
}

export function refFromFood(food: Food): FoodRef {
  return {
    basis: food.basis,
    unit: food.unit,
    servingSize: food.servingSize,
    servingName: food.servingName,
    per: { kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat },
  }
}

const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()

/** My Foods matching every word of the query, most used first. */
export function useMyFoods(query: string, limit = 60): Food[] | undefined {
  return useLiveQuery(async () => {
    const words = normalise(query).split(/\s+/).filter(Boolean)
    const foods = await db.foods
      .orderBy('useCount')
      .reverse()
      .filter((f) => f.archived === 0 && words.every((w) => normalise(f.name).includes(w)))
      .limit(limit * 2)
      .toArray()
    // Most used first, then most recently used, then name.
    foods.sort((a, b) => b.useCount - a.useCount || b.lastUsedAt - a.lastUsedAt || a.name.localeCompare(b.name))
    return foods.slice(0, limit)
  }, [query, limit])
}

export function useFood(id: string | undefined): Food | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.foods.get(id)) ?? null) : null), [id])
}

export function useFoodCount(): number | undefined {
  return useLiveQuery(() => db.foods.where('archived').equals(0).count(), [])
}
