import { covering, footing, guard, punch } from './boxing'
import type { Exercise } from './types'

/** ย่อและถ่ายน้ำหนักลงเท้าหลังเล็กน้อยเพื่อเก็บแรง หมัดยังอยู่ที่คาง */
const load = covering(covering({
  ...guard,
  pelvis: { pos: [0.015, 0.828, -0.015], pitch: 4, yaw: -44 },
  legR: { ...guard.legR, pitch: 14, yaw: -52 },
}, 'L'), 'R')

/** เท้าหลังกับสะโพกหมุนนำ ศอกยกขึ้นข้างตัว หมัดอ้อมออกข้าง */
const swing = covering({
  ...guard,
  pelvis: { pos: [0.005, 0.832, 0.01], pitch: 5, yaw: -6 },
  twist: 4,
  armR: { ...guard.armR, wrist: [-0.27, 1.33, 0.44], pole: [-1, -0.45, 0] },
  legR: { ...guard.legR, pitch: 28, yaw: -24, knee: [-0.3, 0, 1] },
}, 'L')

/** หดหมัดเข้าหาคางพร้อมหมุนตัวกลับ */
const recoil = covering({
  ...guard,
  pelvis: { pos: [-0.005, 0.838, 0.02], pitch: 5, yaw: 8 },
  twist: 7,
  armR: { ...guard.armR, wrist: [-0.09, 1.36, 0.49], pole: [-1, -0.4, 0] },
  legR: { ...guard.legR, pitch: 31, yaw: -15, knee: [-0.15, 0, 1] },
}, 'L')

/** ศอกลดลงกลับมาแนบตัว */
const returning = covering({
  ...guard,
  pelvis: { pos: [0.015, 0.843, 0.003], pitch: 4, yaw: -18 },
  twist: 2,
  armR: { ...guard.armR, wrist: [-0.13, 1.35, 0.33], pole: [-0.75, -0.8, 0] },
  legR: { ...guard.legR, pitch: 22, yaw: -34, knee: [-0.4, 0, 1] },
}, 'L')

export const rearHook: Exercise = {
  id: 'rear-hook',
  nameTh: 'ฮุกหลัง',
  nameEn: 'Rear hook',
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
    { t: 0.43, pose: punch(4) },
    { t: 0.5, pose: punch(4) },
    { t: 0.6, pose: recoil },
    { t: 0.72, pose: returning },
    { t: 0.86, pose: guard },
    { t: 1, pose: guard },
  ],
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: 0.22, label: 'ออกฮุกหลัง', breath: 'out', punch: 4 },
    { from: 0.5, label: 'กลับการ์ด', breath: 'in' },
  ],
  contacts: footing,
  thumbT: 0.46,
  view: 'front',
  steps: [
    'ตั้งการ์ด แล้วย่อเข่าถ่ายน้ำหนักลงเท้าหลังเล็กน้อย โดยหมัดยังอยู่ที่คาง',
    'ถีบพื้นด้วยจมูกเท้าหลัง หมุนส้นเท้าออก ให้สะโพกและลำตัวหมุนตาม พร้อมยกศอกขึ้นเท่าหมัด',
    'งอศอกราว 90° พาหมัดหลังอ้อมเป็นแนวโค้งให้ปลายแขนเกือบขนานพื้น',
    'หยุดหมัดราวกลางตัว แล้วหดศอกกลับมาแนบตัว พร้อมหมุนสะโพกและเท้าหลังกลับ',
  ],
  breathing: 'หายใจเข้าตอนตั้งการ์ด หายใจออกสั้นและแรงตอนปล่อยหมัด แล้วหายใจเข้าตอนดึงกลับ',
  mistakes: [
    { wrong: 'เหวี่ยงแต่แขน', fix: 'ให้เท้าหลัง สะโพก และลำตัวหมุนพาหมัดไป' },
    { wrong: 'เหวี่ยงหมัดเลยกลางตัวจนเสียหลัก', fix: 'ให้หยุดเมื่อหมัดถึงแนวคาง' },
    { wrong: 'ง้างหมัดไปข้างหลังก่อนชก', fix: 'ให้หมัดเริ่มจากคางแล้วอ้อมออกข้างทันที' },
    { wrong: 'ลดมือหน้าลงตอนหมุน', fix: 'ให้หมัดหน้าป้องคางตลอด' },
  ],
}
