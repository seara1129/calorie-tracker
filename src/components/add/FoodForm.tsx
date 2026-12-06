import { useState, type ReactNode } from 'react'
import { Field, NumberInput, Segmented, TextInput, numberText, parseNumber } from '../fields'
import { PrimaryButton } from '../ui'
import type { Food } from '../../db/db'
import type { FoodInput } from '../../db/foods'
import { fromKcal, toKcal, type Basis, type EnergyUnit, type MeasureUnit } from '../../lib/nutrition'

interface Props {
  energyUnit: EnergyUnit
  food?: Food
  /** Pre-filled values to review, e.g. from Open Food Facts. */
  draft?: Partial<FoodInput>
  initialName?: string
  submitLabel: string
  onSubmit: (input: FoodInput) => void
  footer?: ReactNode
}

type Key = 'name' | 'servingSize' | 'energy' | 'protein' | 'carbs' | 'fat'

// Pure fat is ~900 kcal per 100 g, so anything well above that is almost certainly kJ typed as kcal.
const MAX_KCAL_PER_100 = 950

/** Create or edit a My Foods item. Values can be typed per 100 g/ml or per serving, in kcal or kJ. */
export function FoodForm({ energyUnit, food, draft, initialName, submitLabel, onSubmit, footer }: Props) {
  const src: Partial<FoodInput> | undefined = food ?? draft
  const [name, setName] = useState(src?.name ?? initialName ?? '')
  const [basis, setBasis] = useState<Basis>(src?.basis ?? 'per100')
  const [unit, setUnit] = useState<MeasureUnit>(src?.unit ?? 'g')
  const [servingSize, setServingSize] = useState(numberText(src?.servingSize))
  const [servingName, setServingName] = useState(src?.servingName ?? '')
  const [eUnit, setEUnit] = useState<EnergyUnit>(energyUnit)
  const [energy, setEnergy] = useState(src?.kcal !== undefined ? numberText(fromKcal(src.kcal, energyUnit), 0) : '')
  const [macros, setMacros] = useState({
    protein: numberText(src?.protein, 1),
    carbs: numberText(src?.carbs, 1),
    fat: numberText(src?.fat, 1),
  })
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})

  // The toggle says which unit the typed number is in (e.g. copying a kJ label), so it never converts the number.
  const changeEnergyUnit = (next: EnergyUnit) => {
    setEUnit(next)
    setErrors((e) => ({ ...e, energy: undefined }))
  }

  const submit = () => {
    const e: Partial<Record<Key, string>> = {}
    if (!name.trim()) e.name = 'Give the food a name'

    const size = parseNumber(servingSize)
    if (size !== null && (Number.isNaN(size) || size <= 0)) e.servingSize = `Enter the serving size in ${unit}, above 0`

    const value = parseNumber(energy)
    let kcal = 0
    if (value === null) e.energy = `Enter the energy in ${eUnit}`
    else if (Number.isNaN(value) || value < 0) e.energy = 'Enter a number, 0 or more'
    else {
      kcal = toKcal(value, eUnit)
      if (basis === 'per100' && kcal > MAX_KCAL_PER_100)
        e.energy = eUnit === 'kcal' ? 'That’s more than pure fat per 100 g. Is it kJ?' : 'That’s more than pure fat per 100 g. Check the number.'
    }

    const grams = { protein: 0, carbs: 0, fat: 0 }
    for (const k of ['protein', 'carbs', 'fat'] as const) {
      const g = parseNumber(macros[k])
      if (g !== null && (Number.isNaN(g) || g < 0)) e[k] = 'Grams, 0 or more'
      else if (basis === 'per100' && g !== null && g > 100) e[k] = 'Max 100 g per 100'
      else grams[k] = g ?? 0
    }

    setErrors(e)
    if (Object.keys(e).length) return
    onSubmit({
      name,
      basis,
      unit,
      servingSize: size ?? undefined,
      servingName: servingName.trim() || undefined,
      kcal,
      ...grams,
    })
  }

  const per = basis === 'per100' ? `per 100 ${unit}` : 'per serving'

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(ev) => {
        ev.preventDefault()
        submit()
      }}
    >
      <Field label="Name" error={errors.name}>
        {({ inputId, describedBy, invalid }) => (
          <TextInput
            id={inputId}
            aria-describedby={describedBy}
            invalid={invalid}
            value={name}
            onChange={setName}
            placeholder="e.g. Rolled oats"
            autoComplete="off"
            autoCapitalize="sentences"
            enterKeyHint="next"
          />
        )}
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 px-1 text-[14px] font-medium">Label values are</legend>
        <div className="flex gap-2">
          <Segmented
            label="Values are per"
            className="flex-1"
            options={[
              { value: 'per100', label: `Per 100 ${unit}` },
              { value: 'serving', label: 'Per serving' },
            ]}
            value={basis}
            onChange={setBasis}
          />
          <Segmented
            label="Measured in"
            options={[
              { value: 'g', label: 'g' },
              { value: 'ml', label: 'ml' },
            ]}
            value={unit}
            onChange={setUnit}
          />
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-2">
        <Field
          label={basis === 'serving' ? 'Serving size' : 'Serving size (optional)'}
          error={errors.servingSize}
          hint={basis === 'per100' ? 'Lets you log by serving' : undefined}
        >
          {({ inputId, describedBy, invalid }) => (
            <NumberInput id={inputId} aria-describedby={describedBy} invalid={invalid} suffix={unit} value={servingSize} onChange={setServingSize} />
          )}
        </Field>
        <Field label="Serving name (optional)">
          {({ inputId }) => (
            <TextInput id={inputId} value={servingName} onChange={setServingName} placeholder="slice, cup" autoComplete="off" />
          )}
        </Field>
      </div>

      <Field label={`Energy ${per}`} error={errors.energy} hint="Australian labels list kJ. Switch to kJ to type it straight in.">
        {({ inputId, describedBy, invalid }) => (
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <NumberInput id={inputId} aria-describedby={describedBy} invalid={invalid} value={energy} onChange={setEnergy} />
            </div>
            <Segmented
              label="Energy unit"
              className="h-14"
              options={[
                { value: 'kcal', label: 'kcal' },
                { value: 'kJ', label: 'kJ' },
              ]}
              value={eUnit}
              onChange={changeEnergyUnit}
            />
          </div>
        )}
      </Field>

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

      <div className="flex flex-col gap-2 pt-1">
        <PrimaryButton type="submit">{submitLabel}</PrimaryButton>
        {footer}
      </div>
    </form>
  )
}
