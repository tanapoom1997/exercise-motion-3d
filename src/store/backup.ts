import { getExercise } from '../exercises'
import { clean, fields, isSetItem, isWorkoutSet, list } from './clean'
import type { LibraryState, Profile, SetItem, WorkoutSet } from './library'
import { inRange, setName } from './sets'

/** ตัวบอกว่าไฟล์เป็นของเว็บนี้ เปลี่ยนแล้วไฟล์ที่สำรองไว้ก่อนหน้าจะนำเข้าไม่ได้ */
const APP = 'exercise-motion-3d'
/** รุ่นของรูปแบบไฟล์ แยกจากรุ่นที่ใช้ใน localStorage */
const VERSION = 1

/** ส่วนของไฟล์ที่ไม่ได้ตามเดิม `all` คืออ่านไม่ได้ทั้งส่วน */
export type Skipped = {
  /** มีระดับหรือการ์ดที่อ่านไม่ได้ และกลับเป็นค่าเริ่มต้น */
  profile: boolean
  favorites: number | 'all'
  /** รวมชุดที่ซ้ำกันในไฟล์ */
  workoutSets: number | 'all'
  /** ท่าที่หายไปจากชุดที่ยังอ่านได้ */
  items: number
  /** ท่าที่จำนวนเกินช่วงจึงถูกปรับ */
  adjusted: number
}
export type Backup = { exportedAt: Date | null; data: LibraryState; skipped: Skipped }
/** `foreign` คือไฟล์ของเว็บอื่น `newer` คือสำรองจากเว็บรุ่นใหม่กว่านี้ และ `broken` คือไม่เหลือส่วนที่อ่านได้ */
export type BackupError = 'empty' | 'notJson' | 'foreign' | 'newer' | 'broken'

export function createBackup({ profile, favorites, workoutSets }: LibraryState, now = new Date()): { name: string; text: string } {
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  return {
    name: `exercise-backup-${day}.json`,
    text: JSON.stringify({ app: APP, version: VERSION, exportedAt: now.toISOString(), data: { profile, favorites, workoutSets } }),
  }
}

/** ไฟล์มาจากไหนก็ได้ ผลที่ได้จึงมีเฉพาะ field ที่รู้จักและค่าที่ store กับหน้าเว็บใช้ได้ */
export function readBackup(text: string): Backup | { error: BackupError } {
  if (!text.trim()) return { error: 'empty' }
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return { error: 'notJson' }
  }
  const { app, version, exportedAt, data } = fields(file)
  if (app !== APP) return { error: 'foreign' }
  if (typeof version !== 'number' || version < 1) return { error: 'broken' }
  if (version > VERSION) return { error: 'newer' }

  const raw = fields(data)
  const profileLost = typeof raw.profile !== 'object' || raw.profile === null
  if (profileLost && !Array.isArray(raw.favorites) && !Array.isArray(raw.workoutSets)) return { error: 'broken' }

  const { profile, favorites, workoutSets } = clean(raw)
  const uniqueFavorites = [...new Set(favorites)]
  const original = list(raw.workoutSets).filter(isWorkoutSet)
  const sets = new Map<string, { set: WorkoutSet; items: number; adjusted: number }>()
  workoutSets.forEach((cleaned, i) => {
    const set = usable(cleaned)
    const same = sets.get(set.id)
    if (!openable(set) || (same && timeOf(same.set) >= timeOf(set))) return
    const { items } = original[i]
    sets.set(set.id, { set, items: items.length - set.items.length, adjusted: items.filter(isSetItem).filter(outOfRange).length })
  })
  const kept = [...sets.values()]
  const total = (of: (entry: typeof kept[number]) => number) => kept.reduce((sum, entry) => sum + of(entry), 0)
  const skippedOf = (section: unknown, left: number) => (Array.isArray(section) ? section.length - left : 'all')
  const at = new Date(typeof exportedAt === 'string' ? exportedAt : NaN)
  return {
    exportedAt: Number.isNaN(at.getTime()) ? null : at,
    data: { profile, favorites: uniqueFavorites, workoutSets: kept.map(({ set }) => set) },
    skipped: {
      profile: !sameProfile(profile, fields(raw.profile)),
      favorites: skippedOf(raw.favorites, uniqueFavorites.length),
      workoutSets: skippedOf(raw.workoutSets, kept.length),
      items: total((entry) => entry.items),
      adjusted: total((entry) => entry.adjusted),
    },
  }
}

/**
 * เพิ่มของใน `incoming` เข้ากับของเดิม ชุดเดียวกันที่เนื้อหาต่างกันใช้ตัวที่แก้ทีหลัง
 * `updated` กับ `kept` คือชุดในเครื่องที่จะถูกปรับ กับที่ต่างจากไฟล์แต่ไม่เก่ากว่า ไม่มีอะไรเปลี่ยนก็ได้ `state` ก้อนเดิมกลับไป
 */
export function mergeLibrary(current: LibraryState, incoming: LibraryState) {
  const favorites = new Set(current.favorites)
  const newFavorites = incoming.favorites.filter((id) => !favorites.has(id))
  const here = byId(current.workoutSets)
  const added = incoming.workoutSets.filter(({ id }) => !here.has(id))
  const differing = incoming.workoutSets.flatMap((set) => {
    const mine = here.get(set.id)
    return mine && !sameContent(mine, set) ? [{ mine, set }] : []
  })
  const newer = differing.filter(({ mine, set }) => timeOf(set) > timeOf(mine))
  const kept = differing.filter(({ mine, set }) => timeOf(set) <= timeOf(mine)).map(({ mine }) => mine)
  const replacing = byId(newer.map(({ set }) => set))
  const changed = newFavorites.length + added.length + newer.length > 0
  return {
    state: changed
      ? {
        profile: current.profile,
        favorites: [...current.favorites, ...newFavorites],
        workoutSets: [...current.workoutSets.map((set) => replacing.get(set.id) ?? set), ...added],
      }
      : current,
    favorites: visible(newFavorites), added, updated: newer.map(({ mine }) => mine), kept,
  }
}

/** ใช้ `incoming` แทนทั้งหมด เหมือนเดิมทุกอย่างก็ได้ก้อนเดิมกลับไป */
export const replaceLibrary = (current: LibraryState, incoming: LibraryState): LibraryState =>
  (JSON.stringify(plainLibrary(current)) === JSON.stringify(plainLibrary(incoming)) ? current : incoming)

/** ของเดิมที่จะหายหรือเปลี่ยนเมื่อใช้ `incoming` แทนทั้งหมด */
export function lostBy(current: LibraryState, incoming: LibraryState) {
  const next = byId(incoming.workoutSets)
  const favorites = new Set(incoming.favorites)
  return {
    favorites: visible(current.favorites.filter((id) => !favorites.has(id))),
    removed: current.workoutSets.filter(({ id }) => !next.has(id)),
    changed: current.workoutSets.filter((set) => next.has(set.id) && !sameContent(set, next.get(set.id)!)),
    profile: !sameProfile(current.profile, incoming.profile),
  }
}

/** จำนวนท่าโปรดที่ผู้ใช้เห็น ท่าที่ไม่มีในคลังยังเก็บไว้แต่ไม่ขึ้นบนหน้าเว็บ */
export const visible = (favorites: string[]) => favorites.filter(getExercise).length

const outOfRange = ({ sets, amount }: SetItem) => sets !== inRange('sets', sets, 1) || amount !== inRange('amount', amount, 1)

const byId = (sets: WorkoutSet[]) => new Map(sets.map((set) => [set.id, set]))

const sameProfile = (a: Profile, b: Partial<Profile>) =>
  a.background === b.background && a.level === b.level && a.stance === b.stance

const plainItem = ({ key, exerciseId, sets, amount, note }: SetItem): SetItem => ({ key, exerciseId, sets, amount, note })
const plainLibrary = ({ profile: { background, level, stance }, favorites, workoutSets }: LibraryState) => [
  background, level, stance, favorites,
  workoutSets.map(({ id, name, updatedAt, items }) => [id, name, updatedAt, items.map(plainItem)]),
]
const contentOf = ({ name, items }: WorkoutSet) => JSON.stringify([name, items.map(plainItem)])
const sameContent = (a: WorkoutSet, b: WorkoutSet) => contentOf(a) === contentOf(b)

/** ปีสุดท้ายที่เวลาแบบ ISO ยังเรียงตามตัวอักษรได้ และยังบวกเวลาต่อได้ */
const LAST = Date.UTC(9999, 0)
/** เวลาแก้ล่าสุด ค่าที่ใช้ไม่ได้นับว่าเก่าที่สุด */
const timeOf = ({ updatedAt }: WorkoutSet) => {
  const time = Date.parse(updatedAt)
  return time > 0 && time < LAST ? time : 0
}

/** id อยู่ในที่อยู่ของหน้าชุดฝึก ถ้ามีอักขระอื่นจะเปิดและลบชุดนั้นไม่ได้ */
const openable = ({ id }: WorkoutSet) => /^[\w-]+$/.test(id)

function usable(set: WorkoutSet): WorkoutSet {
  const used = new Set(set.items.map(({ key }) => key))
  const seen = new Set<string>()
  const items = set.items.map((item) => {
    let { key } = item
    // key ใหม่คิดจากของเดิมเสมอ นำไฟล์เดิมเข้าซ้ำจึงได้เนื้อหาเดิม
    for (let n = 2; seen.has(key) || (key !== item.key && used.has(key)); n++) key = `${item.key}-${n}`
    seen.add(key)
    return plainItem({ ...item, key })
  })
  return { id: set.id, name: setName(set.name), items, updatedAt: new Date(timeOf(set)).toISOString() }
}
