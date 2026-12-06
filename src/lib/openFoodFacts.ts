import type { FoodInput } from '../db/foods'
import { KJ_PER_KCAL, round } from './nutrition'

/**
 * Open Food Facts product lookup, straight from the browser (no key needed; their API allows
 * cross-origin reads). Browsers don't let pages set User-Agent, so the app identifies itself with
 * X-User-Agent, a header OFF explicitly accepts. No personal details are sent: only the barcode.
 */
const API = 'https://world.openfoodfacts.org/api/v3/product/'
const FIELDS = 'product_name,product_name_en,brands,quantity,serving_quantity,nutriments'
const APP_ID = `CalorieTrackerPWA/${__APP_VERSION__} (personal offline PWA)`

export const OFF_CREDIT = 'Barcode data from Open Food Facts (openfoodfacts.org), available under the Open Database License (ODbL)'

export type LookupResult =
  | { status: 'found'; draft: FoodInput; hasNutrition: boolean }
  | { status: 'not-found' }
  | { status: 'offline' }
  | { status: 'error' }

interface OffProduct {
  product_name?: string
  product_name_en?: string
  brands?: string
  quantity?: string
  serving_quantity?: number | string
  nutriments?: Record<string, number | string | undefined>
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined
}

export function productToDraft(code: string, p: OffProduct): { draft: FoodInput; hasNutrition: boolean } {
  const n = p.nutriments ?? {}
  const kj = num(n['energy-kj_100g']) ?? num(n['energy_100g'])
  const kcal = num(n['energy-kcal_100g']) ?? (kj !== undefined ? kj / KJ_PER_KCAL : undefined)
  const brand = p.brands?.split(',')[0]?.trim()
  let name = (p.product_name || p.product_name_en || '').trim() || 'Scanned product'
  if (brand && !name.toLowerCase().includes(brand.toLowerCase())) name = `${name} (${brand})`
  const liquid = /\d\s*(ml|cl|l)\b/i.test(p.quantity ?? '')
  const serving = num(p.serving_quantity)

  return {
    hasNutrition: kcal !== undefined,
    draft: {
      name,
      basis: 'per100',
      unit: liquid ? 'ml' : 'g',
      servingSize: serving && serving > 0 ? round(serving, 1) : undefined,
      servingName: undefined,
      kcal: round(kcal ?? 0, 0),
      protein: round(num(n.proteins_100g) ?? 0, 1),
      carbs: round(num(n.carbohydrates_100g) ?? 0, 1),
      fat: round(num(n.fat_100g) ?? 0, 1),
      source: 'off',
      sourceRef: code,
      barcode: code,
    },
  }
}

export async function lookupBarcode(code: string): Promise<LookupResult> {
  if (!navigator.onLine) return { status: 'offline' }
  try {
    const res = await fetch(`${API}${encodeURIComponent(code)}?fields=${FIELDS}`, {
      headers: { 'X-User-Agent': APP_ID },
      signal: AbortSignal.timeout(10_000),
    })
    if (res.status === 404) return { status: 'not-found' }
    if (!res.ok) return { status: 'error' }
    const data = (await res.json()) as { status?: string; product?: OffProduct }
    if (data.status !== 'success' || !data.product) return { status: 'not-found' }
    return { status: 'found', ...productToDraft(code, data.product) }
  } catch {
    return { status: navigator.onLine ? 'error' : 'offline' }
  }
}
