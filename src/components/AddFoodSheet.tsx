import { useState } from 'react'
import { Bookmark, ChefHat, ScanBarcode, Search, X, Zap } from 'lucide-react'
import { Sheet } from './Sheet'
import { ListRow } from './ListRow'
import { Card, Chip, IconButton, SoonTag } from './ui'
import { mealLabel, type MealId } from '../lib/meals'

const FILTERS = ['All', 'My Foods', 'Recipes', 'Database'] as const
type Filter = (typeof FILTERS)[number]

const OPTIONS = [
  { icon: ScanBarcode, title: 'Scan a barcode', subtitle: 'Online, via Open Food Facts' },
  { icon: Zap, title: 'Quick add', subtitle: 'Just a kcal number' },
  { icon: Bookmark, title: 'Saved meals', subtitle: 'Re-log a group in one tap' },
  { icon: ChefHat, title: 'Recipes', subtitle: 'Foods with gram amounts' },
]

interface Props {
  open: boolean
  meal: MealId
  onClose: () => void
}

/** Add-food screen. M1: layout and styling only; search and logging arrive in M2. */
export function AddFoodSheet({ open, meal, onClose }: Props) {
  const [filter, setFilter] = useState<Filter>('All')

  return (
    <Sheet open={open} onClose={onClose} labelledBy="add-food-title">
      <div className="flex flex-col gap-5 px-5 pt-4">
        <div className="flex items-start justify-between gap-4">
          <h2 id="add-food-title" className="pt-1 text-[28px] leading-[1.1] font-medium tracking-[-0.03em]">
            Add to{' '}
            <em className="font-serif text-[1.2em] font-normal tracking-normal italic">{mealLabel(meal).toLowerCase()}</em>
          </h2>
          <IconButton label="Close" onClick={onClose}>
            <X size={20} aria-hidden />
          </IconButton>
        </div>

        <label className="flex h-14 items-center gap-3 rounded-full border border-line bg-card px-5 shadow-soft focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
          <Search size={20} strokeWidth={1.8} className="shrink-0 text-muted" aria-hidden />
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Search foods"
            aria-label="Search foods"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted"
          />
        </label>

        <div role="group" aria-label="Filter" className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
          {FILTERS.map((f) => (
            <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
              {f}
            </Chip>
          ))}
        </div>

        <Card className="divide-y divide-line">
          {OPTIONS.map(({ icon: Icon, title, subtitle }) => (
            <ListRow
              key={title}
              leading={<Icon size={20} strokeWidth={1.8} />}
              title={title}
              subtitle={subtitle}
              trailing={<SoonTag />}
            />
          ))}
        </Card>

        <p className="px-1 pb-2 text-center text-[14px] text-muted">
          Foods you create or log are saved to My Foods, so logging them again is instant and works offline.
        </p>
      </div>
    </Sheet>
  )
}
