import type { Dose, Exercise } from './types'

/** ชื่อของรอบกับสิ่งที่นับในแต่ละรอบ */
export const UNITS: Record<Exercise['unit'], [round: string, count: string]> = {
  reps: ['เซ็ต', 'ครั้ง'], repsPerSide: ['เซ็ต', 'ครั้งต่อข้าง'], seconds: ['เซ็ต', 'วินาที'], rounds: ['ยก', 'วินาที'],
}

/** เช่น "2 เซ็ต × 8 ครั้ง" ตัวเลขไม่หลุดจากหน่วยเมื่อขึ้นบรรทัดใหม่ */
export function formatDose(unit: Exercise['unit'], { sets, amount }: Dose): string {
  const [round, count] = UNITS[unit]
  return `${sets}\u00a0${round}\u00a0× ${amount}\u00a0${count}`
}
