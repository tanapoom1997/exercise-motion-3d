import { BACKGROUND_NAMES, LEVEL_NAMES, STANCE_NAMES } from '../exercises/labels'
import type { LibraryState, Profile, SetItem, WorkoutSet } from './library'
import { inRange } from './sets'

export const DEFAULT_PROFILE: Profile = { background: 'none', level: 'beginner', stance: 'orthodox' }

/** เก็บทุกส่วนที่อ่านได้ ส่วนที่เสียหรือขาดกลับเป็นค่าเริ่มต้นเฉพาะส่วนนั้น */
export function clean(saved: unknown): LibraryState {
  const { profile, favorites, workoutSets } = fields(saved)
  const { background, level, stance } = fields(profile)
  return {
    profile: {
      background: known(BACKGROUND_NAMES, background) ? background : DEFAULT_PROFILE.background,
      level: known(LEVEL_NAMES, level) ? level : DEFAULT_PROFILE.level,
      stance: known(STANCE_NAMES, stance) ? stance : DEFAULT_PROFILE.stance,
    },
    favorites: list(favorites).filter((id) => typeof id === 'string'),
    workoutSets: list(workoutSets).filter(isWorkoutSet).map((set) => ({
      ...set,
      items: set.items.filter(isSetItem).map((item) => ({
        ...item, sets: inRange('sets', item.sets, 1), amount: inRange('amount', item.amount, 1),
      })),
    })),
  }
}

export const fields = (value: unknown) => (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
export const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const known = <K extends string>(names: Record<K, string>, value: unknown): value is K =>
  typeof value === 'string' && Object.hasOwn(names, value)
const allOf = (type: 'string' | 'number', values: unknown[]) => values.every((value) => typeof value === type)

export function isWorkoutSet(value: unknown): value is WorkoutSet {
  const { id, name, updatedAt, items } = fields(value)
  return allOf('string', [id, name, updatedAt]) && Array.isArray(items)
}

export function isSetItem(value: unknown): value is SetItem {
  const { key, exerciseId, note, sets, amount } = fields(value)
  return allOf('string', [key, exerciseId, note]) && allOf('number', [sets, amount])
}
