import { CalendarDays, ChartLine } from 'lucide-react'
import { EmptyState, ScreenTitle } from '../components/ui'

export function HistoryScreen() {
  return (
    <div className="flex flex-col gap-7 pt-14">
      <ScreenTitle lead="History," soft="every day" accent="at a glance" />
      <EmptyState icon={<CalendarDays size={22} strokeWidth={1.8} />} title="Your month, mapped">
        A calendar of logged days and their totals arrives in a later update.
      </EmptyState>
    </div>
  )
}

export function ProgressScreen() {
  return (
    <div className="flex flex-col gap-7 pt-14">
      <ScreenTitle lead="Progress," soft="the" accent="long view" />
      <EmptyState icon={<ChartLine size={22} strokeWidth={1.8} />} title="Trends need a few weigh-ins">
        Your weight trend and weekly summary will show here once weigh-ins are logged.
      </EmptyState>
    </div>
  )
}
