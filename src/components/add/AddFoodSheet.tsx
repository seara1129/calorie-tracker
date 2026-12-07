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
import { BarcodeScanner } from './BarcodeScanner'
import type { Entry, Food, SavedMeal } from '../../db/db'
import { logFood, logItems, logQuick, undoLog } from '../../db/entries'
import {
  archiveFood,
  createFood,
  ensureFood,
  findSaved,
  preferredAmount,
  refFromFood,
  restoreFood,
  updateFood,
  useFood,
  type FoodInput,
} from '../../db/foods'
import { AFCD_CREDIT, addMissingMeasures, afcdToFoodInput, type AfcdFood } from '../../lib/afcd'
import { OFF_CREDIT, lookupBarcode } from '../../lib/openFoodFacts'
import { logSavedMeal, undoSavedMeal } from '../../db/savedMeals'
import { useEnergyUnit } from '../../db/settings'
import { formatDMY, relativeDayLabel, todayKey } from '../../lib/dates'
import { mealLabel, type MealId } from '../../lib/meals'
import { describeEnergy, withServing, type AmountUnit, type FoodRef, type Measure } from '../../lib/nutrition'

type Amount = { amount: number; unit: AmountUnit; serving?: Measure | null }

type View =
  | { name: 'search' }
  | { name: 'quick' }
  | { name: 'create'; initialName?: string; draft?: Partial<FoodInput>; note?: string }
  | { name: 'log-db'; food: AfcdFood }
  | { name: 'scan' }
  | { name: 'lookup'; code: string }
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

  // Database foods saved before serving sizes existed get them now.
  useEffect(() => {
    if (open) void addMissingMeasures().catch(() => undefined)
  }, [open])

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

  // Database foods go into My Foods when first logged; after that they behave like any saved food.
  const pickDb = async (f: AfcdFood) => {
    const saved = await findSaved({ source: 'afcd', sourceRef: f.key })
    setView(saved ? { name: 'log', foodId: saved.id } : { name: 'log-db', food: f })
  }

  const quickLogDb = async (f: AfcdFood) => {
    const food = await ensureFood(afcdToFoodInput(f))
    const { amount, unit } = preferredAmount(food)
    const entry = await logFood(food, day, meal, amount, unit)
    added(food.name, meal, () => undoLog(entry))
  }

  /** Scanned or typed barcode: My Foods first (works offline), then Open Food Facts, else the label. */
  const handleCode = async (code: string) => {
    setView({ name: 'lookup', code })
    const saved = await findSaved({ barcode: code })
    if (saved) {
      toast({ message: `Found ${saved.name} in My Foods` })
      setView({ name: 'log', foodId: saved.id })
      return
    }
    const r = await lookupBarcode(code)
    const later = 'Once saved, this barcode works offline.'
    if (r.status === 'found') {
      setView({
        name: 'create',
        draft: r.draft,
        note: r.hasNutrition
          ? 'From Open Food Facts. Check it against the label, then save.'
          : `Open Food Facts knows this product but not its nutrition. Enter it from the label. ${later}`,
      })
    } else {
      const why =
        r.status === 'not-found'
          ? 'Not found on Open Food Facts.'
          : r.status === 'offline'
            ? 'You’re offline.'
            : 'Couldn’t reach Open Food Facts.'
      setView({ name: 'create', draft: { source: 'custom', barcode: code }, note: `${why} Enter it from the label. ${later}` })
    }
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
            onPickDb={(f) => void pickDb(f)}
            onQuickLogDb={(f) => void quickLogDb(f)}
            onScan={() => setView({ name: 'scan' })}
          />
        )}

        {view.name === 'scan' && (
          <Pane>
            <SheetHeader id={TITLE_ID} onBack={toSearch} onClose={onClose} title={<>Scan a <Accent>barcode</Accent></>} />
            <BarcodeScanner onCode={(code) => void handleCode(code)} />
          </Pane>
        )}

        {view.name === 'lookup' && (
          <Pane>
            <SheetHeader id={TITLE_ID} onBack={() => setView({ name: 'scan' })} onClose={onClose} title={<>Looking <Accent>up</Accent></>} />
            <p role="status" className="px-1 text-[15px] text-muted motion-safe:animate-pulse">
              Checking My Foods and Open Food Facts for {view.code}…
            </p>
          </Pane>
        )}

        {view.name === 'log-db' && (
          <DbLogPane
            food={view.food}
            meal={meal}
            dayNote={dayNote}
            onBack={toSearch}
            onClose={onClose}
            onLog={async (values) => {
              const food = await ensureFood(afcdToFoodInput(view.food))
              const entry = await logFood(food, day, values.meal, values.amount, values.unit, values.serving)
              onClose()
              added(food.name, values.meal, () => undoLog(entry))
            }}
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
            <SheetHeader
              id={TITLE_ID}
              onBack={view.draft?.barcode ? () => setView({ name: 'scan' }) : toSearch}
              onClose={onClose}
              title={<>New <Accent>food</Accent></>}
            />
            {(view.note || view.draft?.barcode) && (
              <p className="-mt-3 rounded-2xl bg-sage px-4 py-3 text-[14px]">
                {view.note}
                {view.draft?.barcode && <span className="tnum mt-1 block text-muted">Barcode {view.draft.barcode}</span>}
              </p>
            )}
            <FoodForm
              key={view.draft?.barcode ?? 'new'}
              energyUnit={energyUnit}
              initialName={view.initialName}
              draft={view.draft}
              submitLabel="Save food"
              onSubmit={async (input) => {
                const d = view.draft
                const food = await createFood({ ...input, source: d?.source ?? 'custom', sourceRef: d?.sourceRef, barcode: d?.barcode })
                toast({ message: `Saved ${food.name} to My Foods` })
                setView({ name: 'log', foodId: food.id })
              }}
            />
            {view.draft?.source === 'off' && <p className="px-1 text-[13px] text-muted">{OFF_CREDIT}</p>}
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
              const entry = await logFood(food, day, values.meal, values.amount, values.unit, values.serving)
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
  // "Log again" from Recent keeps the size it was logged in.
  const ref = amount?.serving && food.measures?.length ? withServing(refFromFood(food), amount.serving) : refFromFood(food)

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
        {describeEnergy(ref, energyUnit)}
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

interface DbLogPaneProps {
  food: AfcdFood
  meal: MealId
  dayNote?: string
  onBack: () => void
  onClose: () => void
  onLog: (values: AmountValues) => void
}

/** Amount screen for a database food that isn't in My Foods yet. */
function DbLogPane({ food, meal, dayNote, onBack, onClose, onLog }: DbLogPaneProps) {
  const energyUnit = useEnergyUnit()
  const input = afcdToFoodInput(food)
  const ref: FoodRef = {
    basis: 'per100',
    unit: input.unit,
    servingSize: input.servingSize,
    servingName: input.servingName,
    measures: food.measures,
    per: { kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat },
  }
  const initial = food.serving ? { amount: 1, unit: 'serving' as const, meal } : { amount: 100, unit: input.unit, meal }

  return (
    <Pane>
      <SheetHeader id={TITLE_ID} onBack={onBack} onClose={onClose} title={food.name} />
      <p className="-mt-3 px-1 text-[14px] text-muted">
        {describeEnergy(ref, energyUnit)}
        {dayNote ? ` · ${dayNote}` : ''}
      </p>
      <AmountForm foodRef={ref} energyUnit={energyUnit} initial={initial} submitLabel={logLabel} onSubmit={onLog} />
      <p className="px-1 text-[13px] text-muted">Logging saves it to My Foods, so next time it’s one tap and works offline. {AFCD_CREDIT}.</p>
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
