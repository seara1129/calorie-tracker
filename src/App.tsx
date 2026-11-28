import { useEffect, useState } from 'react'
import { AddFoodSheet } from './components/AddFoodSheet'
import { Backdrop } from './components/Backdrop'
import { BottomNav } from './components/BottomNav'
import { isDayKey, todayKey } from './lib/dates'
import { mealForNow, type MealId } from './lib/meals'
import { useRoute } from './lib/router'
import { prefs } from './lib/storage'
import { Onboarding } from './screens/Onboarding'
import { HistoryScreen, ProgressScreen, SettingsScreen } from './screens/PlaceholderScreens'
import { TodayScreen } from './screens/TodayScreen'

const ONBOARDED_KEY = 'onboarded'

export function App() {
  const route = useRoute()
  const [onboarded, setOnboarded] = useState(() => prefs.get(ONBOARDED_KEY) === '1')
  const [sheet, setSheet] = useState<{ open: boolean; meal: MealId }>({ open: false, meal: mealForNow() })

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route.tab])

  if (!onboarded) {
    return (
      <>
        <Backdrop />
        <Onboarding
          onDone={() => {
            prefs.set(ONBOARDED_KEY, '1')
            setOnboarded(true)
          }}
        />
      </>
    )
  }

  const today = todayKey()
  // Past days only; anything invalid or in the future falls back to today.
  const dayKey = isDayKey(route.param) && route.param <= today ? route.param : today
  const openAdd = (meal?: MealId) => setSheet({ open: true, meal: meal ?? mealForNow() })

  return (
    <>
      <Backdrop />
      <main className="mx-auto max-w-[430px] px-5 pt-safe pb-nav">
        {route.tab === 'today' && <TodayScreen dayKey={dayKey} onAdd={openAdd} />}
        {route.tab === 'history' && <HistoryScreen />}
        {route.tab === 'progress' && <ProgressScreen />}
        {route.tab === 'settings' && <SettingsScreen />}
      </main>
      <BottomNav current={route.tab} onAdd={() => openAdd()} />
      <AddFoodSheet open={sheet.open} meal={sheet.meal} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
    </>
  )
}
