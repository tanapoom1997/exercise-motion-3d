import { Matrix3, Ray, Vector3 } from 'three'
import type { MeshBVH } from 'three-mesh-bvh'
import type { Mesh } from './mesh.ts'
import { at, normalsOf, smoothstep, vertexCount } from './mesh.ts'

/** ข้อมูลผิวต่อจุด `fiber` คือตำแหน่งขวางเส้นใยสองแกนกับตำแหน่งตามเส้นใย (เมตร) */
export type Paint = { fiber: Float32Array; tendon: Float32Array }

/** แนวยาวที่สุดของกลุ่มจุด */
export function longAxis(m: Mesh): Vector3 {
  const n = vertexCount(m)
  const center = new Vector3()
  for (let k = 0; k < n; k++) center.add(at(m, k))
  center.divideScalar(n)
  const c = Array<number>(9).fill(0)
  for (let k = 0; k < n; k++) {
    const d = at(m, k).sub(center).toArray()
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) c[a * 3 + b] += d[a] * d[b]
  }
  const spread = new Matrix3().fromArray(c)
  const axis = new Vector3(0.3, 1, 0.2)
  for (let round = 0; round < 40; round++) axis.applyMatrix3(spread).normalize()
  return axis
}

const BINS = 16

/**
 * พิกัดเส้นใยของมัดเดียว ไล่จากต้นมัดถึงปลายมัดตาม `grain`
 * ระยะขวางปรับตามความกว้างของแต่ละช่วง เส้นใยจึงรวบเข้าหากันที่ปลายเหมือนมัดจริง
 */
export function grainOf(m: Mesh, grain?: [number, number, number], tendon: [number, number] = [0, 0]): Paint & { t: Float32Array } {
  const axis = grain ? new Vector3(...grain).normalize() : longAxis(m)
  if (!grain && axis.y > 0) axis.negate()
  const side = new Vector3(0, 0, 1).cross(axis)
  if (side.lengthSq() < 0.01) side.set(1, 0, 0).cross(axis)
  side.normalize()
  const depth = axis.clone().cross(side)
  const n = vertexCount(m)
  const local = Array.from({ length: n }, (_, k) => { const p = at(m, k); return [p.dot(side), p.dot(depth), p.dot(axis)] })
  let [from, to] = [Infinity, -Infinity]
  for (const [, , a] of local) [from, to] = [Math.min(from, a), Math.max(to, a)]

  const bins = Array.from({ length: BINS + 1 }, () => ({ lo: [Infinity, Infinity], hi: [-Infinity, -Infinity] }))
  for (const p of local) {
    const f = ((p[2] - from) / (to - from)) * BINS
    for (const b of [Math.floor(f), Math.ceil(f)]) {
      for (const a of [0, 1]) {
        bins[b].lo[a] = Math.min(bins[b].lo[a], p[a])
        bins[b].hi[a] = Math.max(bins[b].hi[a], p[a])
      }
    }
  }
  for (let b = 1; b <= BINS; b++) if (bins[b].hi[0] < bins[b].lo[0]) bins[b] = bins[b - 1]
  const mid = bins.map(({ lo, hi }) => [0, 1].map((a) => (lo[a] + hi[a]) / 2))
  const half = bins.map(({ lo, hi }) => [0, 1].map((a) => Math.max(0.0015, (hi[a] - lo[a]) / 2)))
  const widest = [0, 1].map((a) => Math.max(...half.map((h) => h[a])))

  const fiber = new Float32Array(n * 3)
  const white = new Float32Array(n)
  const t = new Float32Array(n)
  local.forEach((p, k) => {
    t[k] = (p[2] - from) / (to - from)
    const b = Math.min(BINS - 1, Math.floor(t[k] * BINS))
    const mix = t[k] * BINS - b
    for (const a of [0, 1]) {
      const c = mid[b][a] * (1 - mix) + mid[b + 1][a] * mix
      const h = half[b][a] * (1 - mix) + half[b + 1][a] * mix
      fiber[k * 3 + a] = ((p[a] - c) / h) * widest[a]
    }
    fiber[k * 3 + 2] = p[2] - from
    const start = tendon[0] > 0 ? 1 - smoothstep(tendon[0] * 0.55, tendon[0] * 1.25, t[k]) : 0
    const end = tendon[1] > 0 ? smoothstep(1 - tendon[1] * 1.25, 1 - tendon[1] * 0.55, t[k]) : 0
    white[k] = Math.max(start, end)
  })
  return { fiber, tendon: white, t }
}

/** ดันผิวออก `amount` เมตรที่กลางมัด และไม่ดันส่วนที่เป็นเอ็น */
export function inflate(m: Mesh, amount: number, { t, tendon }: { t: Float32Array; tendon: Float32Array }) {
  const normal = normalsOf(m)
  for (let k = 0; k < t.length; k++) {
    const push = amount * Math.sin(Math.PI * t[k]) * (1 - tendon[k])
    for (let a = 0; a < 3; a++) m.p[k * 3 + a] += normal[k * 3 + a] * push
  }
}

/** ทิศบนครึ่งทรงกลมรอบ +Z กระจายหนาแน่นใกล้แกน */
const hemisphere = (rays: number) => Array.from({ length: rays }, (_, k) => {
  const r = Math.sqrt((k + 0.5) / rays)
  const a = k * 2.39996
  return new Vector3(r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r))
})

/**
 * ความสว่างในร่อง 0–1 ของแต่ละจุด ติดลบคือจุดที่มองไม่เห็นจากภายนอก
 * สิ่งที่อยู่ไกลกว่า `reach` เมตรไม่นับว่าบัง ถ้าเป็น Infinity ผลคือสัดส่วนทิศที่เปิดโล่งจริง
 * ระบุ `vertices` เพื่อคิดเฉพาะบางจุด จุดอื่นได้ 0
 */
export function exposure(m: Mesh, body: MeshBVH, { vertices, rays = 64, reach = 0.07 }: { vertices?: ArrayLike<number>; rays?: number; reach?: number } = {}) {
  const directions = hemisphere(rays)
  const normal = normalsOf(m)
  const count = vertexCount(m)
  const light = new Float32Array(count)
  const [n, u, w, p] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
  const ray = new Ray()
  for (const k of Array.from(vertices ?? { length: count }, (v, i) => (vertices ? v as number : i))) {
    n.fromArray(normal, k * 3)
    u.set(n.y, n.z, n.x).cross(n).normalize()
    w.crossVectors(n, u)
    p.fromArray(m.p, k * 3).addScaledVector(n, 0.0012)
    let sum = 0
    let seen = false
    for (const d of directions) {
      ray.origin.copy(p)
      ray.direction.set(0, 0, 0).addScaledVector(u, d.x).addScaledVector(w, d.y).addScaledVector(n, d.z)
      // 2 = DoubleSide
      const hit = body.raycastFirst(ray, 2)
      if (!hit) seen = true
      sum += hit ? Math.min(1, hit.distance / reach) : 1
    }
    light[k] = seen ? sum / rays : -1
  }
  return light
}
