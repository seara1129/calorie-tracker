import { useState } from 'react'
import { BookOpen, ChevronRight, Database, Download, Flame, Ruler, Target } from 'lucide-react'
import { InstallHint } from '../components/InstallHint'
import { ListRow } from '../components/ListRow'
import { TargetsSheet } from '../components/TargetsSheet'
import { Segmented, Switch } from '../components/fields'
import { Card, ScreenTitle, SectionHeader, SoonTag } from '../components/ui'
import { useFoodCount } from '../db/foods'
import { setSetting, useEnergyUnit, useExerciseInBudget, useTargets } from '../db/settings'
import { formatEnergy } from '../lib/nutrition'
import { formatInt } from '../lib/format'

export function SettingsScreen() {
  const { targets, isSet } = useTargets()
  const unit = useEnergyUnit()
  const inBudget = useExerciseInBudget()
  const foodCount = useFoodCount()
  const [editingTargets, setEditingTargets] = useState(false)

  return (
    <div className="flex flex-col gap-7 pt-14">
      <ScreenTitle lead="Settings," soft="make it" accent="yours" />

      <section className="flex flex-col gap-3">
        <SectionHeader title="Daily targets" />
        <Card>
          <ListRow
            leading={<Target size={20} strokeWidth={1.8} />}
            leadingClassName="bg-sage"
            title={isSet ? formatEnergy(targets.kcal, unit) : 'Not set yet'}
            subtitle={
              isSet
                ? `Protein ${formatInt(targets.protein)} · carbs ${formatInt(targets.carbs)} · fat ${formatInt(targets.fat)} g`
                : 'Type in your own numbers'
            }
            value={<ChevronRight size={20} strokeWidth={1.8} className="text-muted" aria-hidden />}
            onClick={() => setEditingTargets(true)}
            ariaLabel={isSet ? `Daily targets: ${formatEnergy(targets.kcal, unit)}. Edit` : 'Set daily targets'}
          />
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader title="Preferences" />
        <Card className="divide-y divide-line">
          <ListRow
            leading={<Ruler size={20} strokeWidth={1.8} />}
            title="Energy unit"
            subtitle="For display"
            trailing={
              <Segmented
                label="Energy unit"
                options={[
                  { value: 'kcal', label: 'kcal' },
                  { value: 'kJ', label: 'kJ' },
                ]}
                value={unit}
                onChange={(u) => void setSetting('energyUnit', u)}
              />
            }
          />
          <ListRow
            leading={<Flame size={20} strokeWidth={1.8} />}
            title="Add exercise to budget"
            subtitle={inBudget ? 'On: raises the day’s budget' : 'Off: shown separately'}
            trailing={<Switch label="Add exercise to budget" checked={inBudget} onChange={(v) => void setSetting('exerciseInBudget', v)} />}
          />
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader title="Your data" />
        <Card className="divide-y divide-line">
          <ListRow
            leading={<BookOpen size={20} strokeWidth={1.8} />}
            title="My Foods"
            subtitle={foodCount === undefined ? ' ' : `${formatInt(foodCount)} ${foodCount === 1 ? 'food' : 'foods'} saved`}
          />
          <ListRow leading={<Download size={20} strokeWidth={1.8} />} title="Export and import" subtitle="Back up everything to a file" trailing={<SoonTag />} />
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader title="This device" />
        <InstallHint dismissible={false} />
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader title="About" />
        <Card>
          <ListRow
            leading={<Database size={20} strokeWidth={1.8} />}
            leadingClassName="bg-mist"
            title={`Calorie Tracker ${__APP_VERSION__}`}
            subtitle="No account, no server. Data stays on this device."
          />
        </Card>
        <p className="px-1 text-[13px] text-muted">
          Exercise estimates use MET values from the 2024 Adult Compendium of Physical Activities (pacompendium.com):
          MET × body weight × hours.
        </p>
      </section>

      <TargetsSheet open={editingTargets} onClose={() => setEditingTargets(false)} />
    </div>
  )
}
