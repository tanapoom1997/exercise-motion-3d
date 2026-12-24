import { BODY, SIDES } from '../rig/skeleton'
import { mirrorKeyframes, pinJoint, solvePose } from '../rig/solve'
import type { Keyframe, Pose } from '../rig/types'
import { bodyLine } from './body-line'
import type { Contact, Exercise } from './types'

const flat = bodyLine(70.9, { kind: 'world', wrist: [0.21, 0.034, 0.45], pole: [1, 0.1, -1], hand: 'flat' })
/** ยกสะโพกจากแนวตรงเล็กน้อยและคงไว้ตลอดรอบ เข่าที่ดึงจึงลอดใต้ตัวได้โดยไม่แตะพื้น ส่วนไหล่ยังอยู่ที่เดิม */
const HIPS_UP = 6
const plank = pinJoint(
  { ...flat, pelvis: { ...flat.pelvis, pitch: flat.pelvis.pitch + HIPS_UP }, neck: -HIPS_UP },
  'chest', solvePose(flat).joints.chest.toArray(),
)

/** ขาขวายันพื้น `foot` คือจมูกเท้าซ้าย (สูง, หน้าหลัง) `heel` คือองศาที่ส้นเท้าซ้ายยก `open` คือระยะที่เข่าซ้ายเปิดออกข้าง */
function drive(foot: [number, number], heel: number, open: number): Pose {
  // ทิศเข่านี้ใช้ได้ทั้งขาเหยียดหลังและขาที่พับเข้าหาอก เข่าจึงไม่พลิกระหว่างทาง
  return {
    ...plank,
    legL: { ball: [BODY.hipHalf, ...foot], pitch: heel, knee: [open, -1, 1] },
    legR: { ...plank.legR, knee: [0, -1, 1] },
  }
}

const planted = drive([flat.legL.ball[1], flat.legL.ball[2]], flat.legL.pitch, 0)
const half: Keyframe[] = [
  { t: 0, pose: planted },
  { t: 0.04, pose: drive([0.1, -0.7], 78, 0.2) },
  { t: 0.1, pose: drive([0.15, -0.4], 80, 0.5) },
  { t: 0.17, pose: drive([0.13, -0.1], 66, 0.35) },
  { t: 0.22, pose: drive([0.11, 0], 58, 0.1) },
  { t: 0.26, pose: drive([0.11, 0], 58, 0.1) },
  { t: 0.32, pose: drive([0.13, -0.14], 66, 0.35) },
  { t: 0.39, pose: drive([0.14, -0.46], 80, 0.5) },
  { t: 0.45, pose: drive([0.08, -0.73], 78, 0.2) },
]

const contacts: Contact[] = [
  ...SIDES.map((s): Contact => ({ joint: `wrist${s}`, segment: `hand${s}`, from: 0, to: 1 })),
  { joint: 'ballR', segment: 'toesR', from: 0, to: 0.5 },
  { joint: 'ballL', segment: 'toesL', from: 0.5, to: 1 },
]

export const mountainClimber: Exercise = {
  id: 'mountain-climber',
  nameTh: 'เมาน์เทนไคลเมอร์',
  nameEn: 'Mountain climber',
  category: 'cardio',
  primary: ['abs'],
  secondary: ['shoulders', 'quads', 'obliques'],
  equipment: 'none',
  difficulty: 'medium',
  duration: 1.2,
  unit: 'seconds',
  recommended: {
    none: { beginner: { sets: 2, amount: 10 }, intermediate: { sets: 2, amount: 15 }, advanced: { sets: 3, amount: 20 } },
    trained: { beginner: { sets: 3, amount: 20 }, intermediate: { sets: 3, amount: 30 }, advanced: { sets: 4, amount: 40 } },
  },
  keyframes: [
    ...half,
    ...mirrorKeyframes(half).map(({ t, pose }) => ({ t: t + 0.5, pose })),
    { t: 1, pose: half[0].pose },
  ],
  phases: [
    { from: 0, label: 'ดึงเข่าซ้าย', breath: 'out' },
    { from: 0.26, label: 'เหยียดกลับ', breath: 'in' },
    { from: 0.5, label: 'ดึงเข่าขวา', breath: 'out' },
    { from: 0.76, label: 'เหยียดกลับ', breath: 'in' },
  ],
  contacts,
  thumbT: 0.24,
  view: 'side',
  steps: [
    'เริ่มในท่าวิดพื้นแขนเหยียด วางมือใต้ไหล่ เกร็งหน้าท้องให้ศีรษะ หลัง และส้นเท้าเป็นแนวเดียวกัน',
    'ดึงเข่าข้างหนึ่งเข้าหาอก โดยยกปลายเท้าให้พ้นพื้นและไม่โยกสะโพก',
    'เหยียดขากลับไปวางที่เดิมด้วยจมูกเท้า พร้อมเริ่มดึงเข่าอีกข้าง',
    'สลับขาต่อเนื่องเป็นจังหวะเหมือนวิ่ง โดยมือกดพื้นนิ่งและไหล่อยู่เหนือมือตลอด',
  ],
  breathing: 'หายใจออกตอนดึงเข่าเข้าหาอก หายใจเข้าตอนเหยียดขากลับ ถ้าทำเร็วให้หายใจสม่ำเสมอโดยไม่กลั้น',
  mistakes: [
    { wrong: 'สะโพกโด่งหรือเด้งขึ้นลง', fix: 'ให้เกร็งหน้าท้องและลดความเร็วจนคุมลำตัวให้นิ่งได้' },
    { wrong: 'ไหล่ถอยไปอยู่หลังมือ', fix: 'ให้ดันพื้นและวางไหล่ไว้เหนือข้อมือ' },
    { wrong: 'ลากปลายเท้าไปกับพื้นหรือดึงเข่าแค่ครึ่งทาง', fix: 'ให้ยกเท้าพ้นพื้นและดึงเข่าเข้าใกล้อกทุกครั้ง' },
  ],
}
