import type { Pose } from '../rig/types'
import { covered, footing, guard } from './boxing'
import type { Exercise } from './types'

/** ตัวตั้งอยู่ข้างหนึ่งของแนวกลาง น้ำหนักลงเท้าข้างนั้น */
const leadSide = covered({
  ...guard,
  pelvis: { pos: [0.09, 0.82, 0.015], pitch: 3, yaw: -30 },
  abdomen: 4, chest: 6, neck: -5, lean: 8,
  legR: { ...guard.legR, pitch: 22, yaw: -46, knee: [-0.55, 0, 1] },
})
const rearSide = covered({
  ...guard,
  pelvis: { pos: [-0.05, 0.82, -0.04], pitch: 5, yaw: -44 },
  abdomen: 5, chest: 7, neck: -7, lean: -5,
  legR: { ...guard.legR, pitch: 12 },
})

/** ย่อลงไปมากกว่าครึ่งแล้วแต่ยังอยู่ข้างเดิม เส้นทางศีรษะจึงโค้งเป็นรูปตัว U ไม่ใช่ตัว V */
const leadDip = covered({
  ...guard,
  pelvis: { pos: [0.135, 0.665, -0.05], pitch: 14, yaw: -33 },
  abdomen: 5, chest: 6, neck: -14, lean: 8,
  legR: { ...guard.legR, pitch: 34, yaw: -46, knee: [-0.55, 0, 1] },
})
const rearDip = covered({
  ...guard,
  pelvis: { pos: [0, 0.665, -0.08], pitch: 16, yaw: -41 },
  abdomen: 5, chest: 6, neck: -16, lean: -2,
  legR: { ...guard.legR, pitch: 30 },
})

/** จุดต่ำสุด ศีรษะทั้งหมดอยู่ใต้แนวหมัดฮุก ย่อด้วยขาและดันสะโพกไปข้างหลังโดยหลังตรง */
const under: Pose = covered({
  ...guard,
  pelvis: { pos: [0.095, 0.55, -0.09], pitch: 21, yaw: -37 },
  abdomen: 5, chest: 6, neck: -20, lean: 3,
  legR: { ...guard.legR, pitch: 40 },
})

export const bobAndWeave: Exercise = {
  id: 'bob-and-weave',
  nameTh: 'มุดหลบ',
  nameEn: 'Bob and weave',
  category: 'boxing',
  primary: ['quads', 'glutes'],
  secondary: ['obliques', 'abs'],
  equipment: 'none',
  difficulty: 'medium',
  duration: 5,
  unit: 'repsPerSide',
  recommended: {
    none: { beginner: { sets: 2, amount: 3 }, intermediate: { sets: 2, amount: 5 }, advanced: { sets: 3, amount: 5 } },
    trained: { beginner: { sets: 3, amount: 6 }, intermediate: { sets: 3, amount: 8 }, advanced: { sets: 4, amount: 10 } },
  },
  keyframes: [
    { t: 0, pose: guard },
    { t: 0.04, pose: guard },
    { t: 0.16, pose: leadSide },
    { t: 0.25, pose: leadDip },
    { t: 0.33, pose: under },
    { t: 0.41, pose: rearDip },
    { t: 0.5, pose: rearSide },
    { t: 0.59, pose: rearDip },
    { t: 0.67, pose: under },
    { t: 0.75, pose: leadDip },
    { t: 0.84, pose: leadSide },
    { t: 0.96, pose: guard },
    { t: 1, pose: guard },
  ],
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: 0.16, label: 'มุดไปมือหลัง', breath: 'out' },
    { from: 0.35, label: 'ขึ้นที่การ์ด', breath: 'in' },
    { from: 0.5, label: 'มุดไปมือหน้า', breath: 'out' },
    { from: 0.69, label: 'ขึ้นที่การ์ด', breath: 'in' },
  ],
  contacts: footing,
  thumbT: 0.33,
  view: 'front',
  steps: [
    'ตั้งการ์ด แล้วถ่ายน้ำหนักลงเท้าหน้าเล็กน้อย ตามองข้างหน้า',
    'ย่อเข่าและดันสะโพกไปข้างหลังให้ศีรษะลงใต้แนวหมัดฮุก โดยหลังตรงและหมัดป้องคาง',
    'เคลื่อนลำตัวลอดไปทางมือหลังเป็นรูปตัว U แล้วเหยียดขาขึ้นที่การ์ด โดยเท้าอยู่ที่เดิม',
    'ย่อแล้วลอดกลับมาทางมือหน้าแบบเดียวกัน ไปและกลับนับเป็นหนึ่งครั้งต่อข้าง',
  ],
  breathing: 'หายใจออกตอนย่อลอด แล้วหายใจเข้าตอนเหยียดขาขึ้นที่การ์ด',
  mistakes: [
    { wrong: 'ก้มหลังแทนการย่อเข่า', fix: 'ให้หลังตรงและลดตัวลงด้วยขา' },
    { wrong: 'ก้มมองพื้นตอนอยู่ข้างล่าง', fix: 'ให้ตามองข้างหน้าตลอดทาง' },
    { wrong: 'ลดมือลงตอนย่อหรือตอนลุกขึ้น', fix: 'ให้หมัดทั้งสองอยู่ข้างคางตลอด' },
    { wrong: 'เข่าหุบเข้าหากัน', fix: 'ให้เข่าไปทางเดียวกับปลายเท้า และย่อเท่าที่ยังคุมได้' },
  ],
}
