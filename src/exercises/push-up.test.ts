// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { SolvedPose } from '../rig/types'
import { COLORS, testBody } from '../test/body'
import { getExercise } from './index'

const pushUp = getExercise('push-up')!
const body = await testBody()
const STEPS = 200
const poses = Array.from({ length: STEPS + 1 }, (_, i) => samplePose(pushUp.keyframes, i / STEPS))
const shoulderHeight = poses.map((p) => p.joints.shoulderL.y)
const bottomAt = shoulderHeight.indexOf(Math.min(...shoulderHeight))
const top = poses[0]
const bottom = poses[bottomAt]

const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
const elbowBend = ({ joints }: SolvedPose, s: 'L' | 'R') =>
  degrees(joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]), joints[`wrist${s}`].clone().sub(joints[`elbow${s}`]))
/** มุมระหว่างต้นแขนกับลำตัวที่ทอดจากไหล่ไปสะโพก */
const elbowFlare = ({ joints }: SolvedPose, s: 'L' | 'R') =>
  degrees(joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]), joints.pelvis.clone().sub(joints.chest))

it('ไหล่ สะโพก เข่า และส้นเท้าอยู่แนวเดียวกันตลอดรอบ', () => {
  for (const { joints } of poses) {
    for (const s of SIDES) {
      const from = joints[`shoulder${s}`]
      const line = joints[`ankle${s}`].clone().sub(from).normalize()
      for (const joint of ['hip', 'knee'] as const) {
        // ไม่นับระยะด้านข้าง เพราะไหล่กว้างกว่าสะโพก
        const off = joints[`${joint}${s}`].clone().sub(from).projectOnPlane(line)
        expect(Math.hypot(off.y, off.z), joint).toBeLessThan(0.02)
      }
    }
  }
})

it('ศีรษะต่อแนวลำตัวตลอดรอบ', () => {
  for (const { joints, rotations } of poses) {
    const head = new Vector3(0, 1, 0).applyQuaternion(rotations.head)
    expect(degrees(head, joints.neck.clone().sub(joints.pelvis))).toBeLessThan(15)
  }
})

it('เริ่มที่แขนเกือบเหยียดตรงและมือวางกว้างกว่าไหล่เล็กน้อย', () => {
  for (const s of SIDES) {
    expect(elbowBend(top, s)).toBeLessThan(15)
    const width = Math.abs(top.joints[`wrist${s}`].x) / Math.abs(top.joints[`shoulder${s}`].x)
    expect(width).toBeGreaterThan(1)
    expect(width).toBeLessThan(1.7)
  }
})

it('ศอกกางราว 45° กับลำตัวที่จุดล่าง และไม่กางเป็นตัว T ระหว่างทาง', () => {
  for (const s of SIDES) {
    expect(Math.abs(elbowFlare(bottom, s) - 45)).toBeLessThan(8)
    for (const pose of poses.filter((p) => elbowBend(p, s) > 60)) expect(elbowFlare(pose, s)).toBeLessThan(65)
  }
})

it('ลงจนอกใกล้พื้น โดยหน้าและสะโพกไม่แตะพื้น', () => {
  const figure = new Figure(COLORS, body)
  figure.apply(bottom)
  expect(figure.lowestY('chest')).toBeGreaterThan(0.01)
  expect(figure.lowestY('chest')).toBeLessThan(0.07)
  for (const part of ['head', 'abdomen', 'pelvis'] as const) expect(figure.lowestY(part), part).toBeGreaterThan(0.02)
})

it('ลงช้ากว่าขึ้น', () => {
  const lowest = shoulderHeight[bottomAt]
  const isLow = shoulderHeight.map((y) => y < lowest + 0.005)
  const isHigh = shoulderHeight.map((y) => y > shoulderHeight[0] - 0.005)
  const down = isLow.indexOf(true) - (isHigh.indexOf(false) - 1)
  const up = isHigh.indexOf(true, bottomAt) - isLow.lastIndexOf(true)
  expect(down).toBeGreaterThan(up * 1.2)
})
