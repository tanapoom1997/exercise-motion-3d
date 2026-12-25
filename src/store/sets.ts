import { getExercise } from '../exercises'
import type { Profile, SetItem, WorkoutSet } from './library'

/** ช่วงที่ใช้ได้ เริ่มที่ 1 ทั้งคู่ */
export const LIMITS = { sets: 20, amount: 999 }

export const setName = (name: string) => name.trim() || 'ชุดฝึกใหม่'

/** ปรับเป็นจำนวนเต็มในช่วงที่ใช้ได้ ค่าที่ไม่ใช่ตัวเลขได้ `fallback` */
export const inRange = (field: keyof typeof LIMITS, value: number, fallback: number) =>
  Number.isNaN(value) ? fallback : Math.min(LIMITS[field], Math.max(1, Math.round(value)))

/** `crypto.randomUUID` มีเฉพาะบน https กับ localhost เปิดจากมือถือผ่าน http ในวง LAN จึงต้องสร้างเอง */
function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  // รุ่น 4 และชนิดตาม RFC 9562
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').replace(/(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
}

/** เวลาแก้ล่าสุด ใหม่กว่าเดิมเสมอแม้นาฬิกาเครื่องถูกตั้งถอยหลัง */
const after = (previous: string) =>
  new Date(Math.max(Date.now(), (Date.parse(previous) || 0) + 1)).toISOString()

export const newSet = (name: string): WorkoutSet => ({ id: newId(), name: setName(name), items: [], updatedAt: after('') })

/** ท่าใหม่พร้อมจำนวนที่แนะนำของผู้ฝึกตอนนี้ ไม่ได้อะไรถ้าท่านั้นไม่มีในคลัง */
export function newItem(exerciseId: string, { background, level }: Profile): SetItem | null {
  const exercise = getExercise(exerciseId)
  return exercise ? { key: newId(), exerciseId, ...exercise.recommended[background][level], note: '' } : null
}

/** แก้ชุดเดียว `edit` คืนชุดเดิมเมื่อไม่มีอะไรเปลี่ยน และได้รายการเดิมกลับไปโดยไม่ต้องบันทึก */
export function editSet(all: WorkoutSet[], id: string, edit: (set: WorkoutSet) => WorkoutSet): WorkoutSet[] {
  const set = all.find((s) => s.id === id)
  const edited = set && edit(set)
  if (!edited || edited === set) return all
  return all.map((s) => (s === set ? { ...edited, updatedAt: after(set.updatedAt) } : s))
}

export function changeItem(item: SetItem, patch: Partial<SetItem>): SetItem {
  const next = {
    ...item,
    sets: inRange('sets', patch.sets ?? NaN, item.sets),
    amount: inRange('amount', patch.amount ?? NaN, item.amount),
    note: patch.note ?? item.note,
  }
  return next.sets === item.sets && next.amount === item.amount && next.note === item.note ? item : next
}

/** สลับกับท่าที่อยู่ถัดไปทางนั้น ไม่มีให้สลับก็คงเดิม */
export function swapped(items: SetItem[], key: string, by: -1 | 1): SetItem[] {
  const from = items.findIndex((i) => i.key === key)
  const to = from + by
  if (from < 0 || to < 0 || to >= items.length) return items
  const next = [...items]
  ;[next[from], next[to]] = [next[to], next[from]]
  return next
}
