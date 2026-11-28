import { useState, type ReactNode } from 'react'
import { Field, NumberInput, Segmented, numberText, parseNumber } from '../fields'
import { Chip, PrimaryButton } from '../ui'
import { MEALS, mealLabel, type MealId } from '../../lib/meals'
import {
  convertAmount,
  energyNumber,
  factorFor,
  formatGrams,
  scale,
  unitsFor,
  type AmountUnit,
  type EnergyUnit,
  type FoodRef,
} from '../../lib/nutrition'
import { cx } from '../../lib/format'

export interface AmountValues {
  amount: number
  unit: AmountUnit
  meal: MealId
}

interface Props {
  foodRef: FoodRef
  energyUnit: EnergyUnit
  initial: AmountValues
  submitLabel: (meal: MealId) => string
  onSubmit: (values: AmountValues) => void
  /** Extra actions under the primary button (e.g. Delete). */
  footer?: ReactNode
}

const PRESETS: Record<'serving' | 'measure', number[]> = {
  serving: [0.5, 1, 1.5, 2],
  measure: [50, 100, 150, 200],
}

function unitLabel(ref: FoodRef, unit: AmountUnit) {
  if (unit !== 'serving') return unit
  return ref.servingName?.trim() || 'serving'
}

/** Amount, unit and meal picker with a live nutrition preview. Used to log and to edit entries. */
export function AmountForm({ foodRef, energyUnit, initial, submitLabel, onSubmit, footer }: Props) {
  const [unit, setUnit] = useState<AmountUnit>(initial.unit)
  const [text, setText] = useState(numberText(initial.amount))
  const [meal, setMeal] = useState<MealId>(initial.meal)
  const [error, setError] = useState<string>()

  const units = unitsFor(foodRef)
  const amount = parseNumber(text)
  const factor = amount !== null && !Number.isNaN(amount) ? factorFor(foodRef, amount, unit) : null
  const totals = factor !== null ? scale(foodRef.per, factor) : null

  const changeUnit = (next: AmountUnit) => {
    if (next === unit) return
    if (amount !== null && !Number.isNaN(amount)) setText(numberText(convertAmount(foodRef, amount, unit, next)))
    setUnit(next)
  }

  const submit = () => {
    if (amount === null || Number.isNaN(amount) || amount <= 0) {
      setError('Enter an amount above 0')
      return
    }
    onSubmit({ amount, unit, meal })
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="flex flex-col items-center gap-3 rounded-card bg-card px-4 pt-5 pb-4 shadow-soft">
        <p className="flex items-baseline gap-1.5" aria-live="polite">
          <span className="tnum text-[48px] leading-none font-bold tracking-[-0.04em]">
            {totals ? energyNumber(totals.kcal, energyUnit) : '–'}
          </span>
          <span className="text-[15px] text-muted">{energyUnit}</span>
        </p>
        <div className="grid w-full grid-cols-3 gap-2">
          {(
            [
              ['Protein', totals?.protein, 'bg-mist'],
              ['Carbs', totals?.carbs, 'bg-sage'],
              ['Fat', totals?.fat, 'bg-peach'],
            ] as const
          ).map(([label, grams, tone]) => (
            <p key={label} className={cx('flex flex-col rounded-2xl px-3 py-2.5', tone)}>
              <span className="text-[13px] text-muted">{label}</span>
              <span className="tnum text-[17px] font-semibold">{grams === undefined ? '–' : formatGrams(grams)}</span>
            </p>
          ))}
        </div>
      </div>

      <Field label="Amount" error={error}>
        {({ inputId, describedBy, invalid }) => (
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <NumberInput
                id={inputId}
                aria-describedby={describedBy}
                invalid={invalid}
                value={text}
                onChange={(v) => {
                  setText(v)
                  setError(undefined)
                }}
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
            {units.length > 1 ? (
              <Segmented
                label="Unit"
                className="h-14"
                options={units.map((u) => ({ value: u, label: unitLabel(foodRef, u) }))}
                value={unit}
                onChange={changeUnit}
              />
            ) : (
              <span className="grid h-14 place-items-center px-2 text-[15px] text-muted">{unitLabel(foodRef, unit)}</span>
            )}
          </div>
        )}
      </Field>

      <div role="group" aria-label="Quick amounts" className="-mt-3 flex flex-wrap gap-2">
        {PRESETS[unit === 'serving' ? 'serving' : 'measure'].map((p) => (
          <Chip
            key={p}
            active={amount === p}
            onClick={() => {
              setText(numberText(p))
              setError(undefined)
            }}
          >
            {unit === 'serving' ? (p === 0.5 ? '½' : p === 1.5 ? '1½' : String(p)) : `${p} ${unit}`}
          </Chip>
        ))}
      </div>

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

export const logLabel = (meal: MealId) => `Log to ${mealLabel(meal).toLowerCase()}`
