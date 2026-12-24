import { BALL_Y, SIDES } from '../rig/skeleton'
import { symmetric } from '../rig/solve'
import type { Keyframe, LegPose, Pose } from '../rig/types'
import { arc, hipHeight, raiseArm } from './jump'
import type { Contact, Exercise } from './types'

/** ระยะจากกลางตัวถึงจมูกเท้าตอนหุบและตอนกาง */
const CLOSED = 0.1
const OPEN = 0.37
const HOP = 0.075

/** `spread` 0 คือหุบ 1 คือกาง `lift` คือความสูงที่ลอย `heel` คือองศาที่ส้นยก `bend` คือองศาที่เข่างอ `raise` คือองศาที่ยกแขน */
type Beat = { spread: number; lift?: number; heel: number; bend: number; raise: number }

function pose({ spread, lift = 0, heel, bend, raise }: Beat): Pose {
  const yaw = 8 + 8 * spread
  const leg: LegPose = {
    ball: [CLOSED + (OPEN - CLOSED) * spread, BALL_Y + lift, 0.07],
    pitch: heel, yaw, knee: [Math.tan((yaw * Math.PI) / 180), 0, 1],
  }
  // งอเข่ามากขึ้นก็โน้มตัวและถอยสะโพกเล็กน้อย น้ำหนักจึงอยู่เหนือปลายเท้า
  const crouch = bend / 50
  const z = 0.03 - 0.035 * crouch
  return symmetric({
    pelvis: { pos: [0, hipHeight(leg, bend, z), z], pitch: 2 + 9 * crouch },
    abdomen: 0, chest: -1, neck: -4 * crouch,
    leg, arm: raiseArm(raise),
  })
}

const at = (t: number, beat: Beat): Keyframe => ({ t, pose: pose(beat) })

const LEAVE_CLOSED = 0.13
const LAND_OPEN = 0.33
const LEAVE_OPEN = 0.63
const LAND_CLOSED = 0.83

const rest: Beat = { spread: 0, heel: 12, bend: 36, raise: 10 }

/** ลอยจากท่าหนึ่งไปอีกท่า โดยขาและแขนเดินไปพร้อมกับตัวที่ขึ้นแล้วลงตามแรงโน้มถ่วง */
const hop = (from: number, to: number, spread: [number, number], raise: number[]): Keyframe[] =>
  raise.map((angle, k) => {
    const u = (k + 1) / (raise.length + 1)
    return at(from + (to - from) * u, {
      spread: spread[0] + (spread[1] - spread[0]) * u * u * (3 - 2 * u),
      lift: arc(HOP, u), heel: 34 - 6 * u, bend: 12 + 8 * u, raise: angle,
    })
  })

const contacts = SIDES.flatMap((s): Contact[] => [
  { joint: `ball${s}`, segment: `toes${s}`, from: 0, to: LEAVE_CLOSED },
  { joint: `ball${s}`, segment: `toes${s}`, from: LAND_OPEN, to: LEAVE_OPEN },
  { joint: `ball${s}`, segment: `toes${s}`, from: LAND_CLOSED, to: 1 },
])

export const jumpingJack: Exercise = {
  id: 'jumping-jack',
  nameTh: 'จัมปิงแจ็ก',
  nameEn: 'Jumping jack',
  category: 'cardio',
  primary: ['calves', 'shoulders'],
  secondary: ['quads', 'glutes'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 1.2,
  unit: 'seconds',
  recommended: {
    none: { beginner: { sets: 2, amount: 15 }, intermediate: { sets: 2, amount: 20 }, advanced: { sets: 3, amount: 20 } },
    trained: { beginner: { sets: 3, amount: 30 }, intermediate: { sets: 3, amount: 45 }, advanced: { sets: 4, amount: 45 } },
  },
  keyframes: [
    at(0, rest),
    at(0.07, { spread: 0, heel: 18, bend: 24, raise: 30 }),
    at(LEAVE_CLOSED, { spread: 0, heel: 34, bend: 12, raise: 53 }),
    ...hop(LEAVE_CLOSED, LAND_OPEN, [0, 1], [74, 95, 114]),
    at(LAND_OPEN, { spread: 1, heel: 28, bend: 20, raise: 131 }),
    at(0.41, { spread: 1, heel: 12, bend: 42, raise: 147 }),
    at(0.47, { spread: 1, heel: 10, bend: 44, raise: 151 }),
    at(0.55, { spread: 1, heel: 16, bend: 28, raise: 141 }),
    at(LEAVE_OPEN, { spread: 1, heel: 34, bend: 12, raise: 119 }),
    ...hop(LEAVE_OPEN, LAND_CLOSED, [1, 0], [99, 78, 57]),
    at(LAND_CLOSED, { spread: 0, heel: 28, bend: 20, raise: 38 }),
    at(0.91, { spread: 0, heel: 12, bend: 43, raise: 16 }),
    at(1, rest),
  ],
  phases: [
    { from: 0, label: 'กางขา', breath: 'in' },
    { from: 0.5, label: 'หุบขา', breath: 'out' },
  ],
  contacts,
  thumbT: 0.45,
  view: 'front',
  steps: [
    'ยืนตัวตรง เท้าห่างกันไม่เกินช่วงสะโพก แขนแนบข้างลำตัว งอเข่าเล็กน้อยและเกร็งหน้าท้อง',
    'กระโดดเบา ๆ กางขาออกกว้างกว่าไหล่ พร้อมกางแขนออกข้างขึ้นไปเหนือศีรษะ',
    'ลงด้วยปลายเท้าก่อน แล้วงอเข่ารับแรงให้เข่าชี้ทางเดียวกับปลายเท้า',
    'กระโดดอีกครั้งเพื่อหุบขาพร้อมลดแขนกลับข้างลำตัว แล้วทำต่อเนื่องเป็นจังหวะ',
  ],
  breathing: 'หายใจเข้าตอนกางขา หายใจออกตอนหุบขา ถ้าทำเร็วให้หายใจสม่ำเสมอโดยไม่กลั้น',
  mistakes: [
    { wrong: 'ลงเต็มฝ่าเท้าหรือเข่าเหยียดตรงจนกระแทก', fix: 'ให้ลงด้วยปลายเท้าและงอเข่ารับแรง' },
    { wrong: 'เข่าหุบเข้าหากันตอนลง', fix: 'ให้ดันเข่าไปแนวเดียวกับปลายเท้า' },
    { wrong: 'ยกแขนครึ่งเดียวหรือแอ่นหลังตอนชูแขน', fix: 'ให้เกร็งหน้าท้องและยกแขนจนมือเลยศีรษะ' },
  ],
}
