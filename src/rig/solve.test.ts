import { Quaternion, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { BALL_Y, BODY, JOINTS, SEGMENTS, SIDES, STANDING_HIP } from './skeleton'
import { mirrorKeyframes, pinJoint, samplePose, solvePose, symmetric } from './solve'
import type { ArmPose, Hand, Joint, Keyframe, Pose, Segment, SolvedPose, Vec3 } from './types'

const hanging: ArmPose = { kind: 'angles', out: 5, fwd: 0, elbow: 5 }
const stand = (over: Partial<Pose> = {}, arm: ArmPose = hanging): Pose => ({
  ...symmetric({
    pelvis: { pos: [0, STANDING_HIP - 0.005, 0], pitch: 0 },
    abdomen: 0, chest: 0, neck: 0,
    arm,
    leg: { ball: [0.1, BALL_Y, 0.13], pitch: 0, knee: [0, 0, 1] },
  }),
  ...over,
})
const pelvisAt = (y: number, t: number): Keyframe => ({
  t, pose: stand({ pelvis: { pos: [0, y, 0], pitch: 0 } }),
})
const pelvisY = (frames: Keyframe[]) => (t: number) => samplePose(frames, t).joints.pelvis.y

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
const facing = (solved: SolvedPose, segment: Segment, axis: Vector3) =>
  axis.clone().applyQuaternion(solved.rotations[segment])
const palm = (solved: SolvedPose, side: 'L' | 'R') =>
  facing(solved, `hand${side}`, new Vector3(side === 'L' ? -1 : 1, 0, 0))
const degreesBetween = (a: Vector3, b: Vector3) => (a.angleTo(b) * 180) / Math.PI

/** ท่ามวยไม่สมมาตรที่ใช้ทุกพารามิเตอร์ */
const boxing: Pose = {
  pelvis: { pos: [0.03, 0.86, -0.02], pitch: 6, yaw: -40 },
  abdomen: 5, chest: 4, neck: -6, twist: -15, lean: 12,
  armL: { kind: 'chest', wrist: [0.12, 0.3, 0.3], pole: [0.4, -1, 0], hand: 'fist' },
  armR: { kind: 'world', wrist: [-0.1, 1.4, 0.15], pole: [-0.5, -1, 0], hand: 'gripOver' },
  legL: { ball: [0.12, BALL_Y, 0.3], pitch: 0, yaw: -20, knee: [-0.3, 0, 1] },
  legR: { ball: [-0.15, BALL_Y, -0.15], pitch: 25, yaw: -50, knee: [-0.8, 0, 1] },
}

describe('solvePose', () => {
  it('ท่ายืนตรงมีศีรษะสูงสุดและเท้าอยู่ที่พื้น', () => {
    const { joints, overreach } = solvePose(stand())
    for (const j of JOINTS) expect(joints[j].y).toBeLessThanOrEqual(joints.head.y)
    expect(joints.ankleL.y).toBeCloseTo(BODY.ankleHeight, 3)
    expect(joints.ballR.y).toBeCloseTo(BALL_Y, 3)
    expect(overreach).toBe(0)
    expect(joints.hipL.x).toBeGreaterThan(0)
    expect(joints.kneeL.z).toBeGreaterThanOrEqual(0)
  })

  it('ทุกท่อนไม่มีการหมุนเมื่อยืนตรงแขนห้อย', () => {
    const { rotations } = solvePose({
      ...symmetric({
        pelvis: { pos: [0, STANDING_HIP, 0], pitch: 0 },
        abdomen: 0, chest: 0, neck: 0,
        arm: { kind: 'angles', out: 0, fwd: 0, elbow: 0 },
        leg: { ball: [BODY.hipHalf, BALL_Y, BODY.ballForward], pitch: 0, knee: [0, 0, 1] },
      }),
    })
    for (const s of SEGMENTS) expect(rotations[s].angleTo(new Quaternion()), s).toBeLessThan(1e-6)
  })

  it('ความยาวกระดูกคงเดิมในท่าที่ใช้ทุกพารามิเตอร์', () => {
    const { joints } = solvePose(boxing)
    const length = (a: Joint, b: Joint) => joints[a].distanceTo(joints[b])
    expect(length('pelvis', 'abdomen')).toBeCloseTo(BODY.pelvisToAbdomen, 6)
    expect(length('abdomen', 'chest')).toBeCloseTo(BODY.abdomen, 6)
    expect(length('chest', 'neck')).toBeCloseTo(BODY.chest, 6)
    expect(length('neck', 'head')).toBeCloseTo(BODY.neck, 6)
    expect(length('shoulderL', 'shoulderR')).toBeCloseTo(2 * BODY.shoulderHalf, 6)
    for (const s of SIDES) {
      expect(length(`shoulder${s}`, `elbow${s}`)).toBeCloseTo(BODY.upperArm, 6)
      expect(length(`elbow${s}`, `wrist${s}`)).toBeCloseTo(BODY.forearm, 6)
      expect(length(`hip${s}`, `knee${s}`)).toBeCloseTo(BODY.thigh, 6)
      expect(length(`knee${s}`, `ankle${s}`)).toBeCloseTo(BODY.shin, 6)
    }
  })

  it('rotation ของแขนขาชี้ตามแนวกระดูกจริง', () => {
    const solved = solvePose(boxing)
    const bones: [Segment, Joint, Joint][] = SIDES.flatMap((s): [Segment, Joint, Joint][] => [
      [`upperArm${s}`, `shoulder${s}`, `elbow${s}`], [`forearm${s}`, `elbow${s}`, `wrist${s}`],
      [`thigh${s}`, `hip${s}`, `knee${s}`], [`shin${s}`, `knee${s}`, `ankle${s}`],
    ])
    for (const [segment, from, to] of bones) {
      const bone = solved.joints[to].clone().sub(solved.joints[from]).normalize()
      expect(facing(solved, segment, Y).dot(bone), segment).toBeCloseTo(-1, 6)
    }
  })

  it('pelvis.pitch = 90 ทำให้ศีรษะชี้ +Z และหน้าคว่ำ', () => {
    const solved = solvePose(stand({ pelvis: { pos: [0, 0.5, 0], pitch: 90 } }))
    expect(solved.joints.head.z - solved.joints.pelvis.z).toBeGreaterThan(0.5)
    expect(facing(solved, 'head', Z).y).toBeCloseTo(-1, 5)
  })

  it('บอกระยะที่ขาไปไม่ถึงพื้น โดยกระดูกไม่ยืด', () => {
    const { joints, overreach } = solvePose(stand({ pelvis: { pos: [0, STANDING_HIP + 0.1, 0], pitch: 0 } }))
    expect(overreach).toBeCloseTo(0.1, 3)
    expect(joints.hipL.distanceTo(joints.ankleL)).toBeCloseTo(BODY.thigh + BODY.shin, 6)
    expect(joints.ankleL.distanceTo(joints.ballL)).toBeCloseTo(Math.hypot(BODY.ballForward, BODY.ballDown), 6)
  })

  it('บอกระยะที่มือไปไม่ถึงเป้าหมายแม้เป็นแขนข้างเดียว', () => {
    const reach = BODY.upperArm + BODY.forearm
    const armR: ArmPose = { kind: 'chest', wrist: [-BODY.shoulderHalf, BODY.shoulderUp, reach + 0.05], pole: [0, -1, 0] }
    expect(solvePose(stand({ armR })).overreach).toBeCloseTo(0.05, 6)
  })

  it('เข่าชี้ตามทิศที่กำหนดในท่าย่อลึก และแนวเข่าไม่พลิกระหว่างทาง', () => {
    const squat = stand({ pelvis: { pos: [0, 0.42, -0.2], pitch: 35 } })
    const frames: Keyframe[] = [{ t: 0, pose: stand() }, { t: 0.5, pose: squat }, { t: 1, pose: stand() }]
    for (let i = 0; i <= 60; i++) {
      const solved = samplePose(frames, i / 60)
      expect(facing(solved, 'thighL', X).x).toBeGreaterThan(0.95)
      expect(facing(solved, 'shinL', X).x).toBeGreaterThan(0.95)
    }
    const { joints } = solvePose(squat)
    expect(joints.kneeL.z).toBeGreaterThan(joints.hipL.z + 0.3)
    expect(joints.kneeL.z).toBeGreaterThan(joints.ankleL.z + 0.1)
  })
})

describe('การบิดและเอียง', () => {
  it('yaw และ twist บวกหันลำตัวไปทาง +X แต่ศีรษะมองตรง', () => {
    const yawed = solvePose(stand({ pelvis: { pos: [0, 0.9, 0], pitch: 0, yaw: 30 } }))
    expect(degreesBetween(facing(yawed, 'pelvis', Z), Z)).toBeCloseTo(30, 4)
    expect(facing(yawed, 'chest', Z).x).toBeCloseTo(0.5, 6)

    const both = solvePose(stand({ pelvis: { pos: [0, 0.9, 0], pitch: 0, yaw: 30 }, twist: 40 }))
    const heading = (s: Segment) => {
      const f = facing(both, s, Z)
      return (Math.atan2(f.x, f.z) * 180) / Math.PI
    }
    expect(heading('pelvis')).toBeCloseTo(30, 4)
    expect(heading('abdomen')).toBeCloseTo(50, 4)
    expect(heading('chest')).toBeCloseTo(70, 4)
    expect(degreesBetween(facing(both, 'head', Z), Z)).toBeLessThan(1)
  })

  it('ศีรษะยังมองตรงเมื่อบิดและเอียงพร้อมกัน', () => {
    const solved = solvePose(stand({ pelvis: { pos: [0, 0.9, 0], pitch: 0, yaw: -40 }, twist: 25, lean: 20 }))
    expect(degreesBetween(facing(solved, 'head', Z), Z)).toBeLessThan(1)
  })

  it('lean บวกเอียงลำตัวไปทาง +X โดยแบ่งครึ่งให้ท้องกับอก', () => {
    const solved = solvePose(stand({ lean: 20 }))
    expect(degreesBetween(facing(solved, 'abdomen', Y), Y)).toBeCloseTo(10, 4)
    expect(degreesBetween(facing(solved, 'chest', Y), Y)).toBeCloseTo(20, 4)
    expect(solved.joints.neck.x).toBeGreaterThan(0.1)
    expect(solved.joints.pelvis.x).toBe(0)
  })
})

describe('เท้า', () => {
  const withFoot = (pitch: number, yaw: number) => {
    const pose = stand()
    return solvePose({ ...pose, legL: { ...pose.legL, pitch, yaw } })
  }

  it('หมุน yaw แล้วจมูกเท้าอยู่ที่เดิมและส้นเหวี่ยงไปอีกทาง', () => {
    const before = withFoot(0, 0)
    const after = withFoot(0, 30)
    expect(after.joints.ballL.distanceTo(before.joints.ballL)).toBeLessThan(1e-6)
    expect(facing(after, 'footL', Z).x).toBeCloseTo(0.5, 6)
    expect(after.joints.ankleL.x).toBeLessThan(before.joints.ankleL.x - 0.05)
  })

  it('ยกส้นแล้วนิ้วเท้ายังราบ ส่วนยกปลายเท้าแล้วนิ้วเท้ายกตาม', () => {
    const raised = withFoot(40, 20)
    expect(raised.joints.ankleL.y).toBeGreaterThan(BODY.ankleHeight + 0.05)
    expect(raised.joints.ballL.y).toBeCloseTo(BALL_Y, 6)
    expect(facing(raised, 'toesL', Y).y).toBeCloseTo(1, 6)
    expect(facing(raised, 'toesL', Z).x).toBeGreaterThan(0.3)

    const toesUp = withFoot(-20, 0)
    expect(facing(toesUp, 'toesL', Z).y).toBeGreaterThan(0.3)
    expect(facing(toesUp, 'toesL', Z).distanceTo(facing(toesUp, 'footL', Z))).toBeLessThan(1e-6)
  })
})

describe('แขนและมือ', () => {
  it('kind angles กางแขน ยกแขน และงอศอกถูกทิศ', () => {
    const arm = (out: number, fwd: number, elbow: number) => {
      const { joints } = solvePose(stand({}, { kind: 'angles', out, fwd, elbow }))
      const dir = (a: Joint, b: Joint) => joints[b].clone().sub(joints[a]).normalize()
      return { upper: dir('shoulderL', 'elbowL'), fore: dir('elbowL', 'wristL') }
    }
    expect(arm(90, 0, 0).upper.x).toBeCloseTo(1, 6)
    expect(arm(0, 90, 0).upper.z).toBeCloseTo(1, 6)
    expect(arm(0, 0, 90).fore.z).toBeCloseTo(1, 6)
    expect(arm(90, 90, 90).upper.x).toBeCloseTo(1, 6)
    expect(arm(90, 90, 90).fore.y).toBeCloseTo(1, 6)
  })

  it('kind chest ใช้พิกัดของอกที่บิดแล้วทั้งข้อมือและ pole', () => {
    const wrist: Vec3 = [0.2, 0.2, 0.3]
    const { joints, rotations } = solvePose({
      ...stand({ twist: 40, lean: 10 }, { kind: 'chest', wrist, pole: [0, -1, 0] }),
    })
    const local = joints.wristL.clone().sub(joints.chest).applyQuaternion(rotations.chest.clone().invert())
    expect(local.distanceTo(new Vector3(...wrist))).toBeLessThan(1e-6)
    const elbow = joints.elbowL.clone().sub(joints.shoulderL).applyQuaternion(rotations.chest.clone().invert())
    expect(elbow.y).toBeLessThan(-0.1)
  })

  it.each([
    ['gripOver', -1],
    ['gripUnder', 1],
  ] as const)('%s หันฝ่ามือถูกด้านเมื่อแขนห้อย', (hand, palmZ) => {
    const solved = solvePose(stand({}, { kind: 'angles', out: 0, fwd: 0, elbow: 0, hand }))
    for (const s of SIDES) expect(palm(solved, s).z).toBeCloseTo(palmZ, 5)
  })

  it.each([
    ['gripOver', -1],
    ['gripUnder', 1],
  ] as const)('%s หันฝ่ามือถูกด้านเมื่อชกสุดแขนพร้อมบิดตัว', (hand, palmY) => {
    const punch: ArmPose = { kind: 'world', wrist: [0.1, 1.38, 0.9], pole: [0, -1, 0], hand }
    const solved = solvePose(stand({ pelvis: { pos: [0, 0.9, 0], pitch: 0, yaw: 20 }, twist: 20 }, punch))
    for (const s of SIDES) expect(palm(solved, s).y * palmY).toBeGreaterThan(0.95)
  })

  it('แนวจับหมุนตามแนวไหล่ ไม่ใช่แกนโลก', () => {
    const solved = solvePose(stand({ twist: 60 }, { kind: 'angles', out: 0, fwd: 0, elbow: 0, hand: 'gripUnder' }))
    const chestFront = facing(solved, 'chest', Z)
    for (const s of SIDES) expect(palm(solved, s).distanceTo(chestFront)).toBeLessThan(1e-6)
  })

  it('flat คว่ำฝ่ามือลงพื้นและชี้นิ้วไป +Z', () => {
    const solved = solvePose(stand({}, { kind: 'world', wrist: [0.2, 0.9, 0.3], pole: [0, 0, -1], hand: 'flat' }))
    for (const s of SIDES) {
      expect(palm(solved, s).y).toBeCloseTo(-1, 5)
      expect(facing(solved, `hand${s}`, Y).z).toBeCloseTo(-1, 5)
    }
  })

  it.each([0, -55, 40])('fistIn งอศอกแล้วหันฝ่ามือเข้าหาต้นแขนเสมอ แม้สะโพกหัน %i องศา', (yaw) => {
    const arm: ArmPose = { kind: 'chest', wrist: [0.05, 0.25, 0.35], pole: [0, -1, 0], hand: 'fistIn' }
    const solved = solvePose(stand({ pelvis: { pos: [0, 0.9, 0], pitch: 0, yaw } }, arm))
    for (const s of SIDES) {
      const [forearm, hand] = [solved.rotations[`forearm${s}`], solved.rotations[`hand${s}`]]
      expect((forearm.angleTo(hand) * 180) / Math.PI).toBeCloseTo(90, 5)
      expect(facing(solved, `hand${s}`, Y).distanceTo(facing(solved, `forearm${s}`, Y))).toBeLessThan(1e-6)
      const upperArm = solved.joints[`shoulder${s}`].clone().sub(solved.joints[`elbow${s}`])
      expect(palm(solved, s).dot(upperArm.projectOnPlane(facing(solved, `forearm${s}`, Y)).normalize())).toBeCloseTo(1, 5)
    }
  })

  it.each(['fist', 'follow', undefined] as const)('มือแบบ %s เรียงตามปลายแขน', (hand) => {
    const { rotations } = solvePose(stand({}, { kind: 'angles', out: 30, fwd: 50, elbow: 100, hand }))
    expect(rotations.handL.angleTo(rotations.forearmL)).toBeLessThan(1e-6)
  })

  it.each(['gripOver', 'gripUnder'] as const)('%s เรียงตามปลายแขนเมื่อปลายแขนขนานแนวไหล่', (hand) => {
    const { rotations } = solvePose(stand({}, { kind: 'angles', out: 90, fwd: 0, elbow: 0, hand }))
    expect(rotations.handL.angleTo(rotations.forearmL)).toBeLessThan(1e-6)
  })
})

describe('samplePose', () => {
  it('ตรงกับท่าที่กำหนดพอดีเมื่อถึง keyframe', () => {
    const frames: Keyframe[] = [{ t: 0, pose: stand() }, { t: 0.4, pose: boxing }, { t: 1, pose: stand() }]
    const expected = solvePose(boxing)
    const actual = samplePose(frames, 0.4)
    for (const j of JOINTS) expect(actual.joints[j].distanceTo(expected.joints[j]), j).toBeLessThan(1e-6)
    for (const s of SEGMENTS) expect(actual.rotations[s].angleTo(expected.rotations[s]), s).toBeLessThan(1e-6)
  })

  it('เท้าที่วางพื้นอยู่นิ่งแม้สะโพกขยับ', () => {
    const frames = [pelvisAt(0.9, 0), pelvisAt(0.5, 0.5), pelvisAt(0.9, 1)]
    const start = samplePose(frames, 0).joints
    for (let i = 0; i <= 40; i++) {
      const { joints } = samplePose(frames, i / 40)
      expect(joints.ankleL.distanceTo(start.ankleL)).toBeLessThan(1e-6)
      expect(joints.ballR.distanceTo(start.ballR)).toBeLessThan(1e-6)
    }
  })

  it('ผสมแขนต่างชนิดกันได้อย่างต่อเนื่อง', () => {
    const world: ArmPose = { kind: 'world', wrist: [0.25, 1.1, 0.4], pole: [0, -1, 0], hand: 'flat' }
    const frames: Keyframe[] = [
      { t: 0, pose: stand() }, { t: 0.5, pose: stand({}, world) }, { t: 1, pose: stand() },
    ]
    const expected = solvePose(stand()).joints
    for (const j of ['elbowL', 'wristL', 'elbowR', 'wristR'] as const) {
      expect(samplePose(frames, 0).joints[j].distanceTo(expected[j]), j).toBeLessThan(1e-6)
    }
    expect(samplePose(frames, 0.5).joints.wristL.distanceTo(new Vector3(0.25, 1.1, 0.4))).toBeLessThan(1e-6)
    let prev = samplePose(frames, 0).joints
    for (let i = 1; i <= 200; i++) {
      const now = samplePose(frames, i / 200).joints
      expect(now.wristL.distanceTo(prev.wristL)).toBeLessThan(0.02)
      expect(now.elbowL.distanceTo(prev.elbowL)).toBeLessThan(0.02)
      prev = now
    }
  })

  it('แปลงแขนที่เหยียดตรงเป็นพิกัดโลกโดยศอกไม่เปลี่ยนด้าน', () => {
    const straight: ArmPose = { kind: 'angles', out: 20, fwd: 30, elbow: 0 }
    const world: ArmPose = { kind: 'world', wrist: [0.25, 1.1, 0.4], pole: [0, -1, 0] }
    const frames: Keyframe[] = [
      { t: 0, pose: stand({}, straight) }, { t: 0.5, pose: stand({}, world) }, { t: 1, pose: stand({}, straight) },
    ]
    const actual = samplePose(frames, 0).rotations
    const expected = solvePose(stand({}, straight)).rotations
    for (const s of ['upperArmL', 'forearmL', 'upperArmR', 'forearmR'] as const) {
      expect(actual[s].angleTo(expected[s]), s).toBeLessThan(1e-4)
    }
  })

  it('มือหมุนต่อเนื่องเมื่อเปลี่ยนแบบมือระหว่าง keyframe', () => {
    const arm = (hand: 'fist' | 'gripOver', z: number): ArmPose =>
      ({ kind: 'world', wrist: [0.12, 1.4, z], pole: [0.2, -1, 0], hand })
    const guard = stand({}, arm('fist', 0.25))
    const punch = stand({}, arm('gripOver', 0.5))
    const frames: Keyframe[] = [{ t: 0, pose: guard }, { t: 0.5, pose: punch }, { t: 1, pose: guard }]
    let prev = samplePose(frames, 0).rotations.handL
    for (let i = 1; i <= 200; i++) {
      const now = samplePose(frames, i / 200).rotations.handL
      expect(now.angleTo(prev)).toBeLessThan((6 * Math.PI) / 180)
      prev = now
    }
  })

  it('จำกัด t ให้อยู่ใน 0–1', () => {
    const frames = [pelvisAt(0.9, 0), pelvisAt(0.5, 0.4), pelvisAt(0.8, 1)]
    expect(pelvisY(frames)(-2)).toBeCloseTo(0.9, 9)
    expect(pelvisY(frames)(7)).toBeCloseTo(0.8, 9)
  })

  it('ใช้ keyframe เดียวได้', () => {
    for (const t of [0, 0.5, 1]) expect(pelvisY([pelvisAt(0.8, 0)])(t)).toBeCloseTo(0.8, 9)
  })

  it('ไม่หยุดเมื่อผ่าน keyframe กลางทาง ไม่เหวี่ยงเกิน และค้างนิ่งเมื่อค่าเท่ากัน', () => {
    const y = pelvisY([pelvisAt(0.5, 0), pelvisAt(0.6, 0.25), pelvisAt(0.7, 0.5), pelvisAt(0.7, 0.7), pelvisAt(0.5, 1)])
    expect((y(0.251) - y(0.249)) / 0.002).toBeGreaterThan(0.2)
    for (let i = 0; i <= 10; i++) expect(y(0.5 + i * 0.02)).toBeCloseTo(0.7, 9)
    for (let i = 0; i <= 100; i++) {
      expect(y(i / 100)).toBeLessThanOrEqual(0.7 + 1e-9)
      expect(y(i / 100)).toBeGreaterThanOrEqual(0.5 - 1e-9)
    }
  })

  it('ไม่ย้อนทิศระหว่าง keyframe แม้ความชันต่างกันมากและเวลาห่างไม่เท่ากัน', () => {
    const frames = [pelvisAt(0.5, 0), pelvisAt(0.51, 0.4), pelvisAt(0.8, 0.45), pelvisAt(0.81, 0.9), pelvisAt(0.5, 1)]
    const y = pelvisY(frames)
    for (let i = 0; i < 900; i++) expect(y((i + 1) / 1000)).toBeGreaterThanOrEqual(y(i / 1000) - 1e-12)
    for (let i = 900; i < 1000; i++) expect(y((i + 1) / 1000)).toBeLessThanOrEqual(y(i / 1000) + 1e-12)
  })

  it('ความเร็วต่อเนื่องที่จุดวนรอบ', () => {
    const y = pelvisY([pelvisAt(0.6, 0), pelvisAt(0.7, 0.25), pelvisAt(0.5, 0.5), pelvisAt(0.6, 1)])
    const start = (y(0.0001) - y(0)) / 0.0001
    const end = (y(1) - y(0.9999)) / 0.0001
    expect(start).toBeGreaterThan(0.1)
    expect(end).toBeCloseTo(start, 2)
  })
})

describe('การกำมือ', () => {
  const holding = (hand: Hand | undefined, other: Hand = 'follow') =>
    stand({ armL: { ...hanging, hand }, armR: { ...hanging, hand: other } })

  it.each<[Hand | undefined, number]>([
    ['fist', 1], ['fistIn', 1], ['gripOver', 1], ['gripUnder', 1], ['follow', 0], ['flat', 0], [undefined, 0],
  ])('แบบมือ %s ได้ค่ากำ %i เฉพาะข้างนั้น', (hand, expected) => {
    expect(solvePose(holding(hand)).grip).toEqual({ L: expected, R: 0 })
  })

  it('กำและแบมือลื่นตลอดรอบ และถึงค่าเต็มพอดีที่ keyframe', () => {
    const frames: Keyframe[] = [
      { t: 0, pose: holding('follow') }, { t: 0.3, pose: holding('fist') }, { t: 1, pose: holding('follow') },
    ]
    const grip = (t: number) => samplePose(frames, t).grip.L
    expect([grip(0), grip(0.3), grip(1)]).toEqual([0, 1, 0])
    expect(grip(0.15)).toBeCloseTo(0.5, 6)
    for (let i = 1; i <= 300; i++) {
      expect(Math.abs(grip(i / 300) - grip((i - 1) / 300))).toBeLessThan(0.02)
    }
  })

  it('ไม่คลายมือเมื่อเปลี่ยนระหว่างแบบที่กำอยู่แล้ว', () => {
    const frames: Keyframe[] = [
      { t: 0, pose: holding('fist') }, { t: 0.5, pose: holding('gripOver') }, { t: 1, pose: holding('fist') },
    ]
    for (let i = 0; i <= 20; i++) expect(samplePose(frames, i / 20).grip.L).toBe(1)
  })

  it('กลับซ้ายขวาแล้วค่ากำสลับข้าง', () => {
    const [frame] = mirrorKeyframes([{ t: 0, pose: holding('fist', 'follow') }])
    expect(solvePose(frame.pose).grip).toEqual({ L: 0, R: 1 })
  })
})

describe('symmetric และ mirrorKeyframes', () => {
  const frames: Keyframe[] = [
    { t: 0, pose: boxing },
    { t: 0.45, pose: stand({ twist: 30 }) },
    { t: 1, pose: boxing },
  ]
  const opposite = <T extends string>(name: T) =>
    name.replace(/[LR]$/, (s) => (s === 'L' ? 'R' : 'L')) as T

  it('symmetric กลับด้านแกน X ให้แขนขาขวา', () => {
    const pose = symmetric({
      pelvis: { pos: [0, 0.9, 0], pitch: 0 }, abdomen: 0, chest: 0, neck: 0,
      arm: { kind: 'world', wrist: [0.3, 1, 0.2], pole: [1, 0, 0] },
      leg: { ball: [0.1, 0.03, 0.13], pitch: 0, yaw: 15, knee: [0.2, 0, 1] },
    })
    expect(pose.armR).toMatchObject({ wrist: [-0.3, 1, 0.2], pole: [-1, 0, 0] })
    expect(pose.legR).toMatchObject({ ball: [-0.1, 0.03, 0.13], yaw: -15, knee: [-0.2, 0, 1] })
    expect(pose).not.toHaveProperty('arm')
    expect(pose).not.toHaveProperty('leg')
  })

  it('กลับด้านสองครั้งได้ท่าเดิม และไม่แก้ข้อมูลต้นฉบับ', () => {
    const before = structuredClone(frames)
    expect(mirrorKeyframes(mirrorKeyframes(frames))).toEqual(frames)
    expect(frames).toEqual(before)
  })

  it('กลับด้านครั้งเดียวได้ข้อต่อและการหมุนสลับซ้ายขวากันพอดีทุกช่วงเวลา', () => {
    const mirrored = mirrorKeyframes(frames)
    for (let i = 0; i <= 20; i++) {
      const a = samplePose(frames, i / 20)
      const b = samplePose(mirrored, i / 20)
      for (const j of JOINTS) {
        const p = a.joints[opposite(j)]
        expect(b.joints[j].distanceTo(new Vector3(-p.x, p.y, p.z)), j).toBeLessThan(1e-6)
      }
      for (const s of SEGMENTS) {
        const q = a.rotations[opposite(s)]
        expect(b.rotations[s].angleTo(new Quaternion(q.x, -q.y, -q.z, q.w)), s).toBeLessThan(1e-6)
      }
    }
  })
})

describe('ตรึงข้อต่อ', () => {
  it('เลื่อนทั้งลำตัวให้ข้อต่อที่เลือกอยู่ตรงจุดที่กำหนด โดยมุมทุกค่าและเท้าคงเดิม', () => {
    const pose = stand({ pelvis: { pos: [0.4, 0.6, 0.2], pitch: -100, yaw: 10 }, abdomen: 8, chest: 12, neck: 15 })
    const at: Vec3 = [0.19, 0.11, -0.4]
    const pinned = pinJoint(pose, 'shoulderL', at)
    expect(solvePose(pinned).joints.shoulderL.distanceTo(new Vector3(...at))).toBeLessThan(1e-6)
    expect(pinned).toEqual({ ...pose, pelvis: { ...pose.pelvis, pos: pinned.pelvis.pos } })
    expect(pose.pelvis.pos).toEqual([0.4, 0.6, 0.2])
  })
})
