// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { BODY, SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { SolvedPose } from '../rig/types'
import { fistOf, raiseOf } from '../test/body'
import { getExercise } from './index'

const press = getExercise('shoulder-press')!
const STEPS = 200
const poses = Array.from({ length: STEPS + 1 }, (_, i) => samplePose(press.keyframes, i / STEPS))
const wrist = poses.map((p) => p.joints.wristL.y)
const top = poses[wrist.indexOf(Math.max(...wrist))]
const bottom = poses[wrist.indexOf(Math.min(...wrist))]
const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
const elbowBend = ({ joints }: SolvedPose) =>
  degrees(joints.elbowL.clone().sub(joints.shoulderL), joints.wristL.clone().sub(joints.elbowL))

it('ข้อมืออยู่เหนือศอกตลอดการดัน ปลายแขนจึงเกือบตั้งฉากกับพื้น', () => {
  for (const { joints } of poses) {
    for (const s of SIDES) {
      expect(degrees(joints[`wrist${s}`].clone().sub(joints[`elbow${s}`]), new Vector3(0, 1, 0))).toBeLessThan(15)
    }
  }
})

it('เริ่มโดยดัมเบลอยู่ระดับไหล่ ไม่สูงเลยคาง และศอกต่ำกว่าไหล่', () => {
  const { joints } = bottom
  expect(poses[0].joints.wristL.distanceTo(joints.wristL)).toBeLessThan(0.005)
  expect(fistOf(bottom, 'L').y).toBeGreaterThan(joints.shoulderL.y)
  expect(fistOf(bottom, 'L').y).toBeLessThan(joints.shoulderL.y + 0.13)
  expect(joints.elbowL.y).toBeLessThan(joints.shoulderL.y - 0.05)
})

it('จุดบนแขนเกือบตรงและดัมเบลอยู่เหนือศีรษะ โดยไหล่ยังไม่เกินมุมที่ผิวเรียบ', () => {
  expect(elbowBend(top)).toBeLessThan(25)
  const crown = top.joints.head.y + BODY.head
  for (const s of SIDES) {
    expect(fistOf(top, s).y).toBeGreaterThan(crown + 0.1)
    // ไม่ดันเลยไปข้างหน้าหรือข้างหลังศีรษะ
    expect(Math.abs(fistOf(top, s).z - top.joints.head.z)).toBeLessThan(0.12)
  }
  for (const pose of poses) for (const s of SIDES) expect(raiseOf(pose, s)).toBeLessThan(157)
})

it('ศอกเริ่มเฉียงไปข้างหน้า แล้วมาอยู่แนวหูที่จุดบน เดลตอยด์จึงไม่ห้อยเป็นมุมแหลมด้านหลัง', () => {
  const ahead = ({ joints }: SolvedPose) => joints.elbowL.z - joints.shoulderL.z
  expect(ahead(bottom)).toBeGreaterThan(0.08)
  expect(ahead(top)).toBeLessThan(0)
  expect(ahead(top)).toBeGreaterThan(-0.06)
})

it('ลำตัวนิ่งและไม่แอ่น', () => {
  for (const { joints } of poses) {
    const trunk = joints.neck.clone().sub(joints.pelvis)
    expect(MathUtils.radToDeg(Math.atan2(trunk.z, trunk.y))).toBeGreaterThan(-1)
    expect(degrees(joints.abdomen.clone().sub(joints.pelvis), joints.neck.clone().sub(joints.chest))).toBeLessThan(5)
    for (const joint of ['pelvis', 'neck', 'kneeL', 'kneeR'] as const) {
      expect(joints[joint].distanceTo(poses[0].joints[joint]), joint).toBeLessThan(0.005)
    }
  }
})

it('ลงช้ากว่าดันขึ้น', () => {
  const [low, high] = [Math.min(...wrist), Math.max(...wrist)]
  const isLow = wrist.map((y) => y < low + 0.01)
  const isHigh = wrist.map((y) => y > high - 0.01)
  const topAt = wrist.indexOf(high)
  const up = isHigh.indexOf(true) - isLow.lastIndexOf(true, topAt)
  const down = isLow.indexOf(true, topAt) - isHigh.lastIndexOf(true)
  expect(up).toBeGreaterThan(0)
  expect(down).toBeGreaterThan(up * 1.2)
})
