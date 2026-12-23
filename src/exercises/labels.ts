import type { Muscle } from '../figure/parts'
import type { Exercise } from './types'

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
