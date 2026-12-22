// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { JOINTS, SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import { COLORS, testBody } from '../test/body'
import { getExercise } from './index'

const plank = getExercise('plank')!
const body = await testBody()
const poses = Array.from({ length: 101 }, (_, i) => samplePose(plank.keyframes, i / 100))
const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))

it('ไหล่ สะโพก เข่า และส้นเท้าอยู่แนวเดียวกันตลอดรอบ', () => {
  for (const { joints } of poses) {
    for (const s of SIDES) {
      const from = joints[`shoulder${s}`]
      const line = joints[`ankle${s}`].clone().sub(from).normalize()
      for (const joint of ['hip', 'knee'] as const) {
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

it('ศอกอยู่ใต้ไหล่ และปลายแขนวางราบกับพื้นตั้งแต่ศอกถึงมือ', () => {
  const figure = new Figure(COLORS, body)
  for (const pose of poses) {
    figure.apply(pose)
    for (const s of SIDES) {
      expect(Math.abs(pose.joints[`elbow${s}`].z - pose.joints[`shoulder${s}`].z)).toBeLessThan(0.03)
      for (const part of [`forearm${s}`, `hand${s}`] as const) {
        expect(Math.abs(figure.lowestY(part)), part).toBeLessThan(0.01)
      }
    }
  }
  expect(plank.contacts.map((c) => c.joint)).toEqual(expect.arrayContaining(['elbowL', 'elbowR', 'ballL', 'ballR']))
})

it('ค้างอยู่กับที่ ขยับแค่ลำตัวตามลมหายใจ', () => {
  const range = (joint: (typeof JOINTS)[number]) => {
    const heights = poses.map((p) => p.joints[joint].y)
    return Math.max(...heights) - Math.min(...heights)
  }
  for (const joint of JOINTS) expect(range(joint), joint).toBeLessThan(0.015)
  expect(range('abdomen')).toBeGreaterThan(0.003)
})
