import { useLiveQuery } from 'dexie-react-hooks'
import { db, type SettingKey, type SettingsMap } from './db'
import type { EnergyUnit } from '../lib/nutrition'
import { DEFAULT_TARGETS, type Targets } from '../lib/targets'

export async function setSetting<K extends SettingKey>(key: K, value: SettingsMap[K]) {
  await db.settings.put({ key, value })
}

/** Live setting value; `undefined` while loading, `null` if never set. */
export function useSetting<K extends SettingKey>(key: K): SettingsMap[K] | null | undefined {
  return useLiveQuery(async () => {
    const row = await db.settings.get(key)
    return (row?.value as SettingsMap[K] | undefined) ?? null
  }, [key])
}

/** Targets plus whether they were set by the user (vs. the placeholder). */
export function useTargets(): { targets: Targets; isSet: boolean; loading: boolean } {
  const value = useSetting('targets')
  return { targets: value ?? DEFAULT_TARGETS, isSet: !!value, loading: value === undefined }
}

export function useEnergyUnit(): EnergyUnit {
  return useSetting('energyUnit') ?? 'kcal'
}

/** Whether exercise energy is added to the day's budget. Default off: shown separately. */
export function useExerciseInBudget(): boolean {
  return useSetting('exerciseInBudget') ?? false
}
