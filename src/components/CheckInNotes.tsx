import { useMemo, useState } from 'react'
import { Stethoscope, X } from 'lucide-react'
import { Card, IconButton } from './ui'
import { useEnergyUnit, useTargets } from '../db/settings'
import { useWeights } from '../db/weights'
import { fastTrendLoss, LOW_TARGET_KCAL } from '../lib/guardrails'
import { formatEnergy } from '../lib/nutrition'
import { prefs } from '../lib/storage'
import { withTrend } from '../lib/trend'

const LOW_DISMISSED_KEY = 'note.lowTarget.dismissedFor'
const FAST_DISMISSED_KEY = 'note.fastLoss.dismissedAt'
const FAST_QUIET_MS = 14 * 86_400_000

type Kind = 'lowTarget' | 'fastLoss'

interface Props {
  today: string
  /** Which notes this screen may show. */
  kinds: readonly Kind[]
  onEditTargets?: () => void
}

/**
 * Calm, dismissible notes suggesting a check-in with a doctor. A low-target note stays hidden for
 * that exact target once dismissed; the weight-trend note comes back after two weeks if it still applies.
 */
export function CheckInNotes({ today, kinds, onEditTargets }: Props) {
  const { targets, isSet } = useTargets()
  const unit = useEnergyUnit()
  const weights = useWeights()
  const points = useMemo(() => withTrend(weights ?? []), [weights])
  const [lowDismissedFor, setLowDismissedFor] = useState(() => prefs.get(LOW_DISMISSED_KEY))
  const [fastDismissedAt, setFastDismissedAt] = useState(() => Number(prefs.get(FAST_DISMISSED_KEY)) || 0)

  const showLow = kinds.includes('lowTarget') && isSet && targets.kcal < LOW_TARGET_KCAL && lowDismissedFor !== String(targets.kcal)
  const showFast =
    kinds.includes('fastLoss') && Date.now() - fastDismissedAt > FAST_QUIET_MS && fastTrendLoss(points, today)

  if (!showLow && !showFast) return null

  return (
    <div className="flex flex-col gap-3">
      {showLow && (
        <Note
          text={`Your daily target is under ${formatEnergy(LOW_TARGET_KCAL, unit)}. Targets this low are best set with a doctor or dietitian, so it may be worth a check-in with one.`}
          action={onEditTargets ? { label: 'Edit targets', onClick: onEditTargets } : undefined}
          onDismiss={() => {
            prefs.set(LOW_DISMISSED_KEY, String(targets.kcal))
            setLowDismissedFor(String(targets.kcal))
          }}
        />
      )}
      {showFast && (
        <Note
          text="Your weight trend has dropped by more than 1% a week for two weeks. That’s quicker than usually recommended, so it may be worth checking in with your doctor."
          onDismiss={() => {
            const now = Date.now()
            prefs.set(FAST_DISMISSED_KEY, String(now))
            setFastDismissedAt(now)
          }}
        />
      )}
    </div>
  )
}

interface NoteProps {
  text: string
  action?: { label: string; onClick: () => void }
  onDismiss: () => void
}

function Note({ text, action, onDismiss }: NoteProps) {
  return (
    <Card className="flex items-start gap-3.5 p-4">
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-mist">
        <Stethoscope size={20} strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <h2 className="text-[16px] leading-snug font-semibold">A gentle check-in</h2>
        <p className="mt-0.5 text-[14px] text-muted">{text}</p>
        {action && (
          <button type="button" onClick={action.onClick} className="-ml-1 mt-1 h-11 px-1 text-[15px] font-semibold underline underline-offset-4">
            {action.label}
          </button>
        )}
      </div>
      <IconButton label="Dismiss note" tone="cream" size="sm" className="-mt-1 -mr-1" onClick={onDismiss}>
        <X size={18} aria-hidden />
      </IconButton>
    </Card>
  )
}
