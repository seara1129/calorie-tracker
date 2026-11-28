import type { ReactNode } from 'react'
import { cx } from '../lib/format'

interface Props {
  leading: ReactNode
  leadingClassName?: string
  title: string
  subtitle?: string
  trailing?: ReactNode
}

/** Row: circular leading icon, name with grey subtitle, right-aligned trailing slot. */
export function ListRow({ leading, leadingClassName, title, subtitle, trailing }: Props) {
  return (
    <div className="flex min-h-[72px] items-center gap-3.5 px-4 py-3">
      <span aria-hidden className={cx('grid size-12 shrink-0 place-items-center rounded-full bg-cream', leadingClassName)}>
        {leading}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] leading-snug font-semibold">{title}</p>
        {subtitle && <p className="truncate text-[14px] text-muted">{subtitle}</p>}
      </div>
      {trailing}
    </div>
  )
}
