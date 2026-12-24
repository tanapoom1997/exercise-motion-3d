import { crossPath, footing, guard, leadHookPath, pivoting, punch } from './boxing'
import { CROSS, JAB, ONE_TWO, paced } from './combo'
import type { Contact, Exercise } from './types'

const DURATION = 3.3
const HOOK = { from: 1.52, lift: 1.55, hit: 1.76, end: 1.86, home: 2.55 }

/** เท้าหน้าวางเต็มจนเริ่มหมุนส่งฮุก แล้ววางเต็มอีกครั้งเมื่อกลับถึงการ์ด */
const contacts: Contact[] = [
  ...pivoting,
  ...footing.filter((c) => !pivoting.includes(c)).flatMap((heel) => [
    { ...heel, to: HOOK.lift / DURATION },
    { ...heel, from: HOOK.home / DURATION },
  ]),
]

export const shadowOneTwoThree: Exercise = {
  id: 'shadow-1-2-3',
  nameTh: 'คอมโบ 1-2-3',
  nameEn: 'Jab–cross–hook',
  category: 'shadowBoxing',
  primary: ['obliques', 'shoulders'],
  secondary: ['chest', 'triceps', 'glutes'],
  equipment: 'none',
  difficulty: 'medium',
  duration: DURATION,
  unit: 'rounds',
  recommended: {
    none: { beginner: { sets: 2, amount: 30 }, intermediate: { sets: 2, amount: 45 }, advanced: { sets: 3, amount: 60 } },
    trained: { beginner: { sets: 3, amount: 60 }, intermediate: { sets: 3, amount: 120 }, advanced: { sets: 4, amount: 180 } },
  },
  keyframes: paced(DURATION, [
    ...ONE_TWO,
    [1.43, crossPath.reaching],
    [HOOK.lift, leadHookPath.load],
    [1.66, leadHookPath.swing],
    [HOOK.hit, punch(3)],
    [HOOK.end, punch(3)],
    [2.05, leadHookPath.recoil],
    [2.28, leadHookPath.returning],
    [HOOK.home, guard],
    [DURATION, guard],
  ]),
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: JAB.from / DURATION, label: 'ออกแย็บ', breath: 'out', punch: 1 },
    { from: CROSS.from / DURATION, label: 'ออกหมัดตรง', breath: 'out', punch: 2 },
    { from: HOOK.from / DURATION, label: 'ออกฮุกหน้า', breath: 'out', punch: 3 },
    { from: HOOK.end / DURATION, label: 'กลับการ์ด', breath: 'in' },
  ],
  contacts,
  thumbT: (HOOK.hit + HOOK.end) / 2 / DURATION,
  view: 'threeQuarter',
  steps: [
    'ตั้งการ์ด: เท้าหน้านำ ย่อเข่า เก็บคาง และยกหมัดทั้งสองป้องคาง',
    'ออกแย็บ แล้วส่งหมัดตรงตามทันทีขณะหมัดหน้ากำลังกลับมาที่คาง',
    'ใช้สะโพกที่หมุนไปกับหมัดตรงเป็นแรงง้าง แล้วหมุนกลับทางเดิมพร้อมดึงหมัดหลังมาที่คาง',
    'หมุนส้นเท้าหน้าออก ยกศอก และพาฮุกหน้าอ้อมเป็นแนวโค้งมาหยุดราวกลางตัว',
    'หดศอกแนบตัว หมัดกลับที่คาง แล้วพักในการ์ดสั้น ๆ ก่อนเริ่มชุดใหม่',
  ],
  breathing: 'หายใจออกสั้น ๆ หนึ่งครั้งต่อหนึ่งหมัด แล้วหายใจเข้าตอนกลับการ์ด',
  mistakes: [
    { wrong: 'ลดหมัดหลังลงตอนออกฮุก', fix: 'ให้หมัดหลังกลับถึงคางก่อนฮุกอ้อมออก' },
    { wrong: 'เหวี่ยงฮุกด้วยแขน', fix: 'ให้สะโพกที่หมุนกลับจากหมัดตรงพาหมัดไป' },
    { wrong: 'โถมไปข้างหน้าหลังหมัดตรงจนฮุกเสียหลัก', fix: 'ให้น้ำหนักอยู่ระหว่างเท้าทั้งสอง' },
    { wrong: 'เหวี่ยงฮุกเลยกลางตัว', fix: 'ให้หยุดเมื่อหมัดถึงแนวคางแล้วหดกลับ' },
  ],
}
