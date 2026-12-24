import type { Muscle } from '../figure/parts'
import type { PropKind } from '../figure/props'
import type { Joint, Keyframe, Segment } from '../rig/types'

/** ช่วงหนึ่งของรอบ เริ่มที่เวลา `from` (0–1) ไปจนถึงจังหวะถัดไป */
export type Phase = {
  from: number
  label: string
  /** หายใจเข้า ออก กลั้น หรือหายใจตามปกติ */
  breath: 'in' | 'out' | 'hold' | 'free'
  /** 1 แย็บ, 2 หมัดตรง, 3 ฮุกหน้า, 4 ฮุกหลัง, 5 อัปเปอร์คัตหน้า, 6 อัปเปอร์คัตหลัง */
  punch?: 1 | 2 | 3 | 4 | 5 | 6
}

/** พื้นฐานการออกกำลังกาย: ไม่มี หรือ มี */
export type Background = 'none' | 'trained'
/** ระดับผู้ฝึก: เริ่มต้น ปานกลาง สูง */
export type Level = 'beginner' | 'intermediate' | 'advanced'
/** `amount` นับตาม `unit` ของท่า */
export type Dose = { sets: number; amount: number }

/** บอดี้เวท คาร์ดิโอ ฟรีเวท มวย ชกลม เรียงตามนี้เสมอ */
export type Category = 'bodyweight' | 'cardio' | 'freeWeight' | 'boxing' | 'shadowBoxing'
/** การ์ดถนัดขวาหรือถนัดซ้าย ข้อมูลท่าเขียนแบบ `orthodox` */
export type Stance = 'orthodox' | 'southpaw'
export type CameraView = 'front' | 'side' | 'back' | 'threeQuarter'

/** ช่วงเวลาที่ `segment` วางนิ่งบนพื้น โดย `joint` ต้องอยู่กับที่ */
export type Contact = { joint: Joint; segment: Segment; from: number; to: number }

/** ข้อผิดพลาดที่พบบ่อยกับวิธีแก้ `fix` ขึ้นต้นด้วย "ให้" */
export type Mistake = { wrong: string; fix: string }

export type Exercise = {
  id: string
  nameTh: string
  nameEn: string
  category: Category
  primary: Muscle[]
  secondary: Muscle[]
  equipment: PropKind
  /** ความยากของท่า ไม่ใช่ระดับของผู้ฝึก */
  difficulty: 'easy' | 'medium' | 'hard'
  /** วินาทีต่อรอบที่ความเร็วปกติ */
  duration: number
  unit: 'reps' | 'repsPerSide' | 'seconds' | 'rounds'
  recommended: Record<Background, Record<Level, Dose>>
  keyframes: Keyframe[]
  phases: Phase[]
  contacts: Contact[]
  /** เวลาที่ใช้ทำภาพการ์ด */
  thumbT: number
  /** มุมกล้องเมื่อเปิดท่า */
  view: CameraView
  steps: string[]
  breathing: string
  mistakes: Mistake[]
}
