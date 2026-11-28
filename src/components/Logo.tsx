/** App mark: lime ring, three-quarters full, on ink. Matches public/logo.svg. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden className="shrink-0 rounded-full">
      <rect width="512" height="512" fill="#141613" />
      <circle cx="256" cy="256" r="150" fill="none" stroke="#3A3D33" strokeWidth="44" />
      <circle
        cx="256"
        cy="256"
        r="150"
        fill="none"
        stroke="#E0E9A8"
        strokeWidth="44"
        strokeLinecap="round"
        strokeDasharray="660 943"
        transform="rotate(-90 256 256)"
      />
      <circle cx="256" cy="256" r="62" fill="#F2F3ED" />
    </svg>
  )
}
