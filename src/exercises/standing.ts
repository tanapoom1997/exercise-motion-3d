import { BALL_Y, SIDES } from '../rig/skeleton'
import { symmetric } from '../rig/solve'
import type { ArmPose, LegPose, Pose } from '../rig/types'
import type { Contact } from './types'

/** ยืนกว้างราวช่วงสะโพก ปลายเท้าเปิดออกเล็กน้อย และเข่าชี้ทางเดียวกับปลายเท้า */
export const hipWidth: LegPose = {
  ball: [0.115, BALL_Y, 0.13], pitch: 0, yaw: 8, knee: [Math.tan((8 * Math.PI) / 180), 0, 1],
}

/** เท้าทั้งสองวางเต็มฝ่าเท้าอยู่กับที่ทั้งรอบ */
export const planted: Contact[] = SIDES.flatMap((s): Contact[] => [
  { joint: `ball${s}`, segment: `toes${s}`, from: 0, to: 1 },
  { joint: `ankle${s}`, segment: `foot${s}`, from: 0, to: 1 },
])

/** ยืนตรงโดยไม่ล็อกเข่า ขยับเฉพาะแขน */
export const standing = (arm: ArmPose): Pose => symmetric({
  pelvis: { pos: [0, 0.914, 0], pitch: 1 }, abdomen: 0, chest: 0, neck: 0, leg: hipWidth, arm,
})
