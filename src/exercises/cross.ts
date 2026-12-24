import { crossPath, footing, guard, punch } from './boxing'
import type { Exercise } from './types'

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
    { t: 0.31, pose: crossPath.drive },
    { t: 0.38, pose: crossPath.reaching },
    { t: 0.43, pose: punch(2) },
    { t: 0.5, pose: punch(2) },
    { t: 0.58, pose: crossPath.reaching },
    { t: 0.68, pose: crossPath.drive },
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
    'ตั้งการ์ด: เท้าหน้านำ ยกส้นเท้าหลังเล็กน้อย ย่อเข่า เก็บคาง และยกหมัดทั้งสองป้องคาง',
    'ถีบพื้นด้วยจมูกเท้าหลัง หมุนส้นเท้าออก แล้วบิดสะโพกกับไหล่ตามไปข้างหน้า',
    'ปล่อยหมัดหลังเป็นเส้นตรงจากคางไปที่เป้า คว่ำฝ่ามือลงตอนแขนเกือบสุด โดยหมัดหน้ายังป้องคาง',
    'ดึงหมัดกลับทางเดิมมาที่คาง พร้อมหมุนสะโพกและเท้าหลังกลับสู่การ์ด',
  ],
  breathing: 'หายใจเข้าตอนตั้งการ์ด หายใจออกสั้นและแรงตอนปล่อยหมัด แล้วหายใจเข้าตอนดึงกลับ',
  mistakes: [
    { wrong: 'ลดมืออีกข้างลงตอนชก', fix: 'ให้หมัดหน้าแตะแนวคางไว้ตลอด' },
    { wrong: 'ใช้แต่แรงแขน', fix: 'ให้เริ่มจากเท้าหลังและสะโพก แล้วหมัดจึงตามออกไป' },
    { wrong: 'กางศอกก่อนปล่อยหมัด', fix: 'ให้ศอกชี้ลงและพุ่งหมัดเป็นเส้นตรงจากคาง' },
    { wrong: 'เหยียดศอกจนล็อกหรือโน้มตัวเลยเข่าหน้า', fix: 'ให้หยุดเมื่อแขนเกือบตรงและน้ำหนักยังอยู่ระหว่างเท้าทั้งสอง' },
  ],
}
