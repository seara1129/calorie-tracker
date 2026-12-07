import { useState } from 'react'
import { Accent, Sheet, SheetHeader } from './Sheet'
import { useToast } from './Toast'
import { Field, NumberInput, numberText, parseNumber } from './fields'
import { PrimaryButton } from './ui'
import { setSetting, useSetting, useTargets } from '../db/settings'
import { LOW_TARGET_KCAL } from '../lib/guardrails'
import { formatEnergy, fromKcal, toKcal, type EnergyUnit } from '../lib/nutrition'
import type { Targets } from '../lib/targets'

const TITLE_ID = 'targets-title'

type Key = 'energy' | 'protein' | 'carbs' | 'fat'

/** Daily targets, typed in directly. No calculator. */
export function TargetsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  // Read here, where the hooks stay mounted, so the form never starts from half-loaded values
  // (blank fields, or a kJ number labelled kcal).
  const { targets, isSet, loading } = useTargets()
  const unit = useSetting('energyUnit')
  const ready = !loading && unit !== undefined
  return (
    <Sheet open={open} onClose={onClose} labelledBy={TITLE_ID}>
      {open && ready && <TargetsForm initial={isSet ? targets : null} unit={unit ?? 'kcal'} onClose={onClose} />}
    </Sheet>
  )
}

function TargetsForm({ initial, unit, onClose }: { initial: Targets | null; unit: EnergyUnit; onClose: () => void }) {
  const toast = useToast()
  const [values, setValues] = useState<Record<Key, string>>({
    energy: initial ? numberText(fromKcal(initial.kcal, unit), 0) : '',
    protein: initial ? numberText(initial.protein, 0) : '',
    carbs: initial ? numberText(initial.carbs, 0) : '',
    fat: initial ? numberText(initial.fat, 0) : '',
  })
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})

  const grams = (k: 'protein' | 'carbs' | 'fat') => {
    const g = parseNumber(values[k])
    return g !== null && !Number.isNaN(g) && g >= 0 ? g : 0
  }
  const macroKcal = grams('protein') * 4 + grams('carbs') * 4 + grams('fat') * 9
  const typedEnergy = parseNumber(values.energy)
  const lowTarget = typedEnergy !== null && typedEnergy > 0 && toKcal(typedEnergy, unit) < LOW_TARGET_KCAL

  const submit = async () => {
    const e: Partial<Record<Key, string>> = {}
    const energy = parseNumber(values.energy)
    if (energy === null || Number.isNaN(energy) || energy <= 0) e.energy = `Enter your daily ${unit}, above 0`
    for (const k of ['protein', 'carbs', 'fat'] as const) {
      const g = parseNumber(values[k])
      if (g === null || Number.isNaN(g) || g < 0) e[k] = 'Grams, 0 or more'
    }
    setErrors(e)
    if (Object.keys(e).length || energy === null) return
    await setSetting('targets', {
      kcal: Math.round(toKcal(energy, unit)),
      protein: grams('protein'),
      carbs: grams('carbs'),
      fat: grams('fat'),
    })
    onClose()
    toast({ message: 'Targets saved' })
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5 px-5 pt-4 pb-4"
      onSubmit={(ev) => {
        ev.preventDefault()
        void submit()
      }}
    >
      <SheetHeader id={TITLE_ID} onClose={onClose} title={<>Daily <Accent>targets</Accent></>} />
      <p className="-mt-3 px-1 text-[15px] text-muted">Your own numbers. Change them any time; past days keep their totals.</p>

      <Field
        label={`Energy (${unit})`}
        error={errors.energy}
        hint={lowTarget ? `Under ${formatEnergy(LOW_TARGET_KCAL, unit)} is low for most adults. It’s best set with a doctor or dietitian.` : undefined}
      >
        {({ inputId, describedBy, invalid }) => (
          <NumberInput
            id={inputId}
            aria-describedby={describedBy}
            invalid={invalid}
            suffix={unit}
            value={values.energy}
            onChange={(v) => setValues((s) => ({ ...s, energy: v }))}
            className="tnum text-[22px] font-semibold"
          />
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
                value={values[k]}
                onChange={(v) => setValues((s) => ({ ...s, [k]: v }))}
              />
            )}
          </Field>
        ))}
      </div>
      {macroKcal > 0 && (
        <p className="-mt-2 px-1 text-[14px] text-muted">These macros add up to about {formatEnergy(macroKcal, unit)}.</p>
      )}

      <PrimaryButton type="submit">Save targets</PrimaryButton>
    </form>
  )
}
