// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { SolvedPose } from '../rig/types'
import { raiseOf } from '../test/body'
import { getExercise } from './index'

const curl = getExercise('biceps-curl')!
const STEPS = 200
const poses = Array.from({ length: STEPS + 1 }, (_, i) => samplePose(curl.keyframes, i / STEPS))
const elbowBend = ({ joints }: SolvedPose, s: 'L' | 'R' = 'L') => MathUtils.radToDeg(
  joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]).angleTo(joints[`wrist${s}`].clone().sub(joints[`elbow${s}`])))
const bends = poses.map((p) => elbowBend(p))
const [low, high] = [Math.min(...bends), Math.max(...bends)]

it('ต้นแขนแนบข้างลำตัวและเกือบนิ่ง', () => {
  for (const s of SIDES) {
    const raise = poses.map((p) => raiseOf(p, s))
    expect(Math.max(...raise)).toBeLessThan(20)
    const upper = poses.map(({ joints }) => joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]))
    for (const u of upper) expect(MathUtils.radToDeg(u.angleTo(upper[0]))).toBeLessThan(10)
  }
})

it('ลำตัวและขาไม่เหวี่ยงช่วย', () => {
  for (const { joints } of poses) {
    for (const joint of ['pelvis', 'neck', 'head', 'kneeL', 'kneeR'] as const) {
      expect(joints[joint].distanceTo(poses[0].joints[joint]), joint).toBeLessThan(0.005)
    }
  }
})

it('งอศอกครบช่วง ตั้งแต่แขนเกือบตรงจนดัมเบลถึงระดับไหล่', () => {
  expect(low).toBeLessThan(25)
  expect(high).toBeGreaterThan(120)
  const top = poses[bends.indexOf(high)].joints
  expect(top.shoulderL.y - top.wristL.y).toBeLessThan(0.15)
})

it('แขนสองข้างขยับพร้อมกัน และข้อมือไม่บานออกจากแนวไหล่', () => {
  for (const pose of poses) {
    expect(Math.abs(elbowBend(pose, 'L') - elbowBend(pose, 'R'))).toBeLessThan(0.1)
    expect(Math.abs(pose.joints.wristL.x - pose.joints.shoulderL.x)).toBeLessThan(0.12)
    const palm = new Vector3(-1, 0, 0).applyQuaternion(pose.rotations.handL)
    // หงายมือ: ฝ่ามือหันไปหาต้นแขนตอนยกขึ้น ไม่พลิกออกข้าง
    expect(Math.abs(palm.x)).toBeLessThan(0.35)
  }
})

it('ลงช้ากว่าขึ้น', () => {
  const span = high - low
  const topAt = bends.indexOf(high)
  const down = bends.map((b) => b < low + span * 0.03)
  const up = bends.map((b) => b > high - span * 0.03)
  const lifting = up.indexOf(true) - down.lastIndexOf(true, topAt)
  const lowering = down.indexOf(true, topAt) - up.lastIndexOf(true)
  expect(lifting).toBeGreaterThan(0)
  expect(lowering).toBeGreaterThan(lifting * 1.3)
})
