import type { LucideIcon } from 'lucide-react'
import { cx, formatInt } from '../lib/format'

const tones = { mist: 'bg-mist', sage: 'bg-sage', peach: 'bg-peach' } as const

interface Props {
  label: string
  value: number
  target: number
  icon: LucideIcon
  tone: keyof typeof tones
}

/** Pastel macro tile: icon in a white circle, small label, big value with a small unit. */
export function MacroTile({ label, value, target, icon: Icon, tone }: Props) {
  return (
    <div className={cx('flex min-w-0 flex-col gap-4 rounded-tile p-3.5', tones[tone])}>
      <span aria-hidden className="grid size-10 place-items-center rounded-full bg-card">
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <p className="flex flex-col">
        <span className="text-[14px] leading-tight text-muted">{label}</span>
        <span className="tnum mt-0.5 text-[24px] leading-none font-bold tracking-[-0.03em]">
          {formatInt(value)}
          <span className="ml-0.5 text-[13px] font-medium tracking-normal text-muted">/{formatInt(target)}g</span>
        </span>
      </p>
    </div>
  )
}
