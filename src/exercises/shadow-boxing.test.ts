// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { BALL_Y, JOINTS, SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Joint, SolvedPose } from '../rig/types'
import {
  degrees, expectClear, expectHook, expectHookPath, expectKneesOverToes, expectPivot, expectRearDrive, expectSoundTrunk,
  expectSteadyFists, expectStraight, guarding, hipsFacing, posed, STANCES,
} from '../test/boxing'
import { fitDistance, motionBounds, viewDirection } from '../viewer/camera'
import { guard, punch } from './boxing'
import { exercises, getExercise } from './index'
import { inStance } from './stance'
import type { Exercise } from './types'

const STEPS = 240
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)

const COMBOS = [
  ['shadow-jab-footwork', [1]], ['shadow-1-2', [1, 2]], ['shadow-1-2-3', [1, 2, 3]], ['shadow-1-2-slip-2', [1, 2, 2]],
] as const
/** ท่าที่สอนหมัดนั้นหมัดเดียว */
const SINGLE = { 1: 'jab', 2: 'cross', 3: 'lead-hook' } as const

const UPPER = JOINTS.filter((j) => /^(abdomen|chest|neck|head|shoulder|elbow|wrist)/.test(j))
/** ระยะต่างกันมากสุดของลำตัวกับแขน เมื่อวัดจากสะโพกของแต่ละท่า */
const upperGap = (a: SolvedPose, b: SolvedPose) =>
  Math.max(...UPPER.map((j) => a.joints[j].clone().sub(a.joints.pelvis).distanceTo(b.joints[j].clone().sub(b.joints.pelvis))))
const bodyGap = (a: SolvedPose, b: SolvedPose, joints: Joint[] = JOINTS) =>
  Math.max(...joints.map((j) => a.joints[j].distanceTo(b.joints[j])))

/** ช่วงที่แต่ละหมัดค้างที่เป้า หาจากรูปลำตัวและแขนที่ตรงกับหมัดเดียวกันในหมวดมวย */
function hitsIn(exercise: Exercise) {
  return exercise.phases.flatMap(({ from, punch: n }, i) => {
    if (!n) return []
    const to = exercise.phases[i + 1]?.from ?? 1
    const target = posed(punch(n), 'orthodox')
    const held = getExercise(exercise.id)!.keyframes
      .filter(({ t }) => t >= from && t <= to && upperGap(samplePose(getExercise(exercise.id)!.keyframes, t), target) < 0.001)
      .map(({ t }) => t)
    return [{ n, from, to, start: held[0], end: held.at(-1)! }]
  })
}

/** วินาทีจากหมัดเดี่ยวเริ่มขยับถึงเป้า และจากเป้ากลับถึงการ์ด */
function singlePace(n: keyof typeof SINGLE) {
  const { keyframes, duration } = getExercise(SINGLE[n])!
  const held = keyframes.filter((k) => k.pose === punch(n)).map((k) => k.t)
  const leave = keyframes.findLast((k) => k.pose === guard && k.t < held[0])!.t
  const home = keyframes.find((k) => k.pose === guard && k.t > held[0])!.t
  return { out: (held[0] - leave) * duration, back: (home - held.at(-1)!) * duration }
}

it('ข้อความไม่ระบุซ้ายหรือขวา เพราะสลับการ์ดแล้วข้อความไม่กลับด้าน', () => {
  const shadow = exercises.filter((e) => e.category === 'shadowBoxing')
  expect(shadow).toHaveLength(4)
  for (const { nameTh, steps, mistakes, breathing, phases } of shadow) {
    expect([nameTh, breathing, ...steps, ...mistakes.flatMap((m) => [m.wrong, m.fix]), ...phases.map((p) => p.label)].filter((s) => /ซ้าย|ขวา/.test(s))).toEqual([])
  }
})

describe.each(STANCES)('ชกลม %s', (stance, lead, rear) => {
  const start = posed(guard, stance)

  describe.each(COMBOS)('%s', (id, numbers) => {
    const exercise = inStance(getExercise(id)!, stance)
    const at = (t: number) => samplePose(exercise.keyframes, t)
    const poses = TIMES.map(at)
    const hits = hitsIn(exercise)
    const handOf = (n: number) => (n === 2 ? rear : lead)

    it('ออกหมัดตามลำดับ และแต่ละหมัดถึงเป้าขณะขึ้นเลขของหมัดนั้น', () => {
      expect(exercise.phases.flatMap((p) => p.punch ?? [])).toEqual(numbers)
      for (const hit of hits) {
        expect(hit.start, `หมัด ${hit.n}`).toBeGreaterThan(hit.from)
        expect(hit.end, `หมัด ${hit.n}`).toBeGreaterThan(hit.start)
      }
      expect(exercise.phases.filter((p) => p.punch).every((p) => p.breath === 'out')).toBe(true)
    })

    it('ภาพการ์ดเป็นจังหวะที่หมัดถึงเป้า ส่วนคอมโบที่มีการหลบเป็นจุดที่หลบลึกสุด', () => {
      const slip = exercise.phases.find((p) => p.label.startsWith('หลบ'))
      if (!slip) {
        expect(hits.some((h) => exercise.thumbT >= h.start && exercise.thumbT <= h.end)).toBe(true)
        return
      }
      expect(exercise.phases.findLast((p) => p.from <= exercise.thumbT)).toBe(slip)
      const deepest = Math.min(...poses.map((p) => p.joints.pelvis.y))
      expect(at(exercise.thumbT).joints.pelvis.y).toBeCloseTo(deepest, 3)
    })

    it('หมัดเป็นท่าเดียวกับ punch(n) ของหมวดมวย และผ่านเกณฑ์รูปแขนเดียวกัน', () => {
      for (const { n, start: t } of hits) {
        const hit = at(t)
        expect(upperGap(hit, posed(punch(n), stance)), `หมัด ${n}`).toBeLessThan(0.001)
        if (n === 1) expectStraight(hit, lead, 40)
        if (n === 2) {
          expectStraight(hit, rear, 35)
          expectRearDrive(start, hit, rear)
        }
        if (n === 3) {
          expectHook(hit, lead)
          expectPivot(start, hit, lead)
        }
      }
    })

    it('เริ่มและจบที่การ์ด และพักในการ์ดก่อนวนรอบ', () => {
      for (const pose of [poses[0], poses[STEPS]]) expect(bodyGap(pose, start)).toBeLessThan(0.001)
      const resting = poses.filter((p) => SIDES.every((s) => guarding(p, s) < 0.14) && upperGap(p, start) < 0.05)
      expect((resting.length / STEPS) * exercise.duration).toBeGreaterThan(0.5)
    })

    it('มือที่ไม่ได้ต่อยป้องคาง และมีอย่างน้อยหนึ่งมือป้องคางเสมอ', () => {
      for (const [i, pose] of poses.entries()) {
        expect(Math.min(...SIDES.map((s) => guarding(pose, s))), `t=${TIMES[i]}`).toBeLessThanOrEqual(0.2)
        // หมัดหลังไม่ออกในท่าที่มีแต่หมัดหน้า
        if (!hits.some((h) => h.n === 2)) expect(guarding(pose, rear)).toBeLessThanOrEqual(0.2)
      }
      for (const hit of hits) {
        const hitter = handOf(hit.n)
        const other = hitter === 'L' ? 'R' : 'L'
        const far = guarding(at(hit.start), hitter)
        const near = guarding(start, hitter)
        const during = TIMES.filter((t) => t >= hit.from && t <= hit.end && guarding(at(t), hitter) > (near + far) / 2)
        expect(during.length).toBeGreaterThan(2)
        for (const t of during) expect(guarding(at(t), other), `หมัด ${hit.n} t=${t}`).toBeLessThanOrEqual(0.2)
      }
    })

    it('แขนท่อนล่างและหมัดไม่จมเข้าไปในลำตัว ศีรษะ หรือแขนอีกข้างตลอดรอบ', () => {
      for (let i = 0; i < 60; i++) expectClear(at(i / 60), `t=${i / 60}`)
    })

    it('เข่าไปทางเดียวกับปลายเท้า', () => expectKneesOverToes(poses))
    it('ไม่ยกแขนสูงจนไหล่ของตัวละครเป็นเหลี่ยม และลำตัวไม่เอนหลัง', () => expectSoundTrunk(poses))
    it('หันแขนและมืออย่างต่อเนื่อง ไม่สะบัด', () => expectSteadyFists(exercise.keyframes))

    it('หมัดถัดไปมาเร็วกว่าการออกทีละหมัด และเร็วพอจะเป็นคอมโบ', () => {
      hits.slice(1).forEach((hit, i) => {
        if (exercise.phases.some((p) => !p.punch && p.from > hits[i].end && p.from < hit.start)) return
        const gap = (hit.start - hits[i].end) * exercise.duration
        expect(gap).toBeLessThan(singlePace(hits[i].n as 1).back + singlePace(hit.n as 1).out)
        expect(gap).toBeLessThan(0.5)
      })
    })

    it('สะโพกหมุนต่อจากหมัดหนึ่งไปอีกหมัดทางเดียว ไม่หยุดหรือหมุนย้อน', () => {
      hits.slice(1).forEach((hit, i) => {
        if (exercise.phases.some((p) => !p.punch && p.from > hits[i].end && p.from < hit.start)) return
        const heading = Array.from({ length: 21 }, (_, k) => {
          const { x, z } = hipsFacing(at(MathUtils.lerp(hits[i].end, hit.start, k / 20)))
          return MathUtils.radToDeg(Math.atan2(x, z))
        })
        const way = Math.sign(heading[20] - heading[0])
        expect(Math.abs(heading[20] - heading[0])).toBeGreaterThan(55)
        for (let k = 1; k <= 20; k++) expect((heading[k] - heading[k - 1]) * way, `${hit.n} ช่วง ${k}`).toBeGreaterThan(0)
      })
    })

    if (id !== 'shadow-jab-footwork') {
      it('จมูกเท้าทั้งสองอยู่กับที่ตลอดรอบ และบอกจุดวางเท้าไว้ให้ตรวจ', () => {
        for (const joint of ['ballL', 'ballR'] as const) {
          expect(exercise.contacts).toContainEqual({ joint, segment: joint.replace('ball', 'toes'), from: 0, to: 1 })
          for (const pose of poses) expect(pose.joints[joint].distanceTo(start.joints[joint])).toBeLessThan(0.002)
        }
      })
    }
  })

  describe('ฟุตเวิร์กกับแย็บ', () => {
    const exercise = inStance(getExercise('shadow-jab-footwork')!, stance)
    const poses = TIMES.map((t) => samplePose(exercise.keyframes, t))
    const ball = (p: SolvedPose, s: 'L' | 'R') => p.joints[`ball${s}`]
    const advance = (p: SolvedPose, s: 'L' | 'R') => ball(p, s).z - ball(start, s).z
    const furthest = Math.max(...poses.map((p) => advance(p, lead)))
    /** เวลาที่เท้าไปได้ครึ่งทางครั้งแรก และกลับมาครึ่งทางครั้งสุดท้าย */
    const halfway = (s: 'L' | 'R') => {
      const beyond = poses.map((p) => advance(p, s) > furthest / 2)
      return { into: TIMES[beyond.indexOf(true)], out: TIMES[beyond.lastIndexOf(true)] }
    }

    it('ก้าวพอเห็นชัดแต่ยังสั้น เท้าหน้านำตอนเข้า และเท้าหลังนำตอนถอย', () => {
      expect(furthest).toBeGreaterThan(0.12)
      expect(furthest).toBeLessThan(0.3)
      expect(Math.max(...poses.map((p) => advance(p, rear)))).toBeCloseTo(furthest, 3)
      expect(halfway(lead).into).toBeLessThan(halfway(rear).into)
      expect(halfway(rear).out).toBeLessThan(halfway(lead).out)
    })

    it('มีเท้าอย่างน้อยหนึ่งข้างวางอยู่เสมอ และตรงกับช่วงที่บอกไว้', () => {
      for (const [i, pose] of poses.entries()) {
        const planted = exercise.contacts.filter((c) => c.from <= TIMES[i] && TIMES[i] <= c.to && c.joint.startsWith('ball'))
        expect(planted.length, `t=${TIMES[i]}`).toBeGreaterThanOrEqual(1)
        for (const { joint } of planted) expect(pose.joints[joint].y).toBeCloseTo(BALL_Y, 3)
      }
    })

    it('เท้าที่เคลื่อนที่ลอยพ้นพื้น จึงไม่ลากหรือไถล', () => {
      for (const s of SIDES) {
        for (let i = 1; i <= STEPS; i++) {
          const moved = ball(poses[i], s).clone().sub(ball(poses[i - 1], s)).setY(0).length()
          if (moved > 0.002) expect(ball(poses[i], s).y, `${s} t=${TIMES[i]}`).toBeGreaterThan(BALL_Y + 0.004)
        }
        expect(Math.max(...poses.map((p) => ball(p, s).y))).toBeLessThan(BALL_Y + 0.05)
      }
    })

    it('เท้าไม่ชิดหรือไขว้กัน และหลังก้าวครบทั้งสองเท้าระยะห่างกลับมาเท่าเดิม', () => {
      const apart = (p: SolvedPose) => ball(p, lead).clone().sub(ball(p, rear))
      const usual = apart(start)
      for (const pose of poses) {
        expect(apart(pose).z).toBeGreaterThan(usual.z - 0.005)
        expect(apart(pose).x * Math.sign(usual.x)).toBeGreaterThan(Math.abs(usual.x) - 0.02)
      }
      const forward = poses.filter((p) => SIDES.every((s) => Math.abs(advance(p, s) - furthest) < 0.001 && ball(p, s).y < BALL_Y + 0.001))
      expect(forward.length).toBeGreaterThan(3)
      for (const pose of forward) expect(apart(pose).distanceTo(usual)).toBeLessThan(0.003)
    })

    it('แย็บถึงเป้าพร้อมเท้าหน้าแตะพื้น', () => {
      const landed = TIMES[poses.findIndex((p) => advance(p, lead) > furthest - 0.001)]
      const [hit] = hitsIn(exercise)
      expect(Math.abs(hit.start - landed) * exercise.duration).toBeLessThan(0.12)
    })

    it('ศีรษะเลื่อนไปกับตัวโดยไม่กระเด้งขึ้นลง', () => {
      const heights = poses.map((p) => p.joints.head.y)
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.05)
    })

    it.each([['มือถือ', 0.75], ['จอกว้าง', 1.8]])('ภาพเห็นตลอดระยะก้าว และตัวละครเล็กกว่าท่าแย็บไม่เกิน 15%%: %s', (_, aspect) => {
      const distance = ({ keyframes, view }: Exercise) => fitDistance(motionBounds(keyframes), viewDirection(view), 28, aspect)
      expect(distance(exercise)).toBeLessThan(distance(inStance(getExercise('jab')!, stance)) * 1.15)
    })
  })

  it('คอมโบ 1-2-3 ฮุกอ้อมเป็นแนวโค้งจากข้างตัว ไม่พุ่งตรงจากคาง', () => {
    const exercise = inStance(getExercise('shadow-1-2-3')!, stance)
    const [, , hook] = hitsIn(exercise)
    const between = (from: number, to: number) =>
      Array.from({ length: 41 }, (_, i) => samplePose(exercise.keyframes, MathUtils.lerp(from, to, i / 40)))
    expectHookPath(between(hook.from, hook.start), between(hook.end, 1), lead)
  })

  describe('คอมโบ 1-2-หลบ-2', () => {
    const exercise = inStance(getExercise('shadow-1-2-slip-2')!, stance)
    const slipAt = exercise.phases.findIndex((p) => /หลบ/.test(p.label))
    const slipPhase = exercise.phases[slipAt]
    const during = TIMES.filter((t) => t >= slipPhase.from && t <= exercise.phases[slipAt + 1].from)
      .map((t) => samplePose(exercise.keyframes, t))
    /** ทิศไปทางมือหลัง */
    const outward = rear === 'L' ? 1 : -1
    const offLine = (p: SolvedPose) => (p.joints.head.x - start.joints.head.x) * outward
    const slip = during.reduce((best, p) => (offLine(p) > offLine(best) ? p : best))
    const back = ({ joints }: SolvedPose) => degrees(joints.neck.clone().sub(joints.pelvis), new Vector3(0, 1, 0))

    it('หลบระหว่างหมัดตรงสองครั้ง โดยช่วงหลบไม่ขึ้นเลขหมัด', () => {
      expect(slipPhase.punch).toBeUndefined()
      expect(exercise.phases.slice(0, slipAt).flatMap((p) => p.punch ?? [])).toEqual([1, 2])
      expect(exercise.phases[slipAt + 1].punch).toBe(2)
    })

    it('ศีรษะออกจากแนวกลางไปทางมือหลังเกือบเท่าความกว้างศีรษะ', () => {
      expect(offLine(slip)).toBeGreaterThan(0.12)
      expect(offLine(slip)).toBeLessThan(0.25)
    })

    it('หลบด้วยการย่อเข่าและบิดลำตัว ไม่ก้มเอวหรือเอียงคอ', () => {
      expect(start.joints.pelvis.y - slip.joints.pelvis.y).toBeGreaterThan(0.035)
      expect(back(slip) - back(start)).toBeLessThan(12)
      expect(back(slip)).toBeLessThan(30)
      const chest = ({ rotations }: SolvedPose) => new Vector3(0, 0, 1).applyQuaternion(rotations.chest).setY(0)
      expect(degrees(chest(start), chest(slip))).toBeGreaterThan(10)
      const spine = slip.joints.neck.clone().sub(slip.joints.chest)
      const skull = new Vector3(0, 1, 0).applyQuaternion(slip.rotations.head)
      expect(degrees(spine, skull)).toBeLessThan(20)
    })

    it('ตามองข้างหน้าและมือทั้งสองป้องคางขณะหลบ', () => {
      const gaze = new Vector3(0, 0, 1).applyQuaternion(slip.rotations.head)
      expect(degrees(gaze, new Vector3(0, 0, 1))).toBeLessThan(25)
      for (const s of SIDES) expect(guarding(slip, s)).toBeLessThanOrEqual(0.2)
    })

    it('หมัดตรงถัดไปส่งแรงขึ้นจากท่าหลบ: สะโพกหมุนและยกขึ้น', () => {
      const [, , last] = hitsIn(exercise)
      const hit = samplePose(exercise.keyframes, last.start)
      expect(degrees(hipsFacing(slip), hipsFacing(hit))).toBeGreaterThan(60)
      expect(hit.joints.pelvis.y - slip.joints.pelvis.y).toBeGreaterThan(0.025)
      expect((last.start - slipPhase.from) * exercise.duration).toBeLessThan(1.2)
    })
  })
})
