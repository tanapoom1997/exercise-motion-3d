/** ตัวช่วยของเทสต์มวยและชกลม: วัดท่าหมัด การป้องคาง และการทะลุ พร้อมเกณฑ์ของแต่ละหมัดที่ใช้ร่วมกันสองหมวด */
import { MathUtils, Vector3 } from 'three'
import { expect } from 'vitest'
import { getExercise } from '../exercises'
import { inStance } from '../exercises/stance'
import type { Stance } from '../exercises/types'
import { Figure } from '../figure/Figure'
import { BODY, SIDES } from '../rig/skeleton'
import { samplePose, solvePose } from '../rig/solve'
import type { Keyframe, Pose, Side, SolvedPose } from '../rig/types'
import { chinOf, COLORS, fistOf, gapToPath, knucklesOf, ownersOf, posedPoints, testBody } from './body'

/** การ์ด, มือหน้า, มือหลัง */
export const STANCES = [['orthodox', 'L', 'R'], ['southpaw', 'R', 'L']] as const

const UP = new Vector3(0, 1, 0)
const DOWN = new Vector3(0, -1, 0)

export const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
export const elbowBend = ({ joints }: SolvedPose, s: Side) =>
  degrees(joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]), joints[`wrist${s}`].clone().sub(joints[`elbow${s}`]))
const forearm = ({ joints }: SolvedPose, s: Side) => joints[`wrist${s}`].clone().sub(joints[`elbow${s}`])
/** องศาที่ปลายแขนชี้ขึ้นจากแนวราบ */
export const rise = (pose: SolvedPose, s: Side) => 90 - degrees(forearm(pose, s), UP)
export const palm = ({ rotations }: SolvedPose, s: Side) =>
  new Vector3(s === 'L' ? -1 : 1, 0, 0).applyQuaternion(rotations[`hand${s}`])
/** ทิศที่สะโพกหันเมื่อมองจากด้านบน */
export const hipsFacing = ({ rotations }: SolvedPose) => new Vector3(0, 0, 1).applyQuaternion(rotations.pelvis).setY(0)
/** ระยะจากหมัดถึงคางของท่านั้นเอง เพราะศีรษะขยับแล้วมือต้องตาม */
export const guarding = (pose: SolvedPose, s: Side) => fistOf(pose, s).distanceTo(chinOf(pose))

/** ท่าเดียวตามการ์ดที่เลือก */
export const posed = (pose: Pose, stance: Stance) =>
  solvePose(inStance({ ...getExercise('cross')!, keyframes: [{ t: 0, pose }] }, stance).keyframes[0].pose)

// ---------- การทะลุ ----------

const body = await testBody()
const owners = ownersOf(body)
const figure = new Figure(COLORS, body)
/** หนึ่งในสี่ของจุดบนผิวก็ห่างกันไม่ถึงเซนติเมตร พอสำหรับวัดระยะและเทสต์ยังเร็ว */
const verticesOf = (pattern: RegExp) => owners.flatMap((name, k) => (pattern.test(name) ? [k] : [])).filter((_, i) => i % 4 === 0)
const TRUNK = verticesOf(/^(pelvis|abdomen|chest)$/)
const HEAD = verticesOf(/^(head|neck)$/)
const RIGHT_ARM = verticesOf(/^(upperArm|elbowHalf|forearm|forearmTwist|hand|thumb\d|index\d|middle\d|ring\d|little\d)R$/)

/** ระยะใกล้สุดของแขนท่อนล่างกับหมัดถึงลำตัว ศีรษะ และแขนอีกข้าง */
export function clearanceOf(pose: SolvedPose) {
  figure.apply(pose)
  const [trunk, head, rightArm] = [TRUNK, HEAD, RIGHT_ARM].map((vertices) => posedPoints(figure, vertices))
  const arm = (s: Side) => [pose.joints[`elbow${s}`], pose.joints[`wrist${s}`], knucklesOf(pose, s)]
  return {
    trunk: Math.min(...SIDES.map((s) => gapToPath(arm(s), trunk))),
    head: Math.min(...SIDES.map((s) => gapToPath(arm(s), head))),
    arms: gapToPath(arm('L'), rightArm),
  }
}

/** แขนท่อนล่างและหมัดไม่จมเข้าไปในลำตัว ศีรษะ หรือแขนอีกข้าง */
export function expectClear(pose: SolvedPose, at: string) {
  const gap = clearanceOf(pose)
  // ปลายแขนหนาราว 4–5 ซม. จากแกน ค่าต่ำสุดของหมัดตรงคือ 7.8 ซม.
  expect(gap.trunk, `ลำตัว ${at}`).toBeGreaterThan(0.06)
  expect(gap.head, `ศีรษะ ${at}`).toBeGreaterThan(0.06)
  expect(gap.arms, `แขนอีกข้าง ${at}`).toBeGreaterThan(0.055)
}

// ---------- เกณฑ์ที่ใช้กับทุกท่าของสองหมวด ----------

/** เข่าไปทางเดียวกับปลายเท้า */
export function expectKneesOverToes(poses: SolvedPose[]) {
  for (const { joints, rotations } of poses) {
    for (const s of SIDES) {
      const toes = new Vector3(0, 0, 1).applyQuaternion(rotations[`toes${s}`])
      const shin = joints[`knee${s}`].clone().sub(joints[`hip${s}`].clone().lerp(joints[`ankle${s}`], 0.5)).setY(0)
      expect(degrees(shin, toes), s).toBeLessThan(35)
    }
  }
}

/** ไม่ยกแขนสูงจนไหล่ของตัวละครเป็นเหลี่ยม และลำตัวไม่เอนหลัง */
export function expectSoundTrunk(poses: SolvedPose[]) {
  for (const { joints } of poses) {
    for (const s of SIDES) {
      expect(degrees(joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]), DOWN)).toBeLessThan(120)
    }
    expect(joints.neck.z).toBeGreaterThan(joints.pelvis.z)
  }
}

/** หันแขนและมืออย่างต่อเนื่อง ไม่สะบัด และกำหมัดตลอด */
export function expectSteadyFists(keyframes: Keyframe[]) {
  const poses = Array.from({ length: 121 }, (_, i) => samplePose(keyframes, i / 120))
  const turns = poses.map(({ rotations }) =>
    SIDES.map((s) => rotations[`forearm${s}`].clone().invert().multiply(rotations[`hand${s}`])))
  turns.forEach((now, i) => now.forEach((q, s) => {
    expect(MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(q.w)))), `บิด ${i}`).toBeLessThan(91)
    if (i > 0) expect(MathUtils.radToDeg(q.angleTo(turns[i - 1][s])), `สะบัด ${i}`).toBeLessThan(20)
  }))
  for (const pose of poses) expect(pose.grip).toEqual({ L: 1, R: 1 })
}

// ---------- รูปแขนตอนหมัดถึงเป้า ----------

/** แย็บและหมัดตรง: แขนเกือบเหยียด ข้อมือสูงระดับไหล่ถึงคาง อยู่หน้าคาง และคว่ำฝ่ามือ */
export function expectStraight(hit: SolvedPose, hitter: Side, palmWithin: number) {
  const wrist = hit.joints[`wrist${hitter}`]
  expect(elbowBend(hit, hitter)).toBeLessThanOrEqual(15)
  expect(wrist.y).toBeGreaterThanOrEqual(hit.joints[`shoulder${hitter}`].y - 0.01)
  expect(wrist.y).toBeLessThanOrEqual(chinOf(hit).y + 0.01)
  expect(wrist.z - chinOf(hit).z).toBeGreaterThan(0.25)
  expect(Math.abs(wrist.x - chinOf(hit).x)).toBeLessThan(0.12)
  expect(degrees(palm(hit, hitter), DOWN)).toBeLessThan(palmWithin)
}

/** ฮุก: งอศอกราว 90° ปลายแขนเกือบขนานพื้น ศอกสูงตามหมัด และคว่ำฝ่ามือ */
export function expectHook(hit: SolvedPose, hitter: Side) {
  expect(elbowBend(hit, hitter)).toBeGreaterThanOrEqual(70)
  expect(elbowBend(hit, hitter)).toBeLessThanOrEqual(110)
  expect(Math.abs(rise(hit, hitter))).toBeLessThan(20)
  expect(degrees(palm(hit, hitter), DOWN)).toBeLessThan(35)
  expect(hit.joints[`elbow${hitter}`].y).toBeGreaterThan(hit.joints[`shoulder${hitter}`].y - 0.05)
  expect(Math.abs(fistOf(hit, hitter).y - chinOf(hit).y)).toBeLessThan(0.08)
}

/**
 * หมัดฮุกอ้อมจากข้างเป็นแนวโค้งและหยุดราวกลางตัว ไม่เหวี่ยงเลย
 * `swing` คือตั้งแต่หมัดอยู่ที่คางจนถึงเป้า `after` คือช่วงดึงกลับ
 */
export function expectHookPath(swing: SolvedPose[], after: SolvedPose[], hitter: Side) {
  /** ทิศที่หมัดเดิน: จากข้างของมือที่ต่อยเข้าหากลางตัว */
  const inward = hitter === 'L' ? -1 : 1
  const across = (p: SolvedPose) => (fistOf(p, hitter).x - chinOf(p).x) * inward
  const [start, hit] = [swing[0], swing.at(-1)!]
  expect(Math.min(...swing.map(across))).toBeLessThan(across(hit) - 0.15)
  expect(Math.max(...[...swing, ...after].map(across))).toBeLessThan(0.12)
  expect(Math.abs(across(hit))).toBeLessThan(0.12)
  expect(degrees(forearm(hit, hitter).setY(0), new Vector3(inward, 0, 0))).toBeLessThan(40)
  const from = fistOf(start, hitter)
  const line = fistOf(hit, hitter).sub(from).normalize()
  expect(Math.max(...swing.map((p) => fistOf(p, hitter).sub(from).projectOnPlane(line).length()))).toBeGreaterThan(0.06)
}

/** หมัดมือหลังบิดสะโพกอย่างน้อย 30° และส้นเท้าหลังยกขึ้น */
export function expectRearDrive(start: SolvedPose, hit: SolvedPose, rear: Side) {
  expect(degrees(hipsFacing(start), hipsFacing(hit))).toBeGreaterThanOrEqual(30)
  expect(hit.joints[`ankle${rear}`].y - BODY.ankleHeight).toBeGreaterThan(0.04)
  expect(hit.joints[`ankle${rear}`].y).toBeGreaterThan(start.joints[`ankle${rear}`].y + 0.02)
}

/** แรงของฮุกมาจากสะโพกและเท้าข้างเดียวกับหมัดหมุนบนปลายเท้า */
export function expectPivot(start: SolvedPose, hit: SolvedPose, hitter: Side) {
  expect(degrees(hipsFacing(start), hipsFacing(hit))).toBeGreaterThanOrEqual(30)
  const heading = (p: SolvedPose) => new Vector3(0, 0, 1).applyQuaternion(p.rotations[`toes${hitter}`]).setY(0)
  expect(degrees(heading(start), heading(hit))).toBeGreaterThanOrEqual(25)
  expect(hit.joints[`ankle${hitter}`].y).toBeGreaterThan(start.joints[`ankle${hitter}`].y + 0.02)
}
