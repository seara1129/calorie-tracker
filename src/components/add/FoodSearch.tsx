import { Bookmark, ChefHat, ChevronDown, ChevronRight, PencilLine, Plus, ScanBarcode, Zap } from 'lucide-react'
import { SheetHeader } from '../Sheet'
import { FoodAvatar } from '../FoodAvatar'
import { ListRow } from '../ListRow'
import { SearchField } from '../fields'
import { Card, Chip, IconButton, SectionHeader } from '../ui'
import type { Food, LoggedItem, SavedMeal } from '../../db/db'
import { AFCD_CREDIT, searchAfcd, useAfcd, type AfcdFood } from '../../lib/afcd'
import { useRecentItems } from '../../db/entries'
import { preferredAmount, refFromFood, useFoodCount, useFrequentFoods, useMyFoods } from '../../db/foods'
import { mealTotals, useSavedMeals } from '../../db/savedMeals'
import { MEALS, type MealId } from '../../lib/meals'
import { currentServing, factorFor, formatAmount, formatEnergy, formatSize, type AmountUnit, type EnergyUnit, type Measure } from '../../lib/nutrition'

export const FILTERS = ['All', 'My Foods', 'Recipes', 'Database'] as const
export type Filter = (typeof FILTERS)[number]

export interface SearchHandlers {
  /** Open the amount screen, optionally pre-filled (Recent uses the amount logged last time). */
  onPickFood: (foodId: string, amount?: { amount: number; unit: AmountUnit; serving?: Measure | null }) => void
  onQuickLogFood: (food: Food) => void
  onRelog: (item: LoggedItem) => void
  onPickMeal: (meal: SavedMeal) => void
  onQuickLogMeal: (meal: SavedMeal) => void
  onQuickAdd: () => void
  onCreateFood: (name?: string) => void
  onCreateRecipe: (name?: string) => void
  /** A food from the bundled Australian database (saved to My Foods when logged). */
  onPickDb: (food: AfcdFood) => void
  onQuickLogDb: (food: AfcdFood) => void
  onScan: () => void
}

interface Props extends SearchHandlers {
  titleId: string
  query: string
  onQuery: (q: string) => void
  filter: Filter
  onFilter: (f: Filter) => void
  meal: MealId
  onMeal: (m: MealId) => void
  energyUnit: EnergyUnit
  dayNote?: string
  onClose: () => void
}

export function FoodSearch(p: Props) {
  const searching = p.query.trim().length > 0

  return (
    <div className="flex flex-col gap-5 px-5 pt-4 pb-4">
      <SheetHeader
        id={p.titleId}
        onClose={p.onClose}
        title={
          <>
            Add to{' '}
            <span className="relative inline-flex items-baseline">
              <select
                aria-label="Meal"
                value={p.meal}
                onChange={(e) => p.onMeal(e.target.value as MealId)}
                className="appearance-none rounded-lg bg-transparent pr-6 font-serif text-[1.2em] leading-none font-normal tracking-normal italic underline decoration-faint decoration-1 underline-offset-[6px] [field-sizing:content] focus-visible:outline-2"
              >
                {MEALS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label.toLowerCase()}
                  </option>
                ))}
              </select>
              <ChevronDown size={18} strokeWidth={2} aria-hidden className="pointer-events-none absolute right-0 bottom-1" />
            </span>
          </>
        }
      />
      {p.dayNote && <p className="-mt-3 px-1 text-[14px] text-muted">{p.dayNote}</p>}

      <SearchField value={p.query} onChange={p.onQuery} placeholder="Search foods" />

      <div role="group" aria-label="Filter" className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
        {FILTERS.map((f) => (
          <Chip key={f} active={p.filter === f} onClick={() => p.onFilter(f)}>
            {f}
          </Chip>
        ))}
      </div>

      {p.filter === 'All' && !searching && <Home {...p} />}
      {p.filter === 'All' && searching && <SearchResults {...p} />}
      {p.filter === 'My Foods' && <FoodList {...p} kind="all" />}
      {p.filter === 'Recipes' && <FoodList {...p} kind="recipes" />}
      {p.filter === 'Database' &&
        (searching ? (
          <DbResults {...p} limit={50} exclude={new Set()} />
        ) : (
          <p className="px-1 text-[15px] text-muted">
            Search 1,588 foods from the Australian Food Composition Database. Values are per 100 g, or per 100 mL for drinks.
            <span className="mt-2 block text-[13px]">{AFCD_CREDIT}</span>
          </p>
        ))}
    </div>
  )
}

/** No query: actions, then Recent, Saved meals and Frequent for one-tap re-logging. */
function Home(p: Props) {
  const recent = useRecentItems(6)
  const meals = useSavedMeals()
  const frequent = useFrequentFoods(6)
  const foodCount = useFoodCount()
  const empty = recent?.length === 0 && meals?.length === 0 && frequent?.length === 0

  return (
    <>
      <Card className="divide-y divide-line">
        <ListRow leading={<Zap size={20} strokeWidth={1.8} />} leadingClassName="bg-lime" title="Quick add" subtitle="Just an energy number" onClick={p.onQuickAdd} />
        <ListRow leading={<PencilLine size={20} strokeWidth={1.8} />} title="Create a food" subtitle="From a label, saved to My Foods" onClick={() => p.onCreateFood()} />
        <ListRow leading={<ScanBarcode size={20} strokeWidth={1.8} />} title="Scan a barcode" subtitle="Saved barcodes work offline" onClick={p.onScan} />
      </Card>

      {recent && recent.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title="Recent" />
          <Card className="divide-y divide-line">
            {recent.map(({ key, item, kcal }) => (
              <ListRow
                key={key}
                leadingBare
                leading={<FoodAvatar name={item.name} quick={item.kind === 'quick'} />}
                title={item.name}
                subtitle={`${item.kind === 'quick' ? 'Quick add' : formatAmount(item.ref, item.amount, item.amountUnit)} · ${formatEnergy(kcal, p.energyUnit)}`}
                onClick={item.kind === 'food' && item.foodId ? () => p.onPickFood(item.foodId!, { amount: item.amount, unit: item.amountUnit, serving: currentServing(item.ref) }) : undefined}
                ariaLabel={`${item.name}: choose amount`}
                trailing={<LogButton name={item.name} onClick={() => p.onRelog(item)} />}
              />
            ))}
          </Card>
        </section>
      )}

      {meals && meals.length > 0 && <MealList meals={meals} {...p} />}

      {frequent && frequent.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title="Frequent" />
          <Card className="divide-y divide-line">
            {frequent.map((f) => (
              <FoodRow key={f.id} food={f} {...p} />
            ))}
          </Card>
        </section>
      )}

      {empty && (
        <p className="px-1 text-[15px] text-muted">
          Foods and meals you log show up here as Recent and Frequent, ready to log again in one tap.
        </p>
      )}

      {!!foodCount && (
        <Card>
          <ListRow
            leading={<Bookmark size={20} strokeWidth={1.8} />}
            title="All My Foods"
            subtitle={`${foodCount} saved`}
            value={<ChevronRight size={20} strokeWidth={1.8} className="text-muted" aria-hidden />}
            onClick={() => p.onFilter('My Foods')}
          />
        </Card>
      )}
    </>
  )
}

function SearchResults(p: Props) {
  const meals = useSavedMeals(p.query)
  const foods = useMyFoods({ query: p.query })
  const none = meals?.length === 0 && foods?.length === 0

  return (
    <>
      {meals && meals.length > 0 && <MealList meals={meals} {...p} />}
      {foods && foods.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title="My Foods" aside={`${foods.length}`} />
          <Card className="divide-y divide-line">
            {foods.map((f) => (
              <FoodRow key={f.id} food={f} {...p} />
            ))}
          </Card>
        </section>
      )}
      {none && <p className="px-1 text-[15px] text-muted">No match in My Foods.</p>}
      <DbResults
        {...p}
        limit={20}
        exclude={new Set((foods ?? []).filter((f) => f.source === 'afcd' && f.sourceRef).map((f) => f.sourceRef!))}
      />
      <CreateRows {...p} />
    </>
  )
}

/** Matches from the bundled Australian database (minus any already in My Foods). */
function DbResults(p: Props & { limit: number; exclude: Set<string> }) {
  const all = useAfcd()
  if (!all) return null
  const results = searchAfcd(all, p.query, p.limit + p.exclude.size).filter((f) => !p.exclude.has(f.key)).slice(0, p.limit)
  if (results.length === 0) return p.filter === 'Database' ? <p className="px-1 text-[15px] text-muted">No match in the database.</p> : null

  return (
    <section className="flex flex-col gap-3">
      <SectionHeader title="Australian food database" aside={`${results.length}`} />
      <Card className="divide-y divide-line">
        {results.map((f) => (
          <ListRow
            key={f.key}
            wrapTitle
            leadingBare
            leading={<FoodAvatar name={f.name} />}
            title={f.name}
            subtitle={
              f.serving
                ? `1 ${f.serving.name} (${formatSize(f.serving.size, f.liquid ? 'ml' : 'g')}) · ${formatEnergy((f.kcal * f.serving.size) / 100, p.energyUnit)}`
                : `per 100 ${f.liquid ? 'ml' : 'g'} · ${formatEnergy(f.kcal, p.energyUnit)}`
            }
            onClick={() => p.onPickDb(f)}
            ariaLabel={`${f.name}: choose amount`}
            trailing={<LogButton name={f.name} onClick={() => p.onQuickLogDb(f)} />}
          />
        ))}
      </Card>
      <p className="px-1 text-[13px] text-muted">{AFCD_CREDIT}</p>
    </section>
  )
}

function FoodList(p: Props & { kind: 'all' | 'recipes' }) {
  const foods = useMyFoods({ query: p.query, kind: p.kind })
  const recipes = p.kind === 'recipes'

  return (
    <>
      {recipes && (
        <Card>
          <ListRow
            leading={<ChefHat size={20} strokeWidth={1.8} />}
            leadingClassName="bg-peach"
            title="Create a recipe"
            subtitle="Combine foods, set the servings"
            onClick={() => p.onCreateRecipe(p.query.trim() || undefined)}
          />
        </Card>
      )}
      {foods && foods.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title={recipes ? 'Recipes' : 'My Foods'} aside={`${foods.length}`} />
          <Card className="divide-y divide-line">
            {foods.map((f) => (
              <FoodRow key={f.id} food={f} {...p} />
            ))}
          </Card>
        </section>
      )}
      {foods && foods.length === 0 && (
        <p className="px-1 text-[15px] text-muted">
          {p.query.trim()
            ? 'No match.'
            : recipes
              ? 'No recipes yet. A recipe combines foods by weight and works out each serving.'
              : 'Nothing here yet. Foods you create or log are saved here, so logging them again is instant.'}
        </p>
      )}
      {!recipes && p.query.trim() && <CreateRows {...p} />}
    </>
  )
}

function CreateRows(p: Props) {
  const q = p.query.trim()
  return (
    <Card className="divide-y divide-line">
      <ListRow leading={<Plus size={20} strokeWidth={2} />} leadingClassName="bg-sage" title={`Create “${q}”`} subtitle="As a food, from its label" onClick={() => p.onCreateFood(q)} />
      <ListRow leading={<ChefHat size={20} strokeWidth={1.8} />} leadingClassName="bg-peach" title={`Create “${q}” as a recipe`} subtitle="From foods in My Foods" onClick={() => p.onCreateRecipe(q)} />
    </Card>
  )
}

function MealList(p: Props & { meals: SavedMeal[] }) {
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader title="Saved meals" />
      <Card className="divide-y divide-line">
        {p.meals.map((m) => (
          <ListRow
            key={m.id}
            leading={<Bookmark size={20} strokeWidth={1.8} />}
            leadingClassName="bg-peach"
            title={m.name}
            subtitle={`${m.items.length} ${m.items.length === 1 ? 'item' : 'items'} · ${formatEnergy(mealTotals(m.items).kcal, p.energyUnit)}`}
            onClick={() => p.onPickMeal(m)}
            ariaLabel={`${m.name}: see items`}
            trailing={<LogButton name={m.name} onClick={() => p.onQuickLogMeal(m)} />}
          />
        ))}
      </Card>
    </section>
  )
}

/** "1 slice (35 g) · 92 kcal" for the amount a one-tap log would use. */
function FoodRow({ food, energyUnit, onPickFood, onQuickLogFood }: Props & { food: Food }) {
  const ref = refFromFood(food)
  const { amount, unit } = preferredAmount(food)
  const kcal = food.kcal * (factorFor(ref, amount, unit) ?? 0)
  return (
    <ListRow
      leadingBare
      leading={<FoodAvatar name={food.name} recipe={food.source === 'recipe'} />}
      title={food.name}
      subtitle={`${formatAmount(ref, amount, unit)} · ${formatEnergy(kcal, energyUnit)}`}
      onClick={() => onPickFood(food.id)}
      ariaLabel={`${food.name}: choose amount`}
      trailing={<LogButton name={food.name} onClick={() => onQuickLogFood(food)} />}
    />
  )
}

function LogButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <IconButton label={`Log ${name}`} tone="cream" size="sm" onClick={onClick}>
      <Plus size={20} strokeWidth={2} aria-hidden />
    </IconButton>
  )
}
