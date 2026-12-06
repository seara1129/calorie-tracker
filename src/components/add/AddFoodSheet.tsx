import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PencilLine, Trash2 } from 'lucide-react'
import { Accent, Sheet, SheetHeader } from '../Sheet'
import { useToast } from '../Toast'
import { GhostButton, IconButton } from '../ui'
import { AmountForm, logLabel, type AmountValues } from './AmountForm'
import { FoodForm } from './FoodForm'
import { FoodSearch, type Filter } from './FoodSearch'
import { QuickForm } from './QuickForm'
import { RecipeEditor } from './RecipeEditor'
import { EditSavedMealPane, SavedMealPane } from './SavedMealPanes'
import type { Entry, Food, SavedMeal } from '../../db/db'
import { logFood, logItems, logQuick, undoLog } from '../../db/entries'
import { archiveFood, createFood, preferredAmount, refFromFood, restoreFood, updateFood, useFood } from '../../db/foods'
import { logSavedMeal, undoSavedMeal } from '../../db/savedMeals'
import { useEnergyUnit } from '../../db/settings'
import { formatDMY, relativeDayLabel, todayKey } from '../../lib/dates'
import { mealLabel, type MealId } from '../../lib/meals'
import { describeBasis, formatEnergy, type AmountUnit } from '../../lib/nutrition'

type Amount = { amount: number; unit: AmountUnit }

type View =
  | { name: 'search' }
  | { name: 'quick' }
  | { name: 'create'; initialName?: string }
  | { name: 'log'; foodId: string; amount?: Amount }
  | { name: 'edit'; foodId: string }
  | { name: 'recipe'; foodId?: string; initialName?: string }
  | { name: 'meal'; savedId: string }
  | { name: 'edit-meal'; savedId: string }

interface Props {
  open: boolean
  day: string
  initialMeal: MealId
  onClose: () => void
}

const TITLE_ID = 'add-food-title'

/**
 * The add-food screen. Logging a saved food or meal takes two taps from Today (+, then its +)
 * or three to pick an amount (+, item, Log).
 */
export function AddFoodSheet({ open, day, initialMeal, onClose }: Props) {
  const [view, setView] = useState<View>({ name: 'search' })
  const [meal, setMeal] = useState<MealId>(initialMeal)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('All')
  const energyUnit = useEnergyUnit()
  const toast = useToast()
  const contentRef = useRef<HTMLDivElement>(null)
  const firstView = useRef(true)

  // New view: scroll to top and move focus to its title so screen readers follow along.
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false
      return
    }
    contentRef.current?.closest('.sheet-panel')?.scrollTo({ top: 0 })
    document.getElementById(TITLE_ID)?.focus({ preventScroll: true })
  }, [view])

  const dayNote = day === todayKey() ? undefined : `Logging to ${relativeDayLabel(day)}, ${formatDMY(day)}`
  const toSearch = () => setView({ name: 'search' })
  const into = (m: MealId) => mealLabel(m).toLowerCase()

  const added = (label: string, m: MealId, undo: () => Promise<void>) =>
    toast({ message: `Added ${label} to ${into(m)}`, action: { label: 'Undo', onAction: () => void undo() } })

  const quickLogFood = async (food: Food) => {
    const { amount, unit } = preferredAmount(food)
    const entry = await logFood(food, day, meal, amount, unit)
    added(food.name, meal, () => undoLog(entry))
  }

  const logMeal = async (saved: SavedMeal, m: MealId, close: boolean) => {
    const entries = await logSavedMeal(saved, day, m)
    if (close) onClose()
    added(saved.name, m, () => undoSavedMeal(saved, entries))
  }

  return (
    <Sheet open={open} onClose={onClose} labelledBy={TITLE_ID} full>
      <div ref={contentRef} className="flex flex-col">
        {view.name === 'search' && (
          <FoodSearch
            titleId={TITLE_ID}
            query={query}
            onQuery={setQuery}
            filter={filter}
            onFilter={setFilter}
            meal={meal}
            onMeal={setMeal}
            energyUnit={energyUnit}
            dayNote={dayNote}
            onClose={onClose}
            onPickFood={(foodId, amount) => setView({ name: 'log', foodId, amount })}
            onQuickLogFood={(f) => void quickLogFood(f)}
            onRelog={async (item) => {
              const entries: Entry[] = await logItems([item], day, meal)
              added(item.name, meal, () => undoLog(entries))
            }}
            onPickMeal={(m) => setView({ name: 'meal', savedId: m.id })}
            onQuickLogMeal={(m) => void logMeal(m, meal, false)}
            onQuickAdd={() => setView({ name: 'quick' })}
            onCreateFood={(name) => setView({ name: 'create', initialName: name })}
            onCreateRecipe={(name) => setView({ name: 'recipe', initialName: name })}
          />
        )}

        {view.name === 'quick' && (
          <Pane>
            <SheetHeader id={TITLE_ID} onBack={toSearch} onClose={onClose} title={<>Quick <Accent>add</Accent></>} />
            {dayNote && <DayNote text={dayNote} />}
            <QuickForm
              autoFocus
              energyUnit={energyUnit}
              initial={{ meal }}
              submitLabel={logLabel}
              onSubmit={async ({ nutrients, name, meal: m }) => {
                const entry = await logQuick(day, m, nutrients, name)
                onClose()
                added(entry.name, m, () => undoLog(entry))
              }}
            />
          </Pane>
        )}

        {view.name === 'create' && (
          <Pane>
            <SheetHeader id={TITLE_ID} onBack={toSearch} onClose={onClose} title={<>New <Accent>food</Accent></>} />
            <FoodForm
              energyUnit={energyUnit}
              initialName={view.initialName}
              submitLabel="Save food"
              onSubmit={async (input) => {
                const food = await createFood(input)
                toast({ message: `Saved ${food.name} to My Foods` })
                setView({ name: 'log', foodId: food.id })
              }}
            />
          </Pane>
        )}

        {view.name === 'log' && (
          <LogPane
            foodId={view.foodId}
            amount={view.amount}
            meal={meal}
            dayNote={dayNote}
            onBack={toSearch}
            onClose={onClose}
            onEdit={(food) => setView(food.source === 'recipe' ? { name: 'recipe', foodId: food.id } : { name: 'edit', foodId: food.id })}
            onLog={async (food, values) => {
              const entry = await logFood(food, day, values.meal, values.amount, values.unit)
              onClose()
              added(food.name, values.meal, () => undoLog(entry))
            }}
          />
        )}

        {view.name === 'edit' && (
          <EditPane
            foodId={view.foodId}
            onBack={() => setView({ name: 'log', foodId: view.foodId })}
            onClose={onClose}
            onRemoved={(food) => {
              toSearch()
              toast({
                message: `Removed ${food.name} from My Foods`,
                action: { label: 'Undo', onAction: () => void restoreFood(food.id) },
              })
            }}
          />
        )}

        {view.name === 'recipe' && (
          <RecipePane
            foodId={view.foodId}
            initialName={view.initialName}
            onBack={view.foodId ? () => setView({ name: 'log', foodId: view.foodId! }) : toSearch}
            onClose={onClose}
            onSaved={(foodId) => setView({ name: 'log', foodId })}
            onRemoved={toSearch}
          />
        )}

        {view.name === 'meal' && (
          <Pane>
            <SavedMealPane
              titleId={TITLE_ID}
              savedId={view.savedId}
              meal={meal}
              energyUnit={energyUnit}
              dayNote={dayNote}
              onBack={toSearch}
              onClose={onClose}
              onEdit={() => setView({ name: 'edit-meal', savedId: view.savedId })}
              onLog={(saved, m) => void logMeal(saved, m, true)}
            />
          </Pane>
        )}

        {view.name === 'edit-meal' && (
          <Pane>
            <EditSavedMealPane
              titleId={TITLE_ID}
              savedId={view.savedId}
              energyUnit={energyUnit}
              onBack={() => setView({ name: 'meal', savedId: view.savedId })}
              onClose={onClose}
              onRemoved={toSearch}
            />
          </Pane>
        )}
      </div>
    </Sheet>
  )
}

function Pane({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-5 px-5 pt-4 pb-4">{children}</div>
}

function DayNote({ text }: { text: string }) {
  return <p className="-mt-3 px-1 text-[14px] text-muted">{text}</p>
}

interface LogPaneProps {
  foodId: string
  amount?: Amount
  meal: MealId
  dayNote?: string
  onBack: () => void
  onClose: () => void
  onEdit: (food: Food) => void
  onLog: (food: Food, values: AmountValues) => void
}

function LogPane({ foodId, amount, meal, dayNote, onBack, onClose, onEdit, onLog }: LogPaneProps) {
  const food = useFood(foodId)
  const energyUnit = useEnergyUnit()
  if (!food) return null
  const ref = refFromFood(food)

  return (
    <Pane>
      <SheetHeader
        id={TITLE_ID}
        onBack={onBack}
        onClose={onClose}
        title={food.name}
        aside={
          <IconButton label={`Edit ${food.name}`} onClick={() => onEdit(food)}>
            <PencilLine size={19} strokeWidth={1.8} aria-hidden />
          </IconButton>
        }
      />
      <p className="-mt-3 px-1 text-[14px] text-muted">
        {food.source === 'recipe' ? 'Recipe · ' : ''}
        {formatEnergy(food.kcal, energyUnit)} {describeBasis(ref)}
        {dayNote ? ` · ${dayNote}` : ''}
      </p>
      <AmountForm
        key={food.updatedAt}
        foodRef={ref}
        energyUnit={energyUnit}
        initial={{ ...(amount ?? preferredAmount(food)), meal }}
        submitLabel={logLabel}
        onSubmit={(values) => onLog(food, values)}
      />
    </Pane>
  )
}

interface EditPaneProps {
  foodId: string
  onBack: () => void
  onClose: () => void
  onRemoved: (food: Food) => void
}

function EditPane({ foodId, onBack, onClose, onRemoved }: EditPaneProps) {
  const food = useFood(foodId)
  const energyUnit = useEnergyUnit()
  const toast = useToast()
  if (!food) return null

  return (
    <Pane>
      <SheetHeader id={TITLE_ID} onBack={onBack} onClose={onClose} title={<>Edit <Accent>food</Accent></>} />
      <FoodForm
        energyUnit={energyUnit}
        food={food}
        submitLabel="Save changes"
        onSubmit={async (input) => {
          await updateFood(food.id, input)
          toast({ message: 'Food updated. Past entries keep their original values.' })
          onBack()
        }}
        footer={
          <GhostButton
            onClick={async () => {
              await archiveFood(food.id)
              onRemoved(food)
            }}
          >
            <Trash2 size={18} aria-hidden /> Remove from My Foods
          </GhostButton>
        }
      />
    </Pane>
  )
}

interface RecipePaneProps {
  foodId?: string
  initialName?: string
  onBack: () => void
  onClose: () => void
  onSaved: (foodId: string) => void
  onRemoved: () => void
}

/** Create a recipe, or edit one once it has loaded. */
function RecipePane({ foodId, initialName, onBack, onClose, onSaved, onRemoved }: RecipePaneProps) {
  const recipe = useFood(foodId)
  const energyUnit = useEnergyUnit()
  if (foodId && !recipe) return null

  return (
    <Pane>
      <RecipeEditor
        titleId={TITLE_ID}
        recipe={recipe ?? undefined}
        initialName={initialName}
        energyUnit={energyUnit}
        onBack={onBack}
        onClose={onClose}
        onSaved={onSaved}
        onRemoved={onRemoved}
      />
    </Pane>
  )
}
