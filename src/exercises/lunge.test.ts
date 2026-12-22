// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Side } from '../rig/types'
import { COLORS, testBody } from '../test/body'
import { getExercise } from './index'

const lunge = getExercise('lunge')!
const body = await testBody()
const STEPS = 200
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const poses = TIMES.map((t) => samplePose(lunge.keyframes, t))
const other = (s: Side): Side => (s === 'L' ? 'R' : 'L')

/** จุดล่างสุดของข้างที่ก้าวไปหน้า: ซ้ายอยู่ครึ่งแรก ขวาอยู่ครึ่งหลัง */
const bottomOf = (front: Side) => {
  const [from, to] = front === 'L' ? [0, STEPS / 2] : [STEPS / 2, STEPS]
  let lowest = from
  for (let i = from; i <= to; i++) if (poses[i].joints.pelvis.y < poses[lowest].joints.pelvis.y) lowest = i
  return lowest
}
/** ช่วงที่เท้าหน้าวางเต็มฝ่าเท้ารอบจุดล่างสุด */
const plantedOf = (front: Side) => {
  const at = TIMES[bottomOf(front)]
  const contact = lunge.contacts.find((c) => c.joint === `ankle${front}` && c.from < at && c.to > at)!
  return poses.filter((_, i) => TIMES[i] >= contact.from && TIMES[i] <= contact.to)
}

it('ทำครบทั้งสองข้างเท่ากันในหนึ่งรอบ', () => {
  expect(lunge.unit).toBe('repsPerSide')
  for (let i = 0; i <= STEPS / 2; i++) {
    const [first, second] = [poses[i].joints, poses[i + STEPS / 2].joints]
    for (const s of SIDES) {
      const mirrored = second[`knee${other(s)}`].clone().multiply(new Vector3(-1, 1, 1))
      expect(first[`knee${s}`].distanceTo(mirrored)).toBeLessThan(0.001)
    }
  }
})

it.each(SIDES)('ก้าวไปหน้าแล้วเท้าหน้าวางนิ่งตลอดช่วงที่ลงและดันขึ้น: %s', (front) => {
  const planted = plantedOf(front)
  expect(planted.length / STEPS).toBeGreaterThan(0.2)
  for (const { joints } of planted) {
    expect(joints[`ball${front}`].distanceTo(planted[0].joints[`ball${front}`])).toBeLessThan(0.005)
    expect(joints[`ball${front}`].z - joints[`ball${other(front)}`].z).toBeGreaterThan(0.7)
  }
})

it.each(SIDES)('เข่าหน้าไปแนวปลายเท้าและไม่เลยปลายเท้า: %s', (front) => {
  for (const { joints } of plantedOf(front)) {
    const level = (v: Vector3) => v.clone().setY(0)
    const foot = level(joints[`ball${front}`].clone().sub(joints[`ankle${front}`]))
    const knee = level(joints[`knee${front}`].clone().sub(joints[`ankle${front}`]))
    expect(knee.clone().projectOnPlane(foot.clone().normalize()).length()).toBeLessThan(0.04)
    expect(knee.dot(foot.clone().normalize())).toBeLessThan(foot.length() + 0.02)
  }
})

it.each(SIDES)('จุดล่างสุดต้นขาหน้าเกือบขนานพื้น และเข่าหลังใกล้พื้นโดยไม่แตะ: %s', (front) => {
  const bottom = poses[bottomOf(front)]
  const back = other(front)
  expect(Math.abs(bottom.joints[`hip${front}`].y - bottom.joints[`knee${front}`].y)).toBeLessThan(0.08)
  const figure = new Figure(COLORS, body)
  figure.apply(bottom)
  const gap = Math.min(figure.lowestY(`thigh${back}`), figure.lowestY(`shin${back}`))
  expect(gap).toBeGreaterThan(0.01)
  expect(gap).toBeLessThan(0.06)
})

it('ลำตัวตั้งตลอดรอบ', () => {
  for (const { joints } of poses) {
    const trunk = joints.neck.clone().sub(joints.pelvis)
    expect(MathUtils.radToDeg(trunk.angleTo(new Vector3(0, 1, 0)))).toBeLessThan(12)
  }
})

it('เท้าที่ก้าวลอยพ้นพื้นและไม่สูงเกินจำเป็น', () => {
  for (const s of SIDES) {
    const highest = Math.max(...poses.map((p) => p.joints[`ball${s}`].y))
    expect(highest).toBeGreaterThan(0.08)
    expect(highest).toBeLessThan(0.25)
  }
})
