import Dexie, { type EntityTable } from 'dexie'
import type { MealId } from '../lib/meals'
import type { AmountUnit, Basis, EnergyUnit, FoodRef, MeasureUnit, Nutrients } from '../lib/nutrition'
import type { Targets } from '../lib/targets'

/**
 * Data layer. Every record has a string UUID so exports from different devices can be merged
 * without key collisions. New trackers (weight, exercise, water…) get their own table in a
 * later db.version(n); existing tables don't need repeating unless their indexes change.
 */

export type FoodSource = 'custom' | 'afcd' | 'off' | 'recipe'

/** What a saved meal (or a recipe ingredient) remembers about one item: enough to log or total it later. */
export interface ItemSnapshot {
  name: string
  foodId?: string
  amount: number
  amountUnit: AmountUnit
  ref: FoodRef
}

export interface LoggedItem extends ItemSnapshot {
  kind: 'food' | 'quick'
}

/** Ingredients and yield of a recipe. Its Food record holds the per-serving result. */
export interface RecipeInfo {
  servings: number
  ingredients: ItemSnapshot[]
}

/** A reusable group of items, logged together in one tap. */
export interface SavedMeal {
  id: string
  name: string
  items: LoggedItem[]
  useCount: number
  lastUsedAt: number
  createdAt: number
  updatedAt: number
  archived: 0 | 1
}

/** A food in My Foods. Nutrient fields are per 100 g/ml or per serving, depending on `basis`. */
export interface Food extends Nutrients {
  id: string
  name: string
  basis: Basis
  unit: MeasureUnit
  servingSize?: number
  servingName?: string
  source: FoodSource
  /** AFCD food key or Open Food Facts barcode, for de-duplicating foods logged from a database. */
  sourceRef?: string
  barcode?: string
  useCount: number
  /** Epoch ms; 0 if never logged. */
  lastUsedAt: number
  createdAt: number
  updatedAt: number
  /** 1 = removed from My Foods (kept so old entries still make sense). Booleans can't be indexed. */
  archived: 0 | 1
  /** The amount last logged, reused for one-tap logging. */
  lastAmount?: number
  lastUnit?: AmountUnit
  /** Present when source is 'recipe'. */
  recipe?: RecipeInfo
}

/** One logged item. Totals are stored so a day sums without joins; `ref` allows rescaling. */
export interface Entry extends Nutrients {
  id: string
  /** Local day, YYYY-MM-DD. */
  day: string
  meal: MealId
  kind: 'food' | 'quick'
  name: string
  foodId?: string
  amount: number
  amountUnit: AmountUnit
  ref: FoodRef
  createdAt: number
  updatedAt: number
}

export interface SettingsMap {
  targets: Targets
  energyUnit: EnergyUnit
}

export type SettingKey = keyof SettingsMap

export interface SettingRow<K extends SettingKey = SettingKey> {
  key: K
  value: SettingsMap[K]
}

export const db = new Dexie('calorie-tracker') as Dexie & {
  foods: EntityTable<Food, 'id'>
  entries: EntityTable<Entry, 'id'>
  settings: EntityTable<SettingRow, 'key'>
  savedMeals: EntityTable<SavedMeal, 'id'>
}

db.version(1).stores({
  foods: 'id, name, useCount, lastUsedAt, archived, barcode, [source+sourceRef]',
  entries: 'id, day, [day+meal], foodId, createdAt',
  settings: 'key',
})

// v2 (M3): saved meals. Other tables are unchanged, so they aren't repeated.
db.version(2).stores({
  savedMeals: 'id, name, useCount, lastUsedAt, archived',
})

export const newId = () => crypto.randomUUID()
