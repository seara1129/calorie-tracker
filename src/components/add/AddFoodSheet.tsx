import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PencilLine, Trash2 } from 'lucide-react'
import { Accent, Sheet, SheetHeader } from '../Sheet'
import { useToast } from '../Toast'
import { GhostButton, IconButton } from '../ui'
import { AmountForm, logLabel, type AmountValues } from './AmountForm'
import { FoodForm } from './FoodForm'
import { FoodSearch, type Filter } from './FoodSearch'
import { QuickForm } from './QuickForm'
import type { Food } from '../../db/db'
import { logFood, logQuick, undoLog } from '../../db/entries'
import { archiveFood, createFood, refFromFood, restoreFood, updateFood, useFood } from '../../db/foods'
import { useEnergyUnit } from '../../db/settings'
import { formatDMY, relativeDayLabel, todayKey } from '../../lib/dates'
import { mealLabel, type MealId } from '../../lib/meals'
import { defaultAmount, describeBasis, formatEnergy } from '../../lib/nutrition'

type View =
  | { name: 'search' }
  | { name: 'quick' }
  | { name: 'create'; initialName?: string }
  | { name: 'log'; foodId: string }
  | { name: 'edit'; foodId: string }

interface Props {
  open: boolean
  day: string
  initialMeal: MealId
  onClose: () => void
}

const TITLE_ID = 'add-food-title'

/**
 * The add-food screen. Logging a saved food takes two taps from Today (+, then the food's +)
 * or three to pick an amount (+, food, Log).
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

  const logged = (name: string, entry: Parameters<typeof undoLog>[0], m: MealId) =>
    toast({
      message: `Added ${name} to ${mealLabel(m).toLowerCase()}`,
      action: { label: 'Undo', onAction: () => void undoLog(entry) },
    })

  const quickLog = async (food: Food) => {
    const { amount, unit } = defaultAmount(refFromFood(food))
    const entry = await logFood(food, day, meal, amount, unit)
    logged(food.name, entry, meal)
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
            onPick={(f) => setView({ name: 'log', foodId: f.id })}
            onQuickLog={(f) => void quickLog(f)}
            onQuickAdd={() => setView({ name: 'quick' })}
            onCreate={(name) => setView({ name: 'create', initialName: name })}
            onClose={onClose}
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
                logged(entry.name, entry, m)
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
            meal={meal}
            dayNote={dayNote}
            onBack={toSearch}
            onClose={onClose}
            onEdit={() => setView({ name: 'edit', foodId: view.foodId })}
            onLog={async (food, values) => {
              const entry = await logFood(food, day, values.meal, values.amount, values.unit)
              onClose()
              logged(food.name, entry, values.meal)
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
  meal: MealId
  dayNote?: string
  onBack: () => void
  onClose: () => void
  onEdit: () => void
  onLog: (food: Food, values: AmountValues) => void
}

function LogPane({ foodId, meal, dayNote, onBack, onClose, onEdit, onLog }: LogPaneProps) {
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
          <IconButton label={`Edit ${food.name}`} onClick={onEdit}>
            <PencilLine size={19} strokeWidth={1.8} aria-hidden />
          </IconButton>
        }
      />
      <p className="-mt-3 px-1 text-[14px] text-muted">
        {formatEnergy(food.kcal, energyUnit)} {describeBasis(ref)}
        {dayNote ? ` · ${dayNote}` : ''}
      </p>
      <AmountForm
        key={food.updatedAt}
        foodRef={ref}
        energyUnit={energyUnit}
        initial={{ ...defaultAmount(ref), meal }}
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
