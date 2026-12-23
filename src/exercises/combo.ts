import type { Keyframe, Pose } from '../rig/types'
import { crossPath, guard, jabPath, punch } from './boxing'

/** ท่า ณ วินาทีที่กำหนด คอมโบวางจังหวะเป็นวินาทีเพื่อให้หมัดเดียวกันเร็วเท่ากันแม้รอบยาวไม่เท่ากัน */
export type Beat = [seconds: number, pose: Pose]

/** เปลี่ยนวินาทีเป็นสัดส่วนของรอบ */
export const paced = (duration: number, beats: Beat[]): Keyframe[] => beats.map(([seconds, pose]) => ({ t: seconds / duration, pose }))

/** วินาทีที่แย็บและหมัดตรงเริ่มออก ถึงเป้า และเลิกค้าง ตรงกับ `ONE_TWO` */
export const JAB = { from: 0.52, hit: 0.8, end: 0.88 }
export const CROSS = { from: 1.02, hit: 1.26, end: 1.34 }

/**
 * แย็บต่อหมัดตรง เริ่มจากการ์ดและจบที่หมัดตรงถึงเป้า
 * แย็บที่กำลังกลับเป็นจังหวะเดียวกับที่สะโพกหมุนส่งหมัดหลัง จึงไม่ผ่านการ์ดระหว่างหมัด
 */
export const ONE_TWO: Beat[] = [
  [0, guard],
  [JAB.from, guard],
  [0.69, jabPath.reaching],
  [JAB.hit, punch(1)],
  [JAB.end, punch(1)],
  [0.98, jabPath.reaching],
  [1.09, crossPath.drive],
  [1.18, crossPath.reaching],
  [CROSS.hit, punch(2)],
  [CROSS.end, punch(2)],
]
