import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId, type Food, type ItemSnapshot } from './db'
import { defaultAmount, unitsFor, type AmountUnit, type FoodRef } from '../lib/nutrition'
import { summariseRecipe } from '../lib/recipes'

export type FoodInput = Pick<Food, 'name' | 'basis' | 'unit' | 'servingSize' | 'servingName' | 'kcal' | 'protein' | 'carbs' | 'fat'> &
  Partial<Pick<Food, 'source' | 'sourceRef' | 'barcode' | 'recipe'>>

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

/** A recipe is a My Foods item (per serving) that also keeps its ingredients. */
function recipeInput(name: string, servings: number, ingredients: ItemSnapshot[]): FoodInput {
  const s = summariseRecipe(ingredients, servings)
  return {
    name,
    basis: 'serving',
    unit: 'g',
    servingSize: s.servingSize,
    servingName: undefined,
    ...s.perServing,
    source: 'recipe',
    recipe: { servings, ingredients },
  }
}

export const createRecipe = (name: string, servings: number, ingredients: ItemSnapshot[]) =>
  createFood(recipeInput(name, servings, ingredients))

export const updateRecipe = (id: string, name: string, servings: number, ingredients: ItemSnapshot[]) =>
  updateFood(id, recipeInput(name, servings, ingredients))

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

/** Amount for a one-tap log: whatever was logged last time, else one serving or 100 g. */
export function preferredAmount(food: Food): { amount: number; unit: AmountUnit } {
  const ref = refFromFood(food)
  if (food.lastAmount && food.lastUnit && unitsFor(ref).includes(food.lastUnit)) {
    return { amount: food.lastAmount, unit: food.lastUnit }
  }
  return defaultAmount(ref)
}

export const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()

export const matchesQuery = (name: string, query: string) => {
  const words = normalise(query).split(/\s+/).filter(Boolean)
  const n = normalise(name)
  return words.every((w) => n.includes(w))
}

const byUse = (a: Food, b: Food) => b.useCount - a.useCount || b.lastUsedAt - a.lastUsedAt || a.name.localeCompare(b.name)

interface FoodQuery {
  query?: string
  /** 'recipes' = recipes only; 'all' = foods and recipes. */
  kind?: 'all' | 'recipes'
  excludeId?: string
  limit?: number
}

/** My Foods matching every word of the query, most used first. */
export function useMyFoods({ query = '', kind = 'all', excludeId, limit = 80 }: FoodQuery): Food[] | undefined {
  return useLiveQuery(async () => {
    const foods = await db.foods
      .where('archived')
      .equals(0)
      .filter((f) => (kind === 'recipes' ? f.source === 'recipe' : true) && f.id !== excludeId && matchesQuery(f.name, query))
      .toArray()
    return foods.sort(byUse).slice(0, limit)
  }, [query, kind, excludeId, limit])
}

/** Foods logged most often. */
export function useFrequentFoods(limit = 6): Food[] | undefined {
  return useLiveQuery(async () => {
    const foods = await db.foods.orderBy('useCount').reverse().filter((f) => f.archived === 0 && f.useCount > 0).limit(limit).toArray()
    return foods.sort(byUse)
  }, [limit])
}

export function useFood(id: string | undefined): Food | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.foods.get(id)) ?? null) : null), [id])
}

export function useFoodCount(): number | undefined {
  return useLiveQuery(() => db.foods.where('archived').equals(0).count(), [])
}
