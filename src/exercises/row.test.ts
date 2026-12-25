// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { gripPoint } from '../figure/grip'
import { SIDES, sideSign } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Side, SolvedPose } from '../rig/types'
import { COLORS, gapToProp, ownersOf, posedPoints, propsIn, testBody } from '../test/body'
import { getExercise } from './index'

const body = await testBody()
const owners = ownersOf(body)
/** จุดบนผิวด้านหน้าและข้างของลำตัวช่วงท้องถึงสะโพก */
const BELLY = owners.flatMap((name, k) => (/^(abdomen|pelvis)$/.test(name) ? [k] : []))
const STEPS = 60
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)

const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
const range = (values: number[]) => Math.max(...values) - Math.min(...values)
/** องศาที่ลำตัวก้มจากแนวตั้ง */
const trunk = ({ joints }: SolvedPose) => {
  const line = joints.neck.clone().sub(joints.pelvis)
  return MathUtils.radToDeg(Math.atan2(line.z, line.y))
}
const elbowBend = ({ joints }: SolvedPose, s: Side) =>
  degrees(joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]), joints[`wrist${s}`].clone().sub(joints[`elbow${s}`]))
/** ตำแหน่งศอกเทียบกับไหล่ในกรอบของอก z ติดลบคืออยู่หลังแนวลำตัว */
const elbowInChest = ({ joints, rotations }: SolvedPose, s: Side) =>
  joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]).applyQuaternion(rotations.chest.clone().invert())

function rowOf(id: string) {
  const exercise = getExercise(id)!
  const poses = TIMES.map((t) => samplePose(exercise.keyframes, t))
  const heights = poses.map((p) => gripPoint(p, 'L').y)
  const topAt = heights.indexOf(Math.max(...heights))
  return { exercise, poses, topAt, bottom: poses[0], top: poses[topAt] }
}

describe.each(['dumbbell-row', 'barbell-row'])('%s', (id) => {
  const { exercise, poses, topAt, bottom, top } = rowOf(id)

  it('ลำตัวก้ม 45–60° และนิ่งตลอดรอบ ไม่เหวี่ยงตามแขน', () => {
    for (const pose of poses) {
      expect(trunk(pose)).toBeGreaterThan(45)
      expect(trunk(pose)).toBeLessThan(60)
      for (const joint of ['pelvis', 'neck', 'shoulderL', 'shoulderR'] as const) {
        expect(pose.joints[joint].distanceTo(bottom.joints[joint]), joint).toBeLessThan(0.01)
      }
    }
  })

  it('หลังตรง และคอต่อแนวกับหลัง', () => {
    for (const { joints } of poses) {
      const upper = joints.neck.clone().sub(joints.chest)
      expect(degrees(joints.abdomen.clone().sub(joints.pelvis), upper)).toBeLessThan(10)
      expect(degrees(joints.head.clone().sub(joints.neck), upper)).toBeLessThan(15)
    }
  })

  it('เข่างอเล็กน้อย และสะโพกอยู่หลังส้นเท้า', () => {
    const { joints } = bottom
    const bend = degrees(joints.kneeL.clone().sub(joints.hipL), joints.ankleL.clone().sub(joints.kneeL))
    expect(bend).toBeGreaterThan(10)
    expect(bend).toBeLessThan(50)
    expect(joints.hipL.z).toBeLessThan(joints.ankleL.z - 0.05)
  })

  it('จุดล่างแขนห้อยเกือบตรงจากไหล่', () => {
    for (const s of SIDES) {
      const [shoulder, wrist] = [bottom.joints[`shoulder${s}`], bottom.joints[`wrist${s}`]]
      expect(elbowBend(bottom, s)).toBeLessThan(15)
      expect(degrees(wrist.clone().sub(shoulder), new Vector3(0, -1, 0))).toBeLessThan(15)
    }
  })

  it('ดึงสุดแล้วศอกอยู่หลังแนวลำตัวและไม่กางออก โดยไหล่ไม่เหยียดไปข้างหลังเกินจริง', () => {
    for (const s of SIDES) {
      const elbow = elbowInChest(top, s)
      expect(elbow.z).toBeLessThan(-0.04)
      expect(MathUtils.radToDeg(Math.atan2(-elbow.z, -elbow.y))).toBeLessThan(50)
      expect(elbow.x * sideSign(s)).toBeLessThan(0.12)
    }
  })

  it('ปลายแขนห้อยเกือบตั้งฉากกับพื้นตลอดรอบ น้ำหนักจึงอยู่ใต้ศอก', () => {
    for (const { joints } of poses) for (const s of SIDES) {
      expect(degrees(joints[`wrist${s}`].clone().sub(joints[`elbow${s}`]), new Vector3(0, -1, 0))).toBeLessThan(25)
    }
  })

  it('มือไม่เลื่อนเข้าออกข้างระหว่างดึง', () => {
    for (const s of SIDES) expect(range(poses.map((p) => gripPoint(p, s).x))).toBeLessThan(0.01)
  })

  it('ดึงขึ้นครั้งเดียวแล้วลดลงช้ากว่า และภาพการ์ดอยู่ช่วงดึงสุด', () => {
    const height = poses.map((p) => gripPoint(p, 'L').y)
    for (let i = 1; i < height.length; i++) {
      expect((height[i] - height[i - 1]) * (i <= topAt ? 1 : -1), `t=${TIMES[i]}`).toBeGreaterThan(-0.001)
    }
    const high = TIMES.filter((_, i) => height[i] > height[topAt] - 0.01)
    expect(1 - high.at(-1)!).toBeGreaterThan(high[0])
    expect(gripPoint(samplePose(exercise.keyframes, exercise.thumbT), 'L').y).toBeGreaterThan(height[topAt] - 0.01)
  })
})

describe('บาร์เบลโรว์', () => {
  const { poses, topAt, bottom, top } = rowOf('barbell-row')
  const figure = new Figure(COLORS, body)
  figure.setProp('barbell')
  const bars = poses.map((pose) => {
    figure.apply(pose)
    const [mesh] = propsIn(figure)
    return { at: mesh.getWorldPosition(new Vector3()), toBelly: gapToProp(mesh, posedPoints(figure, BELLY)) }
  })

  it('บาร์ถึงท้องตอนดึงสุดโดยไม่จมเข้าไป', () => {
    expect(bars[topAt].toBelly).toBeGreaterThan(0.002)
    expect(bars[topAt].toBelly).toBeLessThan(0.025)
    expect(bars[0].toBelly).toBeGreaterThan(0.2)
    // ถึงท้อง ไม่ใช่อกหรือขาหนีบ
    const along = bars[topAt].at.clone().sub(top.joints.pelvis).dot(top.joints.neck.clone().sub(top.joints.pelvis).normalize())
    expect(along).toBeGreaterThan(0.03)
    expect(along).toBeLessThan(top.joints.chest.distanceTo(top.joints.pelvis))
  })

  it('บาร์อยู่เหนือช่วงส้นถึงจมูกเท้าและเคลื่อนใกล้แนวดิ่ง', () => {
    const { ankleL, ballL } = bottom.joints
    for (const { at } of bars) {
      expect(at.z).toBeGreaterThan(ankleL.z - 0.03)
      expect(at.z).toBeLessThan(ballL.z)
    }
    const [from, to] = [bars[0].at, bars[topAt].at]
    expect(degrees(to.clone().sub(from), new Vector3(0, 1, 0))).toBeLessThan(25)
  })

  it('บาร์ขนานพื้นและไม่เอียงซ้ายขวา', () => {
    for (const pose of poses) {
      const across = gripPoint(pose, 'L').sub(gripPoint(pose, 'R'))
      expect(Math.hypot(across.y, across.z)).toBeLessThan(0.001)
    }
  })
})

describe('ดัมเบลโรว์', () => {
  const { poses, top } = rowOf('dumbbell-row')

  it('ดัมเบลสองข้างสมมาตร และฝ่ามือหันเข้าหากันตลอดรอบ', () => {
    for (const pose of poses) {
      const [left, right] = SIDES.map((s) => gripPoint(pose, s))
      expect(left.distanceTo(new Vector3(-right.x, right.y, right.z))).toBeLessThan(0.001)
      for (const s of SIDES) {
        const palm = new Vector3(-sideSign(s), 0, 0)
        expect(palm.clone().applyQuaternion(pose.rotations[`hand${s}`]).dot(palm)).toBeGreaterThan(0.9)
      }
    }
  })

  it('ดึงสุดแล้วดัมเบลอยู่ข้างเอว', () => {
    const { pelvis, chest, neck } = top.joints
    const along = gripPoint(top, 'L').sub(pelvis).dot(neck.clone().sub(pelvis).normalize())
    expect(along).toBeGreaterThan(0)
    expect(along).toBeLessThan(chest.distanceTo(pelvis))
  })
})
