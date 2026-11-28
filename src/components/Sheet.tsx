import { useEffect, useRef, type ReactNode } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import { IconButton } from './ui'
import { ToastViewport, useModalRegistration } from './Toast'
import { cx } from '../lib/format'

interface Props {
  open: boolean
  onClose: () => void
  labelledBy: string
  /** Near full-height, for screen-like sheets (add food). */
  full?: boolean
  children: ReactNode
}

/** Bottom sheet on a native <dialog>: focus trap, Escape to close, tap the backdrop to close. */
export function Sheet({ open, onClose, labelledBy, full = false, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useModalRegistration(open)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
    if (!open) return
    // iOS doesn't lock page scroll behind a modal dialog.
    const root = document.documentElement
    const previous = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = previous
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={cx(
          'sheet-panel flex max-h-[inherit] flex-col overflow-y-auto overscroll-contain rounded-t-[32px] bg-cream-soft pb-safe shadow-lift',
          full && 'h-[calc(100dvh-env(safe-area-inset-top)-24px)]',
        )}
      >
        <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line" />
        {/* Nothing renders (or queries the database) while closed. */}
        {open && children}
      </div>
      {open && <ToastViewport inModal />}
    </dialog>
  )
}

interface HeaderProps {
  id: string
  title: ReactNode
  onBack?: () => void
  onClose: () => void
  aside?: ReactNode
}

/** Sheet title row: optional back button, title, optional extra button, close. */
export function SheetHeader({ id, title, onBack, onClose, aside }: HeaderProps) {
  return (
    <div className="flex items-start gap-3">
      {onBack && (
        <IconButton label="Back" onClick={onBack}>
          <ChevronLeft size={22} strokeWidth={1.8} aria-hidden />
        </IconButton>
      )}
      <h2 id={id} tabIndex={-1} className="min-w-0 flex-1 pt-1.5 text-[26px] leading-[1.15] font-medium tracking-[-0.03em] text-balance break-words">
        {title}
      </h2>
      {aside}
      <IconButton label="Close" onClick={onClose}>
        <X size={20} aria-hidden />
      </IconButton>
    </div>
  )
}

/** Italic serif accent used inside titles. */
export function Accent({ children }: { children: ReactNode }) {
  return <em className="font-serif text-[1.2em] leading-none font-normal tracking-normal italic">{children}</em>
}
