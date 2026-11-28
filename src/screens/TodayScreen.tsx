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
import { HighlightCard } from '../components/HighlightCard'
import { InstallHint } from '../components/InstallHint'
import { ListRow } from '../components/ListRow'
import { MacroTile } from '../components/MacroTile'
import { Card, IconButton, ScreenTitle, SectionHeader, SoonTag, StatusPill } from '../components/ui'
import { addDays, formatDMY, relativeDayLabel, todayKey } from '../lib/dates'
import { formatInt } from '../lib/format'
import { MEALS, type MealId } from '../lib/meals'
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
  onAdd: (meal?: MealId) => void
}

export function TodayScreen({ dayKey, onAdd }: Props) {
  // M1: no data layer yet. Real totals and targets arrive in M2.
  const targets = DEFAULT_TARGETS
  const eaten: number = 0
  const macros = { protein: 0, carbs: 0, fat: 0 }

  const isToday = dayKey === todayKey()
  const left = targets.kcal - eaten
  const over = left < 0

  const status =
    eaten === 0
      ? `Fresh start · ${formatInt(left)} kcal left`
      : over
        ? `Past target · ${formatInt(-left)} kcal over`
        : `On track · ${formatInt(left)} kcal left`

  const title =
    eaten === 0
      ? { soft: 'ready when', accent: 'you are' }
      : over
        ? { soft: 'the tank is', accent: 'full' }
        : { soft: 'nicely', accent: 'on track' }

  const goTo = (key: string) => navigate('today', key === todayKey() ? undefined : key, { replace: true })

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

      <ScreenTitle
        lead={isToday ? 'Today’s fuel,' : `${relativeDayLabel(dayKey)}’s fuel,`}
        soft={title.soft}
        accent={title.accent}
      />

      <section aria-label="Calories" className="flex flex-col items-center gap-4">
        <CalorieRing eaten={eaten} target={targets.kcal} onLog={() => onAdd()} />
        <StatusPill tone={over ? 'calm' : 'ok'}>{status}</StatusPill>
        <p className="flex flex-col items-center">
          <span className="tnum text-[64px] leading-none font-bold tracking-[-0.045em]">{formatInt(eaten)}</span>
          <span className="mt-2 text-[15px] text-muted">kcal eaten of {formatInt(targets.kcal)}</span>
        </p>
      </section>

      <section aria-label="Macros" className="grid grid-cols-3 gap-2.5">
        <MacroTile label="Protein" value={macros.protein} target={targets.protein} icon={Beef} tone="mist" />
        <MacroTile label="Carbs" value={macros.carbs} target={targets.carbs} icon={Wheat} tone="sage" />
        <MacroTile label="Fat" value={macros.fat} target={targets.fat} icon={Droplet} tone="peach" />
      </section>

      <HighlightCard
        icon={Target}
        title="Set your daily targets"
        subtitle="Using 2,000 kcal for now"
        onClick={() => navigate('settings')}
      />

      <InstallHint />

      <section className="flex flex-col gap-3">
        <SectionHeader title="Meals" aside={`${formatInt(eaten)} kcal`} />
        <Card className="divide-y divide-line">
          {MEALS.map((m) => {
            const Icon = MEAL_ICONS[m.id]
            return (
              <ListRow
                key={m.id}
                leading={<Icon size={20} strokeWidth={1.8} />}
                title={m.label}
                subtitle="Nothing logged yet"
                trailing={
                  <IconButton label={`Add to ${m.label}`} tone="cream" size="sm" onClick={() => onAdd(m.id)}>
                    <Plus size={20} strokeWidth={2} aria-hidden />
                  </IconButton>
                }
              />
            )
          })}
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader title="Exercise" aside="0 kcal" />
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
    </div>
  )
}
