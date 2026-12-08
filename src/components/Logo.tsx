/** App mark: sage ring, three-quarters full, on a pale lime track over cream. Matches public/logo.svg. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden className="shrink-0 rounded-full">
      <rect width="512" height="512" fill="#F2F3ED" />
      <circle cx="256" cy="256" r="150" fill="none" stroke="#E0E9A8" strokeWidth="48" />
      <circle
        cx="256"
        cy="256"
        r="150"
        fill="none"
        stroke="#A3BD52"
        strokeWidth="48"
        strokeLinecap="round"
        strokeDasharray="660 943"
        transform="rotate(-90 256 256)"
      />
      <circle cx="256" cy="256" r="58" fill="#E0E9A8" />
    </svg>
  )
}
