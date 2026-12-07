import { DatabaseBackup } from 'lucide-react'
import { Card, GhostButton } from '../ui'
import { useExportBackup } from './useExportBackup'
import { snoozeBackupReminder, useBackupDue } from '../../db/backup'
import { daysAgoLabel } from '../../lib/dates'

/** Gentle nudge on Today when the last backup is 14+ days old. "Not now" hides it for a few days. */
export function BackupReminder() {
  const state = useBackupDue()
  const [exportNow, busy] = useExportBackup()
  if (!state?.due) return null

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3.5">
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-sage">
          <DatabaseBackup size={20} strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="text-[16px] leading-snug font-semibold">Time for a backup</h2>
          <p className="mt-0.5 text-[14px] text-muted">
            {state.lastAt ? `Your last one was ${daysAgoLabel(state.lastAt)}.` : 'You haven’t saved one yet.'} It keeps a copy of your log
            safe if this phone is lost or reset.
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void exportNow()}
          disabled={busy}
          className="on-dark h-12 flex-1 rounded-full bg-ink text-[15px] font-semibold text-cream transition-transform active:scale-[0.98] disabled:opacity-50"
        >
          Back up now
        </button>
        <GhostButton onClick={snoozeBackupReminder} className="px-4">
          Not now
        </GhostButton>
      </div>
    </Card>
  )
}
