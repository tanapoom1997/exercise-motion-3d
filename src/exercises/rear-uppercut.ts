import { covering, footing, guard, punch } from './boxing'
import type { Exercise } from './types'

/** ย่อเข่าและลดไหล่หลังลงเล็กน้อย หมัดลงมาแค่หน้าอกและเริ่มหงายมือ */
const load = covering({
  ...guard,
  pelvis: { pos: [0.02, 0.785, 0], pitch: 5, yaw: -40 },
  lean: -6,
  armR: { ...guard.armR, wrist: [-0.16, 1.15, 0.29], pole: [-0.25, -1, -0.2], hand: 'fistIn' },
  legR: { ...guard.legR, pitch: 20 },
}, 'L')

/** เท้าหลังดันสะโพกหมุนและยกขึ้น หมัดพุ่งขึ้นหน้าลำตัว */
const swing = covering({
  ...guard,
  pelvis: { pos: [0.005, 0.82, 0.02], pitch: 5, yaw: -10 },
  twist: 3, lean: -3,
  armR: { ...guard.armR, wrist: [-0.085, 1.19, 0.46], pole: [-0.2, -1, -0.1], hand: 'fistIn' },
  legR: { ...guard.legR, pitch: 30, yaw: -26, knee: [-0.3, 0, 1] },
}, 'L')

/** ดึงหมัดกลับเข้าหาคาง */
const recoil = covering({
  ...guard,
  pelvis: { pos: [0.005, 0.852, 0.025], pitch: 4, yaw: -4 },
  twist: 4,
  armR: { ...guard.armR, wrist: [-0.065, 1.34, 0.44], pole: [-0.35, -1, 0], hand: 'fistIn' },
  legR: { ...guard.legR, pitch: 31, yaw: -22, knee: [-0.25, 0, 1] },
}, 'L')

/** สะโพกและเท้าหลังหมุนกลับ */
const returning = covering({
  ...guard,
  pelvis: { pos: [0.02, 0.847, 0.005], pitch: 4, yaw: -24 },
  twist: 1,
  armR: { ...guard.armR, wrist: [-0.12, 1.335, 0.32] },
  legR: { ...guard.legR, pitch: 21, yaw: -38, knee: [-0.45, 0, 1] },
}, 'L')

export const rearUppercut: Exercise = {
  id: 'rear-uppercut',
  nameTh: 'อัปเปอร์คัตหลัง',
  nameEn: 'Rear uppercut',
  category: 'boxing',
  primary: ['shoulders', 'biceps'],
  secondary: ['obliques', 'glutes', 'quads'],
  equipment: 'none',
  difficulty: 'medium',
  duration: 2.4,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 6 }, intermediate: { sets: 2, amount: 10 }, advanced: { sets: 3, amount: 10 } },
    trained: { beginner: { sets: 3, amount: 10 }, intermediate: { sets: 3, amount: 15 }, advanced: { sets: 4, amount: 20 } },
  },
  keyframes: [
    { t: 0, pose: guard },
    { t: 0.2, pose: guard },
    { t: 0.29, pose: load },
    { t: 0.36, pose: swing },
    { t: 0.43, pose: punch(6) },
    { t: 0.5, pose: punch(6) },
    { t: 0.6, pose: recoil },
    { t: 0.72, pose: returning },
    { t: 0.86, pose: guard },
    { t: 1, pose: guard },
  ],
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: 0.22, label: 'อัปเปอร์คัต', breath: 'out', punch: 6 },
    { from: 0.5, label: 'กลับการ์ด', breath: 'in' },
  ],
  contacts: footing,
  thumbT: 0.46,
  view: 'threeQuarter',
  steps: [
    'ตั้งการ์ด แล้วย่อเข่าและลดไหล่หลังลงเล็กน้อย โดยหมัดหน้ายังป้องคาง',
    'ถีบพื้นด้วยจมูกเท้าหลัง ให้สะโพกหมุนและยกขึ้น',
    'ส่งหมัดหลังขึ้นตรงหน้าลำตัวจนถึงระดับคาง งอศอกและหันฝ่ามือเข้าหาตัว',
    'ดึงหมัดกลับมาที่คาง พร้อมหมุนสะโพกและเท้าหลังกลับสู่การ์ด',
  ],
  breathing: 'หายใจเข้าตอนตั้งการ์ด หายใจออกสั้นและแรงตอนปล่อยหมัด แล้วหายใจเข้าตอนดึงกลับ',
  mistakes: [
    { wrong: 'ดึงหมัดลงต่ำถึงเอวก่อนชก', fix: 'ให้ลดหมัดแค่ระดับอกแล้วย่อเข่าแทน' },
    { wrong: 'เอนหลังตอนหมัดขึ้น', fix: 'ให้ลำตัวตั้งและดันขึ้นจากขากับสะโพก' },
    { wrong: 'เหวี่ยงแขนเหยียดออกไปไกล', fix: 'ให้ศอกงออยู่ใต้หมัด' },
    { wrong: 'ลดมือหน้าลงตอนชก', fix: 'ให้หมัดหน้าป้องคางตลอด' },
  ],
}
