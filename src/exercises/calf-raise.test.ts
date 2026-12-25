// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { SolvedPose } from '../rig/types'
import { COLORS, testBody } from '../test/body'
import { getExercise } from './index'

const calfRaise = getExercise('calf-raise')!
const body = await testBody()
const STEPS = 120
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const poses = TIMES.map((t) => samplePose(calfRaise.keyframes, t))
const heights = poses.map((p) => p.joints.ankleL.y)
const topAt = heights.indexOf(Math.max(...heights))
const [bottom, top] = [poses[0], poses[topAt]]

const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
const range = (values: number[]) => Math.max(...values) - Math.min(...values)
const kneeBend = ({ joints }: SolvedPose) =>
  degrees(joints.kneeL.clone().sub(joints.hipL), joints.ankleL.clone().sub(joints.kneeL))
/** องศาที่ลำตัวเอนไปข้างหน้าจากแนวดิ่ง */
const trunk = ({ joints }: SolvedPose) => {
  const line = joints.neck.clone().sub(joints.pelvis)
  return MathUtils.radToDeg(Math.atan2(line.z, line.y))
}

it('ยกส้นสูงขึ้นชัดเจน แล้ววางส้นกลับเต็มฝ่าเท้า', () => {
  // กระดูกส้นอยู่หลังข้อเท้า จึงขึ้นสูงกว่าข้อเท้าอีก
  for (const s of SIDES) expect(top.joints[`ankle${s}`].y - bottom.joints[`ankle${s}`].y).toBeGreaterThan(0.065)
  const figure = new Figure(COLORS, body)
  for (const pose of [bottom, poses[STEPS]]) {
    figure.apply(pose)
    for (const s of SIDES) {
      expect(Math.abs(figure.lowestY(`foot${s}`))).toBeLessThan(0.005)
      expect(pose.joints[`ankle${s}`].y).toBeCloseTo(0.08, 3)
    }
  }
})

it('จมูกเท้านิ่งและรับน้ำหนักตลอดรอบ', () => {
  for (const { joints } of poses) for (const s of SIDES) {
    expect(joints[`ball${s}`].distanceTo(bottom.joints[`ball${s}`])).toBeLessThan(0.002)
  }
  expect(calfRaise.contacts.map((c) => [c.joint, c.from, c.to].join()).sort()).toEqual(['ballL,0,1', 'ballR,0,1'])
})

it('เข่าตรงแต่ไม่ล็อก และแทบไม่ขยับ', () => {
  const bends = poses.map(kneeBend)
  expect(Math.min(...bends)).toBeGreaterThan(2)
  expect(Math.max(...bends)).toBeLessThan(12)
  expect(range(bends)).toBeLessThan(3)
})

it('ลำตัวตั้งตรงและขึ้นลงเกือบเป็นแนวดิ่ง โดยน้ำหนักไปอยู่ใกล้จมูกเท้าตอนเขย่ง', () => {
  for (const pose of poses) expect(Math.abs(trunk(pose))).toBeLessThan(4)
  expect(range(poses.map(trunk))).toBeLessThan(1.5)
  const rise = range(poses.map((p) => p.joints.neck.y))
  expect(rise).toBeGreaterThan(0.06)
  for (const joint of ['pelvis', 'neck'] as const) {
    expect(range(poses.map((p) => p.joints[joint].x))).toBeLessThan(0.001)
    expect(range(poses.map((p) => p.joints[joint].z)), joint).toBeLessThan(0.05)
  }
  for (const { joints } of poses) {
    expect(joints.neck.z).toBeGreaterThan(joints.ankleL.z)
    expect(joints.neck.z).toBeLessThan(joints.ballL.z + 0.02)
  }
  expect(top.joints.ballL.z - top.joints.neck.z).toBeLessThan(0.05)
})

it('ขึ้นครั้งเดียว ค้างสั้น ๆ แล้วลดลงช้ากว่า และภาพการ์ดเห็นส้นยกสุด', () => {
  for (let i = 1; i < heights.length; i++) {
    expect((heights[i] - heights[i - 1]) * (i <= topAt ? 1 : -1), `t=${TIMES[i]}`).toBeGreaterThan(-0.0005)
  }
  const high = TIMES.filter((_, i) => heights[i] > heights[topAt] - 0.003)
  expect(high.at(-1)! - high[0]).toBeGreaterThan(0.08)
  expect(1 - high.at(-1)!).toBeGreaterThan(high[0])
  expect(samplePose(calfRaise.keyframes, calfRaise.thumbT).joints.ankleL.y).toBeGreaterThan(heights[topAt] - 0.003)
})
