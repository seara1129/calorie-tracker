import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { cx } from '../lib/format'

const iconTones = {
  white: 'bg-card text-ink shadow-soft',
  cream: 'bg-cream text-ink',
  ink: 'on-dark bg-ink text-lime',
} as const

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name; icon-only buttons must have one. */
  label: string
  tone?: keyof typeof iconTones
  size?: 'md' | 'sm'
}

/** Circular icon button. md = 48px, sm = 44px (both meet touch target minimums). */
export function IconButton({ label, tone = 'white', size = 'md', className, children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cx(
        'grid shrink-0 place-items-center rounded-full transition-[transform,opacity] duration-150 active:scale-95',
        'disabled:opacity-35 disabled:active:scale-100',
        size === 'md' ? 'size-12' : 'size-11',
        iconTones[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Full-width black pill with a lime circular arrow at the right end. */
export function PrimaryButton({ className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx(
        'on-dark flex h-16 w-full items-center justify-between rounded-full bg-ink pr-2 pl-7 text-[17px] font-semibold text-cream shadow-lift',
        'transition-transform duration-150 active:scale-[0.98] disabled:opacity-50',
        className,
      )}
      {...rest}
    >
      <span>{children}</span>
      <span aria-hidden className="grid size-12 place-items-center rounded-full bg-lime text-ink">
        <ArrowRight size={22} strokeWidth={2} />
      </span>
    </button>
  )
}

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean
}

/** Filter chip. Active = black with white text. */
export function Chip({ active = false, className, children, ...rest }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cx(
        'h-11 min-w-11 shrink-0 rounded-full px-3 text-[15px] font-medium transition-colors duration-150',
        active ? 'on-dark bg-ink text-cream' : 'border border-line bg-card text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-card bg-card shadow-soft', className)}>{children}</div>
}

/** White pill with a status dot, e.g. "On track · 1,240 kcal left". */
export function StatusPill({ tone = 'ok', children }: { tone?: 'ok' | 'calm'; children: ReactNode }) {
  return (
    <p className="inline-flex h-9 items-center gap-2 rounded-full bg-card px-4 text-[15px] font-medium shadow-soft">
      <span aria-hidden className={cx('size-2 rounded-full', tone === 'ok' ? 'bg-ok' : 'bg-calm')} />
      {children}
    </p>
  )
}

export function SectionHeader({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between px-1">
      <h2 className="text-[19px] font-semibold tracking-[-0.01em]">{title}</h2>
      {aside && <p className="tnum text-[15px] text-muted">{aside}</p>}
    </div>
  )
}

interface ScreenTitleProps {
  /** First line, near-black. */
  lead: string
  /** Second line, grey. */
  soft?: string
  /** One word or short phrase in large italic serif, at the end of the second line. */
  accent?: string
  id?: string
}

/** Screen headline: black sans line, grey sans line, one italic serif accent. */
export function ScreenTitle({ lead, soft, accent, id }: ScreenTitleProps) {
  return (
    <h1 id={id} className="text-[34px] leading-[1.1] font-medium tracking-[-0.03em] text-balance">
      <span className="block">{lead}</span>
      {(soft || accent) && (
        <span className="block text-faint">
          {soft}
          {soft && accent ? ' ' : ''}
          {accent && <em className="font-serif text-[1.2em] leading-none font-normal tracking-normal text-ink italic">{accent}</em>}
        </span>
      )}
    </h1>
  )
}

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span aria-hidden className="grid size-14 place-items-center rounded-full bg-sage">
        {icon}
      </span>
      <h2 className="text-[19px] font-semibold">{title}</h2>
      <p className="max-w-[28ch] text-[15px] text-muted">{children}</p>
    </Card>
  )
}

/** Quiet secondary action under a primary button (Delete, Remove…). Neutral colours, no red. */
export function GhostButton({ className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx('flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-medium text-muted active:bg-cream', className)}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Small "Soon" tag for features that land in a later milestone. */
export function SoonTag() {
  return <span className="rounded-full bg-cream px-2.5 py-1 text-[13px] font-medium text-muted">Soon</span>
}
