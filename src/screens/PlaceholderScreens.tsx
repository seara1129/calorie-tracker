import { ChartLine } from 'lucide-react'
import { EmptyState, ScreenTitle } from '../components/ui'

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
