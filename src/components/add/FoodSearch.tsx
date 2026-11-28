import { ChevronDown, PencilLine, Plus, ScanBarcode, Search, Zap } from 'lucide-react'
import { SheetHeader } from '../Sheet'
import { FoodAvatar } from '../FoodAvatar'
import { ListRow } from '../ListRow'
import { Card, Chip, IconButton, SectionHeader, SoonTag } from '../ui'
import type { Food } from '../../db/db'
import { refFromFood, useMyFoods } from '../../db/foods'
import { MEALS, type MealId } from '../../lib/meals'
import { defaultAmount, factorFor, formatAmount, formatEnergy, type EnergyUnit } from '../../lib/nutrition'

export const FILTERS = ['All', 'My Foods', 'Recipes', 'Database'] as const
export type Filter = (typeof FILTERS)[number]

interface Props {
  titleId: string
  query: string
  onQuery: (q: string) => void
  filter: Filter
  onFilter: (f: Filter) => void
  meal: MealId
  onMeal: (m: MealId) => void
  energyUnit: EnergyUnit
  dayNote?: string
  onPick: (food: Food) => void
  onQuickLog: (food: Food) => void
  onQuickAdd: () => void
  onCreate: (name?: string) => void
  onClose: () => void
}

/** "1 slice (35 g) · 92 kcal" for the amount a one-tap log would use. */
function summary(food: Food, unit: EnergyUnit) {
  const ref = refFromFood(food)
  const { amount, unit: u } = defaultAmount(ref)
  const f = factorFor(ref, amount, u) ?? 0
  return `${formatAmount(ref, amount, u)} · ${formatEnergy(food.kcal * f, unit)}`
}

export function FoodSearch(p: Props) {
  const foods = useMyFoods(p.query)
  const searching = p.query.trim().length > 0
  const showMine = p.filter === 'All' || p.filter === 'My Foods'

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
                className="appearance-none rounded-lg bg-transparent pr-6 font-serif [field-sizing:content] text-[1.2em] leading-none font-normal tracking-normal italic underline decoration-faint decoration-1 underline-offset-[6px] focus-visible:outline-2"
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

      <label className="flex h-14 items-center gap-3 rounded-full border border-line bg-card px-5 shadow-soft focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
        <Search size={20} strokeWidth={1.8} className="shrink-0 text-muted" aria-hidden />
        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          placeholder="Search foods"
          aria-label="Search foods"
          value={p.query}
          onChange={(e) => p.onQuery(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted"
        />
      </label>

      <div role="group" aria-label="Filter" className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
        {FILTERS.map((f) => (
          <Chip key={f} active={p.filter === f} onClick={() => p.onFilter(f)}>
            {f}
          </Chip>
        ))}
      </div>

      {!searching && p.filter === 'All' && (
        <Card className="divide-y divide-line">
          <ListRow
            leading={<Zap size={20} strokeWidth={1.8} />}
            leadingClassName="bg-lime"
            title="Quick add"
            subtitle="Just an energy number"
            onClick={p.onQuickAdd}
          />
          <ListRow
            leading={<PencilLine size={20} strokeWidth={1.8} />}
            title="Create a food"
            subtitle="From a label, saved to My Foods"
            onClick={() => p.onCreate()}
          />
          <ListRow
            leading={<ScanBarcode size={20} strokeWidth={1.8} />}
            title="Scan a barcode"
            subtitle="Online, via Open Food Facts"
            trailing={<SoonTag />}
          />
        </Card>
      )}

      {showMine && (
        <section className="flex flex-col gap-3">
          <SectionHeader title={searching ? 'Matches in My Foods' : 'My Foods'} aside={foods && foods.length > 0 ? `${foods.length}` : undefined} />
          {foods && foods.length > 0 && (
            <Card className="divide-y divide-line">
              {foods.map((f) => (
                <ListRow
                  key={f.id}
                  leadingBare
                  leading={<FoodAvatar name={f.name} />}
                  title={f.name}
                  subtitle={summary(f, p.energyUnit)}
                  onClick={() => p.onPick(f)}
                  ariaLabel={`${f.name}: choose amount`}
                  trailing={
                    <IconButton label={`Log ${f.name}`} tone="cream" size="sm" onClick={() => p.onQuickLog(f)}>
                      <Plus size={20} strokeWidth={2} aria-hidden />
                    </IconButton>
                  }
                />
              ))}
            </Card>
          )}
          {foods && foods.length === 0 && (
            <p className="px-1 text-[15px] text-muted">
              {searching ? 'No match in My Foods.' : 'Nothing here yet. Foods you create or log are saved here, so logging them again is instant.'}
            </p>
          )}
          {searching && (
            <Card>
              <ListRow
                leading={<Plus size={20} strokeWidth={2} />}
                leadingClassName="bg-sage"
                title={`Create “${p.query.trim()}”`}
                subtitle="Add it to My Foods"
                onClick={() => p.onCreate(p.query.trim())}
              />
            </Card>
          )}
        </section>
      )}

      {p.filter === 'Recipes' && (
        <p className="px-1 text-[15px] text-muted">
          Recipes arrive in the next update. You’ll combine foods by weight and log a serving.
        </p>
      )}
      {p.filter === 'Database' && (
        <p className="px-1 text-[15px] text-muted">
          The built-in Australian food database (FSANZ AFCD) arrives in a later update.
        </p>
      )}
    </div>
  )
}

