import { BALL_Y } from '../rig/skeleton'
import type { Pose } from '../rig/types'
import type { Contact } from './types'

/**
 * ท่าการ์ดถนัดขวา: เท้าและมือซ้ายอยู่หน้า ลำตัวหันเฉียง เข่าย่อเล็กน้อย ส้นเท้าหลังลอย และหมัดทั้งสองป้องคาง
 * หมัดใช้พิกัดโลก เพราะศีรษะมองตรงอยู่กับที่แม้ลำตัวบิด
 */
export const guard = {
  pelvis: { pos: [0.03, 0.845, -0.01], pitch: 4, yaw: -38 },
  abdomen: 5, chest: 7, neck: -6,
  armL: { kind: 'world', wrist: [0.075, 1.345, 0.35], pole: [0.35, -1, 0.1], hand: 'fist' },
  armR: { kind: 'world', wrist: [-0.145, 1.335, 0.255], pole: [-0.5, -1, 0], hand: 'fist' },
  legL: { ball: [0.14, BALL_Y, 0.25], pitch: 0, yaw: -20, knee: [-0.2, 0, 1] },
  legR: { ball: [-0.18, BALL_Y, -0.24], pitch: 14, yaw: -50, knee: [-0.6, 0, 1] },
} satisfies Pose

/** เท้าที่อยู่กับที่ตลอดหมัด: เท้าหน้าวางเต็ม ส่วนเท้าหลังหมุนบนจมูกเท้า */
export const footing: Contact[] = [
  { joint: 'ballL', segment: 'toesL', from: 0, to: 1 },
  { joint: 'ankleL', segment: 'footL', from: 0, to: 1 },
  { joint: 'ballR', segment: 'toesR', from: 0, to: 1 },
]
