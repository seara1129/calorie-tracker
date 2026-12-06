import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId, type Exercise } from './db'

export type ExerciseInput = Omit<Exercise, 'id' | 'day' | 'createdAt' | 'updatedAt'>

export async function logExercise(day: string, input: ExerciseInput): Promise<Exercise> {
  const now = Date.now()
  const ex: Exercise = { ...input, id: newId(), day, createdAt: now, updatedAt: now }
  await db.exercises.add(ex)
  return ex
}

export async function updateExercise(id: string, input: ExerciseInput) {
  await db.exercises.update(id, { ...input, updatedAt: Date.now() })
}

export async function deleteExercise(id: string) {
  await db.exercises.delete(id)
}

export async function restoreExercise(ex: Exercise) {
  await db.exercises.put(ex)
}

export function useDayExercises(day: string): Exercise[] | undefined {
  return useLiveQuery(() => db.exercises.where('day').equals(day).sortBy('createdAt'), [day])
}

export function useExercisesBetween(from: string, to: string): Exercise[] | undefined {
  return useLiveQuery(() => db.exercises.where('day').between(from, to, true, true).toArray(), [from, to])
}

/** Activity codes used most recently, newest first (for the picker's Recent list). */
export function useRecentActivityCodes(limit = 4): string[] | undefined {
  return useLiveQuery(async () => {
    const latest = await db.exercises.orderBy('createdAt').reverse().limit(50).toArray()
    const codes: string[] = []
    for (const e of latest) {
      if (e.activityCode && !codes.includes(e.activityCode)) codes.push(e.activityCode)
      if (codes.length >= limit) break
    }
    return codes
  }, [limit])
}
