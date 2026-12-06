import { Chip } from './ui'
import { MEALS, type MealId } from '../lib/meals'

/** Breakfast / Lunch / Dinner / Snacks chips. */
export function MealPicker({ value, onChange }: { value: MealId; onChange: (m: MealId) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 px-1 text-[14px] font-medium">Meal</legend>
      <div className="flex flex-wrap gap-1.5">
        {MEALS.map((m) => (
          <Chip key={m.id} active={value === m.id} onClick={() => onChange(m.id)}>
            {m.label}
          </Chip>
        ))}
      </div>
    </fieldset>
  )
}
