import { symmetric } from '../rig/solve'
import type { Hand, Keyframe, Pose, Vec3 } from '../rig/types'
import { hipWidth } from './standing'

/**
 * พับสะโพกให้ลำตัวก้ม 50° จากแนวตั้ง เข่างอเล็กน้อย ขยับเฉพาะแขน
 * `wrist` คือข้อมือซ้ายในพิกัดโลก ศอกชี้ไปข้างหลังตรง ๆ จึงไม่กางออกและมือไม่เลื่อนออกข้างระหว่างดึง
 */
const bentOver = (wrist: Vec3, hand: Hand): Pose => symmetric({
  pelvis: { pos: [0, 0.883, -0.165], pitch: 50 }, abdomen: 0, chest: 0, neck: -5,
  leg: hipWidth, arm: { kind: 'world', wrist, pole: [0, 0.3, -1], hand },
})

/** หนึ่งรอบของท่าโรว์: ดึงจาก `low` ถึง `high` ค้างสั้น ๆ แล้วลดลงช้ากว่าตอนดึง */
export function row(low: Vec3, high: Vec3, hand: Hand): Keyframe[] {
  const [bottom, top] = [bentOver(low, hand), bentOver(high, hand)]
  return [
    { t: 0, pose: bottom }, { t: 0.34, pose: top }, { t: 0.43, pose: top },
    { t: 0.95, pose: bottom }, { t: 1, pose: bottom },
  ]
}
