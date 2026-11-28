import { ArrowRight, type LucideIcon } from 'lucide-react'

interface Props {
  icon: LucideIcon
  title: string
  subtitle: string
  onClick: () => void
}

/** Green gradient card for one-tap actions (e.g. "Log again: yesterday's breakfast"). */
export function HighlightCard({ icon: Icon, title, subtitle, onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-4 rounded-card bg-[linear-gradient(100deg,#e1e9b1_0%,#e7edc3_55%,#f3f5e0_100%)] p-4 pr-3 text-left transition-transform duration-150 active:scale-[0.99]"
    >
      <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-ink text-lime">
        <Icon size={22} strokeWidth={1.9} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-snug font-semibold">{title}</span>
        <span className="block text-[14px] text-muted">{subtitle}</span>
      </span>
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-card shadow-soft">
        <ArrowRight size={20} strokeWidth={2} />
      </span>
    </button>
  )
}
