import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { bendPlane, solveTwoBone } from './ik'
import { BODY, SIDES, sideSign } from './skeleton'
import type { ArmPose, Hand, Joint, Keyframe, LegPose, Pose, Segment, Side, SolvedPose, Vec3 } from './types'

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)

const vec = (v: Vec3) => new Vector3(...v)
const turn = (axis: Vector3, degrees: number) =>
  new Quaternion().setFromAxisAngle(axis, MathUtils.degToRad(degrees))
const chain = (...turns: Quaternion[]) =>
  turns.reduce((total, q) => total.multiply(q), new Quaternion())

// ---------- ลำตัว ----------

function solveTorso(pose: Pose) {
  const { pos, pitch, yaw = 0 } = pose.pelvis
  const { twist = 0, lean = 0 } = pose
  // ก้มและเอียงในกรอบของสะโพกก่อน แล้วจึงบิดรอบแกนยาวของลำตัว การบิดจึงไม่ทำให้แนวเอียงเปลี่ยน
  const bendAbdomen = chain(turn(Z, -lean / 2), turn(X, pose.abdomen))
  const bendChest = chain(turn(Z, -lean / 2), turn(X, pose.chest))

  const pelvis = chain(turn(Y, yaw), turn(X, pitch))
  const abdomen = chain(pelvis, bendAbdomen, turn(Y, twist / 2))
  const chest = chain(pelvis, bendAbdomen, bendChest, turn(Y, twist))
  // ศีรษะก้มและเอียงตามลำตัว แต่ไม่รับ yaw กับ twist จึงมองตรงไปข้างหน้าเสมอ
  const head = chain(turn(X, pitch), bendAbdomen, bendChest, turn(X, pose.neck))
  const neck = chest.clone().slerp(head, 0.5)

  const up = (from: Vector3, rotation: Quaternion, length: number) =>
    from.clone().add(new Vector3(0, length, 0).applyQuaternion(rotation))
  const pelvisAt = vec(pos)
  const abdomenAt = up(pelvisAt, pelvis, BODY.pelvisToAbdomen)
  const chestAt = up(abdomenAt, abdomen, BODY.abdomen)
  const neckAt = up(chestAt, chest, BODY.chest)
  const headAt = up(neckAt, neck, BODY.neck)

  return {
    joints: { pelvis: pelvisAt, abdomen: abdomenAt, chest: chestAt, neck: neckAt, head: headAt },
    rotations: { pelvis, abdomen, chest, neck, head },
  }
}

type Torso = ReturnType<typeof solveTorso>
type AngledArm = Extract<ArmPose, { kind: 'angles' }>
type ReachingArm = Exclude<ArmPose, AngledArm>

// ---------- แขนขา ----------

/** rotation ของท่อนที่ทอดจาก `from` ไป `to` โดยมีแกนพับ `hinge` เป็นแกน X */
function boneRotation(from: Vector3, to: Vector3, hinge: Vector3) {
  const y = from.clone().sub(to).normalize()
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(hinge, y, hinge.clone().cross(y)),
  )
}

function solveArm(arm: ArmPose, side: Side, torso: Torso) {
  const chest = torso.rotations.chest
  const inChest = (x: number, y: number, z: number) =>
    new Vector3(x, y, z).applyQuaternion(chest).add(torso.joints.chest)
  const shoulder = inChest(sideSign(side) * BODY.shoulderHalf, BODY.shoulderUp, 0)

  if (arm.kind === 'angles') {
    const upper = chain(chest, turn(X, -arm.fwd), turn(Z, sideSign(side) * arm.out))
    const fore = chain(upper, turn(X, -arm.elbow))
    const elbow = shoulder.clone().add(new Vector3(0, -BODY.upperArm, 0).applyQuaternion(upper))
    const wrist = elbow.clone().add(new Vector3(0, -BODY.forearm, 0).applyQuaternion(fore))
    return { shoulder, elbow, wrist, upper, fore, overreach: 0 }
  }

  const target = arm.kind === 'chest' ? inChest(...arm.wrist) : vec(arm.wrist)
  const pole = arm.kind === 'chest' ? vec(arm.pole).applyQuaternion(chest) : vec(arm.pole)
  const { mid: elbow, end: wrist, overreach } =
    solveTwoBone(shoulder, target, pole, BODY.upperArm, BODY.forearm)
  const { normal } = bendPlane(shoulder, target, pole)
  return {
    shoulder, elbow, wrist, overreach,
    upper: boneRotation(shoulder, elbow, normal),
    fore: boneRotation(elbow, wrist, normal),
  }
}

function solveLeg(leg: LegPose, side: Side, torso: Torso) {
  const heading = turn(Y, leg.yaw ?? 0)
  const foot = chain(heading, turn(X, leg.pitch))
  // ยกส้นแล้วนิ้วเท้ายังราบกับพื้น ส่วนยกปลายเท้าแล้วนิ้วเท้ายกตามเท้า
  const toes = chain(heading, turn(X, Math.min(leg.pitch, 0)))
  const ankleToBall = new Vector3(0, -BODY.ballDown, BODY.ballForward).applyQuaternion(foot)

  const hip = new Vector3(sideSign(side) * BODY.hipHalf, 0, 0)
    .applyQuaternion(torso.rotations.pelvis).add(torso.joints.pelvis)
  const target = vec(leg.ball).sub(ankleToBall)
  const { mid: knee, end: ankle, overreach } =
    solveTwoBone(hip, target, vec(leg.knee), BODY.thigh, BODY.shin)
  // เข่าพับกลับทิศกับศอก
  const hinge = bendPlane(hip, target, vec(leg.knee)).normal.negate()
  return {
    hip, knee, ankle, overreach, foot, toes,
    ball: ankle.clone().add(ankleToBall),
    thigh: boneRotation(hip, knee, hinge),
    shin: boneRotation(knee, ankle, hinge),
  }
}

// ---------- มือ ----------

function handRotation(hand: Hand, forearm: Quaternion, side: Side, chest: Quaternion) {
  // แกนของมือ: X คือหลังมือหรือฝ่ามือ, Y คือสวนทางนิ้ว, Z คือนิ้วโป้ง
  const pose = (y: Vector3, thumb: Vector3) =>
    new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(thumb), y, thumb))

  if (hand === 'flat') return pose(Z.clone().negate(), new Vector3(-sideSign(side), 0, 0))
  if (hand === 'fistIn') return chain(forearm, turn(Y, sideSign(side) * 90))
  if (hand === 'gripOver' || hand === 'gripUnder') {
    // จับบาร์ตามแนวไหล่: คว่ำมือแล้วนิ้วโป้งชี้เข้าหากัน หงายมือแล้วชี้ออก
    const y = Y.clone().applyQuaternion(forearm)
    const outward = hand === 'gripUnder' ? sideSign(side) : -sideSign(side)
    const thumb = new Vector3(outward, 0, 0).applyQuaternion(chest).projectOnPlane(y)
    if (thumb.lengthSq() > 1e-9) return pose(y, thumb.normalize())
  }
  return forearm.clone()
}

/** แบบมือระหว่าง keyframe: หมุนจาก `from` ไป `to` ตามสัดส่วน `mix` */
type HandBlend = { from: Hand; to: Hand; mix: number }
type Hands = Record<Side, HandBlend>

const closed = (hand: Hand) => (hand === 'follow' || hand === 'flat' ? 0 : 1)
const gripOf = ({ from, to, mix }: HandBlend) => MathUtils.lerp(closed(from), closed(to), mix)

// ---------- ทั้งตัว ----------

function solve(pose: Pose, hands: Hands): SolvedPose {
  const torso = solveTorso(pose)
  const joints: Partial<Record<Joint, Vector3>> = { ...torso.joints }
  const rotations: Partial<Record<Segment, Quaternion>> = { ...torso.rotations }
  let overreach = 0

  for (const s of SIDES) {
    const arm = solveArm(pose[`arm${s}`], s, torso)
    joints[`shoulder${s}`] = arm.shoulder
    joints[`elbow${s}`] = arm.elbow
    joints[`wrist${s}`] = arm.wrist
    rotations[`upperArm${s}`] = arm.upper
    rotations[`forearm${s}`] = arm.fore
    const { from, to, mix } = hands[s]
    const hand = (kind: Hand) => handRotation(kind, arm.fore, s, torso.rotations.chest)
    rotations[`hand${s}`] = from === to ? hand(from) : hand(from).slerp(hand(to), mix)

    const leg = solveLeg(pose[`leg${s}`], s, torso)
    joints[`hip${s}`] = leg.hip
    joints[`knee${s}`] = leg.knee
    joints[`ankle${s}`] = leg.ankle
    joints[`ball${s}`] = leg.ball
    rotations[`thigh${s}`] = leg.thigh
    rotations[`shin${s}`] = leg.shin
    rotations[`foot${s}`] = leg.foot
    rotations[`toes${s}`] = leg.toes

    overreach = Math.max(overreach, arm.overreach, leg.overreach)
  }
  return {
    joints: joints as SolvedPose['joints'],
    rotations: rotations as SolvedPose['rotations'],
    grip: { L: gripOf(hands.L), R: gripOf(hands.R) },
    overreach,
  }
}

/** ข้อต่อที่เลื่อนตามสะโพกเสมอ */
type TrunkJoint = 'pelvis' | 'abdomen' | 'chest' | 'neck' | 'head' | `${'shoulder' | 'hip'}${Side}`

const handOf = (arm: ArmPose): Hand => arm.hand ?? 'follow'

/** แปลงท่าเป็นตำแหน่งข้อต่อและการหมุนของทุกท่อน */
export function solvePose(pose: Pose): SolvedPose {
  const still = (arm: ArmPose): HandBlend => ({ from: handOf(arm), to: handOf(arm), mix: 0 })
  return solve(pose, { L: still(pose.armL), R: still(pose.armR) })
}

/**
 * เลื่อนสะโพกให้ข้อต่อของลำตัวหรือไหล่อยู่ที่ `at` โดยมุมทุกค่าคงเดิม
 * ใช้กับท่าที่จุดหมุนไม่ใช่สะโพก เช่น ไหล่ที่กดพื้นอยู่ขณะยกสะโพก
 */
export function pinJoint(pose: Pose, joint: TrunkJoint, at: Vec3): Pose {
  const shift = vec(at).sub(solvePose(pose).joints[joint])
  return { ...pose, pelvis: { ...pose.pelvis, pos: vec(pose.pelvis.pos).add(shift).toArray() } }
}

// ---------- ผสมระหว่าง keyframe ----------

type NumberTrack = (value: (frameIndex: number) => number) => number

/**
 * Monotone cubic (Fritsch–Carlson) แบบวนรอบ ระหว่าง keyframe ที่ `i` กับ `i + 1`
 * ผ่าน keyframe กลางทางโดยไม่หยุด ไม่เหวี่ยงเกินค่า และความเร็วที่ปลายรอบตรงกับต้นรอบ
 */
function monotoneCubic(times: number[], i: number, u: number): NumberTrack {
  const segments = times.length - 1
  const span = (s: number) => times[s + 1] - times[s]

  return (value) => {
    const slope = (s: number) => (value(s + 1) - value(s)) / span(s)
    const tangent = (k: number) => {
      const before = (k - 1 + segments) % segments
      const after = k % segments
      const a = slope(before)
      const b = slope(after)
      if (a * b <= 0) return 0
      const mean = (a * span(after) + b * span(before)) / (span(before) + span(after))
      return Math.sign(mean) * Math.min(Math.abs(mean), 3 * Math.abs(a), 3 * Math.abs(b))
    }
    const from = value(i)
    const change = value(i + 1) - from
    const u2 = u * u
    const u3 = u2 * u
    return from
      + change * (3 * u2 - 2 * u3)
      + span(i) * (tangent(i) * (u3 - 2 * u2 + u) + tangent(i + 1) * (u3 - u2))
  }
}

/** เขียนแขนเป็นข้อมือและทิศศอกในพิกัดโลก โดยได้ท่าเดิม */
function toWorldArm(pose: Pose, side: Side): ReachingArm {
  const arm = pose[`arm${side}`]
  if (arm.kind === 'world') return arm
  const torso = solveTorso(pose)
  if (arm.kind === 'chest') {
    const { chest } = torso.rotations
    return {
      ...arm, kind: 'world',
      wrist: vec(arm.wrist).applyQuaternion(chest).add(torso.joints.chest).toArray(),
      pole: vec(arm.pole).applyQuaternion(chest).toArray(),
    }
  }
  const { shoulder, wrist, upper } = solveArm(arm, side, torso)
  // หาทิศศอกจากแกนพับ จึงใช้ได้แม้แขนเหยียดตรง
  const pole = X.clone().applyQuaternion(upper).cross(wrist.clone().sub(shoulder)).normalize()
  return { kind: 'world', wrist: wrist.toArray(), pole: pole.toArray(), hand: arm.hand }
}

/** ท่า ณ เวลา `t` (0–1) `keyframes` ต้องเรียงตามเวลา */
export function samplePose(keyframes: Keyframe[], t: number): SolvedPose {
  const last = keyframes.length - 1
  if (last === 0) return solvePose(keyframes[0].pose)

  const times = keyframes.map((k) => k.t)
  const poses = keyframes.map((k) => k.pose)
  const time = Math.min(Math.max(t, times[0]), times[last])
  const i = Math.max(0, times.findLastIndex((start, k) => k < last && start <= time))
  const u = (time - times[i]) / (times[i + 1] - times[i])

  const track = monotoneCubic(times, i, u)
  const number = (get: (pose: Pose) => number) => track((k) => get(poses[k]))
  const vector = (value: (frameIndex: number) => Vec3): Vec3 =>
    [track((k) => value(k)[0]), track((k) => value(k)[1]), track((k) => value(k)[2])]

  const blendArm = (side: Side): ArmPose => {
    const arms = poses.map((p) => p[`arm${side}`])
    if (arms.every((a): a is AngledArm => a.kind === 'angles')) {
      return {
        kind: 'angles',
        out: track((k) => arms[k].out),
        fwd: track((k) => arms[k].fwd),
        elbow: track((k) => arms[k].elbow),
      }
    }
    const allInChest = arms.every((a): a is ReachingArm => a.kind === 'chest')
    const targets = allInChest ? arms : poses.map((p) => toWorldArm(p, side))
    return {
      kind: allInChest ? 'chest' : 'world',
      wrist: vector((k) => targets[k].wrist),
      pole: vector((k) => targets[k].pole),
    }
  }
  const blendLeg = (side: Side): LegPose => {
    const legs = poses.map((p) => p[`leg${side}`])
    return {
      ball: vector((k) => legs[k].ball),
      pitch: track((k) => legs[k].pitch),
      yaw: track((k) => legs[k].yaw ?? 0),
      knee: vector((k) => legs[k].knee),
    }
  }
  const blendHand = (side: Side): HandBlend => ({
    from: handOf(poses[i][`arm${side}`]),
    to: handOf(poses[i + 1][`arm${side}`]),
    mix: MathUtils.smoothstep(u, 0, 1),
  })

  return solve({
    pelvis: {
      pos: vector((k) => poses[k].pelvis.pos),
      pitch: number((p) => p.pelvis.pitch),
      yaw: number((p) => p.pelvis.yaw ?? 0),
    },
    abdomen: number((p) => p.abdomen),
    chest: number((p) => p.chest),
    neck: number((p) => p.neck),
    twist: number((p) => p.twist ?? 0),
    lean: number((p) => p.lean ?? 0),
    armL: blendArm('L'),
    armR: blendArm('R'),
    legL: blendLeg('L'),
    legR: blendLeg('R'),
  }, { L: blendHand('L'), R: blendHand('R') })
}

// ---------- กลับซ้ายขวา ----------

// ใช้ 0 - x แทน -x เพื่อไม่ให้เกิด -0
const flip = (x: number) => 0 - x
const flipOptional = (x: number | undefined) => (x === undefined ? undefined : flip(x))
const flipX = ([x, y, z]: Vec3): Vec3 => [flip(x), y, z]

const mirrorArm = (arm: ArmPose): ArmPose =>
  arm.kind === 'angles' ? { ...arm } : { ...arm, wrist: flipX(arm.wrist), pole: flipX(arm.pole) }
const mirrorLeg = (leg: LegPose): LegPose =>
  ({ ...leg, ball: flipX(leg.ball), yaw: flipOptional(leg.yaw), knee: flipX(leg.knee) })

const mirrorPose = (pose: Pose): Pose => ({
  ...pose,
  pelvis: { ...pose.pelvis, pos: flipX(pose.pelvis.pos), yaw: flipOptional(pose.pelvis.yaw) },
  twist: flipOptional(pose.twist),
  lean: flipOptional(pose.lean),
  armL: mirrorArm(pose.armR),
  armR: mirrorArm(pose.armL),
  legL: mirrorLeg(pose.legR),
  legR: mirrorLeg(pose.legL),
})

/** กลับซ้ายขวาทั้งท่า ใช้สลับการ์ดถนัดขวากับถนัดซ้าย */
export const mirrorKeyframes = (frames: Keyframe[]): Keyframe[] =>
  frames.map(({ t, pose }) => ({ t, pose: mirrorPose(pose) }))

/** สร้างท่าจากแขนขาข้างซ้าย แล้วสะท้อนเป็นข้างขวา */
export function symmetric(
  half: { arm: ArmPose; leg: LegPose } & Omit<Pose, 'armL' | 'armR' | 'legL' | 'legR'>,
): Pose {
  const { arm, leg, ...torso } = half
  return { ...torso, armL: arm, armR: mirrorArm(arm), legL: leg, legR: mirrorLeg(leg) }
}
