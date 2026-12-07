import { useRef, useState, useSyncExternalStore } from 'react'
import { BookOpen, ChevronRight, Database, DatabaseBackup, FileUp, Flame, Ruler, Target } from 'lucide-react'
import { ImportSheet } from '../components/backup/ImportSheet'
import { useExportBackup } from '../components/backup/useExportBackup'
import { InstallHint } from '../components/InstallHint'
import { ListRow } from '../components/ListRow'
import { TargetsSheet } from '../components/TargetsSheet'
import { Segmented, Switch } from '../components/fields'
import { useToast } from '../components/Toast'
import { Card, ScreenTitle, SectionHeader } from '../components/ui'
import { BackupError, lastExportAt, parseBackup, subscribeBackupState, type ParsedBackup } from '../db/backup'
import { useFoodCount } from '../db/foods'
import { setSetting, useEnergyUnit, useExerciseInBudget, useTargets } from '../db/settings'
import { formatEnergy } from '../lib/nutrition'
import { daysAgoLabel } from '../lib/dates'
import { formatInt } from '../lib/format'

export function SettingsScreen() {
  const { targets, isSet } = useTargets()
  const unit = useEnergyUnit()
  const inBudget = useExerciseInBudget()
  const foodCount = useFoodCount()
  const [editingTargets, setEditingTargets] = useState(false)
  const [exportNow, exporting] = useExportBackup()
  const lastBackup = useSyncExternalStore(subscribeBackupState, lastExportAt)
  const toast = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const [restoring, setRestoring] = useState<ParsedBackup | null>(null)

  const openBackupFile = async (file: File | undefined) => {
    if (!file) return
    try {
      setRestoring(parseBackup(await file.text()))
    } catch (e) {
      toast({ message: e instanceof BackupError ? e.message : 'Couldn’t open that file.' })
    }
  }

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
            wrapTitle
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
          <ListRow
            leading={<DatabaseBackup size={20} strokeWidth={1.8} />}
            leadingClassName="bg-sage"
            title="Back up now"
            subtitle={lastBackup ? `Last backup ${daysAgoLabel(lastBackup)}` : 'Save everything to a file'}
            value={<ChevronRight size={20} strokeWidth={1.8} className="text-muted" aria-hidden />}
            onClick={() => {
              if (!exporting) void exportNow()
            }}
            ariaLabel={`Back up now. ${lastBackup ? `Last backup ${daysAgoLabel(lastBackup)}` : 'No backup yet'}`}
          />
          <ListRow
            leading={<FileUp size={20} strokeWidth={1.8} />}
            title="Restore from a backup"
            subtitle="Merge or replace from a file"
            value={<ChevronRight size={20} strokeWidth={1.8} className="text-muted" aria-hidden />}
            onClick={() => fileInput.current?.click()}
          />
        </Card>
        <p className="px-1 text-[13px] text-muted">
          Backups include your log, My Foods, saved meals, weight, exercise and settings. Keep one somewhere other than this phone.
        </p>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void openBackupFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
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
        <div className="flex flex-col gap-2.5 px-1 text-[13px] text-muted">
          <h3 className="text-[14px] font-semibold text-ink">Data sources</h3>
          <p>
            <span className="font-medium text-ink">Food database:</span> Australian Food Composition Database – Release 3 (December 2025).
            © Food Standards Australia New Zealand, used under{' '}
            <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
              CC BY 4.0
            </a>
            . Energy converted from kJ; values per 100 g, or per 100 mL for drinks. FSANZ does not endorse this app.{' '}
            <a
              className="underline underline-offset-2"
              href="https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd"
              target="_blank"
              rel="noopener noreferrer"
            >
              About the AFCD
            </a>
          </p>
          <p>
            <span className="font-medium text-ink">Serving sizes:</span> AUSNUT 2023 – Food measures. © Food Standards Australia New
            Zealand, used under CC BY 4.0. Sizes like “medium apple” are typical weights; a few foods share them with a close variety.{' '}
            <a
              className="underline underline-offset-2"
              href="https://www.foodstandards.gov.au/science-data/food-nutrient-databases/ausnut/food-measures"
              target="_blank"
              rel="noopener noreferrer"
            >
              About the food measures
            </a>
          </p>
          <p>
            <span className="font-medium text-ink">Barcodes:</span> product data from{' '}
            <a className="underline underline-offset-2" href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">
              Open Food Facts
            </a>
            , available under the{' '}
            <a className="underline underline-offset-2" href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">
              Open Database License
            </a>
            . Only the barcode is sent, and only when you scan a new product.
          </p>
          <p>
            <span className="font-medium text-ink">Exercise:</span> MET values from the 2024 Adult Compendium of Physical Activities
            (pacompendium.com); estimates are MET × body weight × hours.
          </p>
        </div>
      </section>

      <TargetsSheet open={editingTargets} onClose={() => setEditingTargets(false)} />
      <ImportSheet backup={restoring} onClose={() => setRestoring(null)} />
    </div>
  )
}
