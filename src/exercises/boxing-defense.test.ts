// @vitest-environment node
import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { BODY, JOINTS, SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Side, SolvedPose } from '../rig/types'
import { fistOf } from '../test/body'
import {
  degrees, expectClear, expectKneesOverToes, expectSoundTrunk, expectSteadyFists, guarding, posed, STANCES,
} from '../test/boxing'
import { guard, punch } from './boxing'
import { getExercise } from './index'
import { inStance } from './stance'

const STEPS = 240
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const UP = new Vector3(0, 1, 0)
const AHEAD = new Vector3(0, 0, 1)

/** องศาที่ลำตัวเอียงจากแนวตั้ง */
const back = ({ joints }: SolvedPose) => degrees(joints.neck.clone().sub(joints.pelvis), UP)
const facing = ({ rotations }: SolvedPose, part: 'chest' | 'head') => AHEAD.clone().applyQuaternion(rotations[part])
/** กลางกระหม่อม จุดสูงสุดของศีรษะที่ต้องพ้นหมัด */
const crown = ({ joints, rotations }: SolvedPose) =>
  new Vector3(0, BODY.head, 0).applyQuaternion(rotations.head).add(joints.head)
const kneeBend = ({ joints }: SolvedPose, s: Side) =>
  degrees(joints[`knee${s}`].clone().sub(joints[`hip${s}`]), joints[`ankle${s}`].clone().sub(joints[`knee${s}`]))
const most = (poses: SolvedPose[], by: (p: SolvedPose) => number) => poses.reduce((a, b) => (by(b) > by(a) ? b : a))

describe.each(STANCES)('ป้องกัน %s', (stance, lead, rear) => {
  const start = posed(guard, stance)
  const load = (id: string) => {
    const exercise = inStance(getExercise(id)!, stance)
    return { exercise, poses: TIMES.map((t) => samplePose(exercise.keyframes, t)) }
  }
  /** ระยะที่ศีรษะออกจากแนวกลางไปทางมือหลัง ติดลบคือไปทางมือหน้า */
  const offLine = (p: SolvedPose) => (p.joints.head.x - start.joints.head.x) * (rear === 'L' ? 1 : -1)

  describe.each(['slip', 'bob-and-weave', 'high-guard'])('%s', (id) => {
    const { exercise, poses } = load(id)

    it('เริ่มและจบที่การ์ด และไม่มีเลขหมัด', () => {
      for (const pose of [poses[0], poses[STEPS]]) {
        for (const joint of JOINTS) expect(pose.joints[joint].distanceTo(start.joints[joint]), joint).toBeLessThan(0.001)
      }
      expect(exercise.phases.filter((p) => p.punch)).toEqual([])
    })

    it('มือทั้งสองป้องคางตลอดรอบ', () => {
      for (const [i, pose] of poses.entries()) {
        for (const s of SIDES) expect(guarding(pose, s), `${s} t=${TIMES[i]}`).toBeLessThanOrEqual(0.2)
      }
    })

    it('แขนท่อนล่างและหมัดไม่จมเข้าไปในลำตัว ศีรษะ หรือแขนอีกข้างตลอดรอบ', () => {
      for (let i = 0; i < STEPS; i += 4) expectClear(poses[i], `t=${TIMES[i]}`)
    })

    it('เท้าอยู่ที่เดิม: จมูกเท้าทั้งสองไม่ไถล เท้าหน้าวางเต็ม และบอกจุดวางเท้าไว้ให้ตรวจ', () => {
      for (const joint of ['ballL', 'ballR'] as const) {
        expect(exercise.contacts).toContainEqual({ joint, segment: joint.replace('ball', 'toes'), from: 0, to: 1 })
        for (const pose of poses) expect(pose.joints[joint].distanceTo(start.joints[joint])).toBeLessThan(0.002)
      }
      expect(exercise.contacts).toContainEqual({ joint: `ankle${lead}`, segment: `foot${lead}`, from: 0, to: 1 })
    })

    it('เข่าไปทางเดียวกับปลายเท้า', () => expectKneesOverToes(poses))
    it('ไม่ยกแขนสูงจนไหล่ของตัวละครเป็นเหลี่ยม และลำตัวไม่เอนหลัง', () => expectSoundTrunk(poses))
    it('หันแขนและมืออย่างต่อเนื่อง ไม่สะบัด และกำหมัดตลอด', () => expectSteadyFists(exercise.keyframes))

    it('ตามองข้างหน้าตลอด และศีรษะไม่เลยหน้าปลายเท้าหน้า', () => {
      for (const [i, pose] of poses.entries()) {
        expect(degrees(facing(pose, 'head'), AHEAD), `t=${TIMES[i]}`).toBeLessThan(25)
        expect(pose.joints.head.z).toBeLessThan(pose.joints[`ball${lead}`].z)
      }
    })

    it('ศีรษะเคลื่อนลื่น ไม่กระตุกระหว่างจังหวะ', () => {
      const moves = poses.slice(1).map((p, i) => p.joints.head.clone().sub(poses[i].joints.head))
      const fastest = Math.max(...moves.map((m) => m.length()))
      moves.slice(1).forEach((move, i) =>
        expect(move.distanceTo(moves[i]), `t=${TIMES[i + 1]}`).toBeLessThan(fastest * 0.25))
    })
  })

  describe('หลบซ้าย/ขวา', () => {
    const { exercise, poses } = load('slip')
    const deepest = { rear: most(poses, offLine), lead: most(poses, (p) => -offLine(p)) }

    it.each(['rear', 'lead'] as const)('ศีรษะออกจากแนวกลางเกือบเท่าความกว้างศีรษะ โดยย่อเข่าและบิดลำตัว ไม่ก้มเอวหรือเอียงคอ: %s', (side) => {
      const slip = deepest[side]
      expect(Math.abs(offLine(slip))).toBeGreaterThan(0.12)
      expect(Math.abs(offLine(slip))).toBeLessThan(0.25)
      expect(start.joints.pelvis.y - slip.joints.pelvis.y).toBeGreaterThan(0.035)
      expect(back(slip) - back(start)).toBeLessThan(12)
      expect(back(slip)).toBeLessThan(30)
      expect(degrees(facing(start, 'chest').setY(0), facing(slip, 'chest').setY(0))).toBeGreaterThan(10)
      const spine = slip.joints.neck.clone().sub(slip.joints.chest)
      expect(degrees(spine, UP.clone().applyQuaternion(slip.rotations.head))).toBeLessThan(20)
    })

    it('หลบครบสองข้างในหนึ่งรอบ โดยผ่านการ์ดตรงกลางระหว่างข้าง', () => {
      const [a, b] = [poses.indexOf(deepest.rear), poses.indexOf(deepest.lead)].sort((x, y) => x - y)
      const gap = Math.min(...poses.slice(a, b).map((p) => Math.max(...JOINTS.map((j) => p.joints[j].distanceTo(start.joints[j])))))
      expect(gap).toBeLessThan(0.005)
      expect(exercise.unit).toBe('repsPerSide')
    })

    it('ข้างที่ไปทางมือหลังเป็นท่าเดียวกับที่หลบในคอมโบ 1-2-หลบ-2', () => {
      const combo = inStance(getExercise('shadow-1-2-slip-2')!, stance)
      const slip = samplePose(combo.keyframes, combo.thumbT)
      for (const joint of JOINTS) expect(deepest.rear.joints[joint].distanceTo(slip.joints[joint]), joint).toBeLessThan(0.002)
    })
  })

  describe('มุดหลบ', () => {
    const { exercise, poses } = load('bob-and-weave')
    const hook = fistOf(posed(punch(3), stance), lead).y
    const heights = poses.map((p) => p.joints.head.y)
    /** ช่วงที่ศีรษะข้ามจากข้างหนึ่งไปอีกข้าง: จากทางมือหน้าไปมือหลัง แล้วกลับ */
    const lowest = (from: number, to: number) => poses.indexOf(most(poses.slice(from, to), (p) => -p.joints.head.y))
    const [down, up] = [lowest(0, STEPS / 2), lowest(STEPS / 2, STEPS)]
    const middle = poses.indexOf(most(poses.slice(down, up), (p) => p.joints.head.y))
    const before = poses.indexOf(most(poses.slice(0, middle), (p) => -offLine(p)))
    const after = poses.indexOf(most(poses.slice(middle), (p) => -offLine(p)))

    it.each([['ไป', before, middle], ['กลับ', middle, after]])('%s: ศีรษะลงแล้วขึ้นเป็นรูปตัว U และทั้งศีรษะอยู่ใต้หมัดฮุกตอนข้ามแนวกลาง', (_, from, to) => {
      const path = poses.slice(from, to + 1)
      const y = heights.slice(from, to + 1)
      const low = y.indexOf(Math.min(...y))
      for (let i = 1; i < y.length; i++) {
        if (i <= low) expect(y[i]).toBeLessThanOrEqual(y[i - 1] + 0.0005)
        else expect(y[i]).toBeGreaterThanOrEqual(y[i - 1] - 0.0005)
      }
      expect(Math.abs(offLine(path[0]))).toBeGreaterThan(0.1)
      expect(Math.abs(offLine(path.at(-1)!))).toBeGreaterThan(0.1)
      const crossing = path.filter((p) => Math.abs(offLine(p)) < 0.04)
      expect(crossing.length).toBeGreaterThan(2)
      for (const pose of crossing) expect(crown(pose).y).toBeLessThan(hook)
      // ลงไปครึ่งทางแล้วศีรษะยังอยู่ข้างเดิม ถ้าเป็นตัว V จะเข้ามาครึ่งทางแล้ว
      const drop = y[0] - y[low]
      const half = path[y.findIndex((h) => h < y[0] - drop / 2)]
      expect(offLine(half) / offLine(path[0])).toBeGreaterThan(0.55)
    })

    it('ลงด้วยการย่อเข่าโดยหลังตรง ไม่ใช่ก้มหลัง', () => {
      const low = most(poses, (p) => -p.joints.head.y)
      const dropped = start.joints.head.y - low.joints.head.y
      expect(start.joints.pelvis.y - low.joints.pelvis.y).toBeGreaterThan(dropped * 0.75)
      for (const s of SIDES) expect(kneeBend(low, s)).toBeGreaterThan(80)
      for (const pose of poses) {
        expect(back(pose)).toBeLessThan(35)
        // หลังไม่งอ: อกก้มจากสะโพกไม่เกินการ์ดปกติมากนัก
        expect(degrees(UP.clone().applyQuaternion(pose.rotations.pelvis), UP.clone().applyQuaternion(pose.rotations.chest))).toBeLessThan(20)
      }
    })

    it('มุดครบทั้งไปและกลับในหนึ่งรอบ จึงนับเป็นหนึ่งครั้งต่อข้าง', () => {
      expect(exercise.unit).toBe('repsPerSide')
      expect(before).toBeLessThan(middle)
      expect(middle).toBeLessThan(after)
    })
  })

  describe('ปิดการ์ด', () => {
    const { exercise, poses } = load('high-guard')
    const closed = samplePose(exercise.keyframes, exercise.thumbT)

    it('หมัดทั้งสองยกขึ้นข้างหน้าผากสูงกว่าการ์ดปกติ โดยไม่บังกลางหน้า', () => {
      for (const s of SIDES) {
        const above = (p: SolvedPose) => fistOf(p, s).y - p.joints.head.y
        expect(above(closed) - above(start), s).toBeGreaterThan(0.06)
        const aside = (fistOf(closed, s).x - closed.joints.head.x) * (s === 'L' ? 1 : -1)
        expect(aside, s).toBeGreaterThan(0.065)
        expect(aside, s).toBeLessThan(0.14)
      }
    })

    it('ศอกแคบลงกว่าการ์ดปกติและชี้ลงบังลำตัว', () => {
      const between = ({ joints }: SolvedPose) => joints.elbowL.distanceTo(joints.elbowR)
      expect(between(closed)).toBeLessThan(between(start) * 0.7)
      for (const s of SIDES) {
        const [elbow, wrist] = [closed.joints[`elbow${s}`], closed.joints[`wrist${s}`]]
        expect(degrees(wrist.clone().sub(elbow), UP), s).toBeLessThan(35)
        expect(elbow.z).toBeGreaterThan(closed.joints.chest.z + 0.1)
      }
    })

    it('ย่อและเก็บคางรับแรง ค้างสั้น ๆ แล้วกลับการ์ดปกติ', () => {
      expect(start.joints.pelvis.y - closed.joints.pelvis.y).toBeGreaterThan(0.02)
      expect(facing(closed, 'head').y).toBeLessThan(facing(start, 'head').y - 0.04)
      const raised = poses.filter((p) => SIDES.every((s) => fistOf(p, s).y - p.joints.head.y > fistOf(closed, s).y - closed.joints.head.y - 0.01))
      const seconds = (raised.length / STEPS) * exercise.duration
      expect(seconds).toBeGreaterThan(0.3)
      expect(seconds).toBeLessThan(1.2)
    })
  })
})
