import type { Category } from './types'

/** ชื่อหมวดทั้งหมดตามลำดับที่แสดงบนหน้าเว็บ */
export const CATEGORIES: { id: Category; nameTh: string }[] = [
  { id: 'bodyweight', nameTh: 'บอดี้เวท' },
  { id: 'cardio', nameTh: 'คาร์ดิโอ' },
  { id: 'freeWeight', nameTh: 'ฟรีเวท' },
  { id: 'boxing', nameTh: 'มวย' },
  { id: 'shadowBoxing', nameTh: 'ชกลม' },
]
