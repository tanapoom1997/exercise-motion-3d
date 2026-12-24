import { footing, guard, jabPath, punch } from './boxing'
import type { Exercise } from './types'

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
    { t: 0.34, pose: jabPath.reaching },
    { t: 0.4, pose: punch(1) },
    { t: 0.46, pose: punch(1) },
    { t: 0.56, pose: jabPath.reaching },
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
    { wrong: 'ลดมือหลังลงตอนแย็บ', fix: 'ให้หมัดหลังแตะแนวคางไว้ตลอด' },
    { wrong: 'กางศอกก่อนปล่อยหมัด', fix: 'ให้ศอกชี้ลงและพุ่งหมัดเป็นเส้นตรง' },
    { wrong: 'ปล่อยแขนค้างหรือลดมือตอนดึงกลับ', fix: 'ให้กลับทางเดิมที่ระดับคาง' },
    { wrong: 'โถมตัวตามหมัดจนเสียหลัก', fix: 'ให้น้ำหนักยังอยู่ระหว่างเท้าทั้งสอง' },
  ],
}
