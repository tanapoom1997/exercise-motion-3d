import { Matrix4, Quaternion, Vector3 } from 'three'
import { BONES } from '../../src/figure/parts.ts'
import type { Bone, Finger, FingerBone, RestPositions } from '../../src/figure/parts.ts'
import { BODY, STANDING_HIP } from '../../src/rig/skeleton.ts'
import type { Mesh } from './mesh.ts'
import { at, neighborsOf, smoothstep, vertexCount } from './mesh.ts'

/** กลุ่มกระดูกที่กล้ามเนื้อยึด `trunk` แบ่งเป็นท่อนลำตัวตามความสูงอีกที */
export type Anchor =
  | 'pelvis' | 'trunk' | 'scapula' | 'upperArm' | 'forearm' | 'hand' | 'fingers'
  | 'thigh' | 'patella' | 'shin' | 'foot' | 'toes'
export type Weights = Partial<Record<Bone, number>>

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
const DOWN = v(0, -1, 0)

/** จุดหมุนที่วัดจากกระดูกต้นฉบับ (หัวกระดูกต้นขา ปุ่มข้อเข่า กระดูกข้อเท้า หัวกระดูกต้นแขน ข้อศอก ข้อมือ) */
const SOURCE = {
  hip: v(0.082, 0.812, 0.078), knee: v(0.074, 0.388, 0.079), ankle: v(0.07, -0.003, 0.08),
  shoulder: v(0.163, 1.314, 0.079), elbow: v(0.209, 1.044, 0.07), wrist: v(0.247, 0.805, 0.121),
  knuckle: v(0.262, 0.721, 0.142), head: v(0, 1.479, 0.068),
}
const hipX = BODY.hipHalf
const armX = BODY.shoulderHalf
const abdomenY = STANDING_HIP + BODY.pelvisToAbdomen
const chestY = abdomenY + BODY.abdomen
const shoulderY = chestY + BODY.shoulderUp
/** จุดหมุนเดียวกันในโครงของเราเมื่อยืนตรงแขนห้อย */
const TARGET = {
  hip: v(hipX, STANDING_HIP, 0), knee: v(hipX, BODY.ankleHeight + BODY.shin, 0), ankle: v(hipX, BODY.ankleHeight, 0),
  shoulder: v(armX, shoulderY, 0), elbow: v(armX, shoulderY - BODY.upperArm, 0),
  wrist: v(armX, shoulderY - BODY.upperArm - BODY.forearm, 0),
  head: v(0, chestY + BODY.chest + BODY.neck, 0),
}

/** แปลงด้วย `m` โดยให้จุด `from` ไปอยู่ที่ `to` */
const about = (from: Vector3, to: Vector3, m: Matrix4) =>
  new Matrix4().makeTranslation(to).multiply(m).multiply(new Matrix4().makeTranslation(from.clone().negate()))

/** ตั้งท่อนจาก `a` ไป `b` ให้ห้อยตรง ยาว `length` และหนาขึ้น `girth` เท่า */
function hang(a: Vector3, b: Vector3, to: Vector3, length: number, girth: number) {
  const turn = new Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), DOWN)
  return about(a, to, new Matrix4().makeScale(girth, length / a.distanceTo(b), girth)
    .multiply(new Matrix4().makeRotationFromQuaternion(turn)))
}

const TORSO_SCALE = v(1.15, 0.93, 1.1)
const torsoMap = about(SOURCE.hip.clone().setX(0), TARGET.hip.clone().setX(0), new Matrix4().makeScale(...TORSO_SCALE.toArray()))
const headMap = about(SOURCE.head, TARGET.head, new Matrix4().makeScale(1.12, 1.12, 1.12))
// ปลายเท้าต้นฉบับเปิดออกราว 23° โครงของเราให้เท้าชี้ตรงไว้ก่อนแล้วค่อยหมุนตามท่า
const footMap = about(SOURCE.ankle, TARGET.ankle, new Matrix4().makeScale(1.15, 1.19, 1.2).multiply(new Matrix4().makeRotationY(-0.4)))
const palm = SOURCE.wrist.distanceTo(SOURCE.knuckle)

const MAPS: Partial<Record<Bone, Matrix4>> = {
  pelvis: torsoMap, abdomen: torsoMap, chest: torsoMap, scapula: torsoMap, head: headMap,
  upperArm: hang(SOURCE.shoulder, SOURCE.elbow, TARGET.shoulder, BODY.upperArm, 1.14),
  forearm: hang(SOURCE.elbow, SOURCE.wrist, TARGET.elbow, BODY.forearm, 1.14),
  hand: hang(SOURCE.wrist, SOURCE.knuckle, TARGET.wrist, palm * 1.1, 1.12),
  thigh: hang(SOURCE.hip, SOURCE.knee, TARGET.hip, BODY.thigh, 1.14),
  shin: hang(SOURCE.knee, SOURCE.ankle, TARGET.knee, BODY.shin, 1.14),
  foot: footMap, toes: footMap,
}

/** ต้นฉบับหงายมือ โครงของเราให้นิ้วโป้งชี้หน้า จึงบิดปลายแขน 90° ไล่จากศอกถึงข้อมือ */
function pronate(p: Vector3, amount: number) {
  const angle = (-Math.PI / 2) * amount
  const [x, z] = [p.x - armX, p.z]
  p.x = armX + x * Math.cos(angle) + z * Math.sin(angle)
  p.z = z * Math.cos(angle) - x * Math.sin(angle)
  return p
}

/** ปรับรูปร่างต้นฉบับ: หน้าท้องแบนลงและเอวคอดเล็กน้อย */
export function slim(p: Vector3) {
  const torso = 1 - smoothstep(0.15, 0.18, Math.abs(p.x))
  const waist = smoothstep(0.78, 0.92, p.y) * (1 - smoothstep(1.02, 1.16, p.y)) * torso
  p.x *= 1 - 0.03 * waist
  if (p.z > 0.08) p.z = 0.08 + (p.z - 0.08) * (1 - 0.2 * waist)
  return p
}

// ---------- นิ้วมือ ----------

type Phalanx = { bone: FingerBone; map: Matrix4; joint: Vector3 }
const SPLAY: Record<Finger, number> = { thumb: 0, index: 0.07, middle: 0.01, ring: -0.04, little: -0.1 }
const handMatrix = new Matrix4().makeTranslation(armX, 0, 0)
  .multiply(new Matrix4().makeRotationY(-Math.PI / 2))
  .multiply(new Matrix4().makeTranslation(-armX, 0, 0)).multiply(MAPS.hand!)

/** นิ้วต้นฉบับงอเล็กน้อย เหยียดให้ตรงตามแนวฝ่ามือเพื่อให้แบราบและกำได้ */
export function straightenFingers(bones: Record<Finger, Mesh[]>): Phalanx[] {
  return (Object.entries(bones) as [Finger, Mesh[]][]).flatMap(([finger, meshes]) => {
    const points = meshes.map((m) => Array.from({ length: vertexCount(m) }, (_, k) => at(m, k).applyMatrix4(handMatrix)))
    const centers = points.map((list) => list.reduce((s, p) => s.add(p), v(0, 0, 0)).divideScalar(list.length))
    const along = [centers[1].clone().sub(centers[0]), centers[2].clone().sub(centers[0]), centers[2].clone().sub(centers[1])].map((d) => d.normalize())
    const end = (k: number, sign: 1 | -1) => {
      const sorted = [...points[k]].sort((a, b) => sign * (a.dot(along[k]) - b.dot(along[k])))
      const few = sorted.slice(0, Math.max(3, Math.floor(sorted.length * 0.12)))
      return few.reduce((s, p) => s.add(p), v(0, 0, 0)).divideScalar(few.length)
    }
    const joints = [end(0, 1), end(1, 1), end(2, 1), end(2, -1)]
    let to = joints[0].clone()
    return [0, 1, 2].map((k) => {
      const direction = joints[k + 1].clone().sub(joints[k])
      const length = direction.length()
      const straight = finger === 'thumb' ? direction.clone().normalize() : v(-0.05 * k, -1, SPLAY[finger]).normalize()
      const turn = new Quaternion().setFromUnitVectors(direction.normalize(), straight)
      const joint = to.clone()
      to = to.clone().addScaledVector(straight, length)
      return {
        bone: `${finger}${(k + 1) as 1 | 2 | 3}` as FingerBone, joint,
        map: about(joints[k], joint, new Matrix4().makeRotationFromQuaternion(turn)).multiply(handMatrix),
      }
    })
  })
}

// ---------- น้ำหนัก ----------

/** แบ่งลำตัวตามความสูงในพิกัดต้นฉบับ */
export function trunk(y: number): Weights {
  const abdomen = smoothstep(0.87, 0.97, y)
  const chest = smoothstep(1.03, 1.15, y)
  const neck = smoothstep(1.35, 1.41, y)
  const head = smoothstep(1.45, 1.5, y)
  return { pelvis: 1 - abdomen, abdomen: abdomen - chest, chest: chest - neck, neck: neck - head, head }
}

/** จุดบนผิวกระดูกห่างกันราว 5 มม. */
export function sampleSurface(meshes: Mesh[]): Float32Array {
  const out: number[] = []
  const [a, b, c] = [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)]
  let carry = 0
  for (const { p, i } of meshes) {
    for (let t = 0; t < i.length; t += 3) {
      a.fromArray(p, i[t] * 3)
      b.fromArray(p, i[t + 1] * 3).sub(a)
      c.fromArray(p, i[t + 2] * 3).sub(a)
      carry += b.clone().cross(c).length() / 2 / 0.000025
      for (let s = 0; carry >= 1; carry--, s++) {
        let [u, w] = [(s * 0.7548 + t * 0.31) % 1, (s * 0.5698 + t * 0.17) % 1]
        if (u + w > 1) [u, w] = [1 - u, 1 - w]
        out.push(a.x + b.x * u + c.x * w, a.y + b.y * u + c.y * w, a.z + b.z * u + c.z * w)
      }
    }
  }
  return new Float32Array(out)
}

function distanceTo(samples: Float32Array, { x, y, z }: Vector3) {
  let best = Infinity
  for (let k = 0; k < samples.length; k += 3) {
    const [dx, dy, dz] = [samples[k] - x, samples[k + 1] - y, samples[k + 2] - z]
    best = Math.min(best, dx * dx + dy * dy + dz * dz)
  }
  return Math.sqrt(best)
}

export type Field = { bone: Bone | 'trunk'; samples: Float32Array }

/** ผิวใกล้กระดูกไหนก็ตามกระดูกนั้น แล้วเกลี่ยให้เนียนตามผิว ระยะวัดในพิกัดต้นฉบับ */
export function weigh(mesh: Mesh, fields: Field[]): Weights[] {
  const count = vertexCount(mesh)
  const share = fields.map(() => new Float32Array(count))
  for (let k = 0; k < count; k++) {
    const p = at(mesh, k)
    const raw = fields.map(({ samples }) => 1 / (distanceTo(samples, p) + 0.002) ** 3)
    const sum = raw.reduce((s, w) => s + w, 0)
    raw.forEach((w, f) => { share[f][k] = w / sum })
  }
  // จุดที่ซ้อนกันบนรอยต่อสีใช้น้ำหนักเดียวกัน ไม่อย่างนั้นผิวจะแยกเมื่อขยับ
  const ids = new Map<string, number>()
  const same = Array.from({ length: count }, (_, k) => {
    const key = [0, 1, 2].map((a) => Math.round(mesh.p[k * 3 + a] * 1e6)).join()
    if (!ids.has(key)) ids.set(key, k)
    return ids.get(key)!
  })
  const near = neighborsOf({ p: mesh.p, i: mesh.i.map((k) => same[k]) })
  for (let round = 0; round < 8; round++) {
    for (const layer of share) {
      const old = layer.slice()
      near.forEach((list, k) => {
        if (list.length > 0) layer[k] = old[k] / 2 + list.reduce((s, j) => s + old[j], 0) / list.length / 2
      })
    }
  }
  return Array.from({ length: count }, (_, k) => {
    const out: Weights = {}
    fields.forEach(({ bone }, f) => {
      const parts: Weights = bone === 'trunk' ? trunk(mesh.p[k * 3 + 1]) : { [bone]: 1 }
      for (const [name, w] of Object.entries(parts) as [Bone, number][]) out[name] = (out[name] ?? 0) + w * share[f][same[k]]
    })
    return out
  })
}

/** ย้ายจุดจากท่าของต้นฉบับมาเป็นท่ายืนตรงแขนห้อยของโครงเรา */
export function createWarp(fingers: Phalanx[]) {
  const maps = { ...MAPS, ...Object.fromEntries(fingers.map((f) => [f.bone, f.map])) } as Partial<Record<Bone, Matrix4>>
  const move = (p: Vector3, bone: Bone): Vector3 => {
    if (bone === 'kneeHalf') return move(p, 'thigh').lerp(move(p, 'shin'), 0.5)
    if (bone === 'neck') return move(p, 'chest').lerp(move(p, 'head'), smoothstep(1.38, 1.48, p.y))
    const q = p.clone().applyMatrix4(maps[bone]!)
    if (bone === 'forearm') pronate(q, Math.min(1, Math.max(0, (TARGET.elbow.y - q.y) / BODY.forearm)))
    if (bone === 'hand') pronate(q, 1)
    return q
  }
  return (p: Vector3, weights: Weights) => {
    const out = v(0, 0, 0)
    let sum = 0
    for (const [bone, w] of Object.entries(weights) as [Bone, number][]) {
      if (w < 1e-4) continue
      out.addScaledVector(move(p, bone), w)
      sum += w
    }
    return out.divideScalar(sum)
  }
}

const HALVES: [Bone, Bone, Bone][] = [
  ['scapula', 'upperArm', 'shoulderHalf'], ['chest', 'upperArm', 'shoulderHalf'], ['upperArm', 'forearm', 'elbowHalf'],
  ['pelvis', 'thigh', 'hipHalf'], ['thigh', 'shin', 'kneeHalf'], ['shin', 'foot', 'ankleHalf'],
]

/** ผิวที่อยู่ระหว่างสองท่อนไปขึ้นกับกระดูกครึ่งทาง และปลายแขนส่วนล่างบิดตามมือ คืนสี่กระดูกที่หนักที่สุด */
export function bind(weights: Weights, rest: Vector3): [number, number][] {
  const w = { ...weights }
  for (const [a, b, half] of HALVES) {
    const [wa, wb] = [w[a] ?? 0, w[b] ?? 0]
    if (wa < 1e-3 || wb < 1e-3) continue
    const t = wb / (wa + wb)
    // ใต้รักแร้ต้องยุบเข้าหาข้อเมื่อชูแขน จึงใช้กระดูกครึ่งทางเฉพาะด้านนอกของไหล่
    const use = half === 'shoulderHalf' ? smoothstep(armX - 0.015, armX + 0.015, rest.x) : 1
    const share = (wa + wb) * (1 - Math.abs(2 * t - 1)) * use
    w[a] = wa - share / 2
    w[b] = wb - share / 2
    w[half] = (w[half] ?? 0) + share
  }
  if (w.forearm) {
    const twist = smoothstep(0.2, 0.95, (TARGET.elbow.y - rest.y) / BODY.forearm)
    w.forearmTwist = w.forearm * twist
    w.forearm *= 1 - twist
  }
  const top = (Object.entries(w) as [Bone, number][]).filter(([, x]) => x > 0.004).sort((p, q) => q[1] - p[1]).slice(0, 4)
  const sum = top.reduce((s, [, x]) => s + x, 0)
  return top.map(([bone, x]) => [BONES.indexOf(bone), x / sum])
}

export function restPositions(fingers: Phalanx[]): RestPositions {
  const { hip, knee, ankle, shoulder, elbow, wrist, head } = TARGET
  const ball = v(hipX, BODY.ankleHeight - BODY.ballDown, BODY.ballForward)
  const list: [Bone, Vector3][] = [
    ['pelvis', v(0, STANDING_HIP, 0)], ['abdomen', v(0, abdomenY, 0)], ['chest', v(0, chestY, 0)],
    ['neck', v(0, chestY + BODY.chest, 0)], ['head', head],
    ['scapula', shoulder], ['upperArm', shoulder], ['forearm', elbow], ['forearmTwist', elbow], ['hand', wrist],
    ['thigh', hip], ['shin', knee], ['foot', ankle], ['toes', ball],
    ['shoulderHalf', shoulder], ['elbowHalf', elbow], ['hipHalf', hip], ['kneeHalf', knee], ['ankleHalf', ankle],
    ...fingers.map((f): [Bone, Vector3] => [f.bone, f.joint]),
  ]
  return Object.fromEntries(list.map(([bone, p]) => [bone, p.toArray()])) as RestPositions
}
