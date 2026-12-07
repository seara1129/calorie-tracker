import { useId, useState, type ReactNode } from 'react'
import { Field, NumberInput, Segmented, numberText, parseNumber } from '../fields'
import { MealPicker } from '../MealPicker'
import { NutritionSummary } from '../NutritionSummary'
import { Chip, PrimaryButton } from '../ui'
import { cx } from '../../lib/format'
import { mealLabel, type MealId } from '../../lib/meals'
import {
  convertAmount,
  currentServing,
  factorFor,
  formatSize,
  pluralise,
  round,
  sameMeasure,
  scale,
  servingChoices,
  unitsFor,
  withServing,
  type AmountUnit,
  type EnergyUnit,
  type FoodRef,
  type Measure,
} from '../../lib/nutrition'

export interface AmountValues {
  amount: number
  unit: AmountUnit
  meal: MealId
  /** The size picked, for foods with database measures (unit is then 'serving'). */
  serving?: Measure | null
}

interface Props {
  foodRef: FoodRef
  energyUnit: EnergyUnit
  initial: AmountValues
  submitLabel: (meal: MealId) => string
  onSubmit: (values: AmountValues) => void
  /** Extra actions under the primary button (e.g. Delete). */
  footer?: ReactNode
  /** Hide the meal picker (recipe ingredients). */
  showMeal?: boolean
}

const MEASURE_PRESETS = [50, 100, 150, 200]
const SERVING_PRESETS = [0.5, 1, 1.5, 2]
/** Small things (a strawberry, a biscuit) are eaten several at a time. */
const SMALL_PRESETS = [1, 3, 5, 10]
const SMALL_SIZE = 30

const presetText = (p: number) => (p === 0.5 ? '½' : p === 1.5 ? '1½' : String(p))
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function unitLabel(ref: FoodRef, unit: AmountUnit) {
  if (unit !== 'serving') return unit
  return ref.servingName?.trim() || 'serving'
}

/**
 * Amount, unit and meal picker with a live nutrition preview. Used to log and to edit entries.
 * Foods with database measures pick a size ("Medium apple · 166 g") and a count, or grams.
 */
export function AmountForm({ foodRef, energyUnit, initial, submitLabel, onSubmit, footer, showMeal = true }: Props) {
  const choices = foodRef.measures?.length ? servingChoices(foodRef) : null
  const [serving, setServing] = useState<Measure | null>(() => {
    if (!choices || initial.unit !== 'serving') return null
    const current = initial.serving ?? currentServing(foodRef)
    return choices.find((m) => sameMeasure(m, current)) ?? choices[0] ?? null
  })
  const [unit, setUnit] = useState<AmountUnit>(initial.unit)
  const [text, setText] = useState(numberText(initial.amount))
  const [meal, setMeal] = useState<MealId>(initial.meal)
  const [error, setError] = useState<string>()

  const ref = serving ? withServing(foodRef, serving) : foodRef
  const units = unitsFor(ref)
  const amount = parseNumber(text)
  const valid = amount !== null && !Number.isNaN(amount)
  const factor = valid ? factorFor(ref, amount, unit) : null
  const totals = factor !== null ? scale(ref.per, factor) : null

  const changeUnit = (next: AmountUnit) => {
    if (next === unit) return
    if (valid) setText(numberText(convertAmount(ref, amount, unit, next)))
    setUnit(next)
  }

  /** Pick a size (or null for grams). Between sizes the count stays; to or from grams it converts. */
  const pickSize = (next: Measure | null) => {
    if (sameMeasure(next, serving) || (!next && !serving)) return
    if (next && !serving) setText(valid && amount > 0 ? numberText(Math.max(round(amount / next.size, 1), 0.1)) : '1')
    if (!next && serving) setText(valid ? numberText(round(amount * serving.size)) : '100')
    setServing(next)
    setUnit(next ? 'serving' : foodRef.unit)
    setError(undefined)
  }

  const submit = () => {
    if (!valid || amount <= 0) {
      setError('Enter an amount above 0')
      return
    }
    onSubmit({ amount, unit, meal, serving: unit === 'serving' ? serving : null })
  }

  const presets =
    unit !== 'serving' ? MEASURE_PRESETS : serving && serving.size < SMALL_SIZE ? SMALL_PRESETS : SERVING_PRESETS
  const total = serving && valid && amount > 0 ? formatSize(amount * serving.size, foodRef.unit) : null

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <NutritionSummary totals={totals} energyUnit={energyUnit} />

      {choices && <SizePicker choices={choices} unit={foodRef.unit} value={serving} onChange={pickSize} />}

      <Field
        label={serving ? 'How many' : 'Amount'}
        error={error}
        hint={serving && total ? `${countFmt.format(amount!)} ${amount === 1 ? serving.name : pluralise(serving.name)}` : undefined}
      >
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
            {choices ? (
              <span className="tnum grid h-14 shrink-0 place-items-center px-2 text-[15px] text-muted">
                {serving ? (total ? `= ${total}` : '') : foodRef.unit}
              </span>
            ) : units.length > 1 ? (
              <Segmented
                label="Unit"
                className="h-14"
                options={units.map((u) => ({ value: u, label: unitLabel(ref, u) }))}
                value={unit}
                onChange={changeUnit}
              />
            ) : (
              <span className="grid h-14 place-items-center px-2 text-[15px] text-muted">{unitLabel(ref, unit)}</span>
            )}
          </div>
        )}
      </Field>

      <div role="group" aria-label="Quick amounts" className="-mt-3 flex flex-wrap gap-2">
        {presets.map((p) => (
          <Chip
            key={p}
            active={amount === p}
            onClick={() => {
              setText(numberText(p))
              setError(undefined)
            }}
          >
            {unit === 'serving' ? presetText(p) : `${p} ${unit}`}
          </Chip>
        ))}
      </div>

      {showMeal && <MealPicker value={meal} onChange={setMeal} />}

      <div className="flex flex-col gap-2 pt-1">
        <PrimaryButton type="submit">{submitLabel(meal)}</PrimaryButton>
        {footer}
      </div>
    </form>
  )
}

const countFmt = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 2 })

interface SizePickerProps {
  choices: Measure[]
  unit: FoodRef['unit']
  value: Measure | null
  onChange: (value: Measure | null) => void
}

/** Sizes as chips ("Medium apple · 166 g"), then plain grams or mL. */
function SizePicker({ choices, unit, value, onChange }: SizePickerProps) {
  const labelId = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <p id={labelId} className="px-1 text-[14px] font-medium">
        Size
      </p>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {choices.map((m) => (
          <SizeChip key={`${m.name}:${m.size}`} active={sameMeasure(m, value)} onClick={() => onChange(m)}>
            {capitalise(m.name)}
            <span className={cx('tnum', sameMeasure(m, value) ? 'text-cream/75' : 'text-muted')}> · {formatSize(m.size, unit)}</span>
          </SizeChip>
        ))}
        <SizeChip active={!value} onClick={() => onChange(null)}>
          {unit === 'ml' ? 'Millilitres' : 'Grams'}
        </SizeChip>
      </div>
    </div>
  )
}

function SizeChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cx(
        'min-h-11 rounded-[22px] px-3.5 py-2 text-left text-[15px] leading-snug font-medium transition-colors duration-150',
        active ? 'on-dark bg-ink text-cream' : 'border border-line bg-card text-ink',
      )}
    >
      {children}
    </button>
  )
}

export const logLabel = (meal: MealId) => `Log to ${mealLabel(meal).toLowerCase()}`
