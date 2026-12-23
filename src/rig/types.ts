import type { Quaternion, Vector3 } from 'three'

/**
 * พิกัดเป็นเมตร Y ขึ้น ตัวละครหันหน้าไป +Z และด้านซ้ายของตัวละครคือ +X
 *
 * มุมทุกค่าเป็นองศา และใช้เครื่องหมายเดียวกันทั้งระบบ
 * - `pitch`, `abdomen`, `chest`, `neck` บวกคือก้มไปข้างหน้า
 * - `yaw`, `twist` บวกคือหันไปทาง +X
 * - `lean` บวกคือเอียงไปทาง +X ของสะโพก (เท่ากับ +X ของโลกเมื่อ `pelvis.yaw` เป็น 0)
 */
export type Vec3 = [number, number, number]
export type Side = 'L' | 'R'

/**
 * - `follow` (ค่าเริ่มต้น) มือเรียงตามปลายแขน
 * - `fist` กำหมัด ทิศเดียวกับ `follow` ต่างกันที่รูปมือ
 * - `fistIn` กำหมัดหันฝ่ามือเข้าหาต้นแขน ใช้กับอัปเปอร์คัต อ้างปลายแขนจึงไม่บิดเกินแม้ลำตัวหันข้าง
 * - `gripOver` คว่ำมือ, `gripUnder` หงายมือ เทียบกับแนวไหล่ ไม่ใช่แกนโลก
 * - `flat` ฝ่ามือวางราบกับพื้น นิ้วชี้ไป +Z
 */
export type Hand = 'follow' | 'flat' | 'gripOver' | 'gripUnder' | 'fist' | 'fistIn'

export type ArmPose =
  /**
   * `wrist` คือตำแหน่งข้อมือ, `pole` คือทิศที่ศอกชี้ (ไม่ใช่จุด)
   * kind 'chest' ใช้พิกัดของอกทั้งสองค่า โดยมีจุดเริ่มที่ข้อต่ออก
   */
  | { kind: 'world' | 'chest'; wrist: Vec3; pole: Vec3; hand?: Hand }
  /**
   * องศาเทียบกับอก 0 ทั้งหมดคือแขนห้อยตรง
   * กางแขนออกข้างตาม `out` ก่อน แล้วหมุนรอบแนวไหล่ไปข้างหน้าตาม `fwd`
   * เช่น out 90, fwd 90, elbow 90 คือกางแขนแล้วตั้งปลายแขนขึ้น
   */
  | { kind: 'angles'; out: number; fwd: number; elbow: number; hand?: Hand }

/**
 * `ball` คือจมูกเท้าซึ่งเป็นจุดหมุนของ `pitch` และ `yaw`, `pitch` บวกคือยกส้น,
 * `yaw` บวกคือปลายเท้าหันไปทาง +X ทั้งสองข้าง, `knee` คือทิศที่เข่าชี้ในพิกัดโลก
 */
export type LegPose = { ball: Vec3; pitch: number; yaw?: number; knee: Vec3 }

export type Pose = {
  pelvis: { pos: Vec3; pitch: number; yaw?: number }
  /** มุมของท้อง อก และคอ เทียบกับท่อนที่อยู่ต่ำกว่า */
  abdomen: number
  chest: number
  neck: number
  /** บิดลำตัวจากสะโพกถึงอก แบ่งครึ่งให้ท้องกับอก ศีรษะยังมองตรง */
  twist?: number
  /** เอียงลำตัวจากสะโพกถึงอก แบ่งครึ่งให้ท้องกับอก */
  lean?: number
  armL: ArmPose
  armR: ArmPose
  legL: LegPose
  legR: LegPose
}

/** `t` อยู่ใน 0–1 และเพิ่มขึ้นเสมอ ท่าที่วนรอบต้องมีท่าแรกกับท่าสุดท้ายเหมือนกัน */
export type Keyframe = { t: number; pose: Pose }

export type Joint =
  | 'pelvis' | 'abdomen' | 'chest' | 'neck' | 'head'
  | `${'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle' | 'ball'}${Side}`

export type Segment =
  | 'pelvis' | 'abdomen' | 'chest' | 'neck' | 'head'
  | `${'upperArm' | 'forearm' | 'hand' | 'thigh' | 'shin' | 'foot' | 'toes'}${Side}`

/**
 * ทุกท่อนมี rotation เป็น identity เมื่อยืนตรงแขนห้อย: แขนขาทอดไปทาง −Y, ด้านหน้าคือ +Z,
 * ฝ่ามือหันเข้าหาตัว (มือซ้ายหัน −X มือขวาหัน +X) และนิ้วโป้งอยู่ทาง +Z
 */
export type SolvedPose = {
  joints: Record<Joint, Vector3>
  rotations: Record<Segment, Quaternion>
  /** มือกำแค่ไหน 0 คือแบ 1 คือกำสนิท `fist` และแบบจับบาร์คือกำ แบบอื่นคือแบ */
  grip: Record<Side, number>
  /** ระยะที่แขนหรือขาไปไม่ถึงเป้าหมาย (เมตร) ใช้ค่ามากสุดของทั้งสี่ข้าง */
  overreach: number
}
