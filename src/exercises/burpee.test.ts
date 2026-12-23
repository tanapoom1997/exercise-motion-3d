// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { BODY, SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { SolvedPose } from '../rig/types'
import { COLORS, raiseOf, testBody } from '../test/body'
import { getExercise } from './index'

const burpee = getExercise('burpee')!
const pushUp = getExercise('push-up')!
const body = await testBody()
const STEPS = 200
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const poses = TIMES.map((t) => samplePose(burpee.keyframes, t))
const figure = new Figure(COLORS, body)
const clearance = poses.map((pose) => (figure.apply(pose), figure.lowestY()))

const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
const bend = ({ joints }: SolvedPose, from: 'hipL' | 'shoulderL', at: 'kneeL' | 'elbowL', to: 'ankleL' | 'wristL') =>
  degrees(joints[at].clone().sub(joints[from]), joints[to].clone().sub(joints[at]))
const kneeBend = (p: SolvedPose) => bend(p, 'hipL', 'kneeL', 'ankleL')
const elbowBend = (p: SolvedPose) => bend(p, 'shoulderL', 'elbowL', 'wristL')
const trunkTilt = ({ joints }: SolvedPose) => degrees(joints.neck.clone().sub(joints.pelvis), new Vector3(0, 1, 0))
/** ระยะที่สะโพกกับเข่าห่างจากเส้นไหล่ถึงข้อเท้า ไม่นับด้านข้าง */
const offLine = ({ joints }: SolvedPose) => {
  const line = joints.ankleL.clone().sub(joints.shoulderL).setX(0).normalize()
  return Math.max(...(['hipL', 'kneeL'] as const).map((j) =>
    joints[j].clone().sub(joints.shoulderL).setX(0).projectOnPlane(line).length()))
}
const crown = ({ joints, rotations }: SolvedPose) =>
  new Vector3(0, BODY.head, 0).applyQuaternion(rotations.head).add(joints.head)

const hands = burpee.contacts.filter((c) => c.joint.startsWith('wrist'))
const { from: handsDown, to: handsUp } = hands[0] ?? { from: 0, to: 0 }

const isStanding = (p: SolvedPose) => trunkTilt(p) < 12 && kneeBend(p) < 30
const isPlank = (p: SolvedPose) => trunkTilt(p) > 60 && offLine(p) < 0.03
const stages: [string, (p: SolvedPose, i: number) => boolean][] = [
  ['ยืน', (p, i) => isStanding(p) && clearance[i] < 0.01],
  ['ย่อวางมือ', (p, i) => TIMES[i] >= handsDown && kneeBend(p) > 90],
  ['ท่าวิดพื้นแขนตรง', (p) => isPlank(p) && elbowBend(p) < 25],
  ['ลงต่ำ', (p) => isPlank(p) && elbowBend(p) > 80],
  ['ดันขึ้นแขนตรง', (p) => isPlank(p) && elbowBend(p) < 25],
  ['ดึงขากลับ', (p, i) => TIMES[i] <= handsUp && kneeBend(p) > 90],
  ['กระโดดยกแขน', (p, i) => clearance[i] > 0.1 && p.joints.wristL.y > crown(p).y],
  ['ลงนุ่มงอเข่า', (p, i) => clearance[i] < 0.01 && kneeBend(p) > 35 && trunkTilt(p) < 45],
  ['กลับมายืน', (p, i) => isStanding(p) && clearance[i] < 0.01],
]

it('ทำครบทุกช่วงตามลำดับ', () => {
  let at = 0
  for (const [name, reached] of stages) {
    const next = poses.findIndex((p, i) => i >= at && reached(p, i))
    expect(next, name).toBeGreaterThanOrEqual(0)
    at = next
  }
  expect(isStanding(poses[STEPS])).toBe(true)
})

it('มือทั้งสองวางนิ่งช่วงเดียวกัน ตั้งแต่ก่อนถีบขาจนหลังดึงขากลับ', () => {
  expect(hands.map((c) => c.joint)).toEqual(['wristL', 'wristR'])
  expect(hands[1]).toMatchObject({ from: handsDown, to: handsUp })
  const away = poses.flatMap((p, i) => (p.joints.ballL.z < poses[0].joints.ballL.z - 0.02 ? [TIMES[i]] : []))
  expect(handsDown).toBeLessThan(away[0])
  expect(handsUp).toBeGreaterThan(away.at(-1)!)
})

it('ท่าวิดพื้นใช้แนวลำตัวและมือชุดเดียวกับท่าวิดพื้น', () => {
  const plank = poses.filter(isPlank)
  expect(plank.length / STEPS).toBeGreaterThan(0.18)
  for (const s of SIDES) {
    expect(plank[0].joints[`wrist${s}`].distanceTo(samplePose(pushUp.keyframes, 0).joints[`wrist${s}`])).toBeLessThan(0.001)
  }
  const lowest = Math.min(...plank.map((p) => p.joints.shoulderL.y))
  const pushUpLowest = Math.min(...TIMES.map((t) => samplePose(pushUp.keyframes, t).joints.shoulderL.y))
  expect(Math.abs(lowest - pushUpLowest)).toBeLessThan(0.01)
})

it('เท้าลอยพ้นพื้นตอนถีบขาไปและดึงขากลับ ไม่ลาก', () => {
  poses.forEach((pose, i) => {
    const { z } = pose.joints.ballL
    if (z > poses[0].joints.ballL.z - 0.1 || z < -0.7) return
    figure.apply(pose)
    expect(figure.lowestY('toesL'), `t=${TIMES[i]}`).toBeGreaterThan(0.015)
  })
})

it('ต้นขากับเข่าไม่ซ้อนเข้าไปในลำตัวตอนย่อและตอนถีบขา', () => {
  poses.forEach(({ joints, rotations }, i) => {
    const toTrunk = rotations.chest.clone().invert()
    for (const along of [0.75, 1]) {
      const point = joints.hipL.clone().lerp(joints.kneeL, along).sub(joints.chest).applyQuaternion(toTrunk)
      // อยู่ต่ำกว่าหน้าท้องแล้ว จึงไม่มีลำตัวให้ชน
      if (point.y < -0.15) continue
      expect(point.z, `t=${TIMES[i]}`).toBeGreaterThan(0.15)
    }
  })
})

it('กระโดดสูงพ้นพื้น และลอยนานพอดีกับความสูงตามแรงโน้มถ่วง', () => {
  const air = clearance.flatMap((y, i) => (y > 0.012 ? [i] : []))
  expect(air.at(-1)! - air[0]).toBe(air.length - 1)
  const height = Math.max(...clearance)
  expect(height).toBeGreaterThan(0.12)
  expect(height).toBeLessThan(0.35)
  const seconds = ((air.length + 1) / STEPS) * burpee.duration
  expect(seconds / (2 * Math.sqrt((2 * height) / 9.81))).toBeGreaterThan(0.75)
  expect(seconds / (2 * Math.sqrt((2 * height) / 9.81))).toBeLessThan(1.35)
})

it('ยกแขนไม่เกินมุมที่ไหล่ของตัวละครยังเรียบ', () => {
  for (const pose of poses) for (const s of SIDES) expect(raiseOf(pose, s)).toBeLessThan(156)
})

it('จังหวะต่อเนื่องแบบคาร์ดิโอ', () => {
  expect(burpee.duration).toBeGreaterThanOrEqual(3)
  expect(burpee.duration).toBeLessThanOrEqual(5)
})
