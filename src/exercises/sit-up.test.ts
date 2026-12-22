// @vitest-environment node
import { Line3, MathUtils, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Joint, SolvedPose } from '../rig/types'
import { COLORS, testBody } from '../test/body'
import { getExercise } from './index'

const sitUp = getExercise('sit-up')!
const body = await testBody()
const STEPS = 200
const poses = Array.from({ length: STEPS + 1 }, (_, i) => samplePose(sitUp.keyframes, i / STEPS))
const chestHeight = poses.map((p) => p.joints.neck.y)
const topAt = chestHeight.indexOf(Math.max(...chestHeight))

/** องศาของลำตัวจากพื้น 0 คือนอนราบ 90 คือนั่งตัวตรง */
const raised = ({ joints }: SolvedPose) =>
  90 - MathUtils.radToDeg(joints.neck.clone().sub(joints.pelvis).angleTo(new Vector3(0, 1, 0)))

it('เท้าทั้งสองวางเต็มฝ่าเท้าและนิ่งตลอดรอบ', () => {
  for (const s of SIDES) {
    for (const joint of [`ankle${s}`, `ball${s}`] as const) {
      expect(sitUp.contacts).toContainEqual(expect.objectContaining({ joint, from: 0, to: 1 }))
    }
  }
})

it('เริ่มจากนอนราบโดยสะโพก หลัง และศีรษะแตะพื้น แล้วขึ้นจนลำตัวเกือบตั้ง', () => {
  expect(Math.abs(raised(poses[0]))).toBeLessThan(5)
  const figure = new Figure(COLORS, body)
  figure.apply(poses[0])
  for (const part of ['pelvis', 'chest', 'head'] as const) expect(figure.lowestY(part), part).toBeLessThan(0.015)
  expect(raised(poses[topAt])).toBeGreaterThan(65)
  expect(raised(poses[topAt])).toBeLessThan(90)
})

it('สะโพกแตะพื้นตลอดรอบ', () => {
  const figure = new Figure(COLORS, body)
  for (const pose of poses.filter((_, i) => i % 4 === 0)) {
    figure.apply(pose)
    expect(figure.lowestY('pelvis')).toBeLessThan(0.015)
  }
})

it('หลังม้วนขึ้นทีละส่วนจากศีรษะลงมา และวางกลับจากเอวขึ้นไป', () => {
  const lifted = (joint: Joint) => poses.map((p) => p.joints[joint].y > poses[0].joints[joint].y + 0.02)
  const parts: Joint[] = ['head', 'neck', 'chest', 'abdomen']
  const up = parts.map((joint) => lifted(joint).indexOf(true))
  const down = parts.map((joint) => lifted(joint).lastIndexOf(true))
  expect(Math.min(...up)).toBeGreaterThan(0)
  for (let i = 1; i < parts.length; i++) {
    expect(up[i], parts[i]).toBeGreaterThan(up[i - 1])
    expect(down[i], parts[i]).toBeLessThan(down[i - 1])
  }
})

it('ศีรษะไม่พุ่งนำลำตัว และมือไม่ได้ดึงคอ', () => {
  for (const { joints, rotations } of poses) {
    const up = (part: 'head' | 'chest') => new Vector3(0, 1, 0).applyQuaternion(rotations[part])
    expect(MathUtils.radToDeg(up('head').angleTo(up('chest')))).toBeLessThan(25)
    for (const s of SIDES) expect(joints[`wrist${s}`].distanceTo(joints.head)).toBeGreaterThan(0.15)
  }
})

it('แขนที่ไขว้ไม่ทะลุกันและไม่ทะลุต้นขาตลอดรอบ', () => {
  for (const { joints } of poses) {
    /** ระยะใกล้สุดระหว่างแกนของสองท่อน */
    const gap = (a: [Joint, Joint], b: [Joint, Joint]) => {
      const other = new Line3(joints[b[0]], joints[b[1]])
      return Math.min(...Array.from({ length: 21 }, (_, i) => {
        const p = joints[a[0]].clone().lerp(joints[a[1]], i / 20)
        return p.distanceTo(other.closestPointToPoint(p, true, new Vector3()))
      }))
    }
    expect(gap(['elbowL', 'wristL'], ['elbowR', 'wristR'])).toBeGreaterThan(0.04)
    for (const s of SIDES) expect(gap([`elbow${s}`, `wrist${s}`], [`hip${s}`, `knee${s}`])).toBeGreaterThan(0.115)
  }
})

it('ตอนนอนแขนพักบนอก ศอกไม่ชูขึ้นและปลายแขนกับมือขนานไปกับอก', () => {
  const { joints } = poses[0]
  for (const s of SIDES) {
    expect(joints[`elbow${s}`].y - joints[`shoulder${s}`].y).toBeLessThan(0.17)
    const forearm = joints[`wrist${s}`].clone().sub(joints[`elbow${s}`])
    expect(Math.abs(90 - MathUtils.radToDeg(forearm.angleTo(new Vector3(0, 1, 0)))), s).toBeLessThan(18)
  }
})

it('ลงช้ากว่าขึ้น', () => {
  const top = chestHeight[topAt]
  const isTop = chestHeight.map((y) => y > top - 0.005)
  const isLow = chestHeight.map((y) => y < chestHeight[0] + 0.005)
  const up = isTop.indexOf(true) - (isLow.indexOf(false) - 1)
  const down = isLow.indexOf(true, topAt) - isTop.lastIndexOf(true)
  expect(down).toBeGreaterThan(up * 1.1)
})
