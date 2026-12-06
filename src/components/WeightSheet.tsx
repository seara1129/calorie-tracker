import { useEffect, useState } from 'react'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { Accent, Sheet, SheetHeader } from './Sheet'
import { useToast } from './Toast'
import { Field, NumberInput, numberText, parseNumber } from './fields'
import { GhostButton, IconButton, PrimaryButton } from './ui'
import { db } from '../db/db'
import { deleteWeight, restoreWeight, setWeight } from '../db/weights'
import { formatDMY, isDayKey, todayKey } from '../lib/dates'

const TITLE_ID = 'weight-title'

/** Log or edit the weigh-in for a day (one per day). */
export function WeightSheet({ day, onClose }: { day: string | null; onClose: () => void }) {
  return (
    <Sheet open={!!day} onClose={onClose} labelledBy={TITLE_ID}>
      {day && <WeightForm key={day} initialDay={day} onClose={onClose} />}
    </Sheet>
  )
}

function WeightForm({ initialDay, onClose }: { initialDay: string; onClose: () => void }) {
  const toast = useToast()
  const today = todayKey()
  const [day, setDay] = useState(initialDay)
  const [text, setText] = useState('')
  const [exists, setExists] = useState(false)
  const [error, setError] = useState<string>()

  // Prefill with that day's weigh-in, or the latest one before it as a starting point.
  useEffect(() => {
    let alive = true
    void (async () => {
      const own = await db.weights.get(day)
      const prev = own ?? (await db.weights.where('day').below(day).last())
      if (!alive) return
      setExists(!!own)
      setText(prev ? numberText(prev.kg, 2) : '')
      setError(undefined)
    })()
    return () => {
      alive = false
    }
  }, [day])

  const kg = parseNumber(text)
  const nudge = (by: number) => {
    const base = kg !== null && !Number.isNaN(kg) ? kg : 70
    setText(numberText(Math.round((base + by) * 10) / 10, 1))
    setError(undefined)
  }

  const save = async () => {
    if (kg === null || Number.isNaN(kg) || kg < 20 || kg > 400) {
      setError('Enter your weight in kg, between 20 and 400')
      return
    }
    const previous = await setWeight(day, kg)
    onClose()
    toast({
      message: previous ? `Updated ${formatDMY(day)} weigh-in` : 'Weight saved',
      action: { label: 'Undo', onAction: () => void restoreWeight(day, previous) },
    })
  }

  const remove = async () => {
    const previous = await db.weights.get(day)
    await deleteWeight(day)
    onClose()
    toast({ message: `Deleted ${formatDMY(day)} weigh-in`, action: { label: 'Undo', onAction: () => void restoreWeight(day, previous) } })
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5 px-5 pt-4 pb-4"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <SheetHeader id={TITLE_ID} onClose={onClose} title={<>{exists ? 'Edit' : 'Log'} <Accent>weight</Accent></>} />
      <p className="-mt-3 px-1 text-[15px] text-muted">One weigh-in per day. Weigh at a similar time each day for the steadiest trend.</p>

      <Field label="Date">
        {({ inputId }) => (
          <input
            id={inputId}
            type="date"
            value={day}
            max={today}
            onChange={(e) => {
              if (isDayKey(e.target.value) && e.target.value <= today) setDay(e.target.value)
            }}
            className="h-14 w-full rounded-2xl border border-line bg-card px-4 text-[17px] focus:outline-2 focus:outline-offset-2 focus:outline-ink"
          />
        )}
      </Field>

      <Field label="Weight" error={error}>
        {({ inputId, describedBy, invalid }) => (
          <div className="flex items-center gap-2">
            <IconButton label="Minus 0.1 kg" tone="white" onClick={() => nudge(-0.1)} className="size-14">
              <Minus size={22} strokeWidth={1.9} aria-hidden />
            </IconButton>
            <div className="min-w-0 flex-1">
              <NumberInput
                id={inputId}
                aria-describedby={describedBy}
                invalid={invalid}
                suffix="kg"
                value={text}
                onChange={(v) => {
                  setText(v)
                  setError(undefined)
                }}
                onFocus={(e) => e.currentTarget.select()}
                className="tnum text-center text-[26px] font-semibold"
              />
            </div>
            <IconButton label="Plus 0.1 kg" tone="white" onClick={() => nudge(0.1)} className="size-14">
              <Plus size={22} strokeWidth={1.9} aria-hidden />
            </IconButton>
          </div>
        )}
      </Field>

      <div className="flex flex-col gap-2 pt-1">
        <PrimaryButton type="submit">{exists ? 'Save changes' : 'Save weight'}</PrimaryButton>
        {exists && (
          <GhostButton onClick={() => void remove()}>
            <Trash2 size={18} aria-hidden /> Delete weigh-in
          </GhostButton>
        )}
      </div>
    </form>
  )
}
