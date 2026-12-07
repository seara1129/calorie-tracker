import { Trash2 } from 'lucide-react'
import { Sheet, SheetHeader } from './Sheet'
import { useToast } from './Toast'
import { GhostButton } from './ui'
import { AmountForm } from './add/AmountForm'
import { QuickForm } from './add/QuickForm'
import type { Entry } from '../db/db'
import { deleteEntry, restoreEntry, updateEntry, updateQuickEntry } from '../db/entries'
import { useEnergyUnit } from '../db/settings'
import { describeBasis, formatEnergy } from '../lib/nutrition'

const TITLE_ID = 'entry-title'
const timeFmt = new Intl.DateTimeFormat('en-AU', { hour: 'numeric', minute: '2-digit' })

interface Props {
  entry: Entry | null
  onClose: () => void
}

/** Edit or delete a logged item. Changing the amount rescales its nutrition. */
export function EntrySheet({ entry, onClose }: Props) {
  const energyUnit = useEnergyUnit()
  const toast = useToast()

  const remove = async (e: Entry) => {
    await deleteEntry(e.id)
    onClose()
    toast({ message: `Deleted ${e.name}`, action: { label: 'Undo', onAction: () => void restoreEntry(e) } })
  }

  const footer = (e: Entry) => (
    <GhostButton onClick={() => void remove(e)}>
      <Trash2 size={18} aria-hidden /> Delete entry
    </GhostButton>
  )

  return (
    <Sheet open={!!entry} onClose={onClose} labelledBy={TITLE_ID}>
      {entry && (
        <div key={entry.id} className="flex flex-col gap-5 px-5 pt-4 pb-4">
          <SheetHeader id={TITLE_ID} onClose={onClose} title={entry.name} />
          <p className="-mt-3 px-1 text-[14px] text-muted">
            {entry.kind === 'quick'
              ? `Quick add · logged ${timeFmt.format(entry.createdAt)}`
              : `${formatEnergy(entry.ref.per.kcal, energyUnit)} ${describeBasis(entry.ref)} · logged ${timeFmt.format(entry.createdAt)}`}
          </p>

          {entry.kind === 'quick' ? (
            <QuickForm
              energyUnit={energyUnit}
              initial={{ nutrients: entry, name: entry.name === 'Quick add' ? '' : entry.name, meal: entry.meal }}
              submitLabel={() => 'Save changes'}
              onSubmit={async (values) => {
                await updateQuickEntry(entry, values)
                onClose()
                toast({ message: 'Entry updated' })
              }}
              footer={footer(entry)}
            />
          ) : (
            <AmountForm
              foodRef={entry.ref}
              energyUnit={energyUnit}
              initial={{ amount: entry.amount, unit: entry.amountUnit, meal: entry.meal }}
              submitLabel={() => 'Save changes'}
              onSubmit={async (values) => {
                await updateEntry(entry, { amount: values.amount, amountUnit: values.unit, meal: values.meal, serving: values.serving })
                onClose()
                toast({ message: 'Entry updated' })
              }}
              footer={footer(entry)}
            />
          )}
        </div>
      )}
    </Sheet>
  )
}
