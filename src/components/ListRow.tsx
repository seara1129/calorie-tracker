import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cx } from '../lib/format'

interface CheckRowProps {
  leading: ReactNode
  title: string
  subtitle?: string
  value?: ReactNode
  checked: boolean
  onToggle: () => void
}

/** Selectable row with a circular check at the right (filled black with a lime tick when selected). */
export function CheckRow({ leading, title, subtitle, value, checked, onToggle }: CheckRowProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-[72px] w-full items-center gap-3.5 px-4 py-3 text-left transition-colors active:bg-cream/70"
    >
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] leading-snug font-semibold">{title}</span>
        {subtitle && <span className="block truncate text-[14px] text-muted">{subtitle}</span>}
      </span>
      {value !== undefined && <span className="tnum shrink-0 text-[15px] font-medium">{value}</span>}
      <span
        aria-hidden
        className={cx(
          'grid size-7 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-150',
          checked ? 'border-ink bg-ink text-lime' : 'border-line bg-card',
        )}
      >
        {checked && <Check size={16} strokeWidth={2.6} />}
      </span>
    </button>
  )
}

interface Props {
  /** Icon (wrapped in a cream circle) or, with `leadingBare`, a ready-made circle such as FoodAvatar. */
  leading: ReactNode
  leadingClassName?: string
  leadingBare?: boolean
  title: string
  subtitle?: string
  /** Right-aligned value, e.g. "210 kcal". */
  value?: ReactNode
  /** Extra control at the far right (kept outside the row's button). */
  trailing?: ReactNode
  /** Makes the row (minus `trailing`) a button. */
  onClick?: () => void
  ariaLabel?: string
  compact?: boolean
  /** Let long titles wrap to two lines instead of truncating (database food names). */
  wrapTitle?: boolean
}

/** Row: circular leading mark, name with grey subtitle, right-aligned value, optional trailing control. */
export function ListRow({ leading, leadingClassName, leadingBare, title, subtitle, value, trailing, onClick, ariaLabel, compact, wrapTitle }: Props) {
  const lead = leadingBare ? (
    leading
  ) : (
    <span aria-hidden className={cx('grid size-12 shrink-0 place-items-center rounded-full bg-cream', leadingClassName)}>
      {leading}
    </span>
  )

  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        <span className={cx('text-[16px] leading-snug font-semibold', wrapTitle ? 'line-clamp-2' : 'block truncate')}>{title}</span>
        {subtitle && <span className="block truncate text-[14px] text-muted">{subtitle}</span>}
      </span>
      {value !== undefined && <span className="tnum shrink-0 text-[15px] font-medium">{value}</span>}
    </>
  )

  return (
    <div className={cx('flex items-center gap-3 px-4', compact ? 'min-h-16 py-2' : 'min-h-[72px] py-3')}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          aria-label={ariaLabel}
          className="-my-2 -ml-2 flex min-w-0 flex-1 items-center gap-3.5 rounded-2xl py-2 pl-2 text-left transition-colors active:bg-cream/70"
        >
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3.5">{body}</div>
      )}
      {trailing}
    </div>
  )
}
