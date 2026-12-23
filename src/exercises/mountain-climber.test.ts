// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { JOINTS, SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Joint, Side, SolvedPose } from '../rig/types'
import { COLORS, testBody } from '../test/body'
import { getExercise } from './index'

const climber = getExercise('mountain-climber')!
const body = await testBody()
const STEPS = 120
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const poses = TIMES.map((t) => samplePose(climber.keyframes, t))
const other = (s: Side): Side => (s === 'L' ? 'R' : 'L')

/** ท่าที่เข่าข้างนั้นไปข้างหน้าสุด */
const drivenBy = (s: Side) =>
  poses.reduce((a, b) => (b.joints[`knee${s}`].z > a.joints[`knee${s}`].z ? b : a))

it('มือวางนิ่งใต้ไหล่ตลอดรอบ', () => {
  for (const { joints } of poses) {
    for (const s of SIDES) {
      const [wrist, shoulder] = [joints[`wrist${s}`], joints[`shoulder${s}`]]
      expect(wrist.distanceTo(poses[0].joints[`wrist${s}`])).toBeLessThan(0.001)
      expect(Math.hypot(wrist.x - shoulder.x, wrist.z - shoulder.z)).toBeLessThan(0.08)
    }
  }
  for (const s of SIDES) {
    expect(climber.contacts).toContainEqual({ joint: `wrist${s}`, segment: `hand${s}`, from: 0, to: 1 })
  }
})

it('ทำครบสองข้างเท่ากันในหนึ่งรอบ', () => {
  const swap = (joint: Joint) => joint.replace(/[LR]$/, (s) => other(s as Side)) as Joint
  for (let i = 0; i <= STEPS / 2; i++) {
    for (const joint of JOINTS) {
      const mirrored = poses[i + STEPS / 2].joints[swap(joint)].clone().multiply(new Vector3(-1, 1, 1))
      expect(poses[i].joints[joint].distanceTo(mirrored), joint).toBeLessThan(0.001)
    }
  }
})

it.each(SIDES)('ดึงเข่าเข้าใกล้อกขณะที่ขาอีกข้างเหยียดตรง: %s', (side) => {
  const { joints } = drivenBy(side)
  expect(joints[`knee${side}`].distanceTo(joints.chest)).toBeLessThan(0.33)
  expect(joints[`knee${side}`].z - joints[`hip${side}`].z).toBeGreaterThan(0.25)
  const back = other(side)
  const thigh = joints[`knee${back}`].clone().sub(joints[`hip${back}`])
  const shin = joints[`ankle${back}`].clone().sub(joints[`knee${back}`])
  expect(MathUtils.radToDeg(thigh.angleTo(shin))).toBeLessThan(20)
})

it('ลำตัวเกือบตรง สะโพกไม่โด่งและไม่ตกจากแนวไหล่ถึงส้นเท้าที่ยันพื้น', () => {
  const rise = ({ joints }: SolvedPose, s: Side) => {
    const shoulder = joints[`shoulder${s}`]
    const along = joints[`ankle${s}`].clone().sub(shoulder).setX(0).normalize()
    return joints[`hip${s}`].clone().sub(shoulder).setX(0).projectOnPlane(along).y
  }
  poses.forEach((pose, i) => {
    // ครึ่งแรกขวายัน ครึ่งหลังซ้ายยัน
    const off = rise(pose, TIMES[i] < 0.5 ? 'R' : 'L')
    expect(off).toBeLessThan(0.06)
    expect(off).toBeGreaterThan(-0.03)
  })
})

it.each(SIDES)('เท้าที่ดึงลอยพ้นพื้นทั้งขาไปและขากลับ: %s', (side) => {
  const figure = new Figure(COLORS, body)
  const home = Math.min(...poses.map((p) => p.joints[`ball${side}`].z))
  const moving = poses.filter((p) => p.joints[`ball${side}`].z > home + 0.08)
  expect(moving.length / STEPS).toBeGreaterThan(0.25)
  for (const pose of moving) {
    figure.apply(pose)
    expect(Math.min(figure.lowestY(`toes${side}`), figure.lowestY(`foot${side}`))).toBeGreaterThan(0.015)
  }
})

it('จังหวะเร็วแบบคาร์ดิโอ', () => {
  expect(climber.duration).toBeGreaterThanOrEqual(1)
  expect(climber.duration).toBeLessThanOrEqual(1.8)
})
