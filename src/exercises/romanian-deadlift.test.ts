// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { gripPoint } from '../figure/grip'
import { HANDLE_RADIUS } from '../figure/props'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { SolvedPose } from '../rig/types'
import { COLORS, ownersOf, posedPoints, propPoints, propsIn, testBody } from '../test/body'
import { getExercise } from './index'

const [rdl, deadlift] = [getExercise('romanian-deadlift')!, getExercise('deadlift')!]
const body = await testBody()
const owners = ownersOf(body)
const LEGS = owners.flatMap((name, k) => (/^(thigh|shin|knee|hip|foot|ankle)/.test(name) ? [k] : []))
const STEPS = 40
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const poses = TIMES.map((t) => samplePose(rdl.keyframes, t))

const figure = new Figure(COLORS, body)
figure.setProp('barbell')
const frames = poses.map((pose) => {
  figure.apply(pose)
  const [mesh] = propsIn(figure)
  const bar = mesh.getWorldPosition(new Vector3())
  return {
    bar,
    plates: Math.min(...propPoints(mesh).map((p) => p.y)),
    // บาร์ขนานแกน X จึงวัดจากภาพด้านข้างได้เลย
    toLegs: Math.min(...posedPoints(figure, LEGS).map((p) => Math.hypot(p.y - bar.y, p.z - bar.z))),
  }
})
const heights = frames.map((f) => f.bar.y)
const lowAt = heights.indexOf(Math.min(...heights))
const [top, bottom] = [poses[0], poses[lowAt]]

const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
const range = (values: number[]) => Math.max(...values) - Math.min(...values)
/** องศาที่ลำตัวก้มจากแนวตั้ง ติดลบคือเอนหลัง */
const trunk = ({ joints }: SolvedPose) => {
  const line = joints.neck.clone().sub(joints.pelvis)
  return MathUtils.radToDeg(Math.atan2(line.z, line.y))
}
const kneeBend = ({ joints }: SolvedPose) =>
  degrees(joints.kneeL.clone().sub(joints.hipL), joints.ankleL.clone().sub(joints.kneeL))

it('เริ่มจากยืนตรงถือบาร์ที่ต้นขา ไม่ได้เริ่มจากพื้น และไม่เอนหลังในทุกช่วง', () => {
  expect(trunk(top)).toBeLessThan(5)
  for (const pose of poses) expect(trunk(pose)).toBeGreaterThan(-1)
  expect(heights[0]).toBeGreaterThan(Math.max(...heights) - 0.002)
  expect(heights[0]).toBeGreaterThan(top.joints.kneeL.y + 0.15)
  expect(heights[0]).toBeLessThan(top.joints.hipL.y)
})

it('เข่างอเล็กน้อยและแทบไม่ขยับเพิ่ม', () => {
  const bends = poses.map(kneeBend)
  expect(Math.min(...bends)).toBeGreaterThan(5)
  expect(Math.max(...bends)).toBeLessThan(28)
  expect(range(bends)).toBeLessThan(13)
})

it('พับที่สะโพก: สะโพกถอยไปข้างหลังมากกว่าที่ต่ำลง', () => {
  const back = top.joints.pelvis.z - bottom.joints.pelvis.z
  expect(back).toBeGreaterThan(0.14)
  expect(back).toBeGreaterThan(2 * (top.joints.pelvis.y - bottom.joints.pelvis.y))
  expect(trunk(bottom)).toBeGreaterThan(50)
  expect(trunk(bottom)).toBeLessThan(75)
})

it('หลังตรงและคอต่อแนวกับหลังตลอดรอบ', () => {
  for (const { joints } of poses) {
    const upper = joints.neck.clone().sub(joints.chest)
    expect(degrees(joints.abdomen.clone().sub(joints.pelvis), upper)).toBeLessThan(10)
    expect(degrees(joints.head.clone().sub(joints.neck), upper)).toBeLessThan(15)
  }
})

it('บาร์ลงต่ำกว่าเข่าแต่ไม่เลยกลางหน้าแข้ง และแผ่นน้ำหนักไม่แตะพื้น', () => {
  const { kneeL, ankleL } = bottom.joints
  expect(heights[lowAt]).toBeLessThan(kneeL.y - 0.03)
  expect(heights[lowAt]).toBeGreaterThan((kneeL.y + ankleL.y) / 2)
  expect(Math.min(...frames.map((f) => f.plates))).toBeGreaterThan(0.08)
})

it('บาร์ชิดขาตลอดทางโดยไม่จมเข้าไป', () => {
  frames.forEach(({ toLegs }, i) => {
    expect(toLegs, `t=${TIMES[i]}`).toBeGreaterThan(HANDLE_RADIUS + 0.002)
    expect(toLegs, `t=${TIMES[i]}`).toBeLessThan(0.07)
  })
})

it('บาร์ขึ้นลงใกล้แนวดิ่งเหนือกลางเท้า', () => {
  expect(range(frames.map((f) => f.bar.z))).toBeLessThan(0.05)
  for (const { bar } of frames) {
    expect(bar.z).toBeGreaterThan(top.joints.ankleL.z + 0.02)
    expect(bar.z).toBeLessThan(top.joints.ballL.z)
  }
})

it('แขนเหยียดเหมือนเชือก ห้อยเกือบตั้งฉากกับพื้น และมือไม่เลื่อนบนบาร์', () => {
  for (const { joints } of poses) for (const s of SIDES) {
    const [shoulder, elbow, wrist] = [joints[`shoulder${s}`], joints[`elbow${s}`], joints[`wrist${s}`]]
    expect(degrees(elbow.clone().sub(shoulder), wrist.clone().sub(elbow))).toBeLessThan(10)
    expect(degrees(wrist.clone().sub(shoulder), new Vector3(0, -1, 0))).toBeLessThan(18)
  }
  for (const s of SIDES) expect(range(poses.map((p) => gripPoint(p, s).x))).toBeLessThan(0.01)
})

it('ต่างจากเดดลิฟต์: ที่บาร์สูงเท่ากัน เข่างอน้อยกว่าและสะโพกสูงกว่าชัดเจน', () => {
  const low = heights[lowAt]
  const others = Array.from({ length: 201 }, (_, i) => samplePose(deadlift.keyframes, i / 200))
  const gap = (pose: SolvedPose) => Math.abs(gripPoint(pose, 'L').y - low)
  const same = others.reduce((best, pose) => (gap(pose) < gap(best) ? pose : best))
  expect(gap(same)).toBeLessThan(0.02)
  expect(kneeBend(bottom)).toBeLessThan(kneeBend(same) - 8)
  expect(bottom.joints.pelvis.y).toBeGreaterThan(same.joints.pelvis.y + 0.02)
})

it('ลดลงช้ากว่าตอนดันกลับ และภาพการ์ดอยู่ช่วงบาร์ต่ำสุด', () => {
  const low = TIMES.filter((_, i) => heights[i] < heights[lowAt] + 0.01)
  const high = TIMES.filter((t, i) => t > low.at(-1)! && heights[i] > heights[0] - 0.01)
  expect(low[0]).toBeGreaterThan(high[0] - low.at(-1)!)
  expect(gripPoint(samplePose(rdl.keyframes, rdl.thumbT), 'L').y).toBeLessThan(heights[lowAt] + 0.01)
})
