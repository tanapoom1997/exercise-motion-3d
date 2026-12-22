import type { Joint, Segment, Side } from './types'

/** สัดส่วนร่างกาย หน่วยเมตร ตัวละครที่ใช้สัดส่วนนี้สูงราว 1.72 ม. */
export const BODY = {
  hipHalf: 0.095,
  pelvisToAbdomen: 0.1,
  abdomen: 0.16,
  chest: 0.27,
  neck: 0.09,
  head: 0.22,
  shoulderHalf: 0.19,
  shoulderUp: 0.2,
  upperArm: 0.29,
  forearm: 0.26,
  palm: 0.08,
  thigh: 0.42,
  shin: 0.42,
  ankleHeight: 0.08,
  ballForward: 0.13,
  ballDown: 0.05,
} as const

/** ความสูงของจมูกเท้าเมื่อเท้าวางราบ */
export const BALL_Y = BODY.ankleHeight - BODY.ballDown
export const STANDING_HIP = BODY.ankleHeight + BODY.shin + BODY.thigh

export const SIDES: Side[] = ['L', 'R']
/** ซ้ายของตัวละครอยู่ฝั่ง +X */
export const sideSign = (side: Side) => (side === 'L' ? 1 : -1)

const limb = <T extends string>(names: T[]) =>
  SIDES.flatMap((s) => names.map((n) => `${n}${s}` as `${T}${Side}`))

export const JOINTS: Joint[] = [
  'pelvis', 'abdomen', 'chest', 'neck', 'head',
  ...limb(['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'ball']),
]
export const SEGMENTS: Segment[] = [
  'pelvis', 'abdomen', 'chest', 'neck', 'head',
  ...limb(['upperArm', 'forearm', 'hand', 'thigh', 'shin', 'foot', 'toes']),
]
