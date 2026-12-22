// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import { getExercise } from './index'

const squat = getExercise('squat')!
const STEPS = 200
const poses = Array.from({ length: STEPS + 1 }, (_, i) => samplePose(squat.keyframes, i / STEPS))
const hipHeight = poses.map((p) => p.joints.pelvis.y)
const bottomAt = hipHeight.indexOf(Math.min(...hipHeight))
const top = poses[0].joints
const bottom = poses[bottomAt].joints

it('ย่อจนต้นขาเกือบขนานพื้น โดยสะโพกไม่ต่ำกว่าเข่ามาก', () => {
  for (const s of SIDES) {
    const drop = bottom[`hip${s}`].y - bottom[`knee${s}`].y
    expect(drop).toBeGreaterThan(-0.06)
    expect(drop).toBeLessThan(0.06)
  }
})

it('สะโพกถอยหลังก่อนเข่าดันไปข้างหน้า', () => {
  expect(top.pelvis.z - bottom.pelvis.z).toBeGreaterThan(0.12)
  const early = poses[Math.round(bottomAt * 0.35)].joints
  expect(top.pelvis.z - early.pelvis.z).toBeGreaterThan(early.kneeL.z - top.kneeL.z)
})

it('เข่าไปแนวเดียวกับปลายเท้าตลอดรอบ', () => {
  for (const { joints } of poses) {
    for (const s of SIDES) {
      const level = (v: Vector3) => v.clone().setY(0)
      const foot = level(joints[`ball${s}`].clone().sub(joints[`ankle${s}`]))
      const knee = level(joints[`knee${s}`].clone().sub(joints[`ankle${s}`]))
      // ห่างจากแนวปลายเท้าทางด้านข้างไม่เกิน 4 ซม.
      expect(knee.projectOnPlane(foot.normalize()).length()).toBeLessThan(0.04)
    }
  }
})

it('หลังตรงแนวเดียวกับสะโพกตลอดรอบ', () => {
  for (const { joints } of poses) {
    const lower = joints.abdomen.clone().sub(joints.pelvis)
    const upper = joints.neck.clone().sub(joints.chest)
    expect(MathUtils.radToDeg(lower.angleTo(upper))).toBeLessThan(12)
  }
})

it('น้ำหนักอยู่กลางเท้า: ไหล่อยู่เหนือช่วงเท้าที่จุดล่างสุด', () => {
  expect(bottom.shoulderL.z).toBeGreaterThan(bottom.ankleL.z - 0.02)
  expect(bottom.shoulderL.z).toBeLessThan(bottom.ballL.z + 0.02)
})

it('ลงช้ากว่าขึ้น', () => {
  const lowest = hipHeight[bottomAt]
  const isLow = hipHeight.map((y) => y < lowest + 0.005)
  const isHigh = hipHeight.map((y) => y > hipHeight[0] - 0.005)
  const down = isLow.indexOf(true) - (isHigh.indexOf(false) - 1)
  const up = isHigh.indexOf(true, bottomAt) - isLow.lastIndexOf(true)
  expect(down).toBeGreaterThan(up * 1.2)
})
