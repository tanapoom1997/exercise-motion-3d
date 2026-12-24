import { MathUtils } from 'three'
import { SIDES } from '../rig/skeleton'
import type { ArmPose, Keyframe, Vec3 } from '../rig/types'
import { bodyLine } from './body-line'
import type { Contact, Exercise } from './types'

/** ข้อมือเมื่อฝ่ามือวางราบกับพื้น กว้างกว่าไหล่เล็กน้อย */
export const PALM: Vec3 = [0.28, 0.034, 0.47]
/** ฝ่ามือคว่ำขนานพื้น ศอกเฉียงไปข้างหลัง */
export const palmAt = (wrist: Vec3): ArmPose => ({ kind: 'world', wrist, pole: [1, 0.1, -1], hand: 'flat' })
/** แนวลำตัวตอนวิดพื้น `tilt` คือองศาที่เอียงจากท่ายืน ค่ามากคือตัวต่ำ */
export const pressUp = (tilt: number) => bodyLine(tilt, palmAt(PALM))

export const TOP = 71.8
export const BOTTOM = 87.5
/** ไล่มุมเป็นช่วงถี่ เพราะสะโพกเดินเป็นเส้นโค้ง ถ้ามีแค่บนกับล่างเข่าจะงอกลางทาง */
export const sweep = (from: number, to: number, start: number, end: number): Keyframe[] =>
  [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => ({
    t: MathUtils.lerp(start, end, u),
    pose: pressUp(MathUtils.lerp(from, to, MathUtils.smoothstep(u, 0, 1))),
  }))

export const pushUp: Exercise = {
  id: 'push-up',
  nameTh: 'วิดพื้น',
  nameEn: 'Push-up',
  category: 'bodyweight',
  primary: ['chest', 'triceps'],
  secondary: ['shoulders', 'abs'],
  equipment: 'none',
  difficulty: 'medium',
  duration: 3.5,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 4 }, intermediate: { sets: 2, amount: 6 }, advanced: { sets: 3, amount: 8 } },
    trained: { beginner: { sets: 3, amount: 8 }, intermediate: { sets: 3, amount: 12 }, advanced: { sets: 4, amount: 15 } },
  },
  keyframes: [...sweep(TOP, BOTTOM, 0, 0.5), ...sweep(BOTTOM, TOP, 0.56, 0.92), { t: 1, pose: pressUp(TOP) }],
  phases: [
    { from: 0, label: 'ลดตัวลง', breath: 'in' },
    { from: 0.48, label: 'จุดล่างสุด', breath: 'hold' },
    { from: 0.58, label: 'ดันตัวขึ้น', breath: 'out' },
  ],
  contacts: SIDES.flatMap((s): Contact[] => [
    { joint: `wrist${s}`, segment: `hand${s}`, from: 0, to: 1 },
    { joint: `ball${s}`, segment: `toes${s}`, from: 0, to: 1 },
  ]),
  thumbT: 0.5,
  view: 'threeQuarter',
  steps: [
    'วางมือกว้างกว่าไหล่เล็กน้อย นิ้วชี้ไปข้างหน้า เหยียดขาไปข้างหลังและยันพื้นด้วยจมูกเท้า',
    'เกร็งหน้าท้องและก้น ให้ศีรษะ หลัง สะโพก และส้นเท้าเป็นแนวเดียวกัน',
    'งอศอกลดตัวลงช้า ๆ ให้ศอกเฉียงไปข้างหลังราว 45° กับลำตัว จนอกเกือบถึงพื้น',
    'กดฝ่ามือลงพื้น ดันทั้งตัวขึ้นพร้อมกันจนแขนเกือบเหยียดตรง',
  ],
  breathing: 'หายใจเข้าตอนลดตัวลง กลั้นสั้น ๆ ที่จุดล่างสุด แล้วหายใจออกตอนดันตัวขึ้น',
  mistakes: [
    { wrong: 'สะโพกตกหรือหลังแอ่น', fix: 'ให้เกร็งหน้าท้องและก้นไว้ตลอด ถ้ายังคุมไม่ได้ให้วางเข่าลงพื้น' },
    { wrong: 'กางศอกออกตั้งฉากกับลำตัว', fix: 'ให้เก็บศอกเฉียงไปข้างหลังเพื่อลดแรงที่ไหล่' },
    { wrong: 'ลงไม่สุดหรือยื่นคอลงไปก่อน', fix: 'ให้มองพื้นหน้ามือเล็กน้อยและให้อกลงไปพร้อมศีรษะ' },
  ],
}
