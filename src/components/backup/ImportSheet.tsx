import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Info } from 'lucide-react'
import { Accent, Sheet, SheetHeader } from '../Sheet'
import { useToast } from '../Toast'
import { Card, PrimaryButton } from '../ui'
import { db } from '../../db/db'
import { countRecords, importBackup, restoreSnapshot, type ParsedBackup } from '../../db/backup'
import { cx, formatInt } from '../../lib/format'

const TITLE_ID = 'import-title'

type Mode = 'merge' | 'replace'

const plural = (n: number, one: string, many = `${one}s`) => `${formatInt(n)} ${n === 1 ? one : many}`

function describe(c: ReturnType<typeof countRecords>): string[] {
  return [
    plural(c.entries, 'food entry', 'food entries'),
    plural(c.foods, 'food in My Foods', 'foods in My Foods'),
    plural(c.savedMeals, 'saved meal'),
    plural(c.weights, 'weigh-in'),
    plural(c.exercises, 'exercise session'),
  ]
}

const exportedLabel = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(
        new Date(iso),
      )
    : 'an unknown date'

/** Preview a backup file, then merge it in or replace everything with it. Undo afterwards. */
export function ImportSheet({ backup, onClose }: { backup: ParsedBackup | null; onClose: () => void }) {
  return (
    <Sheet open={backup !== null} onClose={onClose} labelledBy={TITLE_ID}>
      {backup && <ImportForm backup={backup} onClose={onClose} />}
    </Sheet>
  )
}

function ImportForm({ backup, onClose }: { backup: ParsedBackup; onClose: () => void }) {
  const toast = useToast()
  const [mode, setMode] = useState<Mode>('merge')
  const [busy, setBusy] = useState(false)
  const incoming = countRecords(backup.data)
  const empty = Object.values(incoming).every((n) => n === 0) && backup.data.settings.length === 0

  const current = useLiveQuery(async () => ({
    entries: await db.entries.count(),
    foods: await db.foods.where('archived').equals(0).count(),
    savedMeals: await db.savedMeals.where('archived').equals(0).count(),
    weights: await db.weights.count(),
    exercises: await db.exercises.count(),
  }))
  const phoneHasData = current !== undefined && Object.values(current).some((n) => n > 0)

  const run = async () => {
    setBusy(true)
    try {
      const before = await importBackup(backup.data, mode)
      onClose()
      toast({
        message: mode === 'merge' ? 'Backup merged' : 'Data replaced from backup',
        action: { label: 'Undo', onAction: () => void restoreSnapshot(before) },
      })
    } catch {
      setBusy(false)
      toast({ message: 'Couldn’t restore this backup. Nothing was changed.' })
    }
  }

  return (
    <div className="flex flex-col gap-5 px-5 pt-4 pb-4">
      <SheetHeader id={TITLE_ID} onClose={onClose} title={<>Restore a <Accent>backup</Accent></>} />

      <Card className="flex flex-col gap-3 p-4">
        <p className="text-[15px] text-muted">
          Saved <span className="font-medium text-ink">{exportedLabel(backup.exportedAt)}</span>
        </p>
        <ul className="flex flex-col gap-1.5 text-[15px]">
          {describe(incoming).map((line) => (
            <li key={line} className="tnum flex items-center gap-2.5">
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-ink/40" />
              {line}
            </li>
          ))}
        </ul>
        {backup.skipped > 0 && (
          <p className="flex items-start gap-2 rounded-2xl bg-cream px-3 py-2.5 text-[14px] text-muted">
            <Info size={16} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden />
            {plural(backup.skipped, 'item')} in the file couldn’t be read and will be left out.
          </p>
        )}
      </Card>

      {empty ? (
        <p className="px-1 text-[15px] text-muted">This backup has nothing in it, so there’s nothing to restore.</p>
      ) : (
        <>
          <div role="radiogroup" aria-label="How to restore" className="flex flex-col gap-2.5">
            <ModeOption
              checked={mode === 'merge'}
              onSelect={() => setMode('merge')}
              title="Merge"
              text="Add what’s missing. Where both have the same item, the latest edit wins. Your settings stay as they are."
            />
            <ModeOption
              checked={mode === 'replace'}
              onSelect={() => setMode('replace')}
              title="Replace"
              text="Clear this phone’s data, then load the backup exactly as it was saved."
            />
          </div>

          {mode === 'replace' && phoneHasData && current && (
            <p className="px-1 text-[14px] text-muted">
              This removes what’s on this phone now ({describe(current).slice(0, 2).join(', ')} and the rest). You can undo straight after.
            </p>
          )}

          <PrimaryButton onClick={() => void run()} disabled={busy}>
            {mode === 'merge' ? 'Merge backup' : 'Replace my data'}
          </PrimaryButton>
        </>
      )}
    </div>
  )
}

function ModeOption({ checked, onSelect, title, text }: { checked: boolean; onSelect: () => void; title: string; text: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cx(
        'flex items-start gap-3.5 rounded-tile border-[1.5px] bg-card p-4 text-left transition-colors duration-150',
        checked ? 'border-ink' : 'border-transparent shadow-soft',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{title}</span>
        <span className="mt-0.5 block text-[14px] text-muted">{text}</span>
      </span>
      <span
        aria-hidden
        className={cx(
          'mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-150',
          checked ? 'border-ink bg-ink text-lime' : 'border-line bg-card',
        )}
      >
        {checked && <Check size={16} strokeWidth={2.6} />}
      </span>
    </button>
  )
}
