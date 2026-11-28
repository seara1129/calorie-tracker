import { useEffect, useState } from 'react'
import { todayKey } from './dates'

function msUntilMidnight() {
  const now = new Date()
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return next.getTime() - now.getTime()
}

/** Today's key, kept fresh across midnight and when the app comes back from the background. */
export function useToday(): string {
  const [key, setKey] = useState(todayKey)

  useEffect(() => {
    const update = () => setKey(todayKey())
    const timer = window.setTimeout(update, msUntilMidnight() + 500)
    document.addEventListener('visibilitychange', update)
    window.addEventListener('focus', update)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('focus', update)
    }
  }, [key])

  return key
}
