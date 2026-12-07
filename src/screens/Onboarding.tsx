import { useEffect, useId, useState } from 'react'
import { Beef, CircleAlert, Droplet, Minus, Plus, Wheat, type LucideIcon } from 'lucide-react'
import { DottedRing } from '../components/CalorieRing'
import { Accent } from '../components/Sheet'
import { Logo } from '../components/Logo'
import { numberText, parseNumber, Segmented } from '../components/fields'
import { GhostButton, IconButton, PrimaryButton } from '../components/ui'
import { setSetting, useSetting, useTargets } from '../db/settings'
import { cx, formatInt } from '../lib/format'
import { formatEnergy, fromKcal, toKcal, type EnergyUnit } from '../lib/nutrition'
import type { Targets } from '../lib/targets'

type Macro = 'protein' | 'carbs' | 'fat'

const MACROS: ReadonlyArray<{ key: Macro; label: string; icon: LucideIcon; tone: string }> = [
  { key: 'protein', label: 'Protein', icon: Beef, tone: 'bg-mist' },
  { key: 'carbs', label: 'Carbs', icon: Wheat, tone: 'bg-sage' },
  { key: 'fat', label: 'Fat', icon: Droplet, tone: 'bg-peach' },
]

const STEP: Record<EnergyUnit, number> = { kcal: 50, kJ: 200 }
/** Above this many "kcal" the number is probably kJ copied from somewhere. */
const LIKELY_KJ = 4500

/** First run: the Today ring with your daily target inside, plus macros. Skippable. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const { targets, loading } = useTargets()
  const unit = useSetting('energyUnit')

  return (
    <main className="mx-auto flex min-h-dvh max-w-[430px] flex-col px-5 pt-safe pb-safe">
      <header className="flex h-12 items-center gap-2.5">
        <Logo size={40} />
        <span className="text-[19px] font-semibold tracking-[-0.01em]">Calories</span>
      </header>

      {/* Wait for saved values (a reinstall can already have targets) before filling the form. */}
      {!loading && unit !== undefined && <SetupForm initial={targets} initialUnit={unit ?? 'kcal'} onDone={onDone} />}
    </main>
  )
}

interface FormProps {
  initial: Targets
  initialUnit: EnergyUnit
  onDone: () => void
}

function SetupForm({ initial, initialUnit, onDone }: FormProps) {
  const energyId = useId()
  const energyNoteId = useId()
  const [unit, setUnit] = useState(initialUnit)
  const [energy, setEnergy] = useState(() => numberText(fromKcal(initial.kcal, initialUnit), 0))
  // A typed number may be copied from a label or a dietitian, so switching units re-labels it.
  // The prefilled or stepped number is ours, so switching converts it.
  const [typed, setTyped] = useState(false)
  const [grams, setGrams] = useState<Record<Macro, string>>({
    protein: numberText(initial.protein, 0),
    carbs: numberText(initial.carbs, 0),
    fat: numberText(initial.fat, 0),
  })
  const [errors, setErrors] = useState<{ energy?: string; macros?: string }>({})
  const [sweep, setSweep] = useState(0)
  const [editing, setEditing] = useState(false)

  // Fill the ring once on arrival (instant under reduced motion: the transition is motion-safe).
  useEffect(() => {
    const t = window.setTimeout(() => setSweep(1), 150)
    return () => window.clearTimeout(t)
  }, [])

  const energyValue = parseNumber(energy)
  const validEnergy = energyValue !== null && !Number.isNaN(energyValue) && energyValue > 0 ? energyValue : null

  const gramsOf = (k: Macro) => {
    const g = parseNumber(grams[k])
    return g !== null && !Number.isNaN(g) && g >= 0 ? g : null
  }
  const macroKcal = MACROS.reduce((sum, m) => sum + (gramsOf(m.key) ?? 0) * (m.key === 'fat' ? 9 : 4), 0)

  const switchUnit = (next: EnergyUnit) => {
    if (next === unit) return
    if (!typed && validEnergy !== null) {
      const kcal = toKcal(validEnergy, unit)
      const step = STEP[next]
      setEnergy(String(Math.round(fromKcal(kcal, next) / step) * step))
    }
    setUnit(next)
    setErrors((e) => ({ ...e, energy: undefined }))
    void setSetting('energyUnit', next)
  }

  const stepBy = (dir: 1 | -1) => {
    const step = STEP[unit]
    const v = validEnergy ?? fromKcal(initial.kcal, unit)
    // Snap to the step grid so 8,368 kJ goes to 8,400 / 8,200, not 8,568.
    const next = dir === 1 ? (Math.floor(v / step) + 1) * step : (Math.ceil(v / step) - 1) * step
    setEnergy(String(Math.max(step, next)))
    setTyped(false)
    setErrors((e) => ({ ...e, energy: undefined }))
  }

  const submit = async () => {
    const e: typeof errors = {}
    if (validEnergy === null) e.energy = `Enter your daily ${unit}, above 0`
    if (MACROS.some((m) => gramsOf(m.key) === null)) e.macros = 'Grams for each, 0 or more'
    setErrors(e)
    if (validEnergy === null || e.macros) return
    await setSetting('targets', {
      kcal: Math.round(toKcal(validEnergy, unit)),
      protein: gramsOf('protein') ?? 0,
      carbs: gramsOf('carbs') ?? 0,
      fat: gramsOf('fat') ?? 0,
    })
    onDone()
  }

  const looksLikeKj = typed && unit === 'kcal' && validEnergy !== null && validEnergy >= LIKELY_KJ
  const energyNote = errors.energy ?? (looksLikeKj ? `That’s a lot of kcal. If it’s kJ, tap kJ.` : undefined)

  return (
    <form
      noValidate
      className="flex flex-1 flex-col"
      onSubmit={(ev) => {
        ev.preventDefault()
        void submit()
      }}
    >
      <h1 className="mt-6 text-[34px] leading-[1.1] font-medium tracking-[-0.03em] text-balance">
        Set your daily <Accent>target</Accent>
      </h1>

      <DottedRing progress={sweep} className="mt-4 max-w-[min(270px,36dvh)]">
        <div className="absolute inset-[25%] flex flex-col items-center justify-center rounded-full bg-card shadow-lift">
          <label htmlFor={energyId} className="sr-only">
            Daily energy target in {unit}
          </label>
          <input
            id={energyId}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="done"
            // Grouped ("1,800") at rest; raw digits while typing.
            value={!editing && validEnergy !== null ? formatInt(validEnergy) : energy}
            aria-invalid={!!errors.energy || undefined}
            aria-describedby={energyNote ? energyNoteId : undefined}
            onChange={(ev) => {
              setEnergy(ev.target.value.replace(/[^\d.,]/g, ''))
              setTyped(true)
              setErrors((e) => ({ ...e, energy: undefined }))
            }}
            onFocus={(ev) => {
              setEditing(true)
              const input = ev.target
              requestAnimationFrame(() => input.select())
            }}
            onBlur={() => setEditing(false)}
            className="tnum w-[85%] rounded-xl bg-transparent text-center text-[34px] leading-none font-bold tracking-[-0.03em] focus:outline-2 focus:outline-offset-4 focus:outline-ink"
          />
          <span aria-hidden className="mt-1.5 text-[14px] text-muted">
            {unit} a day
          </span>
        </div>
      </DottedRing>

      <div className="mt-4 flex items-center justify-center gap-4">
        <IconButton label={`${STEP[unit]} ${unit} less`} onClick={() => stepBy(-1)}>
          <Minus size={20} strokeWidth={2} aria-hidden />
        </IconButton>
        <Segmented
          label="Energy unit"
          options={[
            { value: 'kcal', label: 'kcal' },
            { value: 'kJ', label: 'kJ' },
          ]}
          value={unit}
          onChange={switchUnit}
        />
        <IconButton label={`${STEP[unit]} ${unit} more`} onClick={() => stepBy(1)}>
          <Plus size={20} strokeWidth={2} aria-hidden />
        </IconButton>
      </div>

      {energyNote && (
        <p
          id={energyNoteId}
          role={errors.energy ? 'alert' : 'status'}
          className={cx(
            'mt-3 flex items-start justify-center gap-1.5 text-center text-[14px]',
            errors.energy ? 'font-medium text-warn' : 'text-muted',
          )}
        >
          {errors.energy && <CircleAlert size={16} strokeWidth={2} className="mt-px shrink-0" aria-hidden />}
          {energyNote}
        </p>
      )}

      <fieldset className="mt-6">
        <legend className="sr-only">Daily macros in grams</legend>
        <div className="grid grid-cols-3 gap-2">
          {MACROS.map((m) => (
            <MacroInput
              key={m.key}
              label={m.label}
              icon={m.icon}
              tone={m.tone}
              value={grams[m.key]}
              invalid={!!errors.macros && gramsOf(m.key) === null}
              onChange={(v) => {
                setGrams((s) => ({ ...s, [m.key]: v }))
                setErrors((e) => ({ ...e, macros: undefined }))
              }}
            />
          ))}
        </div>
      </fieldset>
      <p
        role={errors.macros ? 'alert' : undefined}
        className={cx('mt-2.5 px-1 text-[14px]', errors.macros ? 'flex items-start gap-1.5 font-medium text-warn' : 'text-muted')}
      >
        {errors.macros ? (
          <>
            <CircleAlert size={16} strokeWidth={2} className="mt-px shrink-0" aria-hidden />
            {errors.macros}
          </>
        ) : (
          <>
            {macroKcal > 0 && `Macros add up to about ${formatEnergy(macroKcal, unit)}. `}
            Your own numbers; change them any time in Settings.
          </>
        )}
      </p>

      <div className="mt-auto flex flex-col gap-1 pt-6">
        <PrimaryButton type="submit">Start logging</PrimaryButton>
        <GhostButton onClick={onDone}>Skip for now</GhostButton>
      </div>
    </form>
  )
}

interface MacroInputProps {
  label: string
  icon: LucideIcon
  tone: string
  value: string
  invalid: boolean
  onChange: (value: string) => void
}

/** Pastel macro tile with a grams input, matching the Today tiles. */
function MacroInput({ label, icon: Icon, tone, value, invalid, onChange }: MacroInputProps) {
  const id = useId()
  return (
    <div className={cx('flex min-w-0 flex-col gap-2 rounded-tile p-2.5', tone)}>
      <label htmlFor={id} className="flex min-w-0 items-center gap-1.5 px-1 pt-0.5 text-[14px] text-muted">
        <Icon size={15} strokeWidth={1.8} className="shrink-0 text-ink" aria-hidden />
        <span className="truncate">{label}</span>
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          value={value}
          aria-invalid={invalid || undefined}
          onChange={(ev) => onChange(ev.target.value.replace(/[^\d.,]/g, ''))}
          onFocus={(ev) => ev.target.select()}
          className={cx(
            'tnum h-12 w-full rounded-2xl border bg-card/80 pr-7 pl-3 text-[20px] font-bold tracking-[-0.02em] focus:outline-2 focus:outline-offset-2 focus:outline-ink',
            invalid ? 'border-warn' : 'border-transparent',
          )}
        />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-[14px] text-muted">
          g
        </span>
      </div>
    </div>
  )
}
