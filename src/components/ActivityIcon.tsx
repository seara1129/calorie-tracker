import { Bike, Disc3, Dumbbell, Flame, Flower2, Footprints, Sprout, Trophy, WavesHorizontal, Activity, type LucideIcon } from 'lucide-react'
import { activityByCode } from '../lib/activities'

const BY_GROUP: Record<string, LucideIcon> = {
  Walking: Footprints,
  Running: Activity,
  Cycling: Bike,
  Water: WavesHorizontal,
  Gym: Dumbbell,
  'Mind & body': Flower2,
  Dance: Disc3,
  Sports: Trophy,
  'Home & garden': Sprout,
}

export function iconForGroup(group: string | undefined): LucideIcon {
  return (group && BY_GROUP[group]) || Flame
}

export function ActivityIcon({ code, size = 20 }: { code?: string; size?: number }) {
  const Icon = iconForGroup(activityByCode(code)?.group)
  return <Icon size={size} strokeWidth={1.8} />
}
