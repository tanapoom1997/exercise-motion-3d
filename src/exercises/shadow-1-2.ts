import { crossPath, footing, guard } from './boxing'
import { CROSS, JAB, ONE_TWO, paced } from './combo'
import type { Exercise } from './types'

const DURATION = 2.6

export const shadowOneTwo: Exercise = {
  id: 'shadow-1-2',
  nameTh: 'คอมโบ 1-2',
  nameEn: 'Jab–cross',
  category: 'shadowBoxing',
  primary: ['shoulders', 'obliques'],
  secondary: ['chest', 'triceps', 'calves'],
  equipment: 'none',
  difficulty: 'easy',
  duration: DURATION,
  unit: 'rounds',
  recommended: {
    none: { beginner: { sets: 2, amount: 30 }, intermediate: { sets: 2, amount: 45 }, advanced: { sets: 3, amount: 60 } },
    trained: { beginner: { sets: 3, amount: 60 }, intermediate: { sets: 3, amount: 120 }, advanced: { sets: 4, amount: 180 } },
  },
  keyframes: paced(DURATION, [
    ...ONE_TWO,
    [1.47, crossPath.reaching],
    [1.67, crossPath.drive],
    [1.97, guard],
    [DURATION, guard],
  ]),
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: JAB.from / DURATION, label: 'ออกแย็บ', breath: 'out', punch: 1 },
    { from: CROSS.from / DURATION, label: 'ออกหมัดตรง', breath: 'out', punch: 2 },
    { from: CROSS.end / DURATION, label: 'กลับการ์ด', breath: 'in' },
  ],
  contacts: footing,
  thumbT: (CROSS.hit + CROSS.end) / 2 / DURATION,
  view: 'threeQuarter',
  steps: [
    'ตั้งการ์ด: เท้าหน้านำ ย่อเข่า เก็บคาง และยกหมัดทั้งสองป้องคาง',
    'ออกแย็บเป็นเส้นตรงจากคาง โดยหมัดหลังยังป้องคาง',
    'ระหว่างดึงแย็บกลับ ให้ถีบพื้นด้วยจมูกเท้าหลังและหมุนสะโพก ส่งหมัดตรงออกไปทันที',
    'ให้หมัดหน้ากลับถึงคางก่อนหมัดหลังถึงเป้า',
    'ดึงหมัดหลังกลับพร้อมหมุนสะโพกกลับ แล้วพักในการ์ดสั้น ๆ ก่อนเริ่มชุดใหม่',
  ],
  breathing: 'หายใจออกสั้น ๆ หนึ่งครั้งต่อหนึ่งหมัด แล้วหายใจเข้าตอนกลับการ์ด',
  mistakes: [
    { wrong: 'หยุดในการ์ดระหว่างสองหมัด', fix: 'ให้หมัดหลังเริ่มออกขณะหมัดหน้ากำลังกลับ' },
    { wrong: 'ดึงแย็บกลับต่ำจนคางเปิด', fix: 'ให้หมัดหน้ากลับทางเดิมมาที่คาง' },
    { wrong: 'รีบจนไม่หมุนสะโพก', fix: 'ให้ชกช้าลงจนเท้าหลังและสะโพกพาหมัดไปได้' },
    { wrong: 'ค้างอยู่ที่หมัดตรง', fix: 'ให้ดึงมือและน้ำหนักกลับสู่การ์ดทุกชุด' },
  ],
}
