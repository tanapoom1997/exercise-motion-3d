import type { Muscle } from '../figure/parts'
import { CATEGORIES } from './categories'
import type { Category, Exercise } from './types'

/** ค่าที่เป็น `null` ข้อความว่าง หรือ `false` คือไม่กรองข้อนั้น */
export type Filters = {
  category: Category | null
  query: string
  /** เฉพาะท่าโปรด ซึ่งเป็นข้อมูลของผู้ใช้ ผู้เรียก `filterExercises` จึงเป็นผู้ส่งเฉพาะท่าเหล่านั้นมา */
  favorite: boolean
  muscle: Muscle | null
  equipment: Exercise['equipment'] | null
  difficulty: Exercise['difficulty'] | null
}

export const NO_FILTERS: Filters = { category: null, query: '', favorite: false, muscle: null, equipment: null, difficulty: null }

/** ตัดตัวพิมพ์ ช่องว่าง และขีดทุกแบบ "push up" จึงตรงกับ "Push-up" และ "jab-cross" ตรงกับ "Jab–cross" */
const plain = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\s\p{Pd}]+/gu, '')

/** ท่าที่ตรงทุกข้อ เมื่อกรองกล้ามเนื้อ ท่าที่ใช้มัดนั้นเป็นหลักขึ้นก่อนท่าที่ใช้เป็นรอง */
export function filterExercises(list: Exercise[], { category, query, muscle, equipment, difficulty }: Filters): Exercise[] {
  const words = plain(query)
  const found = list.filter((e) =>
    (!category || e.category === category)
    && (!equipment || e.equipment === equipment)
    && (!difficulty || e.difficulty === difficulty)
    && (!muscle || e.primary.includes(muscle) || e.secondary.includes(muscle))
    && (plain(e.nameTh).includes(words) || plain(e.nameEn).includes(words)))
  if (!muscle) return found
  const isPrimary = (e: Exercise) => e.primary.includes(muscle)
  return [...found.filter(isPrimary), ...found.filter((e) => !isPrimary(e))]
}

/** แบ่งตามลำดับหมวดบนหน้าเว็บ โดยข้ามหมวดที่ว่าง */
export const groupByCategory = (list: Exercise[]): { category: Category; items: Exercise[] }[] =>
  CATEGORIES.map(({ id }) => ({ category: id, items: list.filter((e) => e.category === id) }))
    .filter(({ items }) => items.length > 0)
