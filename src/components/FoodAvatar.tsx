import { ChefHat, Zap } from 'lucide-react'
import { cx } from '../lib/format'

const TONES = ['bg-mist', 'bg-sage', 'bg-peach', 'bg-lime'] as const

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

interface Props {
  name: string
  /** Quick add: lime with a bolt. */
  quick?: boolean
  /** Recipe: peach with a chef's hat. */
  recipe?: boolean
  size?: 'md' | 'sm'
}

/** Circular leading mark for a food: its first letter on a pastel picked from the name. */
export function FoodAvatar({ name, quick = false, recipe = false, size = 'md' }: Props) {
  const tone = quick ? 'bg-lime' : recipe ? 'bg-peach' : TONES[hash(name.toLowerCase()) % TONES.length]
  const letter = (name.trim().match(/\p{L}|\p{N}/u)?.[0] ?? '•').toUpperCase()
  const icon = size === 'md' ? 20 : 17
  return (
    <span
      aria-hidden
      className={cx(
        'grid shrink-0 place-items-center rounded-full font-semibold text-ink',
        tone,
        size === 'md' ? 'size-12 text-[17px]' : 'size-10 text-[15px]',
      )}
    >
      {quick ? <Zap size={icon} strokeWidth={1.9} /> : recipe ? <ChefHat size={icon} strokeWidth={1.8} /> : letter}
    </span>
  )
}
