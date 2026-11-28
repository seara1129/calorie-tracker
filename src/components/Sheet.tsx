import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  labelledBy: string
  children: ReactNode
}

/** Bottom sheet on a native <dialog>: focus trap, Escape to close, tap the backdrop to close. */
export function Sheet({ open, onClose, labelledBy, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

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
      <div className="sheet-panel max-h-[inherit] overflow-y-auto overscroll-contain rounded-t-[32px] bg-cream-soft pb-safe shadow-lift">
        <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line" />
        {children}
      </div>
    </dialog>
  )
}
