import { Accent, Sheet, SheetHeader } from '../Sheet'
import { useToast } from '../Toast'
import { SaveMealForm, suggestMealName } from './SaveMealForm'
import type { LoggedItem } from '../../db/db'
import { archiveSavedMeal, createSavedMeal } from '../../db/savedMeals'
import { useEnergyUnit } from '../../db/settings'

const TITLE_ID = 'save-meal-title'

/** Save some of a meal's logged items as a reusable saved meal. */
export function SaveMealSheet({ items, onClose }: { items: LoggedItem[] | null; onClose: () => void }) {
  const energyUnit = useEnergyUnit()
  const toast = useToast()

  return (
    <Sheet open={!!items} onClose={onClose} labelledBy={TITLE_ID}>
      {items && (
        <div className="flex flex-col gap-5 px-5 pt-4 pb-4">
          <SheetHeader id={TITLE_ID} onClose={onClose} title={<>Save as a <Accent>meal</Accent></>} />
          <p className="-mt-3 px-1 text-[15px] text-muted">Log the whole group again in one tap from Add food.</p>
          <SaveMealForm
            items={items}
            initialName={suggestMealName(items)}
            energyUnit={energyUnit}
            submitLabel="Save meal"
            onSubmit={async (name, chosen) => {
              const saved = await createSavedMeal(name, chosen)
              onClose()
              toast({
                message: `Saved “${saved.name}”`,
                action: { label: 'Undo', onAction: () => void archiveSavedMeal(saved.id) },
              })
            }}
          />
        </div>
      )}
    </Sheet>
  )
}
