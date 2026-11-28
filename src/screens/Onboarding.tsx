import { ShieldCheck, Zap } from 'lucide-react'
import { Logo } from '../components/Logo'
import { PrimaryButton } from '../components/ui'

// 14-point starburst, softened by a round-joined stroke in the same colour.
const STAR_POINTS = Array.from({ length: 28 }, (_, i) => {
  const r = i % 2 === 0 ? 50 : 43
  const a = (i / 28) * Math.PI * 2 - Math.PI / 2
  return `${(50 + Math.cos(a) * r).toFixed(2)},${(50 + Math.sin(a) * r).toFixed(2)}`
}).join(' ')

/** One optional first-run screen with playful pastel shapes. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[430px] flex-col px-5 pt-safe pb-safe">
      <header className="flex h-12 items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Logo size={40} />
          <span className="text-[19px] font-semibold tracking-[-0.01em]">Calories</span>
        </div>
        <button type="button" onClick={onDone} className="h-11 px-2 text-[16px] text-muted">
          Skip
        </button>
      </header>

      <h1 className="mt-8 text-[44px] leading-[1.04] font-medium tracking-[-0.035em]">
        <span className="block">Eat well,</span>
        <span className="block text-faint">log it fast,</span>
        <span className="relative inline-block">
          <em className="font-serif text-[1.22em] leading-none font-normal tracking-normal italic">no fuss.</em>
          <svg aria-hidden viewBox="0 0 200 14" className="absolute -bottom-2 left-0 w-full" preserveAspectRatio="none">
            <path d="M2 9 C 50 3, 120 3, 198 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M40 12 C 80 9, 130 9, 160 11" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.5" />
          </svg>
        </span>
      </h1>

      <div aria-label="Highlights" role="list" className="relative mt-10 h-[300px] w-full">
        <div
          role="listitem"
          className="absolute top-4 left-0 flex h-[168px] w-[58%] -rotate-[8deg] flex-col justify-between rounded-[36px] bg-mist-strong p-5 shadow-soft"
        >
          <span aria-hidden className="grid size-11 place-items-center rounded-full bg-card">
            <Zap size={20} strokeWidth={1.8} />
          </span>
          <span className="text-[21px] leading-tight font-medium">
            Three taps
            <br />
            to log
          </span>
        </div>

        <div role="listitem" className="absolute top-0 right-0 size-[136px]">
          <svg aria-hidden viewBox="-4 -4 108 108" className="absolute inset-0 size-full">
            <polygon
              points={STAR_POINTS}
              fill="var(--color-peach-strong)"
              stroke="var(--color-peach-strong)"
              strokeWidth="6"
              strokeLinejoin="round"
            />
          </svg>
          <span className="relative grid size-full place-items-center text-center text-[17px] leading-tight font-medium">
            Works
            <br />
            offline
          </span>
        </div>

        <div
          role="listitem"
          className="absolute right-0 bottom-3 flex size-[184px] flex-col items-center justify-center gap-2.5 rounded-full bg-sage-strong text-center shadow-soft"
        >
          <span aria-hidden className="grid size-11 place-items-center rounded-full bg-card">
            <ShieldCheck size={20} strokeWidth={1.8} />
          </span>
          <span className="text-[19px] leading-tight font-medium">
            Data stays
            <br />
            on your phone
          </span>
        </div>

        <p
          role="listitem"
          className="absolute bottom-0 left-2 inline-flex h-10 rotate-[4deg] items-center gap-2 rounded-full bg-card px-4 text-[15px] font-medium shadow-soft"
        >
          <span aria-hidden className="size-2 rounded-full bg-ok" />
          No account needed
        </p>
      </div>

      <p className="mt-8 text-[17px] text-muted">Food, exercise and weight in one calm place. Everything stays on this phone.</p>

      <div className="mt-auto pt-8">
        <PrimaryButton onClick={onDone}>Get started</PrimaryButton>
      </div>
    </main>
  )
}
