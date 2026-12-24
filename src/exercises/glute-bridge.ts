import { MathUtils } from 'three'
import { BALL_Y, BODY, SIDES } from '../rig/skeleton'
import { pinJoint, symmetric } from '../rig/solve'
import type { Keyframe, Pose } from '../rig/types'
import type { Contact, Exercise } from './types'

/** ข้อไหล่อยู่กับที่ตลอดรอบ ลำตัวหมุนรอบจุดนี้ */
const SHOULDER_Y = 0.109
const SHOULDER_Z = -0.5

/** `lift` 0 คือนอนราบ 1 คือยกสะโพกสุด หลังม้วนขึ้นจากสะโพกก่อน ส่วนอกเอียงน้อยกว่าจึงยังแนบพื้น */
function bridge(lift: number): Pose {
  const at = (from: number, to: number) => MathUtils.lerp(from, to, lift)
  return pinJoint(symmetric({
    pelvis: { pos: [0, 0, 0], pitch: at(-90, -127) },
    abdomen: at(0, 6), chest: at(0, 18), neck: at(0, 20),
    arm: { kind: 'world', wrist: [0.27, 0.034, 0.03], pole: [1, -0.6, 0], hand: 'flat' },
    leg: { ball: [0.1, BALL_Y, 0.47], pitch: 0, knee: [0, 1, 0.3] },
  }), 'shoulderL', [BODY.shoulderHalf, SHOULDER_Y, SHOULDER_Z])
}

/** ไล่มุมเป็นช่วงถี่ เพราะสะโพกเดินเป็นเส้นโค้งรอบไหล่ */
const sweep = (from: number, to: number, start: number, end: number): Keyframe[] =>
  [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => ({
    t: MathUtils.lerp(start, end, u),
    pose: bridge(MathUtils.lerp(from, to, MathUtils.smoothstep(u, 0, 1))),
  }))

export const gluteBridge: Exercise = {
  id: 'glute-bridge',
  nameTh: 'กลูตบริดจ์',
  nameEn: 'Glute bridge',
  category: 'bodyweight',
  primary: ['glutes'],
  secondary: ['hamstrings', 'lowerBack'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 4,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 8 }, intermediate: { sets: 2, amount: 12 }, advanced: { sets: 3, amount: 12 } },
    trained: { beginner: { sets: 3, amount: 12 }, intermediate: { sets: 3, amount: 15 }, advanced: { sets: 4, amount: 20 } },
  },
  keyframes: [{ t: 0, pose: bridge(0) }, ...sweep(0, 1, 0.04, 0.38), ...sweep(1, 0, 0.52, 0.96), { t: 1, pose: bridge(0) }],
  phases: [
    { from: 0, label: 'ยกสะโพกขึ้น', breath: 'out' },
    { from: 0.38, label: 'บีบก้นค้างไว้', breath: 'hold' },
    { from: 0.53, label: 'ลดสะโพกลง', breath: 'in' },
  ],
  contacts: SIDES.flatMap((s): Contact[] => [
    { joint: `ball${s}`, segment: `toes${s}`, from: 0, to: 1 },
    { joint: `ankle${s}`, segment: `foot${s}`, from: 0, to: 1 },
    { joint: `shoulder${s}`, segment: 'chest', from: 0, to: 1 },
    { joint: `wrist${s}`, segment: `hand${s}`, from: 0, to: 1 },
  ]),
  thumbT: 0.45,
  view: 'threeQuarter',
  steps: [
    'นอนหงาย ชันเข่า วางเท้าเต็มฝ่าเท้ากว้างเท่าสะโพก แขนวางข้างลำตัวและคว่ำฝ่ามือ',
    'เกร็งหน้าท้องให้หลังส่วนล่างแนบพื้น แล้วกดส้นเท้ายกสะโพกขึ้น',
    'ยกจนไหล่ สะโพก และเข่าเป็นแนวเดียวกัน บีบก้นค้างไว้สั้น ๆ โดยไหล่และศีรษะยังอยู่กับพื้น',
    'ลดสะโพกลงช้า ๆ จนแตะพื้นเบา ๆ แล้วทำซ้ำ',
  ],
  breathing: 'หายใจออกตอนยกสะโพก กลั้นสั้น ๆ ที่จุดบนสุด แล้วหายใจเข้าตอนลดลง',
  mistakes: [
    { wrong: 'แอ่นหลังเพื่อยกให้สูงขึ้น', fix: 'ให้หยุดเมื่อไหล่ สะโพก และเข่าเป็นแนวเดียวกัน' },
    { wrong: 'เข่าหุบหรือแบะออก', fix: 'ให้เข่าอยู่แนวเดียวกับปลายเท้าตลอด' },
    { wrong: 'วางเท้าไกลหรือดันด้วยปลายเท้าจนใช้ต้นขาแทนก้น', fix: 'ให้ขยับเท้าเข้าหาสะโพกและกดส้นเท้า' },
  ],
}
