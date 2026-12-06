/** Energy is stored in kcal everywhere; kJ is display and entry only. */
export const KJ_PER_KCAL = 4.184

export type EnergyUnit = 'kcal' | 'kJ'

export interface Nutrients {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 }

/** What the nutrient numbers on a food refer to. */
export type Basis = 'per100' | 'serving'
export type MeasureUnit = 'g' | 'ml'
export type AmountUnit = MeasureUnit | 'serving'

/**
 * Enough of a food to rescale an entry later, even if the food is edited or removed.
 * `per` holds nutrients per 100 g/ml (basis per100) or per serving (basis serving).
 */
export interface FoodRef {
  basis: Basis
  unit: MeasureUnit
  servingSize?: number
  servingName?: string
  per: Nutrients
}

export const toKcal = (value: number, unit: EnergyUnit) => (unit === 'kJ' ? value / KJ_PER_KCAL : value)
export const fromKcal = (kcal: number, unit: EnergyUnit) => (unit === 'kJ' ? kcal * KJ_PER_KCAL : kcal)

/** Multiplier from `ref.per` to the given amount, or null if the unit can't be converted. */
export function factorFor(ref: FoodRef, amount: number, amountUnit: AmountUnit): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null
  const size = ref.servingSize && ref.servingSize > 0 ? ref.servingSize : null
  if (amountUnit === 'serving') {
    if (ref.basis === 'serving') return amount
    return size ? (amount * size) / 100 : null
  }
  if (ref.basis === 'per100') return amount / 100
  return size ? amount / size : null
}

/** Nutrients for an amount of a food snapshot (0 if the unit can't be converted). */
export function totalsOf(item: { ref: FoodRef; amount: number; amountUnit: AmountUnit }): Nutrients {
  return scale(item.ref.per, factorFor(item.ref, item.amount, item.amountUnit) ?? 0)
}

/** Weight in g/ml of an amount, or null when it isn't known (a serving with no size). */
export function weightOf(item: { ref: FoodRef; amount: number; amountUnit: AmountUnit }): number | null {
  if (item.amountUnit !== 'serving') return item.amount
  return item.ref.servingSize ? item.amount * item.ref.servingSize : null
}

export function scale(n: Nutrients, factor: number): Nutrients {
  return { kcal: n.kcal * factor, protein: n.protein * factor, carbs: n.carbs * factor, fat: n.fat * factor }
}

export function sum(items: Nutrients[]): Nutrients {
  return items.reduce(
    (acc, n) => ({ kcal: acc.kcal + n.kcal, protein: acc.protein + n.protein, carbs: acc.carbs + n.carbs, fat: acc.fat + n.fat }),
    ZERO,
  )
}

/** Units a food can be logged in. */
export function unitsFor(ref: FoodRef): AmountUnit[] {
  const hasSize = !!ref.servingSize && ref.servingSize > 0
  if (ref.basis === 'per100') return hasSize ? ['serving', ref.unit] : [ref.unit]
  return hasSize ? ['serving', ref.unit] : ['serving']
}

/** Sensible starting amount: one serving if the food has one, otherwise 100 g/ml. */
export function defaultAmount(ref: FoodRef): { amount: number; unit: AmountUnit } {
  const units = unitsFor(ref)
  return units[0] === 'serving' ? { amount: 1, unit: 'serving' } : { amount: 100, unit: ref.unit }
}

/** Convert an amount between units of the same food, keeping the same quantity. */
export function convertAmount(ref: FoodRef, amount: number, from: AmountUnit, to: AmountUnit): number {
  if (from === to) return amount
  const size = ref.servingSize
  if (!size) return to === 'serving' ? 1 : 100
  if (from === 'serving') return round(amount * size, 0)
  return round(amount / size, 2)
}

export function round(n: number, digits = 0) {
  const f = 10 ** digits
  return Math.round(n * f) / f
}

const fmt0 = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 0 })
const fmt1 = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 1 })
const fmt2 = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 2 })

/** "1,240" in the chosen unit (no suffix). */
export const energyNumber = (kcal: number, unit: EnergyUnit) => fmt0.format(Math.round(fromKcal(kcal, unit)))

/** "1,240 kcal" or "5,188 kJ". */
export const formatEnergy = (kcal: number, unit: EnergyUnit) => `${energyNumber(kcal, unit)} ${unit}`

/** Grams with one decimal below 10, whole above: "4.5 g", "32 g". */
export const formatGrams = (g: number) => `${g < 10 ? fmt1.format(g) : fmt0.format(g)} g`

/** "1 serving (30 g)", "1½ slices", "150 g". */
export function formatAmount(ref: FoodRef, amount: number, unit: AmountUnit): string {
  if (unit !== 'serving') return `${fmt0.format(amount)} ${unit}`
  const count = fmt2.format(amount)
  const noun = ref.servingName?.trim() || (amount === 1 ? 'serving' : 'servings')
  const size = ref.servingSize ? ` (${fmt0.format(amount * ref.servingSize)} ${ref.unit})` : ''
  return `${count} ${noun}${size}`
}

/** "per 100 g" or "per serving (30 g)". */
export function describeBasis(ref: FoodRef): string {
  if (ref.basis === 'per100') return `per 100 ${ref.unit}`
  const name = ref.servingName?.trim() || 'serving'
  return ref.servingSize ? `per ${name} (${fmt0.format(ref.servingSize)} ${ref.unit})` : `per ${name}`
}
