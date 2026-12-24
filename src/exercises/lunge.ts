import { BALL_Y } from '../rig/skeleton'
import { mirrorKeyframes } from '../rig/solve'
import type { ArmPose, Keyframe, LegPose, Pose, Vec3 } from '../rig/types'
import type { Contact, Exercise } from './types'

/** จมูกเท้าตอนยืน และตอนก้าวไปหน้า ช่วงก้าวอยู่ราวกลางฉาก */
const HOME = -0.4
const FRONT = HOME + 0.9

const arm = (fwd: number, elbow: number): ArmPose => ({ kind: 'angles', out: 9, fwd, elbow })
const leg = (x: number, y: number, z: number, pitch: number): LegPose =>
  ({ ball: [x, BALL_Y + y, z], pitch, knee: [0, 0, 1] })

/** ซ้ายก้าว ขวายันอยู่กับที่ `pelvis` วัดแกน Z จากจุดยืน `heel` คือองศาที่ส้นเท้าขวายก `swing` คือแขนแกว่งแค่ไหน */
const step = (pelvis: Vec3, pitch: number, front: LegPose, heel: number, swing: number): Pose => ({
  pelvis: { pos: [pelvis[0], pelvis[1], HOME + pelvis[2]], pitch },
  abdomen: 0, chest: 0, neck: 0,
  // แขนแกว่งสลับกับขาเพื่อช่วยทรงตัว
  armL: arm(4 - 18 * swing, 14 + 16 * swing),
  armR: arm(4 + 22 * swing, 14 + 46 * swing),
  legL: front,
  legR: leg(-0.1, 0, HOME, heel),
})

const stand = step([0, 0.912, -0.13], 1, leg(0.1, 0, HOME, 0), 0, 0)
const reaching = step([-0.025, 0.89, 0.04], 2, leg(0.1, 0.1, HOME + 0.36, 14), 10, 0.4)
const landing = step([-0.005, 0.785, 0.37], 4, leg(0.1, 0, FRONT, 0), 38, 0.85)
const bottom = step([0, 0.505, 0.4], 4, leg(0.1, 0, FRONT, 0), 62, 1)

const half: Keyframe[] = [
  { t: 0, pose: stand },
  { t: 0.02, pose: stand },
  { t: 0.08, pose: reaching },
  { t: 0.145, pose: landing },
  { t: 0.255, pose: bottom },
  { t: 0.275, pose: bottom },
  { t: 0.35, pose: landing },
  { t: 0.415, pose: reaching },
  { t: 0.475, pose: stand },
]

const LANDS = 0.145
const LEAVES = 0.35
/** เท้าที่ก้าววางเต็มฝ่าเท้าช่วงอยู่ข้างหน้า ส่วนเท้าที่อยู่กับที่ยันพื้นด้วยจมูกเท้า */
const contacts: Contact[] = [
  { joint: 'ankleL', segment: 'footL', from: LANDS, to: LEAVES },
  { joint: 'ballL', segment: 'toesL', from: LANDS, to: LEAVES },
  { joint: 'ballR', segment: 'toesR', from: 0, to: 0.5 },
  { joint: 'ankleR', segment: 'footR', from: 0.5 + LANDS, to: 0.5 + LEAVES },
  { joint: 'ballR', segment: 'toesR', from: 0.5 + LANDS, to: 0.5 + LEAVES },
  { joint: 'ballL', segment: 'toesL', from: 0.5, to: 1 },
]

export const lunge: Exercise = {
  id: 'lunge',
  nameTh: 'ลันจ์',
  nameEn: 'Lunge',
  category: 'bodyweight',
  primary: ['quads', 'glutes'],
  secondary: ['hamstrings', 'calves'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 7,
  unit: 'repsPerSide',
  recommended: {
    none: { beginner: { sets: 2, amount: 5 }, intermediate: { sets: 2, amount: 8 }, advanced: { sets: 3, amount: 8 } },
    trained: { beginner: { sets: 3, amount: 8 }, intermediate: { sets: 3, amount: 12 }, advanced: { sets: 4, amount: 12 } },
  },
  keyframes: [
    ...half,
    ...mirrorKeyframes(half).map(({ t, pose }) => ({ t: t + 0.5, pose })),
    { t: 1, pose: stand },
  ],
  phases: [
    { from: 0, label: 'ก้าวเท้าซ้าย', breath: 'in' },
    { from: 0.275, label: 'ถีบกลับ', breath: 'out' },
    { from: 0.5, label: 'ก้าวเท้าขวา', breath: 'in' },
    { from: 0.775, label: 'ถีบกลับ', breath: 'out' },
  ],
  contacts,
  thumbT: 0.265,
  view: 'threeQuarter',
  steps: [
    'ยืนตรง แยกเท้ากว้างราวช่วงสะโพก ยืดอกและเกร็งหน้าท้อง',
    'ก้าวเท้าข้างหนึ่งไปข้างหน้ายาวพอให้เข่าทั้งสองงอได้ราว 90° วางเต็มฝ่าเท้าโดยยังแยกเท้าเท่าช่วงสะโพก',
    'ย่อลงตรง ๆ จนต้นขาของขาหน้าเกือบขนานพื้น เข่าหลังใกล้พื้นแต่ไม่กระแทก ลำตัวตั้งตรง',
    'กดส้นเท้าหน้าถีบตัวกลับมายืนตรง แล้วสลับทำอีกข้าง นับเป็นหนึ่งครั้งต่อข้าง',
  ],
  breathing: 'หายใจเข้าตอนก้าวและย่อลง แล้วหายใจออกตอนถีบตัวกลับ',
  mistakes: [
    { wrong: 'เข่าหน้าหุบเข้าด้านใน', fix: 'ให้ดันเข่าไปแนวเดียวกับปลายเท้า' },
    { wrong: 'ก้าวสั้นจนเข่าเลยปลายเท้าไปมากหรือส้นเท้าหน้าลอย', fix: 'ให้ก้าวยาวขึ้นและลงน้ำหนักที่กลางเท้าถึงส้นเท้า' },
    { wrong: 'โน้มตัวไปข้างหน้าหรือทิ้งเข่าหลังกระแทกพื้น', fix: 'ให้ยืดอกและลดตัวลงช้า ๆ' },
    { wrong: 'วางเท้าสองข้างเป็นเส้นเดียวจนเสียการทรงตัว', fix: 'ให้แยกเท้าเท่าช่วงสะโพก' },
  ],
}
