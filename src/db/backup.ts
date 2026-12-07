import { useEffect, useReducer } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Entry, type Exercise, type Food, type ItemSnapshot, type SavedMeal, type SettingRow, type WeighIn } from './db'
import { isDayKey, todayKey } from '../lib/dates'
import { MEALS } from '../lib/meals'
import type { FoodRef, Measure, Nutrients } from '../lib/nutrition'
import { prefs } from '../lib/storage'

/**
 * Backups: everything in the database as one JSON file, and back again (merge or replace).
 * `format` versions the file layout; records keep the same shape as the Dexie tables.
 */

export const BACKUP_APP = 'calorie-tracker'
export const BACKUP_FORMAT = 1

export interface BackupData {
  foods: Food[]
  entries: Entry[]
  savedMeals: SavedMeal[]
  weights: WeighIn[]
  exercises: Exercise[]
  settings: SettingRow[]
}

export interface BackupFile {
  app: typeof BACKUP_APP
  format: number
  exportedAt: string
  appVersion: string
  data: BackupData
}

const TABLES = ['foods', 'entries', 'savedMeals', 'weights', 'exercises', 'settings'] as const
type TableName = (typeof TABLES)[number]

async function readAll(): Promise<BackupData> {
  return db.transaction('r', [db.foods, db.entries, db.savedMeals, db.weights, db.exercises, db.settings], async () => ({
    foods: await db.foods.toArray(),
    entries: await db.entries.toArray(),
    savedMeals: await db.savedMeals.toArray(),
    weights: await db.weights.toArray(),
    exercises: await db.exercises.toArray(),
    settings: await db.settings.toArray(),
  }))
}

export async function buildBackup(): Promise<BackupFile> {
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    appVersion: __APP_VERSION__,
    data: await readAll(),
  }
}

export const backupFileName = (day = todayKey()) => `calorie-tracker-backup-${day}.json`

// ---------------------------------------------------------------------------------------------
// Last-backup bookkeeping (per device, so it lives in localStorage rather than in the backup).

const LAST_EXPORT_KEY = 'backup.lastExportAt'
const SNOOZE_KEY = 'backup.reminderSnoozedAt'
const DAY_MS = 86_400_000
export const REMIND_AFTER_DAYS = 14
const SNOOZE_DAYS = 3

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

function readTime(key: string): number | null {
  const n = Number(prefs.get(key))
  return Number.isFinite(n) && n > 0 ? n : null
}

export const lastExportAt = () => readTime(LAST_EXPORT_KEY)

export function markExported(at = Date.now()) {
  prefs.set(LAST_EXPORT_KEY, String(at))
  notify()
}

export function snoozeBackupReminder() {
  prefs.set(SNOOZE_KEY, String(Date.now()))
  notify()
}

export function subscribeBackupState(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Whether to nudge for a backup: there is something worth saving, and the last export (or,
 * if never exported, the first logged entry) is 14+ days old. "Not now" hides it for 3 days.
 */
export function useBackupDue(): { due: boolean; lastAt: number | null } | undefined {
  const firstEntryAt = useLiveQuery(async () => (await db.entries.orderBy('createdAt').first())?.createdAt ?? null, [])
  useBackupStateTick()
  if (firstEntryAt === undefined) return undefined
  const lastAt = lastExportAt()
  const since = lastAt ?? firstEntryAt
  const snoozedAt = readTime(SNOOZE_KEY)
  const now = Date.now()
  const due =
    since !== null && now - since >= REMIND_AFTER_DAYS * DAY_MS && !(snoozedAt !== null && now - snoozedAt < SNOOZE_DAYS * DAY_MS)
  return { due, lastAt }
}

/** Re-render when a backup is made or the reminder is snoozed (both live in localStorage). */
function useBackupStateTick() {
  const [, bump] = useReducer((n: number) => n + 1, 0)
  useEffect(() => subscribeBackupState(bump), [])
}

// ---------------------------------------------------------------------------------------------
// Reading a backup file: tolerant of missing optional fields, strict about the ones that matter.

export interface ParsedBackup {
  exportedAt: string | null
  data: BackupData
  /** Records that didn't look right and will be left out. */
  skipped: number
}

export class BackupError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const time = (v: unknown) => (isNum(v) && v >= 0 ? v : 0)
const MEAL_IDS = new Set<string>(MEALS.map((m) => m.id))

function nutrients(v: Record<string, unknown>): Nutrients | null {
  const { kcal, protein, carbs, fat } = v
  if (![kcal, protein, carbs, fat].every((n) => isNum(n) && n >= 0)) return null
  return { kcal: kcal as number, protein: protein as number, carbs: carbs as number, fat: fat as number }
}

/** Serving sizes; bad items are dropped. Undefined when there's no list at all. */
function measures(v: unknown): Measure[] | undefined {
  if (!Array.isArray(v)) return undefined
  return v.flatMap((m) => (isObj(m) && isStr(m.name) && m.name.trim() && isNum(m.size) && m.size > 0 ? [{ name: m.name, size: m.size }] : []))
}

function foodRef(v: unknown): FoodRef | null {
  if (!isObj(v) || !isObj(v.per)) return null
  if (v.basis !== 'per100' && v.basis !== 'serving') return null
  if (v.unit !== 'g' && v.unit !== 'ml') return null
  const per = nutrients(v.per)
  if (!per) return null
  return {
    basis: v.basis,
    unit: v.unit,
    servingSize: isNum(v.servingSize) && v.servingSize > 0 ? v.servingSize : undefined,
    servingName: isStr(v.servingName) ? v.servingName : undefined,
    ...(measures(v.measures)?.length ? { measures: measures(v.measures) } : {}),
    per,
  }
}

const amountUnitOk = (v: unknown) => v === 'g' || v === 'ml' || v === 'serving'

function snapshot(v: unknown): ItemSnapshot | null {
  if (!isObj(v) || !isStr(v.name) || !isNum(v.amount) || v.amount <= 0 || !amountUnitOk(v.amountUnit)) return null
  const ref = foodRef(v.ref)
  if (!ref) return null
  return {
    name: v.name,
    foodId: isStr(v.foodId) ? v.foodId : undefined,
    amount: v.amount,
    amountUnit: v.amountUnit as ItemSnapshot['amountUnit'],
    ref,
  }
}

function food(v: unknown): Food | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.name) || v.name.trim() === '') return null
  if (v.basis !== 'per100' && v.basis !== 'serving') return null
  if (v.unit !== 'g' && v.unit !== 'ml') return null
  const n = nutrients(v)
  if (!n) return null
  const source = v.source === 'afcd' || v.source === 'off' || v.source === 'recipe' ? v.source : 'custom'
  let recipe: Food['recipe']
  if (source === 'recipe' && isObj(v.recipe) && Array.isArray(v.recipe.ingredients)) {
    const ingredients = v.recipe.ingredients.map(snapshot)
    if (ingredients.some((i) => i === null)) return null
    recipe = { servings: isNum(v.recipe.servings) && v.recipe.servings > 0 ? v.recipe.servings : 1, ingredients: ingredients as ItemSnapshot[] }
  }
  return {
    ...n,
    id: v.id,
    name: v.name,
    basis: v.basis,
    unit: v.unit,
    servingSize: isNum(v.servingSize) && v.servingSize > 0 ? v.servingSize : undefined,
    servingName: isStr(v.servingName) ? v.servingName : undefined,
    measures: measures(v.measures),
    source,
    sourceRef: isStr(v.sourceRef) ? v.sourceRef : undefined,
    barcode: isStr(v.barcode) ? v.barcode : undefined,
    useCount: isNum(v.useCount) && v.useCount >= 0 ? Math.round(v.useCount) : 0,
    lastUsedAt: time(v.lastUsedAt),
    createdAt: time(v.createdAt),
    updatedAt: time(v.updatedAt),
    archived: v.archived === 1 ? 1 : 0,
    lastAmount: isNum(v.lastAmount) && v.lastAmount > 0 ? v.lastAmount : undefined,
    lastUnit: amountUnitOk(v.lastUnit) ? (v.lastUnit as Food['lastUnit']) : undefined,
    recipe,
  }
}

function entry(v: unknown): Entry | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.day) || !isDayKey(v.day)) return null
  if (!isStr(v.meal) || !MEAL_IDS.has(v.meal)) return null
  if (v.kind !== 'food' && v.kind !== 'quick') return null
  const item = snapshot(v)
  const n = nutrients(v)
  if (!item || !n) return null
  return {
    ...n,
    ...item,
    id: v.id,
    day: v.day,
    meal: v.meal as Entry['meal'],
    kind: v.kind,
    createdAt: time(v.createdAt),
    updatedAt: time(v.updatedAt),
  }
}

function savedMeal(v: unknown): SavedMeal | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.name) || !Array.isArray(v.items)) return null
  const items = v.items.map((i) => {
    const s = snapshot(i)
    return s && isObj(i) && (i.kind === 'food' || i.kind === 'quick') ? { ...s, kind: i.kind } : null
  })
  if (items.length === 0 || items.some((i) => i === null)) return null
  return {
    id: v.id,
    name: v.name,
    items: items as SavedMeal['items'],
    useCount: isNum(v.useCount) && v.useCount >= 0 ? Math.round(v.useCount) : 0,
    lastUsedAt: time(v.lastUsedAt),
    createdAt: time(v.createdAt),
    updatedAt: time(v.updatedAt),
    archived: v.archived === 1 ? 1 : 0,
  }
}

function weighIn(v: unknown): WeighIn | null {
  if (!isObj(v) || !isStr(v.day) || !isDayKey(v.day) || !isNum(v.kg) || v.kg <= 0 || v.kg > 700) return null
  return { day: v.day, kg: v.kg, createdAt: time(v.createdAt), updatedAt: time(v.updatedAt) }
}

function exercise(v: unknown): Exercise | null {
  if (!isObj(v) || !isStr(v.id) || !isStr(v.day) || !isDayKey(v.day) || !isStr(v.name)) return null
  if (!isNum(v.minutes) || v.minutes < 0 || !isNum(v.kcal) || v.kcal < 0) return null
  return {
    id: v.id,
    day: v.day,
    activityCode: isStr(v.activityCode) ? v.activityCode : undefined,
    name: v.name,
    minutes: v.minutes,
    met: isNum(v.met) ? v.met : undefined,
    weightKg: isNum(v.weightKg) ? v.weightKg : undefined,
    kcal: v.kcal,
    manual: v.manual === true,
    createdAt: time(v.createdAt),
    updatedAt: time(v.updatedAt),
  }
}

function setting(v: unknown): SettingRow | null {
  if (!isObj(v)) return null
  if (v.key === 'targets' && isObj(v.value)) {
    const n = nutrients(v.value)
    return n && n.kcal > 0 ? { key: 'targets', value: n } : null
  }
  if (v.key === 'energyUnit' && (v.value === 'kcal' || v.value === 'kJ')) return { key: 'energyUnit', value: v.value }
  if (v.key === 'exerciseInBudget' && typeof v.value === 'boolean') return { key: 'exerciseInBudget', value: v.value }
  return null
}

const READERS: { [K in TableName]: (v: unknown) => BackupData[K][number] | null } = {
  foods: food,
  entries: entry,
  savedMeals: savedMeal,
  weights: weighIn,
  exercises: exercise,
  settings: setting,
}

/** Parse and check a backup file's text. Throws BackupError with a readable message. */
export function parseBackup(text: string): ParsedBackup {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new BackupError('This file isn’t a backup: it can’t be read as JSON.')
  }
  if (!isObj(json) || json.app !== BACKUP_APP || !isObj(json.data)) {
    throw new BackupError('This file isn’t a Calorie Tracker backup.')
  }
  if (!isNum(json.format) || json.format > BACKUP_FORMAT) {
    throw new BackupError('This backup is from a newer version of the app. Update the app, then try again.')
  }

  let skipped = 0
  const raw = json.data
  const data = {} as Record<TableName, unknown[]>
  for (const table of TABLES) {
    const rows = raw[table]
    if (rows === undefined) {
      data[table] = []
      continue
    }
    if (!Array.isArray(rows)) throw new BackupError('This backup is damaged and can’t be used.')
    const read = READERS[table]
    const ok: unknown[] = []
    const seen = new Set<string>()
    for (const row of rows) {
      const r = read(row)
      // Duplicate keys inside one file would silently overwrite each other; count them as skipped.
      const key = r ? (table === 'weights' ? (r as WeighIn).day : table === 'settings' ? (r as SettingRow).key : (r as { id: string }).id) : null
      if (!r || key === null || seen.has(key)) skipped++
      else {
        seen.add(key)
        ok.push(r)
      }
    }
    data[table] = ok
  }

  return {
    exportedAt: isStr(json.exportedAt) && !Number.isNaN(Date.parse(json.exportedAt)) ? json.exportedAt : null,
    data: data as unknown as BackupData,
    skipped,
  }
}

export const countRecords = (d: BackupData) => ({
  entries: d.entries.length,
  foods: d.foods.filter((f) => !f.archived).length,
  savedMeals: d.savedMeals.filter((m) => !m.archived).length,
  weights: d.weights.length,
  exercises: d.exercises.length,
})

// ---------------------------------------------------------------------------------------------
// Writing a backup into the database.

const newer = <T extends { updatedAt: number }>(a: T, b: T) => (b.updatedAt > a.updatedAt ? b : a)

/** Point foodIds at the food this phone already has for the same database item. */
function remapItem<T extends { foodId?: string }>(item: T, map: Map<string, string>): T {
  return item.foodId && map.has(item.foodId) ? { ...item, foodId: map.get(item.foodId) } : item
}

async function writeAll(data: BackupData) {
  await db.foods.bulkPut(data.foods)
  await db.entries.bulkPut(data.entries)
  await db.savedMeals.bulkPut(data.savedMeals)
  await db.weights.bulkPut(data.weights)
  await db.exercises.bulkPut(data.exercises)
  await db.settings.bulkPut(data.settings)
}

async function clearAll() {
  await Promise.all(TABLES.map((t) => db[t].clear()))
}

const ALL_TABLES = () => [db.foods, db.entries, db.savedMeals, db.weights, db.exercises, db.settings]

/**
 * Replace: wipe this phone's data and load the backup's.
 * Merge: add what's missing; where both have the same record, the more recently edited wins.
 * Foods from the database (AFCD, barcode) that both sides saved separately are joined into one.
 * This phone's settings are kept on merge, except ones it never set.
 * Returns the data as it was before, so the change can be undone.
 */
export async function importBackup(incoming: BackupData, mode: 'merge' | 'replace'): Promise<BackupData> {
  return db.transaction('rw', ALL_TABLES(), async () => {
    const before = await readAll()
    if (mode === 'replace') {
      await clearAll()
      await writeAll(incoming)
      return before
    }

    // Foods: same id → newer wins. Same database item under a different id → keep ours, remap.
    const byId = new Map(before.foods.map((f) => [f.id, f]))
    const bySource = new Map<string, Food>()
    for (const f of before.foods) {
      if (f.sourceRef && (f.source === 'afcd' || f.source === 'off')) bySource.set(`${f.source}:${f.sourceRef}`, f)
    }
    const idMap = new Map<string, string>()
    const foods: Food[] = []
    for (const f of incoming.foods) {
      const mine = byId.get(f.id)
      if (mine) {
        foods.push(newer(mine, f))
        continue
      }
      const twin = f.sourceRef ? bySource.get(`${f.source}:${f.sourceRef}`) : undefined
      if (twin) {
        idMap.set(f.id, twin.id)
        foods.push({
          ...twin,
          useCount: Math.max(twin.useCount, f.useCount),
          lastUsedAt: Math.max(twin.lastUsedAt, f.lastUsedAt),
          archived: twin.archived && f.archived ? 1 : 0,
        })
        continue
      }
      foods.push(f)
    }
    const remapRecipe = (f: Food): Food =>
      f.recipe ? { ...f, recipe: { ...f.recipe, ingredients: f.recipe.ingredients.map((i) => remapItem(i, idMap)) } } : f

    const mergeById = <T extends { id: string; updatedAt: number }>(mine: T[], theirs: T[]) => {
      const have = new Map(mine.map((r) => [r.id, r]))
      return theirs.map((r) => {
        const m = have.get(r.id)
        return m ? newer(m, r) : r
      })
    }

    const entries = mergeById(before.entries, incoming.entries.map((e) => remapItem(e, idMap)))
    const savedMeals = mergeById(
      before.savedMeals,
      incoming.savedMeals.map((m) => ({ ...m, items: m.items.map((i) => remapItem(i, idMap)) })),
    )
    const exercises = mergeById(before.exercises, incoming.exercises)
    const myWeights = new Map(before.weights.map((w) => [w.day, w]))
    const weights = incoming.weights.map((w) => {
      const m = myWeights.get(w.day)
      return m ? newer(m, w) : w
    })
    const mySettings = new Set(before.settings.map((s) => s.key))
    const settings = incoming.settings.filter((s) => !mySettings.has(s.key))

    await writeAll({ foods: foods.map(remapRecipe), entries, savedMeals, weights, exercises, settings })
    return before
  })
}

/** Put the data back exactly as it was (Undo after an import). */
export async function restoreSnapshot(data: BackupData) {
  await db.transaction('rw', ALL_TABLES(), async () => {
    await clearAll()
    await writeAll(data)
  })
}
