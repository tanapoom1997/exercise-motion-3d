import type { Pose } from '../rig/types'
import { footing, guard } from './boxing'
import type { Exercise } from './types'

/** เท้าหลังและสะโพกหมุนนำ หมัดเพิ่งออกจากคาง */
const drive: Pose = {
  ...guard,
  pelvis: { pos: [0.015, 0.84, 0.015], pitch: 5, yaw: -16 },
  twist: 4,
  armL: { ...guard.armL, wrist: [0.095, 1.345, 0.38] },
  armR: { ...guard.armR, wrist: [-0.12, 1.34, 0.4] },
  legR: { ...guard.legR, pitch: 25, yaw: -28, knee: [-0.35, 0, 1] },
}

/** หมัดใกล้ถึงเป้า ศอกยังชี้ลงและตามอยู่หลังหมัด จึงพุ่งเป็นเส้นตรงโดยศอกไม่กาง */
const reaching: Pose = {
  ...guard,
  pelvis: { pos: [0, 0.837, 0.04], pitch: 6, yaw: 4 },
  twist: 16,
  armL: { ...guard.armL, wrist: [0.115, 1.34, 0.41] },
  armR: { ...guard.armR, wrist: [-0.055, 1.35, 0.67], pole: [-0.55, -1, 0] },
  legR: { ...guard.legR, pitch: 34, yaw: -12, knee: [-0.1, -0.1, 1] },
}

/** แขนสุด: ไหล่หลังแซงไหล่หน้า และพลิกศอกออกให้ฝ่ามือคว่ำลง */
const extended: Pose = {
  ...guard,
  pelvis: { pos: [-0.01, 0.835, 0.05], pitch: 6, yaw: 12 },
  twist: 22,
  armL: { ...guard.armL, wrist: [0.125, 1.34, 0.42] },
  armR: { ...guard.armR, wrist: [-0.017, 1.355, 0.778], pole: [-1, -0.45, 0] },
  legR: { ...guard.legR, pitch: 38, yaw: -5, knee: [0, -0.1, 1] },
}

export const cross: Exercise = {
  id: 'cross',
  nameTh: 'หมัดตรง',
  nameEn: 'Cross',
  category: 'boxing',
  primary: ['shoulders', 'obliques'],
  secondary: ['chest', 'triceps', 'glutes', 'calves'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 2.4,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 8 }, intermediate: { sets: 2, amount: 12 }, advanced: { sets: 3, amount: 12 } },
    trained: { beginner: { sets: 3, amount: 12 }, intermediate: { sets: 3, amount: 20 }, advanced: { sets: 4, amount: 20 } },
  },
  keyframes: [
    { t: 0, pose: guard },
    { t: 0.22, pose: guard },
    { t: 0.31, pose: drive },
    { t: 0.38, pose: reaching },
    { t: 0.43, pose: extended },
    { t: 0.5, pose: extended },
    { t: 0.58, pose: reaching },
    { t: 0.68, pose: drive },
    { t: 0.82, pose: guard },
    { t: 1, pose: guard },
  ],
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: 0.24, label: 'ออกหมัดตรง', breath: 'out', punch: 2 },
    { from: 0.5, label: 'ดึงกลับการ์ด', breath: 'in' },
  ],
  contacts: footing,
  thumbT: 0.46,
  view: 'threeQuarter',
  steps: [
    'ตั้งการ์ด: เท้าหน้านำ เท้าหลังเปิดส้นเล็กน้อย ย่อเข่า เก็บคาง และยกหมัดทั้งสองป้องคาง',
    'ถีบพื้นด้วยจมูกเท้าหลัง หมุนส้นเท้าออก แล้วบิดสะโพกกับไหล่ตามไปข้างหน้า',
    'ปล่อยหมัดหลังเป็นเส้นตรงจากคางไปที่เป้า คว่ำฝ่ามือลงตอนแขนเกือบสุด โดยหมัดหน้ายังป้องคาง',
    'ดึงหมัดกลับทางเดิมมาที่คาง พร้อมหมุนสะโพกและเท้าหลังกลับสู่การ์ด',
  ],
  breathing: 'หายใจเข้าตอนตั้งการ์ด หายใจออกสั้นและแรงตอนปล่อยหมัด แล้วหายใจเข้าตอนดึงกลับ',
  mistakes: [
    'ลดมืออีกข้างลงตอนชก ให้หมัดหน้าแตะแนวคางไว้ตลอด',
    'ใช้แต่แรงแขน ให้เริ่มจากเท้าหลังและสะโพก แล้วหมัดจึงตามออกไป',
    'กางศอกก่อนปล่อยหมัด ให้ศอกชี้ลงและพุ่งหมัดเป็นเส้นตรงจากคาง',
    'เหยียดศอกจนล็อกหรือโน้มตัวเลยเข่าหน้า ให้หยุดเมื่อแขนเกือบตรงและน้ำหนักยังอยู่ระหว่างเท้าทั้งสอง',
  ],
}
