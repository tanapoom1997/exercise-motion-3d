import { BALL_Y, BODY, SIDES } from '../rig/skeleton'
import { symmetric } from '../rig/solve'
import type { ArmPose, Keyframe, LegPose, Pose, Vec3 } from '../rig/types'
import { arc, hipHeight, raiseArm } from './jump'
import { BOTTOM, PALM, palmAt, pressUp, sweep, TOP } from './push-up'
import type { Contact, Exercise } from './types'

const plank = pressUp(TOP)
/** มือวางที่เดียวกับท่าวิดพื้น */
const planted = palmAt(PALM)
/** จมูกเท้าตอนยืน อยู่หลังมือพอให้ต้นขาพับลงได้โดยไม่ชนลำตัว */
const FEET = -0.16
/** ระยะไหล่ถึงข้อมือตอนเหวี่ยงแขน ศอกงอเล็กน้อย */
const BENT = 0.525
const JUMP = 0.21

/** เท้าอยู่ที่จุดยืน `bend` คือองศาที่เข่างอ `heel` คือองศาที่ส้นยก `z` คือระยะที่สะโพกอยู่หน้าส้นเท้า */
type Upright = { bend: number; heel: number; z: number; pitch: number; arm: ArmPose; lift?: number; neck?: number }

function upright({ bend, heel, z, pitch, arm, lift = 0, neck = 0 }: Upright): Pose {
  const leg: LegPose = { ball: [BODY.hipHalf, BALL_Y + lift, FEET], pitch: heel, knee: [0.15, 0, 1] }
  const hipZ = FEET - 0.1 + z
  return symmetric({ pelvis: { pos: [0, hipHeight(leg, bend, hipZ), hipZ], pitch }, abdomen: 0, chest: 0, neck, leg, arm })
}

/** มือยันพื้นและเท้าลอยระหว่างจุดยืนกับท่าวิดพื้น สะโพกยกขึ้นให้เข่าลอดผ่านได้โดยไม่แตะพื้น */
const tucked = (pelvis: [number, number], pitch: number, foot: [number, number], heel: number, knee: Vec3): Pose =>
  symmetric({
    pelvis: { pos: [0, ...pelvis], pitch }, abdomen: 0, chest: 0, neck: -12,
    leg: { ball: [BODY.hipHalf, ...foot], pitch: heel, knee }, arm: planted,
  })

const stand = upright({ bend: 8, heel: 0, z: 0.01, pitch: 2, arm: raiseArm(11) })
const crouch = upright({ bend: 116, heel: 35, z: 0.085, pitch: 97, neck: -30, arm: planted })

/** สามจังหวะระหว่างถีบเท้าไปหลัง ดึงเท้ากลับใช้ชุดเดียวกันย้อนลำดับ */
const jumpBack = [
  tucked([0.57, -0.13], 94, [0.11, -0.29], 60, [0.25, -0.5, 1]),
  tucked([0.53, -0.07], 88, [0.15, -0.49], 80, [0.3, -1, 1]),
  tucked([0.47, -0.01], 77, [0.08, -0.72], 78, [0.1, -1, 0.5]),
]

const HANDS_DOWN = 0.14
const KICK = 0.15
const FEET_BACK = 0.25
const PULL = 0.485
const FEET_IN = 0.585
const HANDS_UP = 0.595
const TAKE_OFF = 0.78
const LAND = 0.875

const airborne = (u: number, raise: number, front: number): Keyframe => ({
  t: TAKE_OFF + (LAND - TAKE_OFF) * u,
  pose: upright({ lift: arc(JUMP, u), bend: 16 + 4 * u, heel: 34 - 6 * u, z: 0.03, pitch: 2, arm: raiseArm(raise, front) }),
})

const contacts = SIDES.flatMap((s): Contact[] => [
  { joint: `ball${s}`, segment: `toes${s}`, from: 0, to: KICK },
  { joint: `ball${s}`, segment: `toes${s}`, from: FEET_BACK, to: PULL },
  { joint: `ball${s}`, segment: `toes${s}`, from: FEET_IN, to: TAKE_OFF },
  { joint: `ball${s}`, segment: `toes${s}`, from: LAND, to: 1 },
])

export const burpee: Exercise = {
  id: 'burpee',
  nameTh: 'เบอร์พี',
  nameEn: 'Burpee',
  category: 'cardio',
  primary: ['quads', 'chest'],
  secondary: ['shoulders', 'triceps', 'abs', 'glutes'],
  equipment: 'none',
  difficulty: 'hard',
  duration: 4.4,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 3 }, intermediate: { sets: 2, amount: 5 }, advanced: { sets: 3, amount: 5 } },
    trained: { beginner: { sets: 3, amount: 6 }, intermediate: { sets: 3, amount: 10 }, advanced: { sets: 4, amount: 12 } },
  },
  keyframes: [
    { t: 0, pose: stand },
    { t: 0.04, pose: upright({ bend: 34, heel: 6, z: -0.05, pitch: 23, neck: -7, arm: raiseArm(28, 70, BENT) }) },
    { t: 0.072, pose: upright({ bend: 66, heel: 15, z: -0.06, pitch: 52, neck: -16, arm: raiseArm(56, 74, BENT) }) },
    { t: 0.098, pose: upright({ bend: 92, heel: 24, z: -0.01, pitch: 75, neck: -23, arm: raiseArm(80, 74, 0.49) }) },
    { t: 0.12, pose: upright({ bend: 107, heel: 31, z: 0.045, pitch: 88, neck: -27, arm: palmAt([0.27, 0.18, 0.42]) }) },
    { t: HANDS_DOWN, pose: crouch },
    { t: KICK, pose: crouch },
    ...jumpBack.map((pose, k) => ({ t: KICK + (FEET_BACK - KICK) * (k + 1) / 4, pose })),
    { t: FEET_BACK, pose: plank },
    ...sweep(TOP, BOTTOM, 0.265, 0.365),
    ...sweep(BOTTOM, TOP, 0.38, 0.47),
    { t: PULL, pose: plank },
    ...jumpBack.toReversed().map((pose, k) => ({ t: PULL + (FEET_IN - PULL) * (k + 1) / 4, pose })),
    { t: FEET_IN, pose: crouch },
    { t: HANDS_UP, pose: crouch },
    { t: 0.62, pose: upright({ bend: 107, heel: 31, z: 0.045, pitch: 87, neck: -26, arm: palmAt([0.27, 0.2, 0.42]) }) },
    { t: 0.646, pose: upright({ bend: 92, heel: 26, z: -0.005, pitch: 72, neck: -21, arm: raiseArm(78, 73, 0.49) }) },
    { t: 0.673, pose: upright({ bend: 75, heel: 21, z: -0.04, pitch: 53, neck: -15, arm: raiseArm(81, 74, BENT) }) },
    { t: 0.7, pose: upright({ bend: 58, heel: 19, z: -0.045, pitch: 35, neck: -9, arm: raiseArm(87, 68, BENT) }) },
    { t: 0.727, pose: upright({ bend: 43, heel: 21, z: -0.025, pitch: 20, neck: -5, arm: raiseArm(96, 60, BENT) }) },
    { t: 0.754, pose: upright({ bend: 29, heel: 27, z: 0.005, pitch: 9, neck: -2, arm: raiseArm(108, 52, BENT) }) },
    { t: TAKE_OFF, pose: upright({ bend: 16, heel: 34, z: 0.03, pitch: 3, arm: raiseArm(119, 42, BENT) }) },
    airborne(0.12, 124, 37),
    airborne(0.3, 133, 26),
    airborne(0.5, 143, 12),
    airborne(0.7, 147, 3),
    airborne(0.88, 141, 0),
    { t: LAND, pose: upright({ bend: 20, heel: 28, z: 0.03, pitch: 3, arm: raiseArm(134) }) },
    { t: 0.9, pose: upright({ bend: 46, heel: 12, z: -0.03, pitch: 13, neck: -5, arm: raiseArm(113) }) },
    { t: 0.925, pose: upright({ bend: 52, heel: 6, z: -0.05, pitch: 15, neck: -5, arm: raiseArm(88) }) },
    { t: 0.95, pose: upright({ bend: 38, heel: 3, z: -0.035, pitch: 11, neck: -3, arm: raiseArm(60) }) },
    { t: 0.975, pose: upright({ bend: 19, heel: 1, z: -0.01, pitch: 5, neck: -1, arm: raiseArm(32) }) },
    { t: 1, pose: stand },
  ],
  phases: [
    { from: 0, label: 'ย่อวางมือ', breath: 'in' },
    { from: KICK, label: 'ถีบขาไปหลัง', breath: 'out' },
    { from: 0.265, label: 'ลดตัวลง', breath: 'in' },
    { from: 0.375, label: 'ดันตัวขึ้น', breath: 'out' },
    { from: PULL, label: 'ดึงขากลับ', breath: 'in' },
    { from: HANDS_UP, label: 'กระโดดขึ้น', breath: 'out' },
    { from: LAND, label: 'ลงนุ่ม', breath: 'in' },
  ],
  contacts: [
    ...SIDES.map((s): Contact => ({ joint: `wrist${s}`, segment: `hand${s}`, from: HANDS_DOWN, to: HANDS_UP })),
    ...contacts,
  ],
  thumbT: 0.83,
  view: 'threeQuarter',
  steps: [
    'ยืนแยกเท้าราวช่วงสะโพก แล้วย่อเข่าลงวางฝ่ามือบนพื้นหน้าเท้า กว้างกว่าไหล่เล็กน้อย',
    'กดมือให้นิ่ง กระโดดถีบเท้าทั้งสองไปข้างหลังจนลำตัวตรงเป็นท่าวิดพื้น',
    'งอศอกลดอกลงใกล้พื้น แล้วดันตัวขึ้นโดยศีรษะ หลัง และสะโพกไปพร้อมกัน',
    'กระโดดดึงเท้าทั้งสองกลับมาใกล้มือ ให้น้ำหนักอยู่ที่เท้าก่อนยกมือ',
    'ถีบพื้นกระโดดขึ้นพร้อมยกแขนเหนือศีรษะ แล้วลงด้วยปลายเท้าและงอเข่ารับแรงก่อนเริ่มครั้งต่อไป',
  ],
  breathing: 'หายใจเข้าตอนย่อและตอนลดตัวลง หายใจออกตอนถีบขา ดันตัวขึ้น และกระโดด ไม่กลั้นหายใจ',
  mistakes: [
    { wrong: 'สะโพกตกหรือหลังแอ่นตอนถีบขาไปหลัง', fix: 'ให้เกร็งหน้าท้องก่อนเท้าแตะพื้น' },
    { wrong: 'ลงจากการกระโดดด้วยเข่าตรงหรือเข่าหุบ', fix: 'ให้ลงด้วยปลายเท้าแล้วงอเข่าไปแนวเดียวกับปลายเท้า' },
    { wrong: 'เร่งจนท่าวิดพื้นเสีย', fix: 'ให้ช้าลง หรือก้าวขาทีละข้างแทนการกระโดดจนกว่าจะคุมท่าได้' },
  ],
}
