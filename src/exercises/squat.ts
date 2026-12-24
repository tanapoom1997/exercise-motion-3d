import { BALL_Y, SIDES } from '../rig/skeleton'
import { symmetric } from '../rig/solve'
import type { ArmPose, LegPose } from '../rig/types'
import type { Contact, Exercise } from './types'

// ยืนกว้างราวช่วงไหล่ ปลายเท้าเปิดออก 15° และเข่าชี้ทางเดียวกับปลายเท้า
const leg: LegPose = { ball: [0.19, BALL_Y, 0.13], pitch: 0, yaw: 15, knee: [Math.tan(Math.PI / 12), 0, 1] }
const arm = (fwd: number, out: number, elbow: number): ArmPose => ({ kind: 'angles', out, fwd, elbow })

// ก้มจากสะโพก ส่วนท้องกับอกแอ่นรับเล็กน้อยเพื่อให้หลังตรง
const top = symmetric({
  pelvis: { pos: [0, 0.912, 0], pitch: 2 }, abdomen: -1, chest: -1, neck: 0, leg, arm: arm(6, 9, 10),
})
const hipsBack = symmetric({
  pelvis: { pos: [0, 0.75, -0.15], pitch: 28 }, abdomen: -2, chest: -3, neck: -12, leg, arm: arm(62, 9, 12),
})
const bottom = symmetric({
  pelvis: { pos: [0, 0.475, -0.2], pitch: 38 }, abdomen: -3, chest: -5, neck: -20, leg, arm: arm(112, 6, 10),
})

const planted = SIDES.flatMap((s): Contact[] => [
  { joint: `ball${s}`, segment: `toes${s}`, from: 0, to: 1 },
  { joint: `ankle${s}`, segment: `foot${s}`, from: 0, to: 1 },
])

export const squat: Exercise = {
  id: 'squat',
  nameTh: 'สควอต',
  nameEn: 'Squat',
  category: 'bodyweight',
  primary: ['quads', 'glutes'],
  secondary: ['hamstrings', 'lowerBack', 'abs'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 4,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 8 }, intermediate: { sets: 2, amount: 12 }, advanced: { sets: 3, amount: 12 } },
    trained: { beginner: { sets: 3, amount: 12 }, intermediate: { sets: 3, amount: 15 }, advanced: { sets: 4, amount: 20 } },
  },
  keyframes: [
    { t: 0, pose: top },
    { t: 0.22, pose: hipsBack },
    { t: 0.5, pose: bottom },
    { t: 0.56, pose: bottom },
    { t: 0.76, pose: hipsBack },
    { t: 0.93, pose: top },
    { t: 1, pose: top },
  ],
  phases: [
    { from: 0, label: 'ย่อลง', breath: 'in' },
    { from: 0.48, label: 'จุดล่างสุด', breath: 'hold' },
    { from: 0.58, label: 'ดันตัวขึ้น', breath: 'out' },
  ],
  contacts: planted,
  thumbT: 0.5,
  view: 'threeQuarter',
  steps: [
    'ยืนแยกเท้ากว้างราวช่วงไหล่ ปลายเท้าเปิดออกเล็กน้อย เกร็งหน้าท้องและยืดอก',
    'ดันสะโพกไปข้างหลังเหมือนจะนั่งเก้าอี้ แล้วย่อลงช้า ๆ พร้อมยกแขนไปข้างหน้าช่วยทรงตัว',
    'ย่อจนต้นขาเกือบขนานพื้น เข่าไปแนวเดียวกับปลายเท้า ส้นเท้าติดพื้นตลอด',
    'กดเท้าทั้งสองลงพื้น ดันตัวกลับขึ้นยืนตรงโดยสะโพกกับอกขึ้นพร้อมกัน',
  ],
  breathing: 'หายใจเข้าตอนย่อลง กลั้นสั้น ๆ ที่จุดล่างสุด แล้วหายใจออกตอนดันตัวขึ้น',
  mistakes: [
    { wrong: 'เข่าหุบเข้าหากัน', fix: 'ให้ดันเข่าออกตามแนวปลายเท้า' },
    { wrong: 'ส้นเท้าลอย', fix: 'ให้ถ่ายน้ำหนักลงกลางเท้าและย่อเท่าที่ส้นยังติดพื้น' },
    { wrong: 'หลังงอหรือก้นม้วนตอนลงต่ำ', fix: 'ให้เกร็งหน้าท้องและหยุดก่อนถึงจุดที่หลังเริ่มงอ' },
  ],
}
