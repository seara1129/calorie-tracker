import { cx } from '../lib/format'
import { energyNumber, formatGrams, type EnergyUnit, type Nutrients } from '../lib/nutrition'

/** White card: big energy number with protein / carbs / fat in pastel pills. */
export function NutritionSummary({ totals, energyUnit, caption }: { totals: Nutrients | null; energyUnit: EnergyUnit; caption?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-card px-4 pt-5 pb-4 shadow-soft">
      <p className="flex items-baseline gap-1.5" aria-live="polite">
        <span className="tnum text-[48px] leading-none font-bold tracking-[-0.04em]">{totals ? energyNumber(totals.kcal, energyUnit) : '–'}</span>
        <span className="text-[15px] text-muted">{energyUnit}</span>
      </p>
      {caption && <p className="-mt-1.5 text-[14px] text-muted">{caption}</p>}
      <div className="grid w-full grid-cols-3 gap-2">
        {(
          [
            ['Protein', totals?.protein, 'bg-mist'],
            ['Carbs', totals?.carbs, 'bg-sage'],
            ['Fat', totals?.fat, 'bg-peach'],
          ] as const
        ).map(([label, grams, tone]) => (
          <p key={label} className={cx('flex flex-col rounded-2xl px-3 py-2.5', tone)}>
            <span className="text-[13px] text-muted">{label}</span>
            <span className="tnum text-[17px] font-semibold">{grams === undefined ? '–' : formatGrams(grams)}</span>
          </p>
        ))}
      </div>
    </div>
  )
}
