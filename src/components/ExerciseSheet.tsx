import { useEffect, useRef, useState } from 'react'
import { Flame, Trash2 } from 'lucide-react'
import { ActivityIcon } from './ActivityIcon'
import { ListRow } from './ListRow'
import { Accent, Sheet, SheetHeader } from './Sheet'
import { useToast } from './Toast'
import { Field, NumberInput, SearchField, Segmented, Switch, TextInput, numberText, parseNumber } from './fields'
import { Card, Chip, GhostButton, PrimaryButton, SectionHeader } from './ui'
import type { Exercise } from '../db/db'
import { deleteExercise, logExercise, restoreExercise, updateExercise, useRecentActivityCodes, type ExerciseInput } from '../db/exercises'
import { useEnergyUnit } from '../db/settings'
import { useWeightAsOf } from '../db/weights'
import {
  ACTIVITIES,
  ACTIVITY_GROUPS,
  FALLBACK_WEIGHT_KG,
  activityByCode,
  estimateKcal,
  searchActivities,
  type Activity,
} from '../lib/activities'
import { formatInt } from '../lib/format'
import { energyNumber, fromKcal, toKcal, type EnergyUnit } from '../lib/nutrition'

const TITLE_ID = 'exercise-title'
const MINUTE_PRESETS = [15, 30, 45, 60, 90]

export type ExerciseTarget = { exercise?: Exercise } | null

/** Log a session, or edit one. */
export function ExerciseSheet({ day, target, onClose }: { day: string; target: ExerciseTarget; onClose: () => void }) {
  return (
    <Sheet open={!!target} onClose={onClose} labelledBy={TITLE_ID} full={!target?.exercise}>
      {target && <ExerciseFlow key={target.exercise?.id ?? 'new'} day={target.exercise?.day ?? day} editing={target.exercise} onClose={onClose} />}
    </Sheet>
  )
}

/** null activity = "Other": the user types the energy. */
type Step = { name: 'pick' } | { name: 'form'; activity: Activity | null }

function ExerciseFlow({ day, editing, onClose }: { day: string; editing?: Exercise; onClose: () => void }) {
  const [step, setStep] = useState<Step>(editing ? { name: 'form', activity: activityByCode(editing.activityCode) ?? null } : { name: 'pick' })
  const rootRef = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    rootRef.current?.closest('.sheet-panel')?.scrollTo({ top: 0 })
    document.getElementById(TITLE_ID)?.focus({ preventScroll: true })
  }, [step])

  return (
    <div ref={rootRef} className="flex flex-col gap-5 px-5 pt-4 pb-4">
      {step.name === 'pick' ? (
        <ActivityPicker onClose={onClose} onPick={(activity) => setStep({ name: 'form', activity })} />
      ) : (
        <ExerciseForm
          day={day}
          activity={step.activity}
          editing={editing}
          onBack={editing ? undefined : () => setStep({ name: 'pick' })}
          onClose={onClose}
        />
      )}
    </div>
  )
}

function ActivityPicker({ onPick, onClose }: { onPick: (a: Activity | null) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const recentCodes = useRecentActivityCodes()
  const searching = query.trim().length > 0
  const recent = (recentCodes ?? []).map(activityByCode).filter((a): a is Activity => !!a)

  const row = (a: Activity) => (
    <ListRow
      key={a.code}
      leading={<ActivityIcon code={a.code} />}
      leadingClassName="bg-mist"
      title={a.name}
      subtitle={`MET ${a.met}`}
      onClick={() => onPick(a)}
    />
  )

  return (
    <>
      <SheetHeader id={TITLE_ID} onClose={onClose} title={<>Log <Accent>exercise</Accent></>} />
      <SearchField value={query} onChange={setQuery} placeholder="Search activities" />

      {searching ? (
        <>
          {searchActivities(query).length > 0 ? (
            <Card className="divide-y divide-line">{searchActivities(query).map(row)}</Card>
          ) : (
            <p className="px-1 text-[15px] text-muted">No match. Use “Other activity” and type the energy.</p>
          )}
        </>
      ) : (
        recent.length > 0 && (
          <section className="flex flex-col gap-3">
            <SectionHeader title="Recent" />
            <Card className="divide-y divide-line">{recent.map(row)}</Card>
          </section>
        )
      )}

      <Card>
        <ListRow
          leading={<Flame size={20} strokeWidth={1.8} />}
          leadingClassName="bg-peach"
          title="Other activity"
          subtitle="Type the energy from your watch"
          onClick={() => onPick(null)}
        />
      </Card>

      {!searching &&
        ACTIVITY_GROUPS.map((g) => (
          <section key={g} className="flex flex-col gap-3">
            <SectionHeader title={g} />
            <Card className="divide-y divide-line">{ACTIVITIES.filter((a) => a.group === g).map(row)}</Card>
          </section>
        ))}

      <p className="px-1 text-[13px] text-muted">MET values: 2024 Adult Compendium of Physical Activities.</p>
    </>
  )
}

interface FormProps {
  day: string
  activity: Activity | null
  editing?: Exercise
  onBack?: () => void
  onClose: () => void
}

function ExerciseForm({ day, activity, editing, onBack, onClose }: FormProps) {
  const unit = useEnergyUnit()
  const toast = useToast()
  const asOf = useWeightAsOf(day)
  const custom = activity === null

  const [name, setName] = useState(editing?.name ?? '')
  const [minutes, setMinutes] = useState(numberText(editing?.minutes ?? 30, 0))
  const [manual, setManual] = useState(custom || !!editing?.manual)
  const [eUnit, setEUnit] = useState<EnergyUnit>(unit)
  const [energy, setEnergy] = useState(editing?.manual ? numberText(fromKcal(editing.kcal, unit), 0) : '')
  const [errors, setErrors] = useState<{ name?: string; minutes?: string; energy?: string }>({})

  // Editing keeps the weight the session was estimated with; new sessions use the latest weigh-in.
  const kg = editing?.weightKg ?? asOf?.kg ?? FALLBACK_WEIGHT_KG
  const noWeighIn = !editing?.weightKg && asOf === null
  const mins = parseNumber(minutes)
  const validMins = mins !== null && !Number.isNaN(mins) && mins > 0 ? mins : null
  const estimate = activity && validMins ? estimateKcal(activity.met, kg, validMins) : null

  const save = async () => {
    const e: typeof errors = {}
    if (custom && !name.trim()) e.name = 'Name the activity'
    if (validMins === null || validMins > 1440) e.minutes = 'Minutes, above 0'
    let kcal = estimate ?? 0
    if (manual) {
      const v = parseNumber(energy)
      if (v === null || Number.isNaN(v) || v < 0) e.energy = `Enter the ${eUnit} burned`
      else kcal = toKcal(v, eUnit)
    }
    setErrors(e)
    if (Object.keys(e).length || validMins === null) return

    const input: ExerciseInput = {
      activityCode: activity?.code,
      name: custom ? name.trim() : activity.name,
      minutes: validMins,
      met: activity?.met,
      weightKg: activity ? kg : undefined,
      kcal,
      manual,
    }
    if (editing) {
      await updateExercise(editing.id, input)
      onClose()
      toast({ message: 'Exercise updated', action: { label: 'Undo', onAction: () => void restoreExercise(editing) } })
    } else {
      const ex = await logExercise(day, input)
      onClose()
      toast({ message: `Logged ${ex.name}`, action: { label: 'Undo', onAction: () => void deleteExercise(ex.id) } })
    }
  }

  const shownKcal = manual ? (() => {
    const v = parseNumber(energy)
    return v !== null && !Number.isNaN(v) ? toKcal(v, eUnit) : null
  })() : estimate

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(ev) => {
        ev.preventDefault()
        void save()
      }}
    >
      <SheetHeader id={TITLE_ID} onBack={onBack} onClose={onClose} title={custom ? <>Other <Accent>activity</Accent></> : activity.name} />
      {!custom && <p className="-mt-3 px-1 text-[14px] text-muted">MET {activity.met} · {activity.group}</p>}

      {custom && (
        <Field label="Activity" error={errors.name}>
          {({ inputId, describedBy, invalid }) => (
            <TextInput id={inputId} aria-describedby={describedBy} invalid={invalid} value={name} onChange={setName} placeholder="e.g. Reformer class" autoComplete="off" />
          )}
        </Field>
      )}

      <Field label="Minutes" error={errors.minutes}>
        {({ inputId, describedBy, invalid }) => (
          <NumberInput
            id={inputId}
            aria-describedby={describedBy}
            invalid={invalid}
            suffix="min"
            value={minutes}
            onChange={(v) => {
              setMinutes(v)
              setErrors((er) => ({ ...er, minutes: undefined }))
            }}
            onFocus={(e) => e.currentTarget.select()}
          />
        )}
      </Field>
      <div role="group" aria-label="Quick durations" className="-mt-3 flex flex-wrap gap-1.5">
        {MINUTE_PRESETS.map((m) => (
          <Chip key={m} active={validMins === m} onClick={() => setMinutes(String(m))}>
            {m} min
          </Chip>
        ))}
      </div>

      <div className="flex flex-col items-center gap-1 rounded-card bg-card px-4 pt-5 pb-4 shadow-soft" aria-live="polite">
        <p className="flex items-baseline gap-1.5">
          <span className="tnum text-[48px] leading-none font-bold tracking-[-0.04em]">{shownKcal !== null ? energyNumber(shownKcal, unit) : '–'}</span>
          <span className="text-[15px] text-muted">{unit} burned</span>
        </p>
        {!manual && activity && (
          <p className="text-center text-[14px] text-muted">
            Estimate: MET {activity.met} × {kg.toFixed(1).replace(/\.0$/, '')} kg × {formatInt(validMins ?? 0)} min
            {noWeighIn && <span className="block">Using {FALLBACK_WEIGHT_KG} kg until you log a weigh-in</span>}
          </p>
        )}
        {manual && <p className="text-[14px] text-muted">Your own number</p>}
      </div>

      {!custom && (
        <div className="-my-1 flex items-center justify-between gap-3 px-1">
          <span className="text-[15px] font-medium">Enter my own number</span>
          <Switch
            label="Enter my own number"
            checked={manual}
            onChange={(v) => {
              setManual(v)
              if (v && !energy && estimate !== null) setEnergy(numberText(fromKcal(estimate, unit), 0))
              setErrors((er) => ({ ...er, energy: undefined }))
            }}
          />
        </div>
      )}

      {manual && (
        <Field label="Energy burned" error={errors.energy}>
          {({ inputId, describedBy, invalid }) => (
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <NumberInput
                  id={inputId}
                  aria-describedby={describedBy}
                  invalid={invalid}
                  value={energy}
                  onChange={(v) => {
                    setEnergy(v)
                    setErrors((er) => ({ ...er, energy: undefined }))
                  }}
                />
              </div>
              <Segmented
                label="Energy unit"
                className="h-14"
                options={[
                  { value: 'kcal', label: 'kcal' },
                  { value: 'kJ', label: 'kJ' },
                ]}
                value={eUnit}
                onChange={setEUnit}
              />
            </div>
          )}
        </Field>
      )}

      <div className="flex flex-col gap-2 pt-1">
        <PrimaryButton type="submit">{editing ? 'Save changes' : 'Save exercise'}</PrimaryButton>
        {editing && (
          <GhostButton
            onClick={async () => {
              await deleteExercise(editing.id)
              onClose()
              toast({ message: `Deleted ${editing.name}`, action: { label: 'Undo', onAction: () => void restoreExercise(editing) } })
            }}
          >
            <Trash2 size={18} aria-hidden /> Delete exercise
          </GhostButton>
        )}
      </div>
    </form>
  )
}
