// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { BODY, JOINTS } from '../rig/skeleton'
import { samplePose, solvePose } from '../rig/solve'
import type { Side, SolvedPose } from '../rig/types'
import { chinOf, fistOf } from '../test/body'
import { guard } from './boxing'
import { getExercise } from './index'
import { inStance } from './stance'

const STEPS = 200
const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))

describe.each([['orthodox', 'L', 'R'], ['southpaw', 'R', 'L']] as const)('หมัดตรง %s', (stance, lead, rear) => {
  const cross = inStance(getExercise('cross')!, stance)
  const poses = Array.from({ length: STEPS + 1 }, (_, i) => samplePose(cross.keyframes, i / STEPS))
  const reach = poses.map(({ joints }) => joints[`shoulder${rear}`].distanceTo(joints[`wrist${rear}`]))
  const hitAt = reach.indexOf(Math.max(...reach))
  const [start, hit] = [poses[0], poses[hitAt]]

  const elbowBend = ({ joints }: SolvedPose, s: Side) =>
    degrees(joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]), joints[`wrist${s}`].clone().sub(joints[`elbow${s}`]))
  /** แนวจากด้านหลังไปด้านหน้าของคู่ซ้ายขวา เมื่อมองจากด้านบน */
  const across = ({ joints }: SolvedPose, part: 'hip' | 'shoulder') =>
    joints[`${part}${lead}`].clone().sub(joints[`${part}${rear}`]).setY(0)

  it('การ์ดยืนเอาเท้าและไหล่ข้างหน้านำ', () => {
    const { joints } = start
    expect(joints[`ball${lead}`].z - joints[`ball${rear}`].z).toBeGreaterThan(0.25)
    expect(joints[`shoulder${lead}`].z - joints[`shoulder${rear}`].z).toBeGreaterThan(0.1)
    expect(Math.sign(joints[`ball${lead}`].x)).toBe(lead === 'L' ? 1 : -1)
  })

  it('แขนหลังเหยียดเกือบสุด ข้อมือสูงระดับไหล่ถึงคาง และพุ่งไปข้างหน้าตรงกลางลำตัว', () => {
    const wrist = hit.joints[`wrist${rear}`]
    expect(elbowBend(hit, rear)).toBeLessThanOrEqual(15)
    expect(wrist.y).toBeGreaterThanOrEqual(hit.joints[`shoulder${rear}`].y - 0.01)
    expect(wrist.y).toBeLessThanOrEqual(chinOf(hit).y + 0.01)
    expect(wrist.z - chinOf(hit).z).toBeGreaterThan(0.25)
    expect(Math.abs(wrist.x - chinOf(hit).x)).toBeLessThan(0.12)
  })

  it('สุดแขนในจังหวะที่ขึ้นเลขหมัด 2 และขึ้นเลขจังหวะเดียว', () => {
    const phase = cross.phases.findLast((p) => p.from <= hitAt / STEPS)
    expect(phase?.punch).toBe(2)
    expect(cross.phases.filter((p) => p.punch)).toHaveLength(1)
  })

  it('คว่ำฝ่ามือลงตอนหมัดถึงเป้า', () => {
    const palm = new Vector3(rear === 'L' ? -1 : 1, 0, 0).applyQuaternion(hit.rotations[`hand${rear}`])
    expect(degrees(palm, new Vector3(0, -1, 0))).toBeLessThan(35)
  })

  it('หมัดพุ่งตรงโดยศอกตามอยู่ใต้หมัด ไม่กางออกข้างก่อนแขนเกือบสุด', () => {
    for (const pose of poses.filter((p) => elbowBend(p, rear) > 35)) {
      const [shoulder, elbow, wrist] = (['shoulder', 'elbow', 'wrist'] as const).map((j) => pose.joints[`${j}${rear}`])
      const side = elbow.clone().sub(shoulder).projectOnPlane(wrist.clone().sub(shoulder).normalize())
      expect(degrees(side, new Vector3(0, -1, 0))).toBeLessThan(50)
    }
  })

  it('แรงมาจากการหมุน: สะโพกบิดอย่างน้อย 30° ไหล่หลังแซงไหล่หน้า และส้นเท้าหลังยก', () => {
    expect(degrees(across(start, 'hip'), across(hit, 'hip'))).toBeGreaterThanOrEqual(30)
    expect(hit.joints[`shoulder${rear}`].z).toBeGreaterThan(hit.joints[`shoulder${lead}`].z)
    expect(hit.joints[`ankle${rear}`].y - BODY.ankleHeight).toBeGreaterThan(0.04)
    expect(hit.joints[`ankle${rear}`].y).toBeGreaterThan(start.joints[`ankle${rear}`].y + 0.02)
  })

  it('หมัดหน้าป้องคางตลอดรอบ และหมัดหลังกลับมาป้องคาง', () => {
    const guarding = (pose: SolvedPose, s: Side) => fistOf(pose, s).distanceTo(chinOf(pose))
    for (const pose of poses) expect(guarding(pose, lead)).toBeLessThanOrEqual(0.2)
    expect(guarding(start, rear)).toBeLessThanOrEqual(0.2)
    expect(guarding(poses[STEPS], rear)).toBeLessThanOrEqual(0.2)
  })

  it('หมัดไม่ทะลุศีรษะและไม่ชนกันเอง', () => {
    for (const pose of poses) {
      const up = new Vector3(0, 1, 0).applyQuaternion(pose.rotations.head)
      const ahead = new Vector3(0, 0, 1).applyQuaternion(pose.rotations.head)
      for (const s of [lead, rear]) {
        // แกนกลางกะโหลกอยู่หน้าข้อต่อคอราว 3 ซม.
        const fromSkull = fistOf(pose, s).sub(pose.joints.head).addScaledVector(ahead, -0.03).projectOnPlane(up)
        expect(fromSkull.length()).toBeGreaterThan(0.13)
      }
      expect(fistOf(pose, lead).distanceTo(fistOf(pose, rear))).toBeGreaterThan(0.09)
    }
  })

  it('จบที่การ์ดพอดี และชกออกเร็วกว่าดึงกลับ', () => {
    const resting = solvePose(inStance({ ...cross, keyframes: [{ t: 0, pose: guard }] }, stance).keyframes[0].pose)
    for (const joint of JOINTS) {
      expect(poses[STEPS].joints[joint].distanceTo(resting.joints[joint]), joint).toBeLessThan(0.001)
    }
    const isBent = (i: number) => reach[i] < reach[0] + 0.02
    const out = hitAt - reach.findLastIndex((_, i) => i < hitAt && isBent(i))
    const back = reach.findIndex((_, i) => i > hitAt && isBent(i)) - hitAt
    expect(out).toBeLessThan(back)
  })
})
