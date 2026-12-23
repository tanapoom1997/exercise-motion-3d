// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { HANDLE_RADIUS } from '../figure/props'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { SolvedPose } from '../rig/types'
import { COLORS, ownersOf, posedPoints, propPoints, propsIn, testBody } from '../test/body'
import { getExercise } from './index'

const deadlift = getExercise('deadlift')!
const body = await testBody()
const owners = ownersOf(body)
const STEPS = 40
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const poses = TIMES.map((t) => samplePose(deadlift.keyframes, t))

const figure = new Figure(COLORS, body)
figure.setProp('barbell')
const frames = poses.map((pose) => {
  figure.apply(pose)
  const [mesh] = propsIn(figure)
  const bar = mesh.getWorldPosition(new Vector3())
  return {
    bar,
    axis: new Vector3(1, 0, 0).transformDirection(mesh.matrixWorld),
    plates: Math.min(...propPoints(mesh).map((p) => p.y)),
    // บาร์ขนานแกน X จึงวัดจากภาพด้านข้างได้เลย
    toLegs: posedPoints(figure).reduce((near, p, k) =>
      /^(thigh|shin|knee|hip|foot|ankle)/.test(owners[k]) ? Math.min(near, Math.hypot(p.y - bar.y, p.z - bar.z)) : near, Infinity),
  }
})
const heights = frames.map((f) => f.bar.y)
const topAt = heights.indexOf(Math.max(...heights))
const [bottom, top] = [poses[0], poses[topAt]]

const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
/** องศาที่ลำตัวก้มจากแนวตั้ง ติดลบคือเอนหลัง */
const trunk = ({ joints }: SolvedPose) => {
  const line = joints.neck.clone().sub(joints.pelvis)
  return MathUtils.radToDeg(Math.atan2(line.z, line.y))
}
const kneeBend = ({ joints }: SolvedPose) =>
  degrees(joints.kneeL.clone().sub(joints.hipL), joints.ankleL.clone().sub(joints.kneeL))

it('บาร์อยู่ชิดขาตลอดทาง โดยไม่จมเข้าไปในหน้าแข้งหรือต้นขา', () => {
  frames.forEach(({ toLegs }, i) => {
    expect(toLegs, `t=${TIMES[i]}`).toBeGreaterThan(HANDLE_RADIUS)
    expect(toLegs, `t=${TIMES[i]}`).toBeLessThan(0.12)
  })
})

it('บาร์ขนานพื้นและขึ้นลงเกือบเป็นเส้นตรงเหนือกลางเท้า', () => {
  const depth = frames.map((f) => f.bar.z)
  expect(Math.max(...depth) - Math.min(...depth)).toBeLessThan(0.04)
  for (const { bar, axis } of frames) {
    expect(Math.abs(axis.y)).toBeLessThan(0.001)
    expect(bar.z).toBeGreaterThan(bottom.joints.ankleL.z)
    expect(bar.z).toBeLessThan(bottom.joints.ballL.z)
  }
})

it('ล้อน้ำหนักแตะพื้นพอดีที่จุดล่าง และบาร์ขึ้นถึงต้นขาที่จุดบน', () => {
  expect(Math.abs(frames[0].plates)).toBeLessThan(0.002)
  expect(Math.min(...frames.map((f) => f.plates))).toBeGreaterThan(-0.002)
  expect(heights[topAt]).toBeGreaterThan(top.joints.kneeL.y + 0.15)
  expect(heights[topAt]).toBeLessThan(top.joints.hipL.y)
})

it('หลังตรงตลอดรอบ', () => {
  for (const { joints } of poses) {
    const lower = joints.abdomen.clone().sub(joints.pelvis)
    expect(degrees(lower, joints.neck.clone().sub(joints.chest))).toBeLessThan(10)
  }
})

it('จุดล่างพับที่สะโพก: ไหล่สูงกว่าสะโพก และสะโพกสูงกว่าเข่า', () => {
  expect(bottom.joints.shoulderL.y).toBeGreaterThan(bottom.joints.hipL.y + 0.1)
  expect(bottom.joints.hipL.y).toBeGreaterThan(bottom.joints.kneeL.y + 0.05)
  expect(trunk(bottom)).toBeGreaterThan(45)
  expect(trunk(bottom)).toBeLessThan(70)
})

it('ช่วงแรกสะโพกกับอกขึ้นพร้อมกัน ลำตัวจึงไม่ก้มเพิ่ม', () => {
  for (const pose of poses.slice(0, topAt + 1)) expect(trunk(pose)).toBeLessThan(trunk(bottom) + 4)
})

it('จุดบนยืนตรงเข่าเหยียด โดยไม่เอนหลังในทุกช่วง', () => {
  expect(trunk(top)).toBeLessThan(5)
  expect(kneeBend(top)).toBeLessThan(12)
  for (const pose of poses) expect(trunk(pose)).toBeGreaterThan(-1)
})

it('แขนเหยียดเหมือนเชือก และอยู่นอกขาทั้งสองข้าง', () => {
  poses.forEach(({ joints }, i) => {
    figure.apply(poses[i])
    const legs = posedPoints(figure).filter((_, k) => /^(thigh|shin|knee|hip)/.test(owners[k]))
    for (const s of SIDES) {
      const [shoulder, elbow, wrist] = [joints[`shoulder${s}`], joints[`elbow${s}`], joints[`wrist${s}`]]
      expect(degrees(elbow.clone().sub(shoulder), wrist.clone().sub(elbow))).toBeLessThan(10)
      // ปลายแขนช่วงข้อมือหนาราว 3 ซม.
      const along = wrist.clone().sub(elbow)
      const near = legs.reduce((d, p) => {
        const u = MathUtils.clamp(p.clone().sub(elbow).dot(along) / along.lengthSq(), 0, 1)
        return Math.min(d, p.distanceTo(elbow.clone().addScaledVector(along, u)))
      }, Infinity)
      expect(near, `t=${TIMES[i]}`).toBeGreaterThan(0.03)
    }
  })
})
