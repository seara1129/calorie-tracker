import { useState } from 'react'
import {
  Activity,
  Beef,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Droplet,
  Plus,
  RotateCcw,
  Sandwich,
  Target,
  UtensilsCrossed,
  Weight,
  Wheat,
  type LucideIcon,
} from 'lucide-react'
import { ActivityIcon } from '../components/ActivityIcon'
import { BackupReminder } from '../components/backup/BackupReminder'
import { CalorieRing } from '../components/CalorieRing'
import { CheckInNotes } from '../components/CheckInNotes'
import { ExerciseSheet, type ExerciseTarget } from '../components/ExerciseSheet'
import { WeightSheet } from '../components/WeightSheet'
import { EntrySheet } from '../components/EntrySheet'
import { FoodAvatar } from '../components/FoodAvatar'
import { HighlightCard } from '../components/HighlightCard'
import { InstallHint } from '../components/InstallHint'
import { ListRow } from '../components/ListRow'
import { MacroTile } from '../components/MacroTile'
import { SaveMealSheet } from '../components/meals/SaveMealSheet'
import { StreakBadge } from '../components/Streak'
import { TargetsSheet } from '../components/TargetsSheet'
import { useToast } from '../components/Toast'
import { Card, IconButton, ScreenTitle, SectionHeader, StatusPill } from '../components/ui'
import type { Entry, LoggedItem } from '../db/db'
import { entryToItem, logItems, undoLog, useDayEntries } from '../db/entries'
import { useDayExercises } from '../db/exercises'
import { useEnergyUnit, useExerciseInBudget, useTargets } from '../db/settings'
import { useWeights } from '../db/weights'
import { formatInt, formatKg } from '../lib/format'
import { trendOn, withTrend } from '../lib/trend'
import { addDays, formatDMY, relativeDayLabel } from '../lib/dates'
import { MEALS, mealForNow, mealLabel, type MealId } from '../lib/meals'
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
  const yesterdayEntries = useDayEntries(addDays(today, -1))
  const { targets, isSet, loading } = useTargets()
  const unit = useEnergyUnit()
  const toast = useToast()
  const [editing, setEditing] = useState<Entry | null>(null)
  const [saving, setSaving] = useState<LoggedItem[] | null>(null)

  const exercises = useDayExercises(dayKey) ?? []
  const inBudget = useExerciseInBudget()
  const weights = useWeights()
  const [exerciseTarget, setExerciseTarget] = useState<ExerciseTarget>(null)
  const [weightDay, setWeightDay] = useState<string | null>(null)
  const [editingTargets, setEditingTargets] = useState(false)

  const list = entries ?? []
  const totals = sum(list)
  const eaten = Math.round(totals.kcal)
  const burned = Math.round(exercises.reduce((a, e) => a + e.kcal, 0))
  // Exercise only raises the budget when the user has turned that on in Settings.
  const budget = Math.round(targets.kcal) + (inBudget ? burned : 0)
  const left = budget - eaten

  const weighIn = weights?.find((w) => w.day === dayKey)
  const trend = weights ? trendOn(withTrend(weights), dayKey) : undefined
  const over = left < 0
  const isToday = dayKey === today

  // What's left sits inside the ring; the pill gives the state plus eaten of budget.
  const state = list.length === 0 ? (isToday ? 'Fresh start' : 'Nothing logged') : over ? 'Past target' : 'On track'
  const status = `${state} · ${energyNumber(eaten, unit)} of ${formatEnergy(budget, unit)} eaten`

  const title =
    list.length === 0
      ? isToday
        ? { soft: 'ready when', accent: 'you are' }
        : { soft: 'nothing', accent: 'logged' }
      : over
        ? { soft: 'the tank is', accent: 'full' }
        : { soft: 'nicely', accent: 'on track' }

  const goTo = (key: string) => navigate('today', key === today ? undefined : key, { replace: true })

  // "Log again: yesterday's breakfast" when this meal is still empty today but wasn't yesterday.
  const nowMeal = mealForNow()
  const again =
    isToday && entries !== undefined && !list.some((e) => e.meal === nowMeal)
      ? (yesterdayEntries ?? []).filter((e) => e.meal === nowMeal)
      : []
  const logAgain = async () => {
    const logged = await logItems(again.map(entryToItem), today, nowMeal)
    toast({
      message: `Logged yesterday’s ${mealLabel(nowMeal).toLowerCase()}`,
      action: { label: 'Undo', onAction: () => void undoLog(logged) },
    })
  }

  return (
    <div className="flex flex-col gap-7">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-[17px] leading-tight font-semibold">{relativeDayLabel(dayKey)}</p>
          <p className="tnum text-[14px] text-muted">{formatDMY(dayKey)}</p>
        </div>
        <div className="flex gap-2">
          {isToday && <StreakBadge today={today} />}
          {!isToday && (
            <button
              type="button"
              onClick={() => goTo(today)}
              className="h-12 rounded-full bg-card px-4 text-[15px] font-semibold shadow-soft transition-transform active:scale-95"
            >
              Today
            </button>
          )}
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
        <CalorieRing eaten={eaten} target={budget} unit={unit} />
        <div className="flex flex-col items-center gap-2">
          <StatusPill tone={over ? 'calm' : 'ok'}>{status}</StatusPill>
          {inBudget && burned > 0 && (
            <p className="text-center text-[14px] text-muted">Budget includes {formatEnergy(burned, unit)} from exercise</p>
          )}
        </div>
      </section>

      <section aria-label="Macros" className="grid grid-cols-3 gap-2.5">
        <MacroTile label="Protein" value={totals.protein} target={targets.protein} icon={Beef} tone="mist" />
        <MacroTile label="Carbs" value={totals.carbs} target={targets.carbs} icon={Wheat} tone="sage" />
        <MacroTile label="Fat" value={totals.fat} target={targets.fat} icon={Droplet} tone="peach" />
      </section>

      {again.length > 0 && (
        <HighlightCard
          icon={RotateCcw}
          title={`Log again: yesterday’s ${mealLabel(nowMeal).toLowerCase()}`}
          subtitle={`${again.map((e) => e.name).join(', ')} · ${formatEnergy(sum(again).kcal, unit)}`}
          onClick={() => void logAgain()}
        />
      )}

      {!loading && !isSet && (
        <HighlightCard
          icon={Target}
          title="Set your daily targets"
          subtitle={`Using ${formatEnergy(DEFAULT_TARGETS.kcal, unit)} for now`}
          onClick={() => setEditingTargets(true)}
        />
      )}

      {isToday && <CheckInNotes today={today} kinds={['lowTarget', 'fastLoss']} onEditTargets={() => setEditingTargets(true)} />}

      <InstallHint />
      {isToday && <BackupReminder />}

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
            onSave={(items) => setSaving(items.map(entryToItem))}
          />
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader title="Exercise" aside={burned > 0 ? `${formatEnergy(burned, unit)} burned` : undefined} />
        <Card>
          <ListRow
            leading={<Activity size={20} strokeWidth={1.8} />}
            leadingClassName="bg-mist"
            title={exercises.length === 0 ? 'Nothing logged yet' : `${exercises.length} ${exercises.length === 1 ? 'session' : 'sessions'}`}
            subtitle={inBudget ? 'Added to your budget' : 'Separate from your budget'}
            trailing={
              <IconButton label="Log exercise" tone="cream" size="sm" onClick={() => setExerciseTarget({})}>
                <Plus size={20} strokeWidth={2} aria-hidden />
              </IconButton>
            }
          />
          {exercises.length > 0 && (
            <ul className="divide-y divide-line border-t border-line">
              {exercises.map((ex) => (
                <li key={ex.id}>
                  <ListRow
                    compact
                    leadingBare
                    leading={
                      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-mist">
                        <ActivityIcon code={ex.activityCode} size={17} />
                      </span>
                    }
                    title={ex.name}
                    subtitle={`${formatInt(ex.minutes)} min · ${ex.manual ? 'your number' : 'estimate'}`}
                    value={<span className="pr-1">{formatEnergy(ex.kcal, unit)}</span>}
                    onClick={() => setExerciseTarget({ exercise: ex })}
                    ariaLabel={`${ex.name}, ${formatInt(ex.minutes)} minutes, ${formatEnergy(ex.kcal, unit)}. Edit`}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader title="Weight" />
        <Card>
          <ListRow
            leading={<Weight size={20} strokeWidth={1.8} />}
            leadingClassName="bg-peach"
            title={weighIn ? `${formatKg(weighIn.kg)} kg` : 'No weigh-in'}
            subtitle={trend !== undefined ? `Trend ${formatKg(trend)} kg` : 'Log one to start your trend'}
            value={weighIn ? <ChevronRight size={20} strokeWidth={1.8} className="text-muted" aria-hidden /> : undefined}
            onClick={() => setWeightDay(dayKey)}
            ariaLabel={weighIn ? `Weight ${formatKg(weighIn.kg)} kg. Edit` : 'Log weight'}
            trailing={
              !weighIn && (
                <IconButton label="Log weight" tone="cream" size="sm" onClick={() => setWeightDay(dayKey)}>
                  <Plus size={20} strokeWidth={2} aria-hidden />
                </IconButton>
              )
            }
          />
        </Card>
      </section>

      <EntrySheet entry={editing} onClose={() => setEditing(null)} />
      <SaveMealSheet items={saving} onClose={() => setSaving(null)} />
      <ExerciseSheet day={dayKey} target={exerciseTarget} onClose={() => setExerciseTarget(null)} />
      <WeightSheet day={weightDay} onClose={() => setWeightDay(null)} />
      <TargetsSheet open={editingTargets} onClose={() => setEditingTargets(false)} />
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
  onSave: (items: Entry[]) => void
}

function MealCard({ mealId, label, items, unit, onAdd, onEdit, onSave }: MealCardProps) {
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
      {items.length >= 2 && (
        <button
          type="button"
          onClick={() => onSave(items)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-b-card border-t border-line text-[15px] font-medium text-muted transition-colors active:bg-cream/70"
        >
          <Bookmark size={17} strokeWidth={1.9} aria-hidden /> Save as a meal
        </button>
      )}
    </Card>
  )
}
