import type { Pose } from '../rig/types'
import { planted, standing } from './standing'
import type { Exercise } from './types'

/** แขนกางเล็กน้อยเพื่อให้หัวดัมเบลพ้นต้นขา `elbow` คือองศาที่งอศอก */
const curl = (elbow: number, fwd: number): Pose =>
  standing({ kind: 'angles', out: 10, fwd, elbow, hand: 'gripUnder' })

const bottom = curl(16, 4)
const top = curl(134, 8)

export const bicepsCurl: Exercise = {
  id: 'biceps-curl',
  nameTh: 'ไบเซปเคิร์ล',
  nameEn: 'Biceps curl',
  category: 'freeWeight',
  primary: ['biceps'],
  secondary: ['forearms'],
  equipment: 'dumbbells',
  difficulty: 'easy',
  duration: 3.5,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 8 }, intermediate: { sets: 2, amount: 10 }, advanced: { sets: 3, amount: 10 } },
    trained: { beginner: { sets: 3, amount: 10 }, intermediate: { sets: 3, amount: 12 }, advanced: { sets: 4, amount: 12 } },
  },
  keyframes: [
    { t: 0, pose: bottom },
    { t: 0.36, pose: top },
    { t: 0.42, pose: top },
    { t: 0.95, pose: bottom },
    { t: 1, pose: bottom },
  ],
  phases: [
    { from: 0, label: 'ยกขึ้น', breath: 'out' },
    { from: 0.4, label: 'ลดลงช้า ๆ', breath: 'in' },
  ],
  contacts: planted,
  thumbT: 0.3,
  view: 'threeQuarter',
  steps: [
    'ยืนตรงแยกเท้ากว้างราวช่วงสะโพก ถือดัมเบลข้างลำตัวโดยหันฝ่ามือไปข้างหน้า',
    'เก็บศอกแนบข้างลำตัว เกร็งหน้าท้อง และตั้งข้อมือให้ตรง',
    'งอศอกยกดัมเบลขึ้นมาใกล้ไหล่ โดยต้นแขนและลำตัวอยู่นิ่ง',
    'ค่อย ๆ ลดดัมเบลลงช้ากว่าตอนยก จนแขนเกือบเหยียดตรง',
  ],
  breathing: 'หายใจออกตอนยกขึ้น หายใจเข้าตอนลดลง',
  mistakes: [
    { wrong: 'เหวี่ยงลำตัวช่วยยก', fix: 'ให้ลดน้ำหนักและยืนนิ่งโดยเกร็งหน้าท้อง' },
    { wrong: 'ศอกเลื่อนไปข้างหน้าหรือกางออก', fix: 'ให้เก็บศอกแนบข้างลำตัวตลอดรอบ' },
    { wrong: 'ปล่อยดัมเบลตกลงเร็ว', fix: 'ให้ต้านน้ำหนักไว้และลดลงช้า ๆ' },
  ],
}
