import { useState } from 'react'
import {
  Activity,
  Beef,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Droplet,
  Plus,
  Sandwich,
  Target,
  UtensilsCrossed,
  Wheat,
  type LucideIcon,
} from 'lucide-react'
import { CalorieRing } from '../components/CalorieRing'
import { EntrySheet } from '../components/EntrySheet'
import { FoodAvatar } from '../components/FoodAvatar'
import { HighlightCard } from '../components/HighlightCard'
import { InstallHint } from '../components/InstallHint'
import { ListRow } from '../components/ListRow'
import { MacroTile } from '../components/MacroTile'
import { Card, IconButton, ScreenTitle, SectionHeader, SoonTag, StatusPill } from '../components/ui'
import type { Entry } from '../db/db'
import { useDayEntries } from '../db/entries'
import { useEnergyUnit, useTargets } from '../db/settings'
import { addDays, formatDMY, relativeDayLabel } from '../lib/dates'
import { MEALS, type MealId } from '../lib/meals'
import { energyNumber, formatAmount, formatEnergy, sum, type EnergyUnit } from '../lib/nutrition'
import { navigate } from '../lib/router'
import { DEFAULT_TARGETS } from '../lib/targets'

const MEAL_ICONS: Record<MealId, LucideIcon> = {
  breakfast: Coffee,
  lunch: Sandwich,
  dinner: UtensilsCrossed,
  snacks: Cookie,
}

interface Props {
  dayKey: string
  today: string
  onAdd: (meal?: MealId) => void
}

export function TodayScreen({ dayKey, today, onAdd }: Props) {
  const entries = useDayEntries(dayKey)
  const { targets, isSet, loading } = useTargets()
  const unit = useEnergyUnit()
  const [editing, setEditing] = useState<Entry | null>(null)

  const list = entries ?? []
  const totals = sum(list)
  const eaten = Math.round(totals.kcal)
  const left = Math.round(targets.kcal) - eaten
  const over = left < 0
  const isToday = dayKey === today

  const status =
    list.length === 0
      ? `${isToday ? 'Fresh start' : 'Nothing logged'} · ${formatEnergy(left, unit)} left`
      : over
        ? `Past target · ${formatEnergy(-left, unit)} over`
        : `On track · ${formatEnergy(left, unit)} left`

  const title =
    list.length === 0
      ? isToday
        ? { soft: 'ready when', accent: 'you are' }
        : { soft: 'nothing', accent: 'logged' }
      : over
        ? { soft: 'the tank is', accent: 'full' }
        : { soft: 'nicely', accent: 'on track' }

  const goTo = (key: string) => navigate('today', key === today ? undefined : key, { replace: true })

  return (
    <div className="flex flex-col gap-7">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-[17px] leading-tight font-semibold">{relativeDayLabel(dayKey)}</p>
          <p className="tnum text-[14px] text-muted">{formatDMY(dayKey)}</p>
        </div>
        <div className="flex gap-2">
          <IconButton label="Previous day" onClick={() => goTo(addDays(dayKey, -1))}>
            <ChevronLeft size={22} strokeWidth={1.8} aria-hidden />
          </IconButton>
          <IconButton label="Next day" disabled={isToday} onClick={() => goTo(addDays(dayKey, 1))}>
            <ChevronRight size={22} strokeWidth={1.8} aria-hidden />
          </IconButton>
        </div>
      </header>

      <ScreenTitle lead={isToday ? 'Today’s fuel,' : `${relativeDayLabel(dayKey)}’s fuel,`} soft={title.soft} accent={title.accent} />

      <section aria-label="Energy" className="flex flex-col items-center gap-4">
        <CalorieRing eaten={eaten} target={targets.kcal} unit={unit} onLog={() => onAdd()} />
        <StatusPill tone={over ? 'calm' : 'ok'}>{status}</StatusPill>
        <p className="flex flex-col items-center">
          <span className="tnum text-[64px] leading-none font-bold tracking-[-0.045em]">{energyNumber(eaten, unit)}</span>
          <span className="mt-2 text-[15px] text-muted">
            {unit} eaten of {energyNumber(targets.kcal, unit)}
          </span>
        </p>
      </section>

      <section aria-label="Macros" className="grid grid-cols-3 gap-2.5">
        <MacroTile label="Protein" value={totals.protein} target={targets.protein} icon={Beef} tone="mist" />
        <MacroTile label="Carbs" value={totals.carbs} target={targets.carbs} icon={Wheat} tone="sage" />
        <MacroTile label="Fat" value={totals.fat} target={targets.fat} icon={Droplet} tone="peach" />
      </section>

      {!loading && !isSet && (
        <HighlightCard
          icon={Target}
          title="Set your daily targets"
          subtitle={`Using ${formatEnergy(DEFAULT_TARGETS.kcal, unit)} for now`}
          onClick={() => navigate('settings')}
        />
      )}

      <InstallHint />

      <section className="flex flex-col gap-3">
        <SectionHeader title="Meals" aside={formatEnergy(eaten, unit)} />
        {MEALS.map((m) => (
          <MealCard
            key={m.id}
            mealId={m.id}
            label={m.label}
            items={list.filter((e) => e.meal === m.id)}
            unit={unit}
            onAdd={() => onAdd(m.id)}
            onEdit={setEditing}
          />
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader title="Exercise" aside={`0 ${unit}`} />
        <Card>
          <ListRow
            leading={<Activity size={20} strokeWidth={1.8} />}
            leadingClassName="bg-mist"
            title="Nothing logged yet"
            subtitle="Separate from your budget"
            trailing={<SoonTag />}
          />
        </Card>
      </section>

      <EntrySheet entry={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

interface MealCardProps {
  mealId: MealId
  label: string
  items: Entry[]
  unit: EnergyUnit
  onAdd: () => void
  onEdit: (e: Entry) => void
}

function MealCard({ mealId, label, items, unit, onAdd, onEdit }: MealCardProps) {
  const Icon = MEAL_ICONS[mealId]
  const total = sum(items).kcal
  return (
    <Card>
      <ListRow
        leading={<Icon size={20} strokeWidth={1.8} />}
        title={label}
        subtitle={items.length === 0 ? 'Nothing logged yet' : `${items.length} ${items.length === 1 ? 'item' : 'items'}`}
        value={items.length > 0 ? formatEnergy(total, unit) : undefined}
        trailing={
          <IconButton label={`Add to ${label}`} tone="cream" size="sm" onClick={onAdd}>
            <Plus size={20} strokeWidth={2} aria-hidden />
          </IconButton>
        }
      />
      {items.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {items.map((e) => (
            <li key={e.id}>
              <ListRow
                compact
                leadingBare
                leading={<FoodAvatar name={e.name} quick={e.kind === 'quick'} size="sm" />}
                title={e.name}
                subtitle={e.kind === 'quick' ? 'Quick add' : formatAmount(e.ref, e.amount, e.amountUnit)}
                value={<span className="pr-1">{formatEnergy(e.kcal, unit)}</span>}
                onClick={() => onEdit(e)}
                ariaLabel={`${e.name}, ${formatEnergy(e.kcal, unit)}. Edit`}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
