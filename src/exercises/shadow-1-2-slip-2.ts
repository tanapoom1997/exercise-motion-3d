import type { Pose } from '../rig/types'
import { covered, covering, crossPath, footing, guard, punch } from './boxing'
import { CROSS, JAB, ONE_TWO, paced } from './combo'
import type { Exercise } from './types'

const DURATION = 3.8
const SLIP = { from: 1.42, deep: 1.82, end: 1.92 }
const SECOND = { from: 1.97, hit: 2.24, end: 2.33 }

/**
 * หลบออกทางมือหลัง: ย่อเข่า ถ่ายน้ำหนักลงเท้าหลัง และบิดไหล่หลังไปข้างหลัง ศีรษะจึงออกจากแนวกลางไปกับลำตัว
 * สะโพกอยู่ในมุมที่หมุนส่งหมัดตรงต่อได้ทันที
 */
const slip = covered({
  ...guard,
  pelvis: { pos: [-0.03, 0.785, -0.03], pitch: 7, yaw: -50 },
  abdomen: 7, chest: 9, neck: -12,
  twist: -8, lean: -8,
  legR: { ...guard.legR, pitch: 16, yaw: -52 },
})

/** กลางทางระหว่างหมัดตรงกับท่าหลบ ตัวยังย่ออยู่ ใช้ทั้งตอนย่อลงและตอนหมุนขึ้น */
const low: Pose = covering({
  ...crossPath.drive,
  pelvis: { pos: [-0.008, 0.806, -0.005], pitch: 6, yaw: -18 },
  abdomen: 6, chest: 8, neck: -9,
  twist: 0, lean: -4,
  armR: { ...guard.armR, wrist: [-0.16, 1.31, 0.38] },
}, 'L')

export const shadowOneTwoSlipTwo: Exercise = {
  id: 'shadow-1-2-slip-2',
  nameTh: 'คอมโบ 1-2-หลบ-2',
  nameEn: 'Jab–cross–slip–cross',
  category: 'shadowBoxing',
  primary: ['obliques', 'abs'],
  secondary: ['shoulders', 'quads'],
  equipment: 'none',
  difficulty: 'hard',
  duration: DURATION,
  unit: 'rounds',
  recommended: {
    none: { beginner: { sets: 2, amount: 20 }, intermediate: { sets: 2, amount: 30 }, advanced: { sets: 3, amount: 45 } },
    trained: { beginner: { sets: 3, amount: 60 }, intermediate: { sets: 3, amount: 90 }, advanced: { sets: 4, amount: 120 } },
  },
  keyframes: paced(DURATION, [
    ...ONE_TWO,
    [1.48, crossPath.reaching],
    [1.62, low],
    [SLIP.deep, slip],
    [SLIP.end, slip],
    [2.06, low],
    [2.16, crossPath.reaching],
    [SECOND.hit, punch(2)],
    [SECOND.end, punch(2)],
    [2.47, crossPath.reaching],
    [2.68, crossPath.drive],
    [2.98, guard],
    [DURATION, guard],
  ]),
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: JAB.from / DURATION, label: 'ออกแย็บ', breath: 'out', punch: 1 },
    { from: CROSS.from / DURATION, label: 'ออกหมัดตรง', breath: 'out', punch: 2 },
    { from: SLIP.from / DURATION, label: 'หลบออกข้าง', breath: 'in' },
    { from: SECOND.from / DURATION, label: 'ออกหมัดตรง', breath: 'out', punch: 2 },
    { from: SECOND.end / DURATION, label: 'กลับการ์ด', breath: 'in' },
  ],
  contacts: footing,
  // จากด้านหน้าหมัดพุ่งเข้าหากล้องจนอ่านไม่ออก จังหวะหลบจึงสื่อท่านี้ชัดกว่า
  thumbT: (SLIP.deep + SLIP.end) / 2 / DURATION,
  view: 'front',
  steps: [
    'ตั้งการ์ด แล้วออกแย็บต่อด้วยหมัดตรง โดยหมัดหน้ากลับถึงคางก่อนหมัดหลังถึงเป้า',
    'ดึงหมัดหลังกลับพร้อมย่อเข่าและบิดลำตัว หลบศีรษะออกไปทางมือหลัง',
    'ระหว่างหลบให้น้ำหนักลงเท้าหลังและสะโพกหมุนกลับ จึงพร้อมส่งหมัดตรงอีกครั้ง',
    'ถีบพื้นด้วยเท้าหลังและหมุนสะโพกขึ้นจากท่าหลบ ส่งหมัดตรงออกไปโดยหมัดหน้าป้องคาง',
    'ดึงหมัดกลับที่คาง แล้วพักในการ์ดสั้น ๆ ก่อนเริ่มชุดใหม่',
  ],
  breathing: 'หายใจออกสั้น ๆ หนึ่งครั้งต่อหนึ่งหมัด หายใจเข้าสั้น ๆ ตอนหลบ แล้วหายใจเข้าลึกขึ้นตอนกลับการ์ด',
  mistakes: [
    { wrong: 'ก้มเอวหรือเอียงแต่คอ', fix: 'ให้ย่อเข่าและบิดลำตัวพาศีรษะออกจากแนวกลาง' },
    { wrong: 'ก้มมองพื้นตอนหลบ', fix: 'ให้ตามองข้างหน้าตลอด' },
    { wrong: 'ลดมือตอนหลบ', fix: 'ให้หมัดทั้งสองเลื่อนตามคางไปด้วย' },
    { wrong: 'หลบไกลจนเสียหลัก', fix: 'ให้พ้นแนวหมัดแค่ราวหนึ่งช่วงศีรษะแล้วชกต่อได้ทันที' },
  ],
}
