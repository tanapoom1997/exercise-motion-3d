// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import type { Quaternion } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Joint, Segment, SolvedPose } from '../rig/types'
import { COLORS, raiseOf, testBody } from '../test/body'
import { getExercise } from './index'

const superman = getExercise('superman')!
const body = await testBody()
const STEPS = 60
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const poses = TIMES.map((t) => samplePose(superman.keyframes, t))
const figure = new Figure(COLORS, body)
const PARTS = ['pelvis', 'abdomen', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'toesL', 'toesR'] as const
/** ความสูงของผิวจุดต่ำสุดของแต่ละท่อนในทุกช่วงเวลา */
const floors = poses.map((pose) => {
  figure.apply(pose)
  return Object.fromEntries(PARTS.map((part) => [part, figure.lowestY(part as Segment)])) as Record<(typeof PARTS)[number], number>
})
const heights = floors.map((f) => f.handL)
const topAt = heights.indexOf(Math.max(...heights))
const top = poses[topAt]

const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
const bend = ({ joints }: SolvedPose, a: Joint, b: Joint, c: Joint) =>
  degrees(joints[b].clone().sub(joints[a]), joints[c].clone().sub(joints[b]))
/** องศาที่ `to` ก้มไปข้างหน้าเทียบกับ `from` ติดลบคือแอ่นหรือเงย */
const flexion = (from: Quaternion, to: Quaternion) => {
  const local = from.clone().invert().multiply(to)
  return MathUtils.radToDeg(2 * Math.atan2(local.x, local.w))
}

it('สะโพกและท้องอยู่กับพื้นที่เดิมตลอดรอบ', () => {
  floors.forEach((f, i) => {
    expect(Math.abs(f.pelvis), `สะโพก t=${TIMES[i]}`).toBeLessThan(0.01)
    expect(Math.abs(f.abdomen), `ท้อง t=${TIMES[i]}`).toBeLessThan(0.01)
    expect(poses[i].joints.pelvis.distanceTo(poses[0].joints.pelvis)).toBeLessThan(0.002)
  })
  expect(superman.contacts.map((c) => [c.joint, c.from, c.to].join())).toContain('pelvis,0,1')
})

it('ต้นรอบและท้ายรอบ อก มือ และเท้าวางอยู่บนพื้น หน้าไม่จมและไม่ลอย', () => {
  for (const f of [floors[0], floors[STEPS]]) {
    for (const part of ['chest', 'head', 'handL', 'handR', 'toesL', 'toesR'] as const) {
      expect(f[part], part).toBeGreaterThan(-0.005)
      expect(f[part], part).toBeLessThan(0.02)
    }
  }
})

it('จุดบนสุดอก แขน และขาพ้นพื้นพร้อมกัน แต่ยกเพียงเล็กน้อย', () => {
  const f = floors[topAt]
  expect(f.chest).toBeGreaterThan(0.02)
  for (const part of ['handL', 'handR', 'footL', 'footR'] as const) {
    expect(f[part], part).toBeGreaterThan(0.08)
    expect(f[part], part).toBeLessThan(0.35)
  }
  for (const s of SIDES) expect(top.joints[`knee${s}`].y - poses[0].joints[`knee${s}`].y).toBeGreaterThan(0.04)
  // มือและเท้าขึ้นลงไปด้วยกันทุกช่วง
  const progress = (part: 'handL' | 'footL') => floors.map((x) => (x[part] - floors[0][part]) / (f[part] - floors[0][part]))
  const [hand, foot] = [progress('handL'), progress('footL')]
  hand.forEach((h, i) => expect(Math.abs(h - foot[i]), `t=${TIMES[i]}`).toBeLessThan(0.15))
})

it('หลังแอ่นพอประมาณ ไม่พับที่จุดเดียว', () => {
  const arch = poses.map(({ rotations }) => flexion(rotations.pelvis, rotations.chest))
  for (const a of arch) {
    expect(a).toBeGreaterThan(-32)
    expect(a).toBeLessThan(2)
  }
  expect(arch[topAt]).toBeLessThan(-12)
  expect(flexion(top.rotations.pelvis, top.rotations.abdomen)).toBeGreaterThan(-15)
})

it('คอต่อแนวกับหลังและหน้ามองพื้น ไม่เงยหน้า', () => {
  for (const { rotations } of poses) {
    expect(Math.abs(flexion(rotations.chest, rotations.head))).toBeLessThan(12)
    expect(new Vector3(0, 0, 1).applyQuaternion(rotations.head).y).toBeLessThan(-0.8)
  }
})

it('แขนเหยียดไปเหนือศีรษะ คว่ำฝ่ามือ โดยไม่ยกเกินมุมที่ไหล่เริ่มผิดรูป', () => {
  for (const pose of poses) for (const s of SIDES) {
    expect(bend(pose, `shoulder${s}`, `elbow${s}`, `wrist${s}`)).toBeLessThan(25)
    expect(raiseOf(pose, s)).toBeGreaterThan(135)
    expect(raiseOf(pose, s)).toBeLessThan(158)
    const palm = new Vector3(s === 'L' ? -1 : 1, 0, 0).applyQuaternion(pose.rotations[`hand${s}`])
    expect(palm.y).toBeLessThan(-0.8)
  }
})

it('ขายกจากสะโพกโดยเข่าเกือบเหยียด ปลายเท้าชี้ไปข้างหลังและนิ้วเท้าไม่พับ', () => {
  for (const { joints, rotations } of poses) for (const s of SIDES) {
    expect(degrees(joints[`knee${s}`].clone().sub(joints[`hip${s}`]), joints[`ankle${s}`].clone().sub(joints[`knee${s}`]))).toBeLessThan(15)
    expect(joints[`ball${s}`].z).toBeLessThan(joints[`ankle${s}`].z - 0.09)
    expect(MathUtils.radToDeg(rotations[`foot${s}`].angleTo(rotations[`toes${s}`]))).toBeLessThan(30)
  }
})

it('ยกแล้วค้างสั้น ๆ ลดลงช้ากว่าตอนยก และภาพการ์ดอยู่ช่วงยกสุด', () => {
  const high = TIMES.filter((_, i) => heights[i] > heights[topAt] - 0.01)
  expect(high.at(-1)! - high[0]).toBeGreaterThan(0.08)
  expect(1 - high.at(-1)!).toBeGreaterThan(high[0])
  const at = samplePose(superman.keyframes, superman.thumbT)
  expect(at.joints.wristL.y).toBeGreaterThan(top.joints.wristL.y - 0.01)
})
