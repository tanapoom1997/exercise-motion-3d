import { covering, footing, guard, punch } from './boxing'
import type { Exercise } from './types'

/** หมัดออกจากคางโดยศอกยังชี้ลงและตามอยู่หลังหมัด */
const reaching = covering({
  ...guard,
  pelvis: { pos: [0.036, 0.84, 0.014], pitch: 5, yaw: -44 },
  twist: -4, lean: -4,
  armL: { ...guard.armL, wrist: [0.036, 1.36, 0.575], pole: [0.5, -1, 0] },
  legR: { ...guard.legR, pitch: 18 },
}, 'R')

export const jab: Exercise = {
  id: 'jab',
  nameTh: 'แย็บ',
  nameEn: 'Jab',
  category: 'boxing',
  primary: ['shoulders', 'triceps'],
  secondary: ['abs', 'calves'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 2.2,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 10 }, intermediate: { sets: 2, amount: 15 }, advanced: { sets: 3, amount: 15 } },
    trained: { beginner: { sets: 3, amount: 15 }, intermediate: { sets: 3, amount: 20 }, advanced: { sets: 4, amount: 25 } },
  },
  keyframes: [
    { t: 0, pose: guard },
    { t: 0.26, pose: guard },
    { t: 0.34, pose: reaching },
    { t: 0.4, pose: punch(1) },
    { t: 0.46, pose: punch(1) },
    { t: 0.56, pose: reaching },
    { t: 0.72, pose: guard },
    { t: 1, pose: guard },
  ],
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: 0.26, label: 'ออกแย็บ', breath: 'out', punch: 1 },
    { from: 0.46, label: 'ดึงกลับการ์ด', breath: 'in' },
  ],
  contacts: footing,
  thumbT: 0.43,
  view: 'threeQuarter',
  steps: [
    'ตั้งการ์ด: เท้าหน้านำ ย่อเข่า เก็บคาง และยกหมัดทั้งสองป้องคาง',
    'พุ่งหมัดหน้าออกเป็นเส้นตรงจากคาง โดยศอกตามอยู่หลังหมัด',
    'คว่ำฝ่ามือลงตอนแขนเกือบสุด ยกไหล่หน้าบังคาง และบิดลำตัวเพียงเล็กน้อย',
    'ดึงหมัดกลับทางเดิมมาที่คางทันที โดยหมัดหลังป้องคางตลอด',
  ],
  breathing: 'หายใจเข้าตอนตั้งการ์ด หายใจออกสั้นและแรงตอนปล่อยหมัด แล้วหายใจเข้าตอนดึงกลับ',
  mistakes: [
    'ลดมือหลังลงตอนแย็บ ให้หมัดหลังแตะแนวคางไว้ตลอด',
    'กางศอกก่อนปล่อยหมัด ให้ศอกชี้ลงและพุ่งหมัดเป็นเส้นตรง',
    'ปล่อยแขนค้างหรือลดมือตอนดึงกลับ ให้กลับทางเดิมที่ระดับคาง',
    'โถมตัวตามหมัดจนเสียหลัก ให้น้ำหนักยังอยู่ระหว่างเท้าทั้งสอง',
  ],
}
