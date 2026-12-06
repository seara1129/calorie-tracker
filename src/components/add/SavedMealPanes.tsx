import { useState } from 'react'
import { PencilLine, Trash2 } from 'lucide-react'
import { logLabel } from './AmountForm'
import { FoodAvatar } from '../FoodAvatar'
import { ListRow } from '../ListRow'
import { MealPicker } from '../MealPicker'
import { NutritionSummary } from '../NutritionSummary'
import { Accent, SheetHeader } from '../Sheet'
import { useToast } from '../Toast'
import { SaveMealForm } from '../meals/SaveMealForm'
import { Card, GhostButton, IconButton, PrimaryButton } from '../ui'
import type { SavedMeal } from '../../db/db'
import { archiveSavedMeal, mealTotals, restoreSavedMeal, updateSavedMeal, useSavedMeal } from '../../db/savedMeals'
import type { MealId } from '../../lib/meals'
import { formatAmount, formatEnergy, totalsOf, type EnergyUnit } from '../../lib/nutrition'

interface ViewProps {
  titleId: string
  savedId: string
  meal: MealId
  energyUnit: EnergyUnit
  dayNote?: string
  onBack: () => void
  onClose: () => void
  onEdit: () => void
  onLog: (saved: SavedMeal, meal: MealId) => void
}

/** A saved meal's items and totals, logged together into one meal. */
export function SavedMealPane({ titleId, savedId, meal: initialMeal, energyUnit, dayNote, onBack, onClose, onEdit, onLog }: ViewProps) {
  const saved = useSavedMeal(savedId)
  const [meal, setMeal] = useState<MealId>(initialMeal)
  if (!saved) return null
  const totals = mealTotals(saved.items)

  return (
    <>
      <SheetHeader
        id={titleId}
        onBack={onBack}
        onClose={onClose}
        title={saved.name}
        aside={
          <IconButton label={`Edit ${saved.name}`} onClick={onEdit}>
            <PencilLine size={19} strokeWidth={1.8} aria-hidden />
          </IconButton>
        }
      />
      <p className="-mt-3 px-1 text-[14px] text-muted">
        Saved meal · {saved.items.length} {saved.items.length === 1 ? 'item' : 'items'}
        {dayNote ? ` · ${dayNote}` : ''}
      </p>
      <NutritionSummary totals={totals} energyUnit={energyUnit} />
      <Card className="divide-y divide-line">
        {saved.items.map((item, i) => (
          <ListRow
            key={i}
            compact
            leadingBare
            leading={<FoodAvatar name={item.name} quick={item.kind === 'quick'} size="sm" />}
            title={item.name}
            subtitle={item.kind === 'quick' ? 'Quick add' : formatAmount(item.ref, item.amount, item.amountUnit)}
            value={formatEnergy(totalsOf(item).kcal, energyUnit)}
          />
        ))}
      </Card>
      <MealPicker value={meal} onChange={setMeal} />
      <PrimaryButton onClick={() => onLog(saved, meal)}>{logLabel(meal)}</PrimaryButton>
    </>
  )
}

interface EditProps {
  titleId: string
  savedId: string
  energyUnit: EnergyUnit
  onBack: () => void
  onClose: () => void
  onRemoved: () => void
}

/** Rename a saved meal or drop items from it (uncheck), or delete it. */
export function EditSavedMealPane({ titleId, savedId, energyUnit, onBack, onClose, onRemoved }: EditProps) {
  const saved = useSavedMeal(savedId)
  const toast = useToast()
  if (!saved) return null

  return (
    <>
      <SheetHeader id={titleId} onBack={onBack} onClose={onClose} title={<>Edit <Accent>meal</Accent></>} />
      <SaveMealForm
        key={saved.updatedAt}
        items={saved.items}
        initialName={saved.name}
        energyUnit={energyUnit}
        submitLabel="Save changes"
        onSubmit={async (name, items) => {
          await updateSavedMeal(saved.id, name, items)
          toast({ message: 'Saved meal updated' })
          onBack()
        }}
        footer={
          <GhostButton
            onClick={async () => {
              await archiveSavedMeal(saved.id)
              toast({ message: `Deleted “${saved.name}”`, action: { label: 'Undo', onAction: () => void restoreSavedMeal(saved.id) } })
              onRemoved()
            }}
          >
            <Trash2 size={18} aria-hidden /> Delete saved meal
          </GhostButton>
        }
      />
    </>
  )
}
