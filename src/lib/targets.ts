export interface Targets {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

/** Placeholder until targets are set in Settings. */
export const DEFAULT_TARGETS: Targets = { kcal: 2000, protein: 120, carbs: 220, fat: 65 }
