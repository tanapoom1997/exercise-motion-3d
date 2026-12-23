// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { BODY, JOINTS, SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Joint, SolvedPose } from '../rig/types'
import { COLORS, raiseOf, testBody } from '../test/body'
import { getExercise } from './index'

const jack = getExercise('jumping-jack')!
const body = await testBody()
const STEPS = 120
const poses = Array.from({ length: STEPS + 1 }, (_, i) => samplePose(jack.keyframes, i / STEPS))
const figure = new Figure(COLORS, body)
const clearance = poses.map((pose) => (figure.apply(pose), figure.lowestY()))
const airborne = clearance.map((y) => y > 0.012)

const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
const kneeBend = ({ joints }: SolvedPose) =>
  degrees(joints.kneeL.clone().sub(joints.hipL), joints.ankleL.clone().sub(joints.kneeL))
const spread = ({ joints }: SolvedPose) => joints.ballL.x - joints.ballR.x
const crown = ({ joints, rotations }: SolvedPose) =>
  new Vector3(0, BODY.head, 0).applyQuaternion(rotations.head).add(joints.head)
/** ช่วงที่ตัวลอยทั้งหมด เป็นลำดับของเฟรมแรกกับเฟรมสุดท้ายที่พ้นพื้น */
const flights = airborne.flatMap((up, i) => {
  if (!up || airborne[i - 1]) return []
  const end = airborne.indexOf(false, i)
  return [{ first: i, last: end - 1 }]
})

it('ซ้ายขวาสมมาตรตลอดรอบ', () => {
  const other = (joint: Joint) => joint.replace(/[LR]$/, (s) => (s === 'L' ? 'R' : 'L')) as Joint
  for (const { joints } of poses) {
    for (const joint of JOINTS) {
      const mirrored = joints[other(joint)].clone().multiply(new Vector3(-1, 1, 1))
      expect(joints[joint].distanceTo(mirrored), joint).toBeLessThan(0.001)
    }
  }
})

it('กระโดดสองครั้งต่อรอบ กางแล้วหุบ โดยลอยพ้นพื้นทั้งตัวทุกครั้ง', () => {
  expect(flights).toHaveLength(2)
  const [open, close] = flights
  expect(spread(poses[open.last]) - spread(poses[open.first])).toBeGreaterThan(0.3)
  expect(spread(poses[close.first]) - spread(poses[close.last])).toBeGreaterThan(0.3)
  for (const { first, last } of flights) {
    const highest = Math.max(...clearance.slice(first, last + 1))
    expect(highest).toBeGreaterThan(0.04)
    expect(highest).toBeLessThan(0.15)
  }
})

it('ตัวลอยนานพอดีกับความสูงที่กระโดดตามแรงโน้มถ่วง', () => {
  for (const { first, last } of flights) {
    const height = Math.max(...clearance.slice(first, last + 1))
    const seconds = ((last - first + 2) / STEPS) * jack.duration
    expect(seconds / (2 * Math.sqrt((2 * height) / 9.81))).toBeGreaterThan(0.75)
    expect(seconds / (2 * Math.sqrt((2 * height) / 9.81))).toBeLessThan(1.35)
  }
})

it('มือสูงเหนือศีรษะตอนขากางสุด และอยู่ข้างลำตัวตอนหุบขา', () => {
  const widest = Math.max(...poses.map(spread))
  const open = poses.filter((p) => spread(p) > widest - 0.005)
  const highest = open.reduce((a, b) => (a.joints.wristL.y > b.joints.wristL.y ? a : b))
  for (const s of SIDES) {
    expect(highest.joints[`wrist${s}`].y).toBeGreaterThan(crown(highest).y + 0.03)
    expect(poses[0].joints[`wrist${s}`].y).toBeLessThan(poses[0].joints.pelvis.y + 0.05)
  }
})

it('ยกแขนไม่เกินมุมที่ไหล่ของตัวละครยังเรียบ', () => {
  for (const pose of poses) for (const s of SIDES) expect(raiseOf(pose, s)).toBeLessThan(156)
})

it('ลงด้วยปลายเท้าแล้วงอเข่ารับแรงทุกครั้ง', () => {
  for (const { last } of flights) {
    const landing = poses[last + 1]
    expect(landing.joints.ankleL.y - landing.joints.ballL.y).toBeGreaterThan(BODY.ballDown + 0.03)
    const after = Array.from({ length: STEPS * 0.15 }, (_, i) => poses[(last + 1 + i) % STEPS])
    const deepest = Math.max(...after.map(kneeBend))
    expect(deepest - kneeBend(landing)).toBeGreaterThan(12)
    expect(deepest).toBeGreaterThan(35)
    expect(deepest).toBeLessThan(70)
  }
})

it('จังหวะเร็วแบบคาร์ดิโอ', () => {
  expect(jack.duration).toBeGreaterThanOrEqual(1)
  expect(jack.duration).toBeLessThanOrEqual(1.5)
})
