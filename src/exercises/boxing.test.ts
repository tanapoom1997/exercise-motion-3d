// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { BALL_Y, BODY, JOINTS, SIDES } from '../rig/skeleton'
import { samplePose, solvePose } from '../rig/solve'
import type { Pose, Side, SolvedPose } from '../rig/types'
import { chinOf, COLORS, fistOf, gapToPath, knucklesOf, ownersOf, posedPoints, testBody } from '../test/body'
import { guard, punch } from './boxing'
import { getExercise } from './index'
import { inStance } from './stance'
import type { Stance } from './types'

const body = await testBody()
const owners = ownersOf(body)
const figure = new Figure(COLORS, body)

const STEPS = 200
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)
const UP = new Vector3(0, 1, 0)
const DOWN = new Vector3(0, -1, 0)

const degrees = (a: Vector3, b: Vector3) => MathUtils.radToDeg(a.angleTo(b))
const elbowBend = ({ joints }: SolvedPose, s: Side) =>
  degrees(joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]), joints[`wrist${s}`].clone().sub(joints[`elbow${s}`]))
const forearm = ({ joints }: SolvedPose, s: Side) => joints[`wrist${s}`].clone().sub(joints[`elbow${s}`])
/** องศาที่ปลายแขนชี้ขึ้นจากแนวราบ */
const rise = (pose: SolvedPose, s: Side) => 90 - degrees(forearm(pose, s), UP)
const palm = ({ rotations }: SolvedPose, s: Side) =>
  new Vector3(s === 'L' ? -1 : 1, 0, 0).applyQuaternion(rotations[`hand${s}`])
/** ทิศที่สะโพกหันเมื่อมองจากด้านบน */
const hipsFacing = ({ rotations }: SolvedPose) => new Vector3(0, 0, 1).applyQuaternion(rotations.pelvis).setY(0)
/** ระยะจากหมัดถึงคางของท่านั้นเอง เพราะศีรษะขยับแล้วมือต้องตาม */
const guarding = (pose: SolvedPose, s: Side) => fistOf(pose, s).distanceTo(chinOf(pose))

/** ท่าเดียวตามการ์ดที่เลือก */
const posed = (pose: Pose, stance: Stance) =>
  solvePose(inStance({ ...getExercise('cross')!, keyframes: [{ t: 0, pose }] }, stance).keyframes[0].pose)

const PUNCHES = [
  ['jab', 1, 'lead'], ['cross', 2, 'rear'], ['lead-hook', 3, 'lead'],
  ['rear-hook', 4, 'rear'], ['lead-uppercut', 5, 'lead'], ['rear-uppercut', 6, 'rear'],
] as const
const STANCES = [['orthodox', 'L', 'R'], ['southpaw', 'R', 'L']] as const

/** หนึ่งในสี่ของจุดบนผิวก็ห่างกันไม่ถึงเซนติเมตร พอสำหรับวัดระยะและเทสต์ยังเร็ว */
const verticesOf = (pattern: RegExp) => owners.flatMap((name, k) => (pattern.test(name) ? [k] : [])).filter((_, i) => i % 4 === 0)
const TRUNK = verticesOf(/^(pelvis|abdomen|chest)$/)
const HEAD = verticesOf(/^(head|neck)$/)
const RIGHT_ARM = verticesOf(/^(upperArm|elbowHalf|forearm|forearmTwist|hand|thumb\d|index\d|middle\d|ring\d|little\d)R$/)
/** ระยะใกล้สุดของแขนท่อนล่างกับหมัดถึงลำตัว ศีรษะ และแขนอีกข้าง */
function clearanceOf(pose: SolvedPose) {
  figure.apply(pose)
  const [trunk, head, rightArm] = [TRUNK, HEAD, RIGHT_ARM].map((vertices) => posedPoints(figure, vertices))
  const arm = (s: Side) => [pose.joints[`elbow${s}`], pose.joints[`wrist${s}`], knucklesOf(pose, s)]
  return {
    trunk: Math.min(...SIDES.map((s) => gapToPath(arm(s), trunk))),
    head: Math.min(...SIDES.map((s) => gapToPath(arm(s), head))),
    arms: gapToPath(arm('L'), rightArm),
  }
}

it('หมัดตรงใช้ท่าสุดแขนจาก punch(2) และยังเป็นท่าที่ตกลงกันไว้', () => {
  expect(punch(2)).toEqual({
    ...guard,
    pelvis: { pos: [-0.01, 0.835, 0.05], pitch: 6, yaw: 22 },
    twist: 12,
    armL: { kind: 'world', wrist: [0.125, 1.34, 0.42], pole: [0.35, -1, 0.1], hand: 'fist' },
    armR: { kind: 'world', wrist: [-0.017, 1.355, 0.778], pole: [-1, -0.45, 0], hand: 'fist' },
    legR: { ball: [-0.18, BALL_Y, -0.24], pitch: 38, yaw: -5, knee: [0, -0.1, 1] },
  })
  expect(getExercise('cross')!.keyframes.filter((k) => k.pose === punch(2)).map((k) => k.t)).toEqual([0.43, 0.5])
})

it('วัดการทะลุได้จริง: หมัดที่จมเข้าไปในคางหรืออกไม่ผ่านเกณฑ์', () => {
  const inChin = clearanceOf(solvePose({ ...guard, armR: { ...guard.armR, wrist: [-0.05, 1.36, 0.14] } }))
  expect(inChin.head).toBeLessThan(0.05)
  const inChest = clearanceOf(solvePose({ ...guard, armR: { ...guard.armR, wrist: [-0.05, 1.15, 0.1] } }))
  expect(inChest.trunk).toBeLessThan(0.05)
})

describe.each(STANCES)('ทุกหมัด %s', (stance, lead, rear) => {
  describe.each(PUNCHES)('%s', (id, number, hand) => {
    const exercise = inStance(getExercise(id)!, stance)
    const [hitter, other] = hand === 'lead' ? [lead, rear] : [rear, lead]
    const poses = TIMES.map((t) => samplePose(exercise.keyframes, t))
    const start = posed(guard, stance)
    const hit = posed(punch(number), stance)
    /** ช่วงที่หมัดค้างที่เป้า หาจากข้อมูลท่าเอง เพราะฮุกกับอัปเปอร์คัตไม่ได้จบที่แขนยาวสุด */
    const held = getExercise(id)!.keyframes.filter((k) => k.pose === punch(number)).map((k) => k.t)

    it('ถึงเป้าในจังหวะที่ขึ้นเลขหมัด และขึ้นเลขจังหวะเดียว', () => {
      expect(exercise.phases.flatMap((p) => p.punch ?? [])).toEqual([number])
      expect(held.length).toBeGreaterThan(0)
      const phase = exercise.phases.findIndex((p) => p.punch)
      expect(held[0]).toBeGreaterThan(exercise.phases[phase].from)
      expect(held.at(-1)).toBeLessThanOrEqual(exercise.phases[phase + 1].from)
      expect(exercise.phases[phase].breath).toBe('out')
      expect(exercise.thumbT).toBeGreaterThanOrEqual(held[0])
      expect(exercise.thumbT).toBeLessThanOrEqual(held.at(-1)!)
    })

    it('เริ่มและจบที่การ์ด', () => {
      for (const pose of [poses[0], poses[STEPS]]) {
        for (const joint of JOINTS) expect(pose.joints[joint].distanceTo(start.joints[joint]), joint).toBeLessThan(0.001)
      }
    })

    it('มือที่ไม่ได้ต่อยป้องคางตลอดรอบ ส่วนมือที่ต่อยกลับมาป้องคาง', () => {
      for (const pose of poses) expect(guarding(pose, other)).toBeLessThanOrEqual(0.2)
      expect(guarding(poses[STEPS], hitter)).toBeLessThanOrEqual(0.2)
    })

    it('ออกหมัดเร็วกว่าดึงกลับ และเร็วกว่าช่วงรอระหว่างหมัด', () => {
      const away = poses.map((p) => p.joints[`wrist${hitter}`].distanceTo(start.joints[`wrist${hitter}`]) > 0.01)
      const out = held[0] - TIMES[away.indexOf(true)]
      const back = TIMES[away.lastIndexOf(true)] - held.at(-1)!
      const wait = away.filter((moved) => !moved).length / STEPS
      expect(out).toBeLessThan(back)
      expect(out).toBeLessThan(wait)
      expect(out * exercise.duration).toBeLessThan(0.6)
    })

    it('แขนท่อนล่างและหมัดไม่จมเข้าไปในลำตัว ศีรษะ หรือแขนอีกข้าง', () => {
      const from = held[0] - 0.22
      for (let i = 0; i <= 20; i++) {
        const t = from + (i / 20) * 0.6
        const gap = clearanceOf(samplePose(exercise.keyframes, t))
        // ปลายแขนหนาราว 4–5 ซม. จากแกน ค่าต่ำสุดของหมัดตรงคือ 7.8 ซม.
        expect(gap.trunk, `ลำตัว t=${t}`).toBeGreaterThan(0.06)
        expect(gap.head, `ศีรษะ t=${t}`).toBeGreaterThan(0.06)
        expect(gap.arms, `แขนอีกข้าง t=${t}`).toBeGreaterThan(0.055)
      }
    })

    it('จมูกเท้าทั้งสองอยู่กับที่ตลอดรอบ และบอกจุดวางเท้าไว้ให้ตรวจ', () => {
      for (const joint of ['ballL', 'ballR'] as const) {
        expect(exercise.contacts).toContainEqual({ joint, segment: joint.replace('ball', 'toes'), from: 0, to: 1 })
        for (const pose of poses) expect(pose.joints[joint].distanceTo(start.joints[joint])).toBeLessThan(0.002)
      }
    })

    it('เข่าไปทางเดียวกับปลายเท้า', () => {
      for (const { joints, rotations } of poses) {
        for (const s of SIDES) {
          const toes = new Vector3(0, 0, 1).applyQuaternion(rotations[`toes${s}`])
          const shin = joints[`knee${s}`].clone().sub(joints[`hip${s}`].clone().lerp(joints[`ankle${s}`], 0.5)).setY(0)
          expect(degrees(shin, toes), s).toBeLessThan(35)
        }
      }
    })

    it('ไม่ยกแขนสูงจนไหล่ของตัวละครเป็นเหลี่ยม และลำตัวไม่เอนหลัง', () => {
      for (const { joints } of poses) {
        for (const s of SIDES) {
          expect(degrees(joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`]), DOWN)).toBeLessThan(120)
        }
        expect(joints.neck.z).toBeGreaterThan(joints.pelvis.z)
      }
    })

    if (hand === 'rear') {
      it('หมัดมือหลังบิดสะโพกอย่างน้อย 30° และส้นเท้าหลังยกขึ้น', () => {
        expect(degrees(hipsFacing(start), hipsFacing(hit))).toBeGreaterThanOrEqual(30)
        expect(hit.joints[`ankle${rear}`].y - BODY.ankleHeight).toBeGreaterThan(0.04)
        expect(hit.joints[`ankle${rear}`].y).toBeGreaterThan(start.joints[`ankle${rear}`].y + 0.02)
      })
    }

    if (number === 1) {
      it('แย็บพุ่งตรง: ศอกงอไม่เกิน 15° ข้อมือสูงระดับไหล่ถึงคาง และอยู่หน้าคาง', () => {
        const wrist = hit.joints[`wrist${hitter}`]
        expect(elbowBend(hit, hitter)).toBeLessThanOrEqual(15)
        expect(wrist.y).toBeGreaterThanOrEqual(hit.joints[`shoulder${hitter}`].y - 0.01)
        expect(wrist.y).toBeLessThanOrEqual(chinOf(hit).y + 0.01)
        expect(wrist.z - chinOf(hit).z).toBeGreaterThan(0.25)
        expect(Math.abs(wrist.x - chinOf(hit).x)).toBeLessThan(0.12)
        expect(degrees(palm(hit, hitter), DOWN)).toBeLessThan(40)
      })

      it('แย็บออกและกลับทางเดียวกัน เป็นเส้นเกือบตรง', () => {
        const [from, to] = [start, hit].map((p) => p.joints[`wrist${hitter}`])
        const line = to.clone().sub(from).normalize()
        for (const pose of poses) {
          expect(pose.joints[`wrist${hitter}`].clone().sub(from).projectOnPlane(line).length()).toBeLessThan(0.03)
        }
      })

      it('แย็บบิดสะโพกเพียงเล็กน้อย และไหล่หน้ายกขึ้นบังคาง', () => {
        expect(degrees(hipsFacing(start), hipsFacing(hit))).toBeLessThan(20)
        expect(hit.joints[`shoulder${lead}`].y).toBeGreaterThan(hit.joints[`shoulder${rear}`].y + 0.02)
        expect(chinOf(hit).y - hit.joints[`shoulder${lead}`].y).toBeLessThan(chinOf(start).y - start.joints[`shoulder${lead}`].y)
      })
    }

    if (number === 3 || number === 4) {
      /** ทิศที่หมัดฮุกเดิน: จากข้างของมือที่ต่อยเข้าหากลางตัว */
      const inward = hitter === 'L' ? -1 : 1

      it('ฮุกงอศอกราว 90° ปลายแขนเกือบขนานพื้น ศอกสูงตามหมัด และคว่ำฝ่ามือ', () => {
        expect(elbowBend(hit, hitter)).toBeGreaterThanOrEqual(70)
        expect(elbowBend(hit, hitter)).toBeLessThanOrEqual(110)
        expect(Math.abs(rise(hit, hitter))).toBeLessThan(20)
        expect(degrees(palm(hit, hitter), DOWN)).toBeLessThan(35)
        expect(hit.joints[`elbow${hitter}`].y).toBeGreaterThan(hit.joints[`shoulder${hitter}`].y - 0.05)
        const fist = fistOf(hit, hitter)
        expect(Math.abs(fist.y - chinOf(hit).y)).toBeLessThan(0.08)
      })

      it('หมัดฮุกอ้อมจากข้างเป็นแนวโค้งและหยุดราวกลางตัว ไม่เหวี่ยงเลย', () => {
        const swing = poses.filter((_, i) => TIMES[i] <= held.at(-1)!)
        const beside = swing.map((p) => (fistOf(p, hitter).x - chinOf(p).x) * inward)
        const end = (fistOf(hit, hitter).x - chinOf(hit).x) * inward
        expect(Math.min(...beside)).toBeLessThan(end - 0.15)
        expect(Math.max(...poses.map((p) => (fistOf(p, hitter).x - chinOf(p).x) * inward))).toBeLessThan(0.12)
        expect(Math.abs(end)).toBeLessThan(0.12)
        const heading = forearm(hit, hitter).setY(0)
        expect(degrees(heading, new Vector3(inward, 0, 0))).toBeLessThan(40)
        const [a, b] = [start, hit].map((p) => fistOf(p, hitter))
        const line = b.clone().sub(a).normalize()
        const bow = Math.max(...swing.map((p) => fistOf(p, hitter).sub(a).projectOnPlane(line).length()))
        expect(bow).toBeGreaterThan(0.06)
      })

      it('แรงของฮุกมาจากสะโพกและเท้าข้างเดียวกับหมัดหมุนบนปลายเท้า', () => {
        expect(degrees(hipsFacing(start), hipsFacing(hit))).toBeGreaterThanOrEqual(30)
        const heading = (p: SolvedPose) => new Vector3(0, 0, 1).applyQuaternion(p.rotations[`toes${hitter}`]).setY(0)
        expect(degrees(heading(start), heading(hit))).toBeGreaterThanOrEqual(25)
        expect(hit.joints[`ankle${hitter}`].y).toBeGreaterThan(start.joints[`ankle${hitter}`].y + 0.02)
      })
    }

    if (number === 5 || number === 6) {
      const swing = poses.filter((_, i) => TIMES[i] <= held.at(-1)!)
      const heights = swing.map((p) => p.joints[`wrist${hitter}`].y)
      const lowest = heights.indexOf(Math.min(...heights))

      it('อัปเปอร์คัตพุ่งขึ้นถึงระดับคาง โดยไม่ดึงหมัดลงต่ำกว่าอก', () => {
        expect(hit.joints[`wrist${hitter}`].y - heights[lowest]).toBeGreaterThan(0.12)
        for (let i = lowest + 1; i < heights.length; i++) expect(heights[i]).toBeGreaterThanOrEqual(heights[i - 1] - 0.001)
        for (const pose of swing) expect(pose.joints[`wrist${hitter}`].y).toBeGreaterThan(pose.joints.chest.y)
        const fist = fistOf(hit, hitter)
        expect(Math.abs(fist.y - chinOf(hit).y)).toBeLessThan(0.08)
        expect(fist.z - chinOf(hit).z).toBeGreaterThan(0.12)
        expect(Math.abs(fist.x - chinOf(hit).x)).toBeLessThan(0.12)
      })

      it('อัปเปอร์คัตงอศอก ปลายแขนชี้ขึ้น และหันฝ่ามือเข้าหาตัว', () => {
        expect(elbowBend(hit, hitter)).toBeGreaterThanOrEqual(70)
        expect(elbowBend(hit, hitter)).toBeLessThanOrEqual(125)
        expect(rise(hit, hitter)).toBeGreaterThan(40)
        const inwards = new Vector3().subVectors(hit.joints[`shoulder${hitter}`], hit.joints[`wrist${hitter}`]).setY(0)
        expect(degrees(palm(hit, hitter).setY(0), inwards)).toBeLessThan(25)
      })

      it('อัปเปอร์คัตย่อเข่าก่อน แล้วดันขึ้นด้วยขาและสะโพก', () => {
        const hips = swing.map((p) => p.joints.pelvis.y)
        const dip = hips.indexOf(Math.min(...hips))
        expect(start.joints.pelvis.y - hips[dip]).toBeGreaterThan(0.025)
        expect(hit.joints.pelvis.y - hips[dip]).toBeGreaterThan(0.035)
        expect(degrees(hipsFacing(swing[dip]), hipsFacing(hit))).toBeGreaterThanOrEqual(25)
      })
    }

    it('หันแขนและมืออย่างต่อเนื่อง ไม่สะบัด', () => {
      const turns = Array.from({ length: 121 }, (_, i) => {
        const { rotations } = samplePose(exercise.keyframes, i / 120)
        return SIDES.map((s) => rotations[`forearm${s}`].clone().invert().multiply(rotations[`hand${s}`]))
      })
      turns.forEach((now, i) => now.forEach((q, s) => {
        expect(MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(q.w)))), `บิด ${i}`).toBeLessThan(91)
        if (i > 0) expect(MathUtils.radToDeg(q.angleTo(turns[i - 1][s])), `สะบัด ${i}`).toBeLessThan(20)
      }))
      for (const pose of poses) expect(pose.grip).toEqual({ L: 1, R: 1 })
    })
  })

  describe('ท่ายืนและตั้งการ์ด', () => {
    const exercise = inStance(getExercise('boxing-stance')!, stance)
    const poses = TIMES.map((t) => samplePose(exercise.keyframes, t))
    const start = posed(guard, stance)

    it('เริ่มและจบที่การ์ด ไม่มีเลขหมัด และมือทั้งสองป้องคางตลอดรอบ', () => {
      for (const joint of JOINTS) {
        expect(poses[0].joints[joint].distanceTo(start.joints[joint]), joint).toBeLessThan(0.001)
        expect(poses[STEPS].joints[joint].distanceTo(start.joints[joint]), joint).toBeLessThan(0.001)
      }
      expect(exercise.phases.filter((p) => p.punch)).toEqual([])
      for (const pose of poses) for (const s of SIDES) expect(guarding(pose, s)).toBeLessThanOrEqual(0.2)
    })

    it('เท้าหน้าหลังกว้างราวช่วงไหล่ ส้นหลังยก เข่างอเล็กน้อย และศอกชี้ลงแนบตัวตลอดรอบ', () => {
      for (const { joints } of poses) {
        const across = Math.abs(joints.ballL.x - joints.ballR.x)
        expect(across).toBeGreaterThan(BODY.shoulderHalf * 1.4)
        expect(across).toBeLessThan(BODY.shoulderHalf * 2.4)
        expect(joints[`ball${lead}`].z).toBeGreaterThan(joints[`ball${rear}`].z + 0.25)
        expect(joints[`ankle${rear}`].y).toBeGreaterThan(BODY.ankleHeight + 0.02)
        for (const s of SIDES) {
          const bend = degrees(joints[`knee${s}`].clone().sub(joints[`hip${s}`]), joints[`ankle${s}`].clone().sub(joints[`knee${s}`]))
          expect(bend).toBeGreaterThan(15)
          expect(bend).toBeLessThan(65)
          const upper = joints[`elbow${s}`].clone().sub(joints[`shoulder${s}`])
          expect(joints[`elbow${s}`].y).toBeLessThan(joints[`wrist${s}`].y - 0.15)
          expect(Math.abs(upper.x)).toBeLessThan(0.13)
        }
      }
    })

    it('ขยับเบา ๆ ให้เห็นว่ามีชีวิต แต่ไม่โยกแรงหรือส่ายศีรษะ', () => {
      const travel = (get: (p: SolvedPose) => number) => {
        const values = poses.map(get)
        return Math.max(...values) - Math.min(...values)
      }
      const [bob, sway] = [travel((p) => p.joints.pelvis.y), travel((p) => p.joints.pelvis.z)]
      expect(bob).toBeGreaterThan(0.012)
      expect(bob).toBeLessThan(0.05)
      expect(sway).toBeGreaterThan(0.015)
      expect(sway).toBeLessThan(0.07)
      expect(travel((p) => p.joints.head.x)).toBeLessThan(0.05)
    })
  })
})
