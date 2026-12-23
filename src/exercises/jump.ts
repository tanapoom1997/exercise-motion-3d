import { MathUtils, Vector3 } from 'three'
import { BODY } from '../rig/skeleton'
import type { ArmPose, LegPose } from '../rig/types'

/** ระยะจากไหล่ถึงข้อมือ สั้นกว่าแขนเหยียดสุดเพื่อไม่ให้ศอกล็อก */
const ARM = BODY.upperArm + BODY.forearm - 0.012

/**
 * แขนซ้ายยกขึ้น `angle` องศาจากแขนห้อย `front` คือทิศที่ยก 0 คือทางด้านข้าง 90 คือตรงหน้า
 * ยกทางข้างแล้วเลยแนวไหล่ แขนค่อย ๆ หมุนให้ฝ่ามือหันไปข้างหน้าแทนที่จะแบออกนอกตัว
 * `reach` คือระยะจากไหล่ถึงข้อมือ ลดลงเพื่องอศอกมากขึ้น
 * ต้องใส่ keyframe ห่างกันไม่เกินราว 25° เพราะข้อมือเดินเป็นเส้นตรงระหว่าง keyframe
 */
export function raiseArm(angle: number, front = 0, reach = ARM): ArmPose {
  const [up, turn] = [angle, MathUtils.clamp(angle - 90, 0, 60)].map(MathUtils.degToRad)
  const [out, rise] = [Math.sin(up), -Math.cos(up)]
  // คิดแบบยกทางข้างก่อน แล้วหมุนทั้งแขนรอบแกนตั้งของไหล่ไปข้างหน้า
  const swing = (v: Vector3) => v.applyAxisAngle(new Vector3(0, 1, 0), -MathUtils.degToRad(front))
  const wrist = swing(new Vector3(reach * out, reach * rise, 0))
  // ศอกชี้ไปข้างหลังตอนแขนต่ำ แล้วเอนออกข้างตอนแขนสูง
  const pole = swing(new Vector3(rise * Math.sin(turn), -out * Math.sin(turn), -Math.cos(turn)))
  return {
    kind: 'chest',
    wrist: [BODY.shoulderHalf + wrist.x, BODY.shoulderUp + wrist.y, 0.02 + wrist.z],
    pole: pole.toArray(),
  }
}

/** ความสูงของสะโพกที่ทำให้เข่าซ้ายงอ `bend` องศา เมื่อสะโพกอยู่ที่ `z` และเท้าอยู่ตาม `leg` */
export function hipHeight(leg: LegPose, bend: number, z: number): number {
  const ankle = new Vector3(0, BODY.ballDown, -BODY.ballForward)
    .applyAxisAngle(new Vector3(1, 0, 0), MathUtils.degToRad(leg.pitch))
    .applyAxisAngle(new Vector3(0, 1, 0), MathUtils.degToRad(leg.yaw ?? 0))
    .add(new Vector3(...leg.ball))
  // ต้นขากับหน้าแข้งยาวเท่ากัน
  const reach = 2 * BODY.thigh * Math.cos(MathUtils.degToRad(bend / 2))
  return ankle.y + Math.sqrt(reach ** 2 - (ankle.x - BODY.hipHalf) ** 2 - (ankle.z - z) ** 2)
}

/** ความสูงของตัวที่ลอยอยู่ `u` คือสัดส่วนเวลาจากเท้าพ้นพื้น (0) ถึงแตะพื้น (1) */
export const arc = (height: number, u: number) => 4 * height * u * (1 - u)
