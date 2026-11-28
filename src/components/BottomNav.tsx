import { CalendarDays, ChartLine, House, Plus, Settings, type LucideIcon } from 'lucide-react'
import { hrefFor, type Tab } from '../lib/router'
import { cx } from '../lib/format'

const ITEMS: Array<{ tab: Tab; label: string; icon: LucideIcon }> = [
  { tab: 'today', label: 'Today', icon: House },
  { tab: 'history', label: 'History', icon: CalendarDays },
  { tab: 'progress', label: 'Progress', icon: ChartLine },
  { tab: 'settings', label: 'Settings', icon: Settings },
]

interface Props {
  current: Tab
  onAdd: () => void
}

/** Floating dark pill nav. Active tab = lime pill with icon + label; others icon-only. */
export function BottomNav({ current, onAdd }: Props) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-safe z-30">
      <div className="mx-auto flex max-w-[430px] items-center gap-2 px-4">
        <nav
          aria-label="Main"
          className="on-dark pointer-events-auto flex h-16 min-w-0 flex-1 items-center justify-between rounded-full bg-ink p-1.5 shadow-lift"
        >
          {ITEMS.map(({ tab, label, icon: Icon }) => {
            const active = tab === current
            return (
              <a
                key={tab}
                href={hrefFor(tab)}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'flex h-full items-center justify-center rounded-full transition-colors duration-200',
                  active ? 'gap-2 bg-lime px-4 text-[15px] font-semibold text-ink' : 'w-12 text-cream/70 hover:text-cream',
                )}
              >
                <Icon size={22} strokeWidth={1.8} aria-hidden />
                {active && <span>{label}</span>}
              </a>
            )
          })}
        </nav>
        <button
          type="button"
          onClick={onAdd}
          aria-label="Log food"
          className="on-dark pointer-events-auto grid size-16 shrink-0 place-items-center rounded-full bg-ink text-lime shadow-lift transition-transform duration-150 active:scale-95"
        >
          <Plus size={28} strokeWidth={2} aria-hidden />
        </button>
      </div>
    </div>
  )
}
