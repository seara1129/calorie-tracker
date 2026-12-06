import type { ItemSnapshot } from '../db/db'
import { scale, sum, totalsOf, weightOf, type Nutrients } from './nutrition'

export interface RecipeSummary {
  total: Nutrients
  perServing: Nutrients
  /** Total weight in grams, if every ingredient's weight is known. */
  weight: number | null
  /** Grams per serving, if the total weight is known. */
  servingSize?: number
}

/** Works out a recipe's nutrition per serving from its ingredients. */
export function summariseRecipe(ingredients: ItemSnapshot[], servings: number): RecipeSummary {
  const total = sum(ingredients.map(totalsOf))
  const weights = ingredients.map(weightOf)
  const weight = weights.every((w) => w !== null) ? weights.reduce<number>((a, w) => a + (w ?? 0), 0) : null
  const n = servings > 0 ? servings : 1
  return {
    total,
    perServing: scale(total, 1 / n),
    weight,
    servingSize: weight !== null && weight > 0 ? weight / n : undefined,
  }
}
