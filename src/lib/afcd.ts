import { useEffect, useState } from 'react'
import type { FoodInput } from '../db/foods'
import { normalise } from '../db/foods'

/** One food from the bundled FSANZ database. Values are per 100 g (or per 100 mL for liquids). */
export interface AfcdFood {
  key: string
  name: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  liquid: boolean
  /** Lower-cased, accent-free name for searching. */
  search: string
}

export const AFCD_CREDIT = 'Australian Food Composition Database – Release 3, © Food Standards Australia New Zealand (CC BY 4.0)'

let cache: Promise<AfcdFood[]> | null = null

/** Loads the bundled database once (its own chunk, precached for offline use). */
export function loadAfcd(): Promise<AfcdFood[]> {
  cache ??= import('../data/afcd.json').then((m) =>
    (m.default.foods as Array<[string, string, number, number, number, number, number]>).map(([key, name, kcal, protein, carbs, fat, liquid]) => ({
      key,
      name,
      kcal,
      protein,
      carbs,
      fat,
      liquid: liquid === 1,
      search: normalise(name),
    })),
  )
  return cache
}

export function useAfcd(enabled = true): AfcdFood[] | null {
  const [foods, setFoods] = useState<AfcdFood[] | null>(null)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    void loadAfcd().then((f) => alive && setFoods(f))
    return () => {
      alive = false
    }
  }, [enabled])
  return foods
}

/**
 * Every query word must appear. Names that start with the first word rank first, then names
 * where words start a word, then shorter (more generic) names.
 */
export function searchAfcd(foods: AfcdFood[], query: string, limit = 30): AfcdFood[] {
  const words = normalise(query).split(/[\s,]+/).filter(Boolean)
  if (words.length === 0) return []
  const scored: Array<[number, AfcdFood]> = []
  for (const f of foods) {
    if (!words.every((w) => f.search.includes(w))) continue
    let score = f.search.startsWith(words[0]!) ? 100 : 0
    for (const w of words) if (new RegExp(`(^|[\\s,(])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(f.search)) score += 10
    score -= f.name.length / 10
    scored.push([score, f])
  }
  return scored
    .sort((a, b) => b[0] - a[0])
    .slice(0, limit)
    .map(([, f]) => f)
}

export function afcdToFoodInput(f: AfcdFood): FoodInput {
  return {
    name: f.name,
    basis: 'per100',
    unit: f.liquid ? 'ml' : 'g',
    kcal: f.kcal,
    protein: f.protein,
    carbs: f.carbs,
    fat: f.fat,
    source: 'afcd',
    sourceRef: f.key,
  }
}
