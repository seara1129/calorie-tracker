/** Soft pastel washes behind all content (fixed, so they stay put while scrolling). */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-40 -right-32 size-[460px] rounded-full bg-[radial-gradient(closest-side,var(--color-wash-lime),transparent)]" />
      <div className="absolute top-[28%] -left-48 size-[440px] rounded-full bg-[radial-gradient(closest-side,var(--color-wash-blue),transparent)]" />
      <div className="absolute -right-40 -bottom-40 size-[480px] rounded-full bg-[radial-gradient(closest-side,var(--color-wash-peach),transparent)] opacity-90" />
    </div>
  )
}
