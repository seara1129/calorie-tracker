import { useState, type ReactNode } from 'react'
import { Field, TextInput } from '../fields'
import { FoodAvatar } from '../FoodAvatar'
import { CheckRow } from '../ListRow'
import { Card, PrimaryButton } from '../ui'
import type { LoggedItem } from '../../db/db'
import { mealTotals } from '../../db/savedMeals'
import { formatAmount, formatEnergy, totalsOf, type EnergyUnit } from '../../lib/nutrition'

/** "Rolled oats & Flat white", "Rolled oats, Flat white +2". */
export function suggestMealName(items: LoggedItem[]) {
  const names = items.map((i) => i.name)
  if (names.length <= 2) return names.join(' & ')
  return `${names.slice(0, 2).join(', ')} +${names.length - 2}`
}

interface Props {
  items: LoggedItem[]
  initialName: string
  energyUnit: EnergyUnit
  submitLabel: string
  onSubmit: (name: string, items: LoggedItem[]) => void
  footer?: ReactNode
}

/** Name a group of items and pick which to keep (circular checks). Creates and edits saved meals. */
export function SaveMealForm({ items, initialName, energyUnit, submitLabel, onSubmit, footer }: Props) {
  const [name, setName] = useState(initialName)
  const [picked, setPicked] = useState<boolean[]>(() => items.map(() => true))
  const [errors, setErrors] = useState<{ name?: string; items?: string }>({})

  const chosen = items.filter((_, i) => picked[i])
  const total = mealTotals(chosen)

  const submit = () => {
    const e: typeof errors = {}
    if (!name.trim()) e.name = 'Give the meal a name'
    if (chosen.length === 0) e.items = 'Pick at least one item'
    setErrors(e)
    if (Object.keys(e).length === 0) onSubmit(name, chosen)
  }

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
            placeholder="e.g. Usual breakfast"
            autoComplete="off"
            enterKeyHint="done"
          />
        )}
      </Field>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 flex w-full justify-between px-1 text-[14px] font-medium">
          <span>Items</span>
          <span className="tnum font-normal text-muted">
            {chosen.length} of {items.length} · {formatEnergy(total.kcal, energyUnit)}
          </span>
        </legend>
        <Card className="divide-y divide-line overflow-hidden">
          {items.map((item, i) => (
            <CheckRow
              key={i}
              leading={<FoodAvatar name={item.name} quick={item.kind === 'quick'} size="sm" />}
              title={item.name}
              subtitle={item.kind === 'quick' ? 'Quick add' : formatAmount(item.ref, item.amount, item.amountUnit)}
              value={formatEnergy(totalsOf(item).kcal, energyUnit)}
              checked={!!picked[i]}
              onToggle={() => {
                setPicked((p) => p.map((v, j) => (j === i ? !v : v)))
                setErrors((er) => ({ ...er, items: undefined }))
              }}
            />
          ))}
        </Card>
        {errors.items && <p className="px-1 text-[13px] font-medium text-warn">{errors.items}</p>}
      </fieldset>

      <div className="flex flex-col gap-2 pt-1">
        <PrimaryButton type="submit">{submitLabel}</PrimaryButton>
        {footer}
      </div>
    </form>
  )
}
