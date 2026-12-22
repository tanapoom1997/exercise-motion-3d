import type { Vec3 } from '../rig/types'

export const MUSCLES = [
  'chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'traps', 'lats', 'lowerBack',
  'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'calves',
] as const
export type Muscle = (typeof MUSCLES)[number]

/** ชนิดของผิวแต่ละจุดในไฟล์โมเดล `other` คือกล้ามเนื้อที่ไม่อยู่ใน 14 มัดของคลังท่า */
export const TISSUES = [...MUSCLES, 'other', 'tendon', 'bone', 'eye', 'iris'] as const
export type Tissue = (typeof TISSUES)[number]

/** พิกัดเส้นใยในไฟล์โมเดลเก็บเป็นสัดส่วน ±1 ของระยะนี้ (เมตร) */
export const FIBER_RANGE = 2

export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'little'] as const
export type Finger = (typeof FINGERS)[number]
export type FingerBone = `${Finger}${1 | 2 | 3}`

/**
 * กระดูกที่ใช้ขยับผิว ไฟล์โมเดลเก็บเฉพาะแกนกลางกับข้างซ้าย
 * `*Half` หมุนครึ่งทางระหว่างสองท่อนที่ข้อต่อ ผิวรอบข้อจึงไม่ยุบเมื่องอมาก
 */
export const CENTER_BONES = ['pelvis', 'abdomen', 'chest', 'neck', 'head'] as const
export const SIDE_BONES = [
  'scapula', 'upperArm', 'forearm', 'forearmTwist', 'hand', 'thigh', 'shin', 'foot', 'toes',
  'shoulderHalf', 'elbowHalf', 'hipHalf', 'kneeHalf', 'ankleHalf',
  ...FINGERS.flatMap((f) => [`${f}1`, `${f}2`, `${f}3`] as FingerBone[]),
] as const
export const BONES = [...CENTER_BONES, ...SIDE_BONES] as const
export type Bone = (typeof BONES)[number]
export type RestPositions = Record<Bone, Vec3>
