import { covering, guard, pivoting, punch } from './boxing'
import type { Exercise } from './types'

/** ย่อและบิดไปทางเท้าหน้าเล็กน้อยเพื่อเก็บแรง หมัดยังอยู่ที่คาง */
const load = covering(covering({
  ...guard,
  pelvis: { pos: [0.045, 0.825, 0.005], pitch: 5, yaw: -28 },
  legR: { ...guard.legR, pitch: 18 },
}, 'L'), 'R')

/** เท้าหน้ากับสะโพกเริ่มหมุน ศอกยกขึ้นข้างตัว หมัดอ้อมออกข้าง */
const swing = covering({
  ...guard,
  pelvis: { pos: [0.06, 0.832, 0.005], pitch: 4, yaw: -50 },
  twist: -3,
  armL: { ...guard.armL, wrist: [0.2, 1.33, 0.46], pole: [1, -0.45, 0] },
  legL: { ...guard.legL, pitch: 14, yaw: -40, knee: [-0.6, 0, 1] },
  legR: { ...guard.legR, pitch: 13, yaw: -54, knee: [-0.8, 0, 1] },
}, 'R')

/** หดหมัดเข้าหาคางพร้อมหมุนตัวกลับ */
const recoil = covering({
  ...guard,
  pelvis: { pos: [0.06, 0.84, 0], pitch: 4, yaw: -62 },
  twist: -4,
  armL: { ...guard.armL, wrist: [0.06, 1.36, 0.45], pole: [1, -0.4, 0] },
  legL: { ...guard.legL, pitch: 18, yaw: -48, knee: [-0.8, 0, 1] },
  legR: { ...guard.legR, pitch: 11, yaw: -55, knee: [-0.85, 0, 1] },
}, 'R')

/** ศอกลดลงกลับมาแนบตัว */
const returning = covering({
  ...guard,
  pelvis: { pos: [0.042, 0.843, -0.005], pitch: 4, yaw: -48 },
  twist: -1,
  armL: { ...guard.armL, wrist: [0.075, 1.35, 0.385], pole: [0.7, -0.8, 0.05] },
  legL: { ...guard.legL, pitch: 7, yaw: -31, knee: [-0.45, 0, 1] },
  legR: { ...guard.legR, pitch: 13, yaw: -52, knee: [-0.7, 0, 1] },
}, 'R')

export const leadHook: Exercise = {
  id: 'lead-hook',
  nameTh: 'ฮุกหน้า',
  nameEn: 'Lead hook',
  category: 'boxing',
  primary: ['obliques', 'shoulders'],
  secondary: ['chest', 'biceps', 'glutes'],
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
    { t: 0.43, pose: punch(3) },
    { t: 0.5, pose: punch(3) },
    { t: 0.6, pose: recoil },
    { t: 0.72, pose: returning },
    { t: 0.86, pose: guard },
    { t: 1, pose: guard },
  ],
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: 0.22, label: 'ออกฮุกหน้า', breath: 'out', punch: 3 },
    { from: 0.5, label: 'กลับการ์ด', breath: 'in' },
  ],
  contacts: pivoting,
  thumbT: 0.46,
  view: 'front',
  steps: [
    'ตั้งการ์ด แล้วย่อถ่ายน้ำหนักลงเท้าหน้าเล็กน้อย โดยหมัดยังอยู่ที่คาง',
    'หมุนส้นเท้าหน้าออก ให้สะโพกและลำตัวหมุนตาม พร้อมยกศอกขึ้นเท่าหมัด',
    'งอศอกราว 90 องศา พาหมัดหน้าอ้อมเป็นแนวโค้งให้ปลายแขนเกือบขนานพื้น',
    'หยุดหมัดราวกลางตัว แล้วหดศอกกลับมาแนบตัวและหมัดกลับมาที่คาง',
  ],
  breathing: 'หายใจเข้าตอนตั้งการ์ด หายใจออกสั้นและแรงตอนปล่อยหมัด แล้วหายใจเข้าตอนดึงกลับ',
  mistakes: [
    'เหวี่ยงแต่แขน ให้เท้าหน้า สะโพก และลำตัวหมุนพาหมัดไป',
    'เหวี่ยงหมัดเลยกลางตัวจนเสียหลัก ให้หยุดเมื่อหมัดถึงแนวคาง',
    'ศอกตกต่ำกว่าหมัดมาก ให้ยกศอกขึ้นจนปลายแขนเกือบขนานพื้น',
    'ลดมือหลังลงตอนหมุน ให้หมัดหลังป้องคางตลอด',
  ],
}
