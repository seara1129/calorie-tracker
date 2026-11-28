import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cx } from '../lib/format'

interface ToastData {
  id: number
  message: string
  action?: { label: string; onAction: () => void }
}

interface ToastState {
  toast: ToastData | null
  show: (t: Omit<ToastData, 'id'>) => void
  dismiss: () => void
  /** Number of open modal sheets. A modal makes the page behind it inert, so the toast renders inside it. */
  modalDepth: number
  setModalDepth: (fn: (n: number) => number) => void
}

const ToastContext = createContext<ToastState | null>(null)

const DURATION_MS = 6000

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastData | null>(null)
  const [modalDepth, setModalDepth] = useState(0)
  const timer = useRef<number | undefined>(undefined)
  const nextId = useRef(1)

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current)
    setToast(null)
  }, [])

  const show = useCallback((t: Omit<ToastData, 'id'>) => {
    window.clearTimeout(timer.current)
    setToast({ ...t, id: nextId.current++ })
    timer.current = window.setTimeout(() => setToast(null), DURATION_MS)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const value = useMemo(() => ({ toast, show, dismiss, modalDepth, setModalDepth }), [toast, show, dismiss, modalDepth])
  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>
}

function useToastState() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast needs <ToastProvider>')
  return ctx
}

export function useToast() {
  return useToastState().show
}

/** Sheets call this while open so toasts render inside the modal (the rest of the page is inert). */
export function useModalRegistration(open: boolean) {
  const { setModalDepth } = useToastState()
  useEffect(() => {
    if (!open) return
    setModalDepth((n) => n + 1)
    return () => setModalDepth((n) => n - 1)
  }, [open, setModalDepth])
}

/** Where the toast appears. One at page level (above the nav) and one inside each sheet. */
export function ToastViewport({ inModal = false }: { inModal?: boolean }) {
  const { toast, dismiss, modalDepth } = useToastState()
  const active = inModal ? modalDepth > 0 : modalDepth === 0
  const visible = active ? toast : null

  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        'pointer-events-none fixed inset-x-0 z-40 mx-auto flex max-w-[430px] justify-center px-4',
        inModal ? 'bottom-safe' : 'bottom-[calc(env(safe-area-inset-bottom)+88px)]',
      )}
    >
      {visible && (
        <div
          key={visible.id}
          className="on-dark pointer-events-auto flex min-h-14 w-full items-center gap-3 rounded-full bg-ink py-2 pr-2 pl-5 text-[15px] text-cream shadow-lift motion-safe:animate-[toast-in_220ms_var(--ease-out-soft)]"
        >
          <span className="min-w-0 flex-1 truncate">{visible.message}</span>
          {visible.action && (
            <button
              type="button"
              onClick={() => {
                visible.action?.onAction()
                dismiss()
              }}
              className="h-11 shrink-0 rounded-full bg-lime px-4 font-semibold text-ink"
            >
              {visible.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
