import { useEffect, useState } from 'react'
import { db } from '../db/db'
import type { FoodInput } from '../db/foods'
import { normalise } from '../db/foods'
import type { Measure } from './nutrition'

/** One food from the bundled FSANZ database. Values are per 100 g (or per 100 mL for liquids). */
export interface AfcdFood {
  key: string
  name: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  liquid: boolean
  /** Household sizes, smallest first (g, or mL for liquids). Empty when the database has none. */
  measures: Measure[]
  /** The usual size to start with ("medium apple"), or null. */
  serving: Measure | null
  /** Lower-cased, accent-free name for searching. */
  search: string
}

export const AFCD_CREDIT =
  'Australian Food Composition Database – Release 3 and AUSNUT 2023 food measures, © Food Standards Australia New Zealand (CC BY 4.0)'

type Row = [string, string, number, number, number, number, number, Array<[string, number]>?, number?]

let cache: Promise<AfcdFood[]> | null = null

/** Loads the bundled database once (its own chunk, precached for offline use). */
export function loadAfcd(): Promise<AfcdFood[]> {
  cache ??= import('../data/afcd.json').then((m) =>
    (m.default.foods as Row[]).map(([key, name, kcal, protein, carbs, fat, liquid, sizes = [], def = 0]) => {
      const measures = sizes.map(([label, size]) => ({ name: label, size }))
      return { key, name, kcal, protein, carbs, fat, liquid: liquid === 1, measures, serving: measures[def] ?? null, search: normalise(name) }
    }),
  )
  return cache
}

/**
 * Database foods saved to My Foods before serving sizes existed (or restored from an old backup):
 * give them their measures, and swap the old 100 g default for one usual serving.
 */
export async function addMissingMeasures() {
  const saved = await db.foods.where('[source+sourceRef]').between(['afcd', ''], ['afcd', '￿']).filter((f) => !f.measures).toArray()
  if (!saved.length) return
  const byKey = new Map((await loadAfcd()).map((f) => [f.key, f]))
  await db.transaction('rw', db.foods, async () => {
    for (const food of saved) {
      const f = byKey.get(food.sourceRef ?? '')
      const serving = food.basis === 'per100' ? (f?.serving ?? null) : null
      const oldDefault = food.lastAmount === 100 && food.lastUnit === food.unit
      await db.foods.update(food.id, {
        measures: food.basis === 'per100' ? (f?.measures ?? []) : [],
        ...(serving && !food.servingSize ? { servingSize: serving.size, servingName: serving.name } : {}),
        ...(serving && oldDefault ? { lastAmount: 1, lastUnit: 'serving' as const } : {}),
      })
    }
  })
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
    servingSize: f.serving?.size,
    servingName: f.serving?.name,
    measures: f.measures,
    kcal: f.kcal,
    protein: f.protein,
    carbs: f.carbs,
    fat: f.fat,
    source: 'afcd',
    sourceRef: f.key,
  }
}
