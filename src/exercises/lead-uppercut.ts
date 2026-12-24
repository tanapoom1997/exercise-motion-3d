import { covering, guard, pivoting, punch } from './boxing'
import type { Exercise } from './types'

/** ย่อเข่าและลดไหล่หน้าลงเล็กน้อย หมัดลงมาแค่หน้าอกและเริ่มหงายมือ */
const load = covering({
  ...guard,
  pelvis: { pos: [0.045, 0.785, 0.005], pitch: 5, yaw: -24 },
  lean: 6,
  armL: { ...guard.armL, wrist: [0.12, 1.15, 0.38], pole: [0.15, -1, -0.2], hand: 'fistIn' },
  legR: { ...guard.legR, pitch: 20 },
}, 'R')

/** เข่าหน้าดันสะโพกหมุนและยกขึ้น หมัดพุ่งขึ้นหน้าลำตัว */
const swing = covering({
  ...guard,
  pelvis: { pos: [0.047, 0.82, 0.008], pitch: 4, yaw: -40 },
  twist: -1, lean: 3,
  armL: { ...guard.armL, wrist: [0.075, 1.2, 0.46], pole: [0.12, -1, -0.1], hand: 'fistIn' },
  legL: { ...guard.legL, pitch: 9, yaw: -31, knee: [-0.4, 0, 1] },
  legR: { ...guard.legR, pitch: 18 },
}, 'R')

/** ดึงหมัดกลับเข้าหาคาง */
const recoil = covering({
  ...guard,
  pelvis: { pos: [0.042, 0.856, 0.005], pitch: 3, yaw: -48 },
  twist: -2,
  armL: { ...guard.armL, wrist: [0.05, 1.345, 0.42], pole: [0.15, -1, 0], hand: 'fistIn' },
  legL: { ...guard.legL, pitch: 12, yaw: -35, knee: [-0.45, 0, 1] },
  legR: { ...guard.legR, pitch: 16 },
}, 'R')

/** สะโพกและเท้าหน้าหมุนกลับ */
const returning = covering({
  ...guard,
  pelvis: { pos: [0.036, 0.848, -0.004], pitch: 4, yaw: -43 },
  twist: -1,
  armL: { ...guard.armL, wrist: [0.07, 1.345, 0.38] },
  legL: { ...guard.legL, pitch: 5, yaw: -26, knee: [-0.3, 0, 1] },
  legR: { ...guard.legR, pitch: 15 },
}, 'R')

export const leadUppercut: Exercise = {
  id: 'lead-uppercut',
  nameTh: 'อัปเปอร์คัตหน้า',
  nameEn: 'Lead uppercut',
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
    { t: 0.43, pose: punch(5) },
    { t: 0.5, pose: punch(5) },
    { t: 0.6, pose: recoil },
    { t: 0.72, pose: returning },
    { t: 0.86, pose: guard },
    { t: 1, pose: guard },
  ],
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: 0.22, label: 'อัปเปอร์คัต', breath: 'out', punch: 5 },
    { from: 0.5, label: 'กลับการ์ด', breath: 'in' },
  ],
  contacts: pivoting,
  thumbT: 0.46,
  view: 'side',
  steps: [
    'ตั้งการ์ด แล้วย่อเข่าและลดไหล่หน้าลงเล็กน้อย โดยหมัดหลังยังป้องคาง',
    'ดันพื้นด้วยเท้าหน้า ให้เข่าและสะโพกยกขึ้นพร้อมหมุนเข้าใน',
    'ส่งหมัดหน้าขึ้นตรงหน้าลำตัวจนถึงระดับคาง งอศอกและหันฝ่ามือเข้าหาตัว',
    'ดึงหมัดกลับมาที่คาง พร้อมหมุนสะโพกและเท้าหน้ากลับสู่การ์ด',
  ],
  breathing: 'หายใจเข้าตอนตั้งการ์ด หายใจออกสั้นและแรงตอนปล่อยหมัด แล้วหายใจเข้าตอนดึงกลับ',
  mistakes: [
    { wrong: 'ดึงหมัดลงต่ำถึงเอวก่อนชก', fix: 'ให้ลดหมัดแค่ระดับอกแล้วย่อเข่าแทน' },
    { wrong: 'เอนหลังตอนหมัดขึ้น', fix: 'ให้ลำตัวตั้งและดันขึ้นจากขากับสะโพก' },
    { wrong: 'เหวี่ยงแขนเหยียดออกไปไกล', fix: 'ให้ศอกงออยู่ใต้หมัด' },
    { wrong: 'ลดมือหลังลงตอนชก', fix: 'ให้หมัดหลังป้องคางตลอด' },
  ],
}
