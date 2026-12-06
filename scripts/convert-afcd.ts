/**
 * Converts the FSANZ Australian Food Composition Database (AFCD) nutrient profiles workbook into the
 * compact JSON bundled with the app (src/data/afcd.json).
 *
 *   1. Download "AFCD Release 3 - Nutrient profiles.xlsx" from
 *      https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd/data-files
 *      into data-source/ (gitignored).
 *   2. npm run afcd            (or: node scripts/convert-afcd.ts "<path to xlsx>")
 *
 * Output per food: [publicFoodKey, name, kcal, protein g, carbs g, fat g, liquid (1 = values per 100 mL)].
 * - Energy: "Energy with dietary fibre, equated (kJ)" (the basis Australian labels use), converted with
 *   1 kcal = 4.184 kJ.
 * - Carbs: "Available carbohydrate, with sugar alcohols (g)" (what labels call carbohydrate).
 * - Foods also listed on the "Liquids only per 100 mL" sheet use those values, so drinks log in ml.
 * Columns are found by their header text, so a release that reorders columns still converts.
 */
import { readSheet } from 'read-excel-file/node'
import { writeFileSync } from 'node:fs'

const SRC = process.argv[2] ?? 'data-source/AFCD Release 3 - Nutrient profiles.xlsx'
const OUT = 'src/data/afcd.json'
const SOLIDS = 'All solids & liquids per 100 g'
const LIQUIDS = 'Liquids only per 100 mL'
const KJ_PER_KCAL = 4.184

type Cell = string | number | boolean | Date | null | undefined
type Food = [string, string, number, number, number, number, 0 | 1]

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

async function readTable(sheet: string) {
  const rows = (await readSheet(SRC, sheet)) as Cell[][]
  const headerAt = rows.findIndex((r) => COLUMNS.key.test(clean(r[0])))
  if (headerAt < 0) throw new Error(`No "Public Food Key" header row on sheet "${sheet}"`)
  const header = rows[headerAt]!.map(clean)
  const col = Object.fromEntries(
    Object.entries(COLUMNS).map(([k, re]) => {
      const i = header.findIndex((h) => re.test(h))
      if (i < 0) throw new Error(`Column ${re} not found on sheet "${sheet}". Headers: ${header.join(' | ')}`)
      return [k, i]
    }),
  ) as Record<keyof typeof COLUMNS, number>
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

const out = {
  source: 'Australian Food Composition Database – Release 3 (December 2025)',
  attribution: '© Food Standards Australia New Zealand',
  licence: 'CC BY 4.0',
  url: 'https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd',
  fields: ['key', 'name', 'kcal', 'protein', 'carbs', 'fat', 'liquid'],
  notes: 'Per 100 g, or per 100 mL when liquid = 1. Energy with dietary fibre, converted from kJ (1 kcal = 4.184 kJ).',
  foods,
}

writeFileSync(OUT, JSON.stringify(out))
console.log(`Wrote ${foods.length} foods (${liquidByKey.size} liquids per 100 mL, ${skipped} skipped without energy) to ${OUT}`)
