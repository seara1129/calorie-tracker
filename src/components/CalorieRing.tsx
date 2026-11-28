import { Plus } from 'lucide-react'
import { energyNumber, fromKcal, type EnergyUnit } from '../lib/nutrition'

const DOTS = 64
const VIEW = 300
const CENTER = VIEW / 2
const RADIUS = 136

// Filled dots blend sage → peach → blue → sage around the ring, like the reference halo.
const STOPS: Array<[number, [number, number, number]]> = [
  [0, [0xa3, 0xbd, 0x52]],
  [0.42, [0xe4, 0x9e, 0x70]],
  [0.74, [0x86, 0xab, 0xb8]],
  [1, [0xa3, 0xbd, 0x52]],
]

function colourAt(t: number): string {
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i]!
    const [t0, c0] = STOPS[i - 1]!
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0)
      const mix = c0.map((v, j) => Math.round(v + (c1[j]! - v) * k))
      return `rgb(${mix.join(' ')})`
    }
  }
  return 'rgb(181 201 108)'
}

/** Deterministic 0..1 noise so dot sizes vary but never jump between renders. */
const noise = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

const dots = Array.from({ length: DOTS }, (_, i) => {
  const t = i / DOTS
  const angle = t * Math.PI * 2 - Math.PI / 2
  const r = RADIUS + (noise(i + 7) - 0.5) * 7
  return {
    x: CENTER + Math.cos(angle) * r,
    y: CENTER + Math.sin(angle) * r,
    size: 2.3 + noise(i) * 2.4,
    colour: colourAt(t),
  }
})

interface Props {
  /** kcal */
  eaten: number
  /** kcal */
  target: number
  unit: EnergyUnit
  onLog: () => void
}

/**
 * Hero calorie circle: white button with a soft gradient halo and a dotted ring that fills
 * as calories are logged. Over target, the ring turns a calm neutral grey (never red).
 */
export function CalorieRing({ eaten, target, unit, onLog }: Props) {
  const over = eaten > target
  const progress = target > 0 ? Math.min(eaten / target, 1) : 0
  const filled = Math.round(progress * DOTS)

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px]">
      <div
        aria-hidden
        className="absolute inset-[12%] rounded-full blur-2xl"
        style={{
          background: 'conic-gradient(from 10deg, #d6e09a, #ebc6a8 40%, #c4d9da 72%, #d6e09a)',
          opacity: over ? 0.45 : 0.9,
        }}
      />

      <svg
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        className="absolute inset-0 size-full"
        role="progressbar"
        aria-label="Energy eaten"
        aria-valuemin={0}
        aria-valuemax={Math.round(fromKcal(target, unit))}
        aria-valuenow={Math.round(fromKcal(eaten, unit))}
        aria-valuetext={`${energyNumber(eaten, unit)} of ${energyNumber(target, unit)} ${unit}`}
      >
        {dots.map((d, i) => {
          const on = i < filled
          return (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={on ? d.size : d.size * 0.72}
              fill={on ? (over ? 'var(--color-dot-over)' : d.colour) : 'var(--color-dot-empty)'}
              className="motion-safe:transition-[fill] motion-safe:duration-500"
              style={{ transitionDelay: `${i * 8}ms` }}
            />
          )
        })}
      </svg>

      <div aria-hidden className="absolute inset-[19%] rounded-full border-[1.5px] border-white/90" />

      <button
        type="button"
        onClick={onLog}
        aria-label="Log food"
        className="absolute inset-[29%] grid place-items-center rounded-full bg-card shadow-lift transition-transform duration-150 active:scale-95"
      >
        <Plus size={44} strokeWidth={1.6} aria-hidden />
      </button>
    </div>
  )
}
