import type { Muscle } from '../figure/parts'
import type { Background, Exercise, Level, Stance } from './types'

/** ชื่อท่าสำหรับต่อด้วยคำไทยทันที ภาษาไทยเขียนติดกัน แต่ชื่อที่ลงท้ายด้วยตัวเลขต้องเว้นวรรคก่อน */
export const nameBefore = (name: string) => (/[\u0e00-\u0e7f]$/.test(name) ? name : `${name} `)

/** ชื่อกล้ามเนื้อที่คนฝึกใช้เรียก ไม่ใช่ศัพท์กายวิภาค */
export const MUSCLE_NAMES: Record<Muscle, string> = {
  chest: 'อก', shoulders: 'ไหล่', biceps: 'หน้าแขน', triceps: 'หลังแขน', forearms: 'ปลายแขน',
  traps: 'บ่า', lats: 'ปีกหลัง', lowerBack: 'หลังส่วนล่าง', abs: 'หน้าท้อง', obliques: 'ข้างลำตัว',
  glutes: 'ก้น', quads: 'ต้นขาหน้า', hamstrings: 'ต้นขาหลัง', calves: 'น่อง',
}

export const EQUIPMENT_NAMES: Record<Exercise['equipment'], string> = {
  none: 'ไม่ใช้อุปกรณ์', dumbbells: 'ดัมเบล', barbell: 'บาร์เบล',
}

export const DIFFICULTY_NAMES: Record<Exercise['difficulty'], string> = {
  easy: 'ง่าย', medium: 'ปานกลาง', hard: 'ยาก',
}

export const BACKGROUND_NAMES: Record<Background, string> = { none: 'ไม่มีพื้นฐาน', trained: 'มีพื้นฐาน' }

/** ระดับของผู้ฝึก ไม่ใช่ความยากของท่า */
export const LEVEL_NAMES: Record<Level, string> = { beginner: 'เริ่มต้น', intermediate: 'ปานกลาง', advanced: 'สูง' }

export const STANCE_NAMES: Record<Stance, string> = { orthodox: 'ถนัดขวา', southpaw: 'ถนัดซ้าย' }
