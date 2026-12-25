import { Vector3 } from 'three'
import { BALL_Y } from '../rig/skeleton'
import { solvePose } from '../rig/solve'
import type { Pose, Side, Vec3 } from '../rig/types'
import type { Contact, Phase } from './types'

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

/** หมัดมือหน้าที่ใช้แรงจากเท้าหน้า: เท้าทั้งสองหมุนบนจมูกเท้า */
export const pivoting: Contact[] = footing.filter(({ joint }) => joint !== 'ankleL')

const HEAD = solvePose(guard).joints.head

/** ให้มือข้างที่ไม่ได้ต่อยเลื่อนตามศีรษะ จึงป้องคางอยู่ที่เดิมแม้ตัวย่อหรือหมุน `pole` คือทิศที่ศอกชี้ */
export function covering(pose: Pose, side: Side, pole: Vec3 = guard[`arm${side}`].pole): Pose {
  const arm = guard[`arm${side}`]
  const moved = solvePose(pose).joints.head.sub(HEAD)
  return { ...pose, [`arm${side}`]: { ...arm, wrist: new Vector3(...arm.wrist).add(moved).toArray(), pole } }
}

/** มือทั้งสองเลื่อนตามศีรษะ การ์ดจึงปิดคางตลอดที่ตัวขยับ */
export const covered = (pose: Pose) => covering(covering(pose, 'L'), 'R')

/** ท่าที่หมัดถึงเป้า เลขหมัดตาม `Phase.punch` */
const HITS: Record<NonNullable<Phase['punch']>, Pose> = {
  // แย็บ: ไหล่หน้ายื่นและยกบังคาง พลิกศอกออกให้ฝ่ามือคว่ำลง
  1: covering({
    ...guard,
    pelvis: { pos: [0.04, 0.838, 0.03], pitch: 5, yaw: -48 },
    twist: -8, lean: -7,
    armL: { ...guard.armL, wrist: [0, 1.37, 0.772], pole: [1, -0.45, 0] },
    legR: { ...guard.legR, pitch: 22 },
  }, 'R'),
  // หมัดตรง: ไหล่หลังแซงไหล่หน้า และพลิกศอกออกให้ฝ่ามือคว่ำลง
  2: {
    ...guard,
    pelvis: { pos: [-0.01, 0.835, 0.05], pitch: 6, yaw: 22 },
    twist: 12,
    armL: { ...guard.armL, wrist: [0.125, 1.34, 0.42] },
    armR: { ...guard.armR, wrist: [-0.017, 1.355, 0.778], pole: [-1, -0.45, 0] },
    legR: { ...guard.legR, pitch: 38, yaw: -5, knee: [0, -0.1, 1] },
  },
  // ฮุกหน้า: เท้าหน้ากับสะโพกหมุนเข้าใน ศอกยกเท่าหมัด ปลายแขนขวางหน้าคาง ศอกหลังกางเล็กน้อยให้พ้นอกที่หมุนมา
  3: covering({
    ...guard,
    pelvis: { pos: [0.075, 0.84, -0.005], pitch: 3, yaw: -69 },
    twist: -3,
    armL: { ...guard.armL, wrist: [0.03, 1.36, 0.525], pole: [1, -0.12, 0] },
    legL: { ...guard.legL, pitch: 26, yaw: -62, knee: [-1.2, 0, 1] },
    legR: { ...guard.legR, pitch: 8, yaw: -58, knee: [-1, 0, 1] },
  }, 'R', [-0.9, -1, -0.2]),
  // ฮุกหลัง: เท้าหลังกับสะโพกหมุนแบบหมัดตรง แต่แขนงอและอ้อมเข้าหากลางตัว
  4: covering({
    ...guard,
    pelvis: { pos: [-0.02, 0.835, 0.03], pitch: 5, yaw: 28 },
    twist: 12,
    armR: { ...guard.armR, wrist: [-0.05, 1.36, 0.6], pole: [-1, -0.12, 0] },
    legR: { ...guard.legR, pitch: 38, yaw: 2, knee: [0.05, -0.1, 1] },
  }, 'L'),
  // อัปเปอร์คัตหน้า: เข่าหน้าดันสะโพกขึ้น ศอกชี้ลงใต้หมัด หันฝ่ามือเข้าหาตัว
  5: covering({
    ...guard,
    pelvis: { pos: [0.045, 0.862, 0.01], pitch: 2, yaw: -56 },
    twist: -3,
    armL: { ...guard.armL, wrist: [0.03, 1.365, 0.49], pole: [0.1, -1, 0], hand: 'fistIn' },
    legL: { ...guard.legL, pitch: 20, yaw: -40, knee: [-0.6, 0, 1] },
    legR: { ...guard.legR, pitch: 16 },
  }, 'R'),
  // อัปเปอร์คัตหลัง: เท้าหลังดันสะโพกหมุนขึ้น ศอกชี้ลงใต้หมัด หันฝ่ามือเข้าหาตัว
  6: covering({
    ...guard,
    pelvis: { pos: [-0.005, 0.862, 0.04], pitch: 3, yaw: 14 },
    twist: 6,
    armR: { ...guard.armR, wrist: [-0.02, 1.365, 0.52], pole: [-0.15, -1, 0], hand: 'fistIn' },
    legR: { ...guard.legR, pitch: 40, yaw: -6, knee: [0, -0.1, 1] },
  }, 'L'),
}

/** ท่าที่หมัดเบอร์ `n` ถึงเป้า คอมโบใช้ท่าเดียวกับท่าที่สอนทีละหมัด */
export const punch = (n: NonNullable<Phase['punch']>): Pose => HITS[n]

// ---------- ท่ากลางทางของหมัด ----------
// ใช้ร่วมกันระหว่างหมวดมวยกับคอมโบ ต่อการ์ดกับท่าสุดแขนตรง ๆ หมัดจะไม่พุ่งตามแนวที่ถูก

export const jabPath = {
  /** หมัดออกจากคางโดยศอกยังชี้ลงและตามอยู่หลังหมัด */
  reaching: covering({
    ...guard,
    pelvis: { pos: [0.036, 0.84, 0.014], pitch: 5, yaw: -44 },
    twist: -4, lean: -4,
    armL: { ...guard.armL, wrist: [0.036, 1.36, 0.575], pole: [0.5, -1, 0] },
    legR: { ...guard.legR, pitch: 18 },
  }, 'R'),
} satisfies Record<string, Pose>

export const crossPath = {
  /** เท้าหลังและสะโพกหมุนนำ หมัดเพิ่งออกจากคาง */
  drive: {
    ...guard,
    pelvis: { pos: [0.015, 0.84, 0.015], pitch: 5, yaw: -14 },
    twist: 2,
    armL: { ...guard.armL, wrist: [0.095, 1.345, 0.38] },
    armR: { ...guard.armR, wrist: [-0.12, 1.34, 0.4] },
    legR: { ...guard.legR, pitch: 25, yaw: -28, knee: [-0.35, 0, 1] },
  },
  /** หมัดใกล้ถึงเป้า ศอกยังชี้ลงและตามอยู่หลังหมัด จึงพุ่งเป็นเส้นตรงโดยศอกไม่กาง */
  reaching: {
    ...guard,
    pelvis: { pos: [0, 0.837, 0.04], pitch: 6, yaw: 12 },
    twist: 8,
    armL: { ...guard.armL, wrist: [0.115, 1.34, 0.41] },
    armR: { ...guard.armR, wrist: [-0.055, 1.35, 0.67], pole: [-0.55, -1, 0] },
    legR: { ...guard.legR, pitch: 34, yaw: -12, knee: [-0.1, -0.1, 1] },
  },
} satisfies Record<string, Pose>

export const leadHookPath = {
  /** ย่อและบิดไปทางเท้าหน้าเล็กน้อยเพื่อเก็บแรง หมัดยังอยู่ที่คาง */
  load: covered({
    ...guard,
    pelvis: { pos: [0.045, 0.825, 0.005], pitch: 5, yaw: -28 },
    legR: { ...guard.legR, pitch: 18 },
  }),
  /** เท้าหน้ากับสะโพกเริ่มหมุน ศอกยกขึ้นข้างตัว หมัดอ้อมออกข้าง */
  swing: covering({
    ...guard,
    pelvis: { pos: [0.06, 0.832, 0.005], pitch: 4, yaw: -50 },
    twist: -3,
    armL: { ...guard.armL, wrist: [0.2, 1.33, 0.46], pole: [1, -0.45, 0] },
    legL: { ...guard.legL, pitch: 14, yaw: -40, knee: [-0.6, 0, 1] },
    legR: { ...guard.legR, pitch: 13, yaw: -54, knee: [-0.8, 0, 1] },
  }, 'R'),
  /** หดหมัดเข้าหาคางพร้อมหมุนตัวกลับ */
  recoil: covering({
    ...guard,
    pelvis: { pos: [0.06, 0.84, 0], pitch: 4, yaw: -62 },
    twist: -4,
    armL: { ...guard.armL, wrist: [0.06, 1.36, 0.45], pole: [1, -0.4, 0] },
    legL: { ...guard.legL, pitch: 18, yaw: -48, knee: [-0.8, 0, 1] },
    legR: { ...guard.legR, pitch: 11, yaw: -55, knee: [-0.85, 0, 1] },
  }, 'R'),
  /** ศอกลดลงกลับมาแนบตัว */
  returning: covering({
    ...guard,
    pelvis: { pos: [0.042, 0.843, -0.005], pitch: 4, yaw: -48 },
    twist: -1,
    armL: { ...guard.armL, wrist: [0.075, 1.35, 0.385], pole: [0.7, -0.8, 0.05] },
    legL: { ...guard.legL, pitch: 7, yaw: -31, knee: [-0.45, 0, 1] },
    legR: { ...guard.legR, pitch: 13, yaw: -52, knee: [-0.7, 0, 1] },
  }, 'R'),
} satisfies Record<string, Pose>

// ---------- การหลบ ----------

/**
 * หลบออกทางมือหลัง: ย่อเข่า ถ่ายน้ำหนักลงเท้าหลัง และบิดไหล่หลังไปข้างหลัง ศีรษะจึงออกจากแนวกลางไปกับลำตัว
 * สะโพกอยู่ในมุมที่หมุนส่งหมัดตรงต่อได้ทันที
 */
export const rearSlip = covered({
  ...guard,
  pelvis: { pos: [-0.03, 0.785, -0.03], pitch: 7, yaw: -50 },
  abdomen: 7, chest: 9, neck: -12,
  twist: -8, lean: -8,
  legR: { ...guard.legR, pitch: 16, yaw: -52 },
})
