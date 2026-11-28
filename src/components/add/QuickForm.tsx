import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Field, NumberInput, Segmented, TextInput, numberText, parseNumber } from '../fields'
import { Chip, PrimaryButton } from '../ui'
import { MEALS, type MealId } from '../../lib/meals'
import { fromKcal, toKcal, type EnergyUnit, type Nutrients } from '../../lib/nutrition'

export interface QuickValues {
  nutrients: Nutrients
  name: string
  meal: MealId
}

interface Props {
  energyUnit: EnergyUnit
  initial: { nutrients?: Nutrients; name?: string; meal: MealId }
  submitLabel: (meal: MealId) => string
  onSubmit: (values: QuickValues) => void
  footer?: ReactNode
  autoFocus?: boolean
}

const ENERGY_UNITS = [
  { value: 'kcal', label: 'kcal' },
  { value: 'kJ', label: 'kJ' },
] as const

/** Quick add: an energy number, optional name and macros. Also edits quick-add entries. */
export function QuickForm({ energyUnit, initial, submitLabel, onSubmit, footer, autoFocus }: Props) {
  const n = initial.nutrients
  const [unit, setUnit] = useState<EnergyUnit>(energyUnit)
  const [energy, setEnergy] = useState(n ? numberText(fromKcal(n.kcal, energyUnit), 0) : '')
  const [name, setName] = useState(initial.name ?? '')
  const [showMacros, setShowMacros] = useState(!!n && (n.protein > 0 || n.carbs > 0 || n.fat > 0))
  const [macros, setMacros] = useState({
    protein: numberText(n?.protein || undefined, 1),
    carbs: numberText(n?.carbs || undefined, 1),
    fat: numberText(n?.fat || undefined, 1),
  })
  const [meal, setMeal] = useState<MealId>(initial.meal)
  const [errors, setErrors] = useState<Partial<Record<'energy' | 'protein' | 'carbs' | 'fat', string>>>({})

  // The toggle says which unit the typed number is in, so it never converts the number.
  const changeUnit = (next: EnergyUnit) => {
    setUnit(next)
    setErrors((e) => ({ ...e, energy: undefined }))
  }

  const submit = () => {
    const e: typeof errors = {}
    const value = parseNumber(energy)
    if (value === null) e.energy = `Enter the ${unit}`
    else if (Number.isNaN(value) || value < 0) e.energy = 'Enter a number, 0 or more'
    const grams = {} as Record<'protein' | 'carbs' | 'fat', number>
    for (const k of ['protein', 'carbs', 'fat'] as const) {
      const g = showMacros ? parseNumber(macros[k]) : null
      if (g !== null && (Number.isNaN(g) || g < 0)) e[k] = 'Enter grams, 0 or more'
      grams[k] = g !== null && !Number.isNaN(g) ? g : 0
    }
    setErrors(e)
    if (Object.keys(e).length || value === null || Number.isNaN(value)) return
    onSubmit({ nutrients: { kcal: toKcal(value, unit), ...grams }, name, meal })
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(ev) => {
        ev.preventDefault()
        submit()
      }}
    >
      <Field label="Energy" error={errors.energy}>
        {({ inputId, describedBy, invalid }) => (
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <NumberInput
                id={inputId}
                aria-describedby={describedBy}
                invalid={invalid}
                value={energy}
                onChange={setEnergy}
                autoFocus={autoFocus}
                className="tnum text-[22px] font-semibold"
              />
            </div>
            <Segmented label="Energy unit" className="h-14" options={ENERGY_UNITS} value={unit} onChange={changeUnit} />
          </div>
        )}
      </Field>

      <Field label="Name (optional)">
        {({ inputId }) => (
          <TextInput id={inputId} value={name} onChange={setName} placeholder="e.g. Café muffin" autoComplete="off" enterKeyHint="done" />
        )}
      </Field>

      {showMacros ? (
        <div className="grid grid-cols-3 gap-2">
          {(['protein', 'carbs', 'fat'] as const).map((k) => (
            <Field key={k} label={k[0]!.toUpperCase() + k.slice(1)} error={errors[k]}>
              {({ inputId, describedBy, invalid }) => (
                <NumberInput
                  id={inputId}
                  aria-describedby={describedBy}
                  invalid={invalid}
                  suffix="g"
                  value={macros[k]}
                  onChange={(v) => setMacros((m) => ({ ...m, [k]: v }))}
                />
              )}
            </Field>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowMacros(true)}
          className="-mt-1 flex h-11 items-center gap-1.5 self-start rounded-full px-1 text-[15px] font-medium text-muted"
        >
          Add protein, carbs and fat <ChevronDown size={18} aria-hidden />
        </button>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 px-1 text-[14px] font-medium">Meal</legend>
        <div className="flex flex-wrap gap-1.5">
          {MEALS.map((m) => (
            <Chip key={m.id} active={meal === m.id} onClick={() => setMeal(m.id)}>
              {m.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2 pt-1">
        <PrimaryButton type="submit">{submitLabel(meal)}</PrimaryButton>
        {footer}
      </div>
    </form>
  )
}
