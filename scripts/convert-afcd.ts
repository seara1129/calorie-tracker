/**
 * Converts the FSANZ Australian Food Composition Database (AFCD) nutrient profiles workbook into the
 * compact JSON bundled with the app (src/data/afcd.json).
 *
 *   1. Download "AFCD Release 3 - Nutrient profiles.xlsx" from
 *      https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd/data-files
 *      into data-source/ (gitignored).
 *   2. Download "AUSNUT 2023 - Food measures.xlsx" from
 *      https://www.foodstandards.gov.au/science-data/food-nutrient-databases/ausnut/food-measures
 *      into data-source/ too (optional: without it foods get no serving sizes).
 *   3. npm run afcd            (or: node scripts/convert-afcd.ts "<nutrients xlsx>" "<measures xlsx>")
 *
 * Output per food: [publicFoodKey, name, kcal, protein g, carbs g, fat g, liquid (1 = values per 100 mL),
 *   measures?: [label, size in g (or mL when liquid)][], default measure index?].
 * - Energy: "Energy with dietary fibre, equated (kJ)" (the basis Australian labels use), converted with
 *   1 kcal = 4.184 kJ.
 * - Carbs: "Available carbohydrate, with sugar alcohols (g)" (what labels call carbohydrate).
 * - Foods also listed on the "Liquids only per 100 mL" sheet use those values, so drinks log in ml.
 * - Serving sizes come from AUSNUT 2023 food measures, joined on the public food key. See buildMeasures.
 * Columns are found by their header text, so a release that reorders columns still converts.
 */
import { readSheet } from 'read-excel-file/node'
import { existsSync, writeFileSync } from 'node:fs'

const SRC = process.argv[2] ?? 'data-source/AFCD Release 3 - Nutrient profiles.xlsx'
const MEASURES_SRC = process.argv[3] ?? 'data-source/AUSNUT 2023 - Food measures.xlsx'
const MEASURES_SHEET = 'AUSNUT 2023'
const MAX_MEASURES = 8
const OUT = 'src/data/afcd.json'
const SOLIDS = 'All solids & liquids per 100 g'
const LIQUIDS = 'Liquids only per 100 mL'
const KJ_PER_KCAL = 4.184

type Cell = string | number | boolean | Date | null | undefined
type Measure = [label: string, size: number]
type Food = [string, string, number, number, number, number, 0 | 1] | [string, string, number, number, number, number, 0 | 1, Measure[], number]

const COLUMNS = {
  key: /^Public Food Key$/i,
  name: /^Food Name$/i,
  energyKj: /^Energy with dietary fibre, equated \(kJ\)$/i,
  protein: /^Protein \(g\)$/i,
  fat: /^Fat, total \(g\)$/i,
  carbs: /^Available carbohydrate, with sugar alcohols \(g\)$/i,
} as const

const clean = (c: Cell) => String(c ?? '').replace(/\s+/g, ' ').trim()

function num(c: Cell): number | null {
  if (typeof c === 'number') return Number.isFinite(c) ? c : null
  const s = clean(c)
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const r1 = (n: number) => Math.round(n * 10) / 10

function findColumns<K extends string>(header: string[], columns: Record<K, RegExp>, sheet: string) {
  return Object.fromEntries(
    Object.entries<RegExp>(columns).map(([k, re]) => {
      const i = header.findIndex((h) => re.test(h))
      if (i < 0) throw new Error(`Column ${re} not found on sheet "${sheet}". Headers: ${header.join(' | ')}`)
      return [k, i]
    }),
  ) as Record<K, number>
}

async function readTable(sheet: string) {
  const rows = (await readSheet(SRC, sheet)) as Cell[][]
  const headerAt = rows.findIndex((r) => COLUMNS.key.test(clean(r[0])))
  if (headerAt < 0) throw new Error(`No "Public Food Key" header row on sheet "${sheet}"`)
  const col = findColumns(rows[headerAt]!.map(clean), COLUMNS, sheet)
  return { rows: rows.slice(headerAt + 1), col }
}

function toFood(row: Cell[], col: Record<keyof typeof COLUMNS, number>, liquid: 0 | 1): Food | null {
  const key = clean(row[col.key])
  const name = clean(row[col.name])
  const kj = num(row[col.energyKj])
  if (!key || !name || kj === null) return null
  return [key, name, Math.round(kj / KJ_PER_KCAL), r1(num(row[col.protein]) ?? 0), r1(num(row[col.carbs]) ?? 0), r1(num(row[col.fat]) ?? 0), liquid]
}

const solids = await readTable(SOLIDS)
const liquids = await readTable(LIQUIDS)

const liquidByKey = new Map<string, Food>()
for (const row of liquids.rows) {
  const f = toFood(row, liquids.col, 1)
  if (f) liquidByKey.set(f[0], f)
}

const foods: Food[] = []
let skipped = 0
for (const row of solids.rows) {
  const f = toFood(row, solids.col, 0)
  if (!f) {
    if (clean(row[solids.col.key])) skipped++
    continue
  }
  foods.push(liquidByKey.get(f[0]) ?? f)
}
foods.sort((a, b) => a[1].localeCompare(b[1], 'en-AU'))

// ---------------------------------------------------------------------------------------------
// Serving sizes (AUSNUT 2023 food measures)
//
// Each measure row is "1 <descriptor 1>" (apple, slice, cup…) with optional qualifiers
// (descriptors 2–3: small, medium, sliced…) and a gram amount, plus mL for drinks. Descriptor 4 is a
// brand and is left out. "grams"/"millilitres" rows are just unit conversions and are skipped;
// "density" rows (g per mL) give a cup when the food has no cup measure of its own. A food with
// no measures borrows whole-item ones (e.g. "apple") from its closest sibling in the same family,
// cooked the same way. Up to 8 measures per food, smallest first, with a sensible default.

const MEASURE_COLUMNS = {
  key: /^Public food key$/i,
  d1: /^Descriptor 1$/i,
  d2: /^Descriptor 2$/i,
  d3: /^Descriptor 3$/i,
  quantity: /^Quantity$/i,
  grams: /^Gram amount$/i,
  volume: /^Volume$/i,
} as const

interface MeasureRow {
  noun: string
  qualifiers: string[]
  grams: number
  volume: number
}

const CUP_ML = 250
const SKIP_NOUNS = new Set(['grams', 'millilitres'])
/** Qualifiers that read naturally before the noun: "medium apple", "thin slice", "single serve packet". */
const PREFIX_WORDS = new Set(
  [
    'very small', 'extra small', 'small', 'mini', 'medium', 'large', 'extra large', 'regular', 'regular size', 'regular sized',
    'jumbo', 'giant', 'baby', 'king', 'twin', 'thick', 'thin', 'bite-size', 'fun size', 'snack size', 'snacking', 'single serve',
    'single serve from multi-pack', 'individual', 'individual serve', 'family', 'family size', 'family value', 'family pack',
    'party', 'party size', 'cocktail', 'sandwich size', 'cracker-size', 'lunch box', 'dinner', 'dinner sized', 'long neck',
    'pop top', 'chat', 'whole', 'round', 'rectangle', 'small square', 'large rectangle', 'damper', 'solid', 'hollow', 'lady finger',
  ],
)
/** Qualifiers that name a part of the item and go after it: "pear half", "cob slice". */
const SUFFIX_WORDS = new Set(['slice', 'piece', 'pieces', 'half', 'halves', 'half loaf', 'wedge', 'sections', 'square', 'leaf'])
const SIZE_FIRST = /\b(medium|regular)\b/
const COOKING =
  /\b(raw|boiled|baked|fried|steamed|microwaved|grilled|roasted|stewed|casseroled|poached|canned|dried|frozen|cooked|toasted|drained|undrained|pan-fried|deep-fried|stir-fried|barbecued|braised|smoked|pickled)\b/g

const isPrefix = (q: string) => q.split(/\/| or /).every((part) => PREFIX_WORDS.has(part.trim()))

/** Volume measures take what they hold after a comma: "cup, pieces", "cup, sliced". */
const VOLUME_NOUNS = new Set(['cup', 'tablespoon', 'teaspoon'])

function labelOf(noun: string, qualifiers: string[]): string {
  const before: string[] = []
  const after: string[] = []
  const rest: string[] = []
  for (const q of qualifiers) {
    if (/^[\d.]+$/.test(q) || q === 'not further defined') continue
    if (VOLUME_NOUNS.has(noun)) rest.push(q === 'piece' ? 'pieces' : q)
    else if (isPrefix(q)) before.push(q)
    else if (SUFFIX_WORDS.has(q)) after.push(q)
    else rest.push(q)
  }
  const label = [...before, noun, ...after].join(' ')
  return rest.length ? `${label}, ${rest.join(', ')}` : label
}

/** Density forms worth a cup measure ("sliced", "grated"), without "cup" repeated; null for solid lumps. */
function cupForm(form: string | null): string | null | false {
  if (!form) return null
  const parts = form.split('/').filter((p) => p !== 'cup')
  if (parts.some((p) => /block|sphere|whole|wedge|loaf/.test(p))) return false
  return parts.join('/') || null
}

async function readMeasures(): Promise<Map<string, { rows: MeasureRow[]; densities: { form: string | null; density: number }[] }>> {
  const byKey = new Map<string, { rows: MeasureRow[]; densities: { form: string | null; density: number }[] }>()
  if (!existsSync(MEASURES_SRC)) {
    console.warn(`No measures file at "${MEASURES_SRC}": foods get no serving sizes.`)
    return byKey
  }
  const rows = (await readSheet(MEASURES_SRC, MEASURES_SHEET)) as Cell[][]
  const headerAt = rows.findIndex((r) => r.some((c) => MEASURE_COLUMNS.key.test(clean(c))))
  if (headerAt < 0) throw new Error(`No "Public food key" header row on sheet "${MEASURES_SHEET}"`)
  const col = findColumns(rows[headerAt]!.map(clean), MEASURE_COLUMNS, MEASURES_SHEET)
  for (const row of rows.slice(headerAt + 1)) {
    const key = clean(row[col.key])
    const noun = clean(row[col.d1]).toLowerCase()
    const grams = num(row[col.grams])
    const quantity = num(row[col.quantity]) || 1
    if (!key || !noun || SKIP_NOUNS.has(noun) || grams === null || grams <= 0) continue
    const entry = byKey.get(key) ?? { rows: [], densities: [] }
    byKey.set(key, entry)
    const qualifiers = [row[col.d2], row[col.d3]].map((c) => clean(c).toLowerCase()).filter(Boolean)
    if (noun === 'density') entry.densities.push({ form: qualifiers[0] ?? null, density: grams })
    else entry.rows.push({ noun, qualifiers, grams: grams / quantity, volume: (num(row[col.volume]) ?? 0) / quantity })
  }
  return byKey
}

const nameHas = (name: string, noun: string) => name.toLowerCase().includes(noun)
const cookingOf = (name: string) => [...name.toLowerCase().matchAll(COOKING)].map((m) => m[0]).sort().join(' ')
const family = (name: string) => name.split(',')[0]!.trim().toLowerCase()

const segments = (name: string) => name.toLowerCase().split(',').map((p) => p.trim())

/**
 * Whole-item rows ("apple", "potato") from a sibling that differs only in variety: same family, same
 * number of name parts with exactly one different (e.g. "Apple, red delicious, unpeeled, raw" and
 * "Apple, green skin, unpeeled, raw"), and cooked the same way.
 */
function borrowRows(food: Food, all: Food[], byKey: Awaited<ReturnType<typeof readMeasures>>): MeasureRow[] {
  const name = food[1]
  const parts = segments(name)
  for (const other of all) {
    const otherParts = segments(other[1])
    if (other === food || otherParts.length !== parts.length || otherParts[0] !== parts[0]) continue
    if (otherParts.filter((p, i) => p !== parts[i]).length !== 1 || cookingOf(other[1]) !== cookingOf(name)) continue
    const rows = (byKey.get(other[0])?.rows ?? []).filter((r) => nameHas(name, r.noun) && nameHas(other[1], r.noun))
    if (rows.length) return rows
  }
  return []
}

function buildMeasures(food: Food, rows: MeasureRow[], densities: { form: string | null; density: number }[]) {
  const [, name, , , , , liquid] = food
  type Candidate = { label: string; size: number; noun: string; order: number; derived: boolean }
  const candidates: Candidate[] = []
  const add = (label: string, size: number | null, noun: string, derived = false) => {
    if (size === null || !(size > 0)) return
    size = r1(size)
    if (candidates.some((c) => c.label === label && c.size === size)) return
    candidates.push({ label, size, noun, order: candidates.length, derived })
  }

  // "medium fruit" / "medium berry" read better as the food itself: "medium orange", "medium strawberry".
  const fam = family(name)
  const nounFor = (noun: string) => ((noun === 'fruit' || noun === 'berry') && fam.endsWith(noun) && !fam.includes(' ') ? fam : noun)
  for (const r of rows) {
    const density = densities[0]?.density
    const size = liquid ? (r.volume > 0 ? r.volume : density ? r.grams / density : null) : r.grams
    add(labelOf(nounFor(r.noun), r.qualifiers), size, r.noun)
  }
  const hasCup = rows.some((r) => r.noun === 'cup')
  if (!hasCup && (liquid || candidates.length < 3)) {
    for (const d of densities.slice(0, 2)) {
      const form = cupForm(d.form)
      if (form !== false) add(labelOf('cup', form ? [form] : []), liquid ? CUP_ML : CUP_ML * d.density, 'cup', true)
    }
  }
  if (!candidates.length) return null

  // Keep variety: take one per noun in turn (medium/regular first within a noun) up to the cap.
  const groups = new Map<string, Candidate[]>()
  for (const c of candidates) groups.set(c.noun, [...(groups.get(c.noun) ?? []), c])
  for (const g of groups.values()) g.sort((a, b) => Number(SIZE_FIRST.test(b.label)) - Number(SIZE_FIRST.test(a.label)) || a.order - b.order)
  const picked: Candidate[] = []
  for (let round = 0; picked.length < MAX_MEASURES; round++) {
    let any = false
    for (const g of groups.values()) {
      if (g[round] && picked.length < MAX_MEASURES) {
        picked.push(g[round])
        any = true
      }
    }
    if (!any) break
  }

  // Default: the item itself in a medium size, else a single serve, else a common unit. Whole
  // cabbages and family pizzas (over 400 g) make poor defaults, so they drop down the list.
  const rank = (c: Candidate) => base(c) + (c.size > 400 ? 10 : 0)
  const base = (c: Candidate) => {
    if (c.derived) return liquid ? 6 : 9
    const own = nameHas(name, c.noun)
    if (own && SIZE_FIRST.test(c.label)) return 0
    if (own) return 1
    if (/single serve|individual|\bserve\b/.test(c.label)) return 2
    if (SIZE_FIRST.test(c.label)) return 3
    const unit = ['slice', 'piece', 'cup', 'tablespoon'].indexOf(c.noun)
    return unit >= 0 ? 4 + unit : 8
  }
  const def = picked.reduce((best, c) => (rank(c) < rank(best) || (rank(c) === rank(best) && c.order < best.order) ? c : best))
  picked.sort((a, b) => a.size - b.size || a.order - b.order)
  return { measures: picked.map((c): Measure => [c.label, c.size]), def: picked.indexOf(def) }
}

const measuresByKey = await readMeasures()
let withMeasures = 0
let borrowed = 0
for (const [i, food] of foods.entries()) {
  const own = measuresByKey.get(food[0])
  let rows = own?.rows ?? []
  if (measuresByKey.size && !rows.length) {
    rows = borrowRows(food, foods, measuresByKey)
    if (rows.length) borrowed++
  }
  const built = buildMeasures(food, rows, own?.densities ?? [])
  if (!built) continue
  withMeasures++
  foods[i] = [...(food.slice(0, 7) as [string, string, number, number, number, number, 0 | 1]), built.measures, built.def]
}

const out = {
  source: 'Australian Food Composition Database – Release 3 (December 2025)',
  attribution: '© Food Standards Australia New Zealand',
  licence: 'CC BY 4.0',
  url: 'https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd',
  measuresSource: 'AUSNUT 2023 – Food measures, © Food Standards Australia New Zealand (CC BY 4.0)',
  fields: ['key', 'name', 'kcal', 'protein', 'carbs', 'fat', 'liquid', 'measures', 'defaultMeasure'],
  notes:
    'Per 100 g, or per 100 mL when liquid = 1. Energy with dietary fibre, converted from kJ (1 kcal = 4.184 kJ). Measures are [label, g or mL] pairs, smallest first.',
  foods,
}

writeFileSync(OUT, JSON.stringify(out))
console.log(`Wrote ${foods.length} foods (${liquidByKey.size} liquids per 100 mL, ${skipped} skipped without energy) to ${OUT}`)
console.log(`${withMeasures} foods have serving sizes (${borrowed} borrowed from a sibling food)`)
