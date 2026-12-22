// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import { COLORS, testBody } from '../test/body'
import { getExercise } from './index'

const bridge = getExercise('glute-bridge')!
const body = await testBody()
const STEPS = 200
const poses = Array.from({ length: STEPS + 1 }, (_, i) => samplePose(bridge.keyframes, i / STEPS))
const hipHeight = poses.map((p) => p.joints.pelvis.y)
const topAt = hipHeight.indexOf(Math.max(...hipHeight))
const top = poses[topAt]
const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))

it('เริ่มจากสะโพกแตะพื้นและชันเข่า', () => {
  const figure = new Figure(COLORS, body)
  figure.apply(poses[0])
  expect(figure.lowestY('pelvis')).toBeLessThan(0.015)
  for (const s of SIDES) expect(poses[0].joints[`knee${s}`].y).toBeGreaterThan(0.4)
})

it('ไหล่ หลังส่วนบน ศีรษะ และมืออยู่กับพื้นตลอดรอบ', () => {
  const figure = new Figure(COLORS, body)
  for (const pose of poses.filter((_, i) => i % 4 === 0)) {
    figure.apply(pose)
    for (const part of ['chest', 'head', 'handL', 'handR'] as const) expect(figure.lowestY(part), part).toBeLessThan(0.015)
    for (const s of SIDES) {
      expect(pose.joints[`shoulder${s}`].distanceTo(poses[0].joints[`shoulder${s}`])).toBeLessThan(0.005)
    }
  }
})

it('จุดบนสุดไหล่ สะโพก และเข่าเป็นแนวเดียวกัน', () => {
  for (const s of SIDES) {
    const trunk = top.joints[`hip${s}`].clone().sub(top.joints[`shoulder${s}`]).setX(0)
    const thigh = top.joints[`knee${s}`].clone().sub(top.joints[`hip${s}`]).setX(0)
    expect(degrees(trunk, thigh)).toBeLessThan(5)
  }
})

it('หลังไม่แอ่นเกินตลอดรอบ', () => {
  for (const { rotations } of poses) {
    // บวกคืองอไปข้างหน้า ลบคือแอ่น
    const local = rotations.pelvis.clone().invert().multiply(rotations.chest)
    expect(MathUtils.radToDeg(2 * Math.atan2(local.x, local.w))).toBeGreaterThan(-5)
  }
})

it('หน้าแข้งเกือบตั้งฉากกับพื้นที่จุดบนสุด', () => {
  for (const s of SIDES) {
    const shin = top.joints[`knee${s}`].clone().sub(top.joints[`ankle${s}`])
    expect(degrees(shin, new Vector3(0, 1, 0))).toBeLessThan(15)
  }
})
