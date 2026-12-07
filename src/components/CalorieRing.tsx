import type { ReactNode, SVGProps } from 'react'
import { cx } from '../lib/format'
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

interface RingProps {
  /** 0..1 share of dots filled. */
  progress: number
  /** Over target: filled dots turn a calm grey and the halo fades. */
  over?: boolean
  /** Accessibility attributes for the dots; decorative (aria-hidden) when omitted. */
  svgProps?: SVGProps<SVGSVGElement>
  className?: string
  /** Centre content, positioned by the caller. */
  children?: ReactNode
}

/** The dotted halo ring on its own: soft gradient glow, 64 dots, thin white inner circle. */
export function DottedRing({ progress, over = false, svgProps, className, children }: RingProps) {
  const filled = Math.round(Math.min(Math.max(progress, 0), 1) * DOTS)

  return (
    <div className={cx('relative mx-auto aspect-square w-full', className)}>
      <div
        aria-hidden
        className="absolute inset-[12%] rounded-full blur-2xl"
        style={{
          background: 'conic-gradient(from 10deg, #d6e09a, #ebc6a8 40%, #c4d9da 72%, #d6e09a)',
          opacity: over ? 0.45 : 0.9,
        }}
      />

      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="absolute inset-0 size-full" {...(svgProps ?? { 'aria-hidden': true })}>
        {dots.map((d, i) => {
          const on = i < filled
          return (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={on ? d.size : d.size * 0.72}
              fill={on ? (over ? 'var(--color-dot-over)' : d.colour) : 'var(--color-dot-empty)'}
              className="motion-safe:transition-[fill,r] motion-safe:duration-500"
              style={{ transitionDelay: `${i * 8}ms` }}
            />
          )
        })}
      </svg>

      <div aria-hidden className="absolute inset-[19%] rounded-full border-[1.5px] border-white/90" />
      {children}
    </div>
  )
}

interface Props {
  /** kcal */
  eaten: number
  /** kcal */
  target: number
  unit: EnergyUnit
}

/**
 * Hero calorie circle: a dotted ring that fills as calories are logged, with what's left in the
 * middle. Over target, the ring turns a calm neutral grey and the middle says "over" (never red).
 */
export function CalorieRing({ eaten, target, unit }: Props) {
  const left = Math.round(target) - Math.round(eaten)
  const over = left < 0
  const progress = target > 0 ? Math.min(eaten / target, 1) : 0
  const value = energyNumber(Math.abs(left), unit)

  return (
    <DottedRing
      progress={progress}
      over={over}
      className="max-w-[300px]"
      svgProps={{
        role: 'progressbar',
        'aria-label': 'Energy eaten',
        'aria-valuemin': 0,
        'aria-valuemax': Math.round(fromKcal(target, unit)),
        'aria-valuenow': Math.round(fromKcal(eaten, unit)),
        'aria-valuetext': `${energyNumber(eaten, unit)} of ${energyNumber(target, unit)} ${unit}`,
      }}
    >
      <p className="absolute inset-[25%] flex flex-col items-center justify-center rounded-full bg-card shadow-lift">
        <span
          className={cx(
            'tnum leading-none font-bold',
            value.length > 5 ? 'text-[34px] tracking-[-0.035em]' : 'text-[42px] tracking-[-0.045em]',
          )}
        >
          {value}
        </span>
        <span className="mt-1.5 text-[15px] text-muted">
          {unit} {over ? 'over' : 'left'}
        </span>
      </p>
    </DottedRing>
  )
}
