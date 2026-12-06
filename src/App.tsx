import { lazy, Suspense, useEffect, useState } from 'react'
import { AddFoodSheet } from './components/add/AddFoodSheet'
import { Backdrop } from './components/Backdrop'
import { BottomNav } from './components/BottomNav'
import { ToastProvider, ToastViewport } from './components/Toast'
import { isDayKey } from './lib/dates'
import { mealForNow, type MealId } from './lib/meals'
import { useRoute } from './lib/router'
import { prefs } from './lib/storage'
import { useToday } from './lib/useToday'
import { Onboarding } from './screens/Onboarding'
import { HistoryScreen } from './screens/HistoryScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { TodayScreen } from './screens/TodayScreen'

// Charts are only needed on Progress, so they load in their own chunk (still precached for offline).
const ProgressScreen = lazy(() => import('./screens/ProgressScreen'))

const ONBOARDED_KEY = 'onboarded'

export function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  )
}

function Shell() {
  const route = useRoute()
  const today = useToday()
  const [onboarded, setOnboarded] = useState(() => prefs.get(ONBOARDED_KEY) === '1')
  // `session` remounts the sheet on every open so it always starts fresh at search.
  const [sheet, setSheet] = useState<{ open: boolean; meal: MealId; session: number }>({
    open: false,
    meal: mealForNow(),
    session: 0,
  })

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

  // Past days only; anything invalid or in the future falls back to today.
  const dayKey = isDayKey(route.param) && route.param <= today ? route.param : today
  // "+" logs to the day on screen when on Today, otherwise to today.
  const logDay = route.tab === 'today' ? dayKey : today
  const openAdd = (meal?: MealId) => setSheet((s) => ({ open: true, meal: meal ?? mealForNow(), session: s.session + 1 }))

  return (
    <>
      <Backdrop />
      <main className="mx-auto max-w-[430px] px-5 pt-safe pb-nav">
        {route.tab === 'today' && <TodayScreen dayKey={dayKey} today={today} onAdd={openAdd} />}
        {route.tab === 'history' && <HistoryScreen param={route.param} today={today} />}
        {route.tab === 'progress' && (
          <Suspense fallback={null}>
            <ProgressScreen today={today} />
          </Suspense>
        )}
        {route.tab === 'settings' && <SettingsScreen />}
      </main>
      <BottomNav current={route.tab} onAdd={() => openAdd()} />
      <AddFoodSheet
        key={sheet.session}
        open={sheet.open}
        day={logDay}
        initialMeal={sheet.meal}
        onClose={() => setSheet((s) => ({ ...s, open: false }))}
      />
      <ToastViewport />
    </>
  )
}
