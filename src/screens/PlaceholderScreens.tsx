import { CalendarDays, ChartLine, Database, Download, Flame, Ruler, Target } from 'lucide-react'
import { InstallHint } from '../components/InstallHint'
import { ListRow } from '../components/ListRow'
import { Card, EmptyState, ScreenTitle, SectionHeader, SoonTag } from '../components/ui'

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

const SETTINGS_ROWS = [
  { icon: Target, title: 'Daily targets', subtitle: 'kcal, protein, carbs and fat' },
  { icon: Ruler, title: 'Units', subtitle: 'kcal or kJ' },
  { icon: Flame, title: 'Exercise calories', subtitle: 'Count toward your budget' },
  { icon: Download, title: 'Export and import', subtitle: 'Back up everything to a file' },
]

export function SettingsScreen() {
  return (
    <div className="flex flex-col gap-7 pt-14">
      <ScreenTitle lead="Settings," soft="make it" accent="yours" />

      <Card className="divide-y divide-line">
        {SETTINGS_ROWS.map(({ icon: Icon, title, subtitle }) => (
          <ListRow key={title} leading={<Icon size={20} strokeWidth={1.8} />} title={title} subtitle={subtitle} trailing={<SoonTag />} />
        ))}
      </Card>

      <section className="flex flex-col gap-3">
        <SectionHeader title="This device" />
        <InstallHint dismissible={false} />
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader title="About" />
        <Card>
          <ListRow
            leading={<Database size={20} strokeWidth={1.8} />}
            leadingClassName="bg-sage"
            title={`Calorie Tracker ${__APP_VERSION__}`}
            subtitle="No account, no server. Data stays on this device."
          />
        </Card>
      </section>
    </div>
  )
}
