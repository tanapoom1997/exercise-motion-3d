import { guard, leadHookPath, pivoting, punch } from './boxing'
import type { Exercise } from './types'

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
    { t: 0.29, pose: leadHookPath.load },
    { t: 0.36, pose: leadHookPath.swing },
    { t: 0.43, pose: punch(3) },
    { t: 0.5, pose: punch(3) },
    { t: 0.6, pose: leadHookPath.recoil },
    { t: 0.72, pose: leadHookPath.returning },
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
    'ตั้งการ์ด แล้วย่อเข่าถ่ายน้ำหนักลงเท้าหน้าเล็กน้อย โดยหมัดยังอยู่ที่คาง',
    'หมุนส้นเท้าหน้าออก ให้สะโพกและลำตัวหมุนตาม พร้อมยกศอกขึ้นเท่าหมัด',
    'งอศอกราว 90° พาหมัดหน้าอ้อมเป็นแนวโค้งให้ปลายแขนเกือบขนานพื้น',
    'หยุดหมัดราวกลางตัว แล้วหดศอกกลับมาแนบตัวและหมัดกลับมาที่คาง',
  ],
  breathing: 'หายใจเข้าตอนตั้งการ์ด หายใจออกสั้นและแรงตอนปล่อยหมัด แล้วหายใจเข้าตอนดึงกลับ',
  mistakes: [
    { wrong: 'เหวี่ยงแต่แขน', fix: 'ให้เท้าหน้า สะโพก และลำตัวหมุนพาหมัดไป' },
    { wrong: 'เหวี่ยงหมัดเลยกลางตัวจนเสียหลัก', fix: 'ให้หยุดเมื่อหมัดถึงแนวคาง' },
    { wrong: 'ศอกตกต่ำกว่าหมัดมาก', fix: 'ให้ยกศอกขึ้นจนปลายแขนเกือบขนานพื้น' },
    { wrong: 'ลดมือหลังลงตอนหมุน', fix: 'ให้หมัดหลังป้องคางตลอด' },
  ],
}
