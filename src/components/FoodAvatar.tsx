import { Zap } from 'lucide-react'
import { cx } from '../lib/format'

const TONES = ['bg-mist', 'bg-sage', 'bg-peach', 'bg-lime'] as const

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

/** Circular leading mark for a food: its first letter on a pastel picked from the name. */
export function FoodAvatar({ name, quick = false, size = 'md' }: { name: string; quick?: boolean; size?: 'md' | 'sm' }) {
  const tone = quick ? 'bg-lime' : TONES[hash(name.toLowerCase()) % TONES.length]
  const letter = (name.trim().match(/\p{L}|\p{N}/u)?.[0] ?? '•').toUpperCase()
  return (
    <span
      aria-hidden
      className={cx(
        'grid shrink-0 place-items-center rounded-full font-semibold text-ink',
        tone,
        size === 'md' ? 'size-12 text-[17px]' : 'size-10 text-[15px]',
      )}
    >
      {quick ? <Zap size={size === 'md' ? 20 : 17} strokeWidth={1.9} /> : letter}
    </span>
  )
}
