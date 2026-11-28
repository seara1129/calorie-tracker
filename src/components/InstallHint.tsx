import { useEffect, useState } from 'react'
import { Check, Share, Smartphone, X } from 'lucide-react'
import { Card, IconButton } from './ui'
import { prefs } from '../lib/storage'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISSED_KEY = 'hint.install.dismissedAt'
const REMIND_AFTER_MS = 14 * 24 * 60 * 60 * 1000

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

// Chrome/Android fires this once, possibly before React mounts, so capture it at module load.
let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferredPrompt = e as BeforeInstallPromptEvent
  listeners.forEach((l) => l())
})
window.addEventListener('appinstalled', () => {
  deferredPrompt = null
  listeners.forEach((l) => l())
})

function recentlyDismissed() {
  const at = Number(prefs.get(DISMISSED_KEY))
  return Number.isFinite(at) && at > 0 && Date.now() - at < REMIND_AFTER_MS
}

/**
 * Asks to install the app to the home screen. iOS Safari can clear website data after a week
 * without visits; a home screen app is exempt, so this protects the log.
 */
export function InstallHint({ dismissible = true }: { dismissible?: boolean }) {
  const [standalone] = useState(isStandalone)
  const [dismissed, setDismissed] = useState(() => dismissible && recentlyDismissed())
  const [canPrompt, setCanPrompt] = useState(() => deferredPrompt !== null)

  useEffect(() => {
    const update = () => setCanPrompt(deferredPrompt !== null)
    listeners.add(update)
    return () => {
      listeners.delete(update)
    }
  }, [])

  if (standalone) {
    if (dismissible) return null
    return (
      <Card className="flex items-center gap-3.5 p-4">
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-sage">
          <Check size={20} strokeWidth={2} />
        </span>
        <p className="text-[15px] text-muted">
          <span className="block font-semibold text-ink">Installed on this phone</span>
          Your log is kept as app data.
        </p>
      </Card>
    )
  }
  if (dismissed) return null

  const install = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    await deferredPrompt.userChoice
    deferredPrompt = null
    setCanPrompt(false)
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3.5">
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-mist">
          <Smartphone size={20} strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="text-[16px] leading-snug font-semibold">Add to your home screen</h2>
          <p className="mt-0.5 text-[14px] text-muted">
            Browsers can clear site data after a week unused. Installed, your log stays put.
          </p>
        </div>
        {dismissible && (
          <IconButton
            label="Dismiss install tip"
            tone="cream"
            size="sm"
            className="-mt-1 -mr-1"
            onClick={() => {
              prefs.set(DISMISSED_KEY, String(Date.now()))
              setDismissed(true)
            }}
          >
            <X size={18} aria-hidden />
          </IconButton>
        )}
      </div>
      {canPrompt ? (
        <button
          type="button"
          onClick={install}
          className="on-dark h-12 rounded-full bg-ink text-[15px] font-semibold text-cream transition-transform active:scale-[0.98]"
        >
          Install app
        </button>
      ) : (
        <p className="rounded-2xl bg-cream px-4 py-3 text-[14px]">
          {isIOS() ? (
            <>
              In Safari, tap <Share size={15} aria-label="Share" className="inline -translate-y-px" /> Share, then{' '}
              <span className="font-semibold">Add to Home Screen</span>.
            </>
          ) : (
            <>
              Open the browser menu and tap <span className="font-semibold">Install app</span> or{' '}
              <span className="font-semibold">Add to Home screen</span>.
            </>
          )}
        </p>
      )}
    </Card>
  )
}
