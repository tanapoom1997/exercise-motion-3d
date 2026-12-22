import { Ray, Vector3 } from 'three'
import type { Tissue } from '../../src/figure/parts.ts'
import type { Mesh } from './mesh.ts'
import { at, bvhOf, merge, neighborsOf, normalsOf, pick, smoothstep, vertexCount } from './mesh.ts'
import { exposure } from './surface.ts'
import type { Paint } from './surface.ts'

export type Sculpt = Paint & { mesh: Mesh }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** ค่าบนเส้นหักที่ผ่านจุด `[x, y]` */
const curve = (points: [number, number][], x: number) => {
  const k = Math.max(1, points.findIndex(([px]) => px >= x))
  const [[x0, y0], [x1, y1]] = [points[k - 1], points[k]]
  return lerp(y0, y1, Math.min(1, Math.max(0, (x - x0) / (x1 - x0))))
}

/** ผิวหนังต้นฉบับมีสองชั้นติดกัน เก็บเฉพาะชั้นนอกของส่วนที่ `keep` เลือก */
export function outerShell(skin: Mesh, keep: (t: number) => boolean): Mesh {
  const part = pick(skin, keep)
  const light = exposure(part, bvhOf(skin), { reach: Infinity })
  const near = neighborsOf(part)
  // ขยายออกสองวงให้ร่องแคบอย่างรูจมูกไม่เป็นรู
  let outer = Array.from(light, (x) => x > 0.12)
  for (let round = 0; round < 2; round++) outer = outer.map((o, k) => o || near[k].some((j) => outer[j]))
  return pick(part, (t) => [0, 1, 2].every((e) => outer[part.i[t + e]]))
}

/** ตารางจุด `rows` × `cols` เป็นผิวเดียว */
function grid(rows: number, cols: number, point: (r: number, c: number) => Vector3, flip = false): Mesh {
  const p: number[] = []
  const i: number[] = []
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) p.push(...point(r / rows, c / cols).toArray())
  const id = (r: number, c: number) => r * (cols + 1) + c
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [a, b, d, e] = [id(r, c), id(r, c + 1), id(r + 1, c), id(r + 1, c + 1)]
      if (flip) i.push(a, d, b, b, d, e)
      else i.push(a, b, d, b, e, d)
    }
  }
  return { p: new Float32Array(p), i: new Uint32Array(i) }
}

function blur(values: number[], rows: number, cols: number, rounds: number) {
  for (let round = 0; round < rounds; round++) {
    const old = [...values]
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        let [sum, n] = [0, 0]
        for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [y, x] = [r + dr, c + dc]
          if (y < 0 || y > rows || x < 0 || x > cols) continue
          sum += old[y * (cols + 1) + x]
          n++
        }
        values[r * (cols + 1) + c] = sum / n
      }
    }
  }
  return values
}

// ---------- กล้ามท้อง ----------

const ABS_BOTTOM = 0.775
const ABS_TOP = 1.225
/** ครึ่งความกว้างของกล้ามท้องตามความสูง */
export const absWidth = (y: number) => curve([[0.775, 0.016], [0.86, 0.036], [0.95, 0.05], [1.08, 0.06], [1.225, 0.068]], y)
/** แถบเอ็นขวางที่แบ่งกล้ามท้องเป็นลอน */
const INSCRIPTIONS = [0.972, 1.036, 1.1]

/** กล้ามท้องไม่มีในต้นฉบับ ปั้นทาบบนผนังหน้าท้องและชายโครง */
export function sculptAbs(under: Mesh[]): Sculpt {
  const wall = bvhOf(merge(under))
  const [rows, cols] = [84, 14]
  const place = (v: number, u: number) => {
    const y = lerp(ABS_BOTTOM, ABS_TOP, v)
    return { x: lerp(0, absWidth(y), u), y }
  }
  const ray = new Ray(new Vector3(), new Vector3(0, 0, -1))
  const depth: number[] = []
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const { x, y } = place(r / rows, c / cols)
      ray.origin.set(Math.max(x, 0.012), y, 0.5)
      depth.push(wall.raycastFirst(ray, 2)?.point.z ?? 0.1)
    }
  }
  blur(depth, rows, cols, 10)
  const notch = (y: number, x: number) => Math.max(...INSCRIPTIONS.map((at) => Math.exp(-(((y + x * 0.1 - at) / 0.0055) ** 2))))
  const mesh = grid(rows, cols, (v, u) => {
    const { x, y } = place(v, u)
    const dome = 1 - Math.abs(2 * u - 1) ** 3
    const ends = smoothstep(0, 0.1, v) * (1 - smoothstep(0.86, 1, v))
    const height = 0.012 * dome ** 0.7 * (1 - 0.6 * notch(y, x)) * ends - 0.0025
    return new Vector3(x, y, depth[Math.round(v * rows) * (cols + 1) + Math.round(u * cols)] + height)
  })
  const n = vertexCount(mesh)
  const paint = { fiber: new Float32Array(n * 3), tendon: new Float32Array(n) }
  for (let k = 0; k < n; k++) {
    const p = at(mesh, k)
    const u = p.x / absWidth(p.y)
    paint.fiber.set([u * 0.055, 0, p.y], k * 3)
    paint.tendon[k] = Math.max(notch(p.y, p.x) ** 1.5 * 0.95, smoothstep(0.88, 1, u), 1 - smoothstep(0.02, 0.1, u), 1 - smoothstep(0.78, 0.82, p.y))
  }
  return { mesh, ...paint }
}

/** ผนังหน้าท้องด้านหน้าเป็นแผ่นเอ็นสีขาว กล้ามเนื้อเริ่มที่ขอบนอกของกล้ามท้อง */
export function paintOblique(m: Mesh, tendon: Float32Array) {
  for (let k = 0; k < tendon.length; k++) {
    const { x, y } = at(m, k)
    const edge = absWidth(Math.min(ABS_TOP, Math.max(ABS_BOTTOM, y))) + curve([[0.8, 0.045], [0.93, 0.03], [1.02, 0.012], [1.2, 0.008]], y)
    tendon[k] = 1 - smoothstep(edge - 0.004, edge + 0.008, x)
  }
}

// ---------- แถบเอ็นข้างต้นขา ----------

/** กึ่งกลางแถบ (แกน Z) ไล่จากหน้าแข้งขึ้นไปใต้ปลายกล้ามเนื้อข้างสะโพก */
const BAND_CENTER: [number, number][] = [[0.335, 0.092], [0.42, 0.086], [0.56, 0.083], [0.67, 0.084], [0.73, 0.068], [0.79, 0.069], [0.85, 0.085]]
const BAND_HALF: [number, number][] = [[0.335, 0.008], [0.4, 0.012], [0.6, 0.014], [0.67, 0.016], [0.73, 0.042], [0.79, 0.044], [0.85, 0.012]]

/** ต้นฉบับเป็นแผ่นคลุมทั้งสะโพกและข้างต้นขา ซึ่งบังกล้ามเนื้อเกือบหมด จึงปั้นเฉพาะแถบหนาตรงกลาง ปลายบนบานออกคลุมปุ่มกระดูกข้างสะโพก */
export function sculptBand(under: Mesh[]): Sculpt & { tissue: Tissue[] } {
  const thigh = bvhOf(merge(under))
  const [rows, cols] = [64, 16]
  const [bottom, top] = [BAND_CENTER[0][0], BAND_CENTER.at(-1)![0]]
  const place = (v: number, u: number) => {
    const y = lerp(bottom, top, v)
    return { y, z: curve(BAND_CENTER, y) + (2 * u - 1) * curve(BAND_HALF, y) }
  }
  const ray = new Ray(new Vector3(), new Vector3(-1, 0, 0))
  const out: number[] = []
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const { y, z } = place(r / rows, c / cols)
    ray.origin.set(0.4, y, z)
    out.push(thigh.raycastFirst(ray, 2)?.point.x ?? 0.1)
  }
  // ขึงข้ามร่องระหว่างมัด
  const hits = [...out]
  hits.forEach((_, k) => {
    const [r, c] = [Math.floor(k / (cols + 1)), k % (cols + 1)]
    for (let y = Math.max(0, r - 3); y <= Math.min(rows, r + 3); y++) {
      for (let x = Math.max(0, c - 2); x <= Math.min(cols, c + 2); x++) out[k] = Math.max(out[k], hits[y * (cols + 1) + x])
    }
  })
  blur(out, rows, cols, 6)
  const mesh = grid(rows, cols, (v, u) => {
    const { y, z } = place(v, u)
    const edge = Math.sqrt(1 - Math.abs(2 * u - 1) ** 3) * smoothstep(0, 0.05, v) * (1 - smoothstep(0.86, 1, v))
    return new Vector3(out[Math.round(v * rows) * (cols + 1) + Math.round(u * cols)] + lerp(-0.005, 0.0015, edge), y, z)
  }, true)
  // ส่วนหลังของปลายบนเป็นกล้ามเนื้อก้นที่ค่อย ๆ กลายเป็นเอ็น
  const tendon = new Float32Array(vertexCount(mesh))
  for (let k = 0; k < tendon.length; k++) {
    const p = at(mesh, k)
    tendon[k] = 1 - (1 - smoothstep(0.052, 0.068, p.z)) * smoothstep(0.672, 0.695, p.y)
  }
  const band = splitTissue({ mesh, fiber: new Float32Array(mesh.p.length), tendon }, (c) => (c.y > 0.66 && c.z < 0.075 ? 'glutes' : 'tendon'))
  band.tissue.forEach((name, k) => {
    const p = at(band.mesh, k)
    band.fiber.set(name === 'glutes' ? [p.z * 0.62 + p.y * 0.2, 0, p.y * -0.62] : [p.z - curve(BAND_CENTER, p.y), 0, p.y], k * 3)
  })
  return band
}

/** กำหนดชนิดผิวทีละสามเหลี่ยม และแยกจุดที่อยู่คร่อมสองชนิด */
function splitTissue({ mesh, ...paint }: Sculpt, tissueOf: (center: Vector3, normal: Vector3) => Tissue): Sculpt & { tissue: Tissue[] } {
  const ids = new Map<string, number>()
  const from: number[] = []
  const tissue: Tissue[] = []
  const i = new Uint32Array(mesh.i.length)
  for (let t = 0; t < i.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((e) => at(mesh, mesh.i[t + e]))
    const center = a.clone().add(b).add(c).divideScalar(3)
    const name = tissueOf(center, b.sub(a).cross(c.sub(a)).normalize())
    for (let e = 0; e < 3; e++) {
      const key = `${mesh.i[t + e]} ${name}`
      if (!ids.has(key)) {
        ids.set(key, ids.size)
        from.push(mesh.i[t + e])
        tissue.push(name)
      }
      i[t + e] = ids.get(key)!
    }
  }
  const take = (x: Float32Array, size: number) => new Float32Array(from.flatMap((v) => [...x.subarray(v * size, v * size + size)]))
  return { mesh: { p: take(mesh.p, 3), i }, fiber: take(paint.fiber, 3), tendon: take(paint.tendon, 1), tissue }
}

const deep = (n: Vector3) => n.z > 0.35 && n.x < 0.35

/** กดขอบหน้าของก้นให้แนบกล้ามเนื้อข้างใต้ ไม่ให้เผยอจนมองลอดได้ */
export function tuckGlute(mesh: Mesh) {
  const normal = normalsOf(mesh)
  const near = neighborsOf(mesh)
  const n = (k: number) => new Vector3().fromArray(normal, k * 3)
  let amount = near.map((list, k): number => {
    const p = at(mesh, k)
    return p.x > 0.06 && p.y > 0.7 && list.some((j) => deep(n(j))) && !list.every((j) => deep(n(j))) ? 1 : 0
  })
  for (let round = 0; round < 3; round++) amount = amount.map((a, k) => Math.max(a, 0.62 * Math.max(0, ...near[k].map((j) => amount[j]))))
  // เข้าหาแกนสะโพก
  amount.forEach((a, k) => {
    const inward = new Vector3(0.07, 0, 0.08).sub(at(mesh, k)).setY(0).normalize()
    for (let e = 0; e < 3; e++) mesh.p[k * 3 + e] += inward.getComponent(e) * 0.007 * a
  })
}

/** ผิวด้านลึกของก้นไม่ใช้สีก้น มิฉะนั้นสีที่เน้นจะลอดช่องขาหนีบมาให้เห็นจากด้านหน้า */
export const splitDeep = (glute: Sculpt) => splitTissue(glute, (_, normal) => (deep(normal) ? 'other' : 'glutes'))

// ---------- พื้นเชิงกราน ----------

/** ครึ่งความกว้างตามแกน Z จากก้นกบถึงหัวหน่าว ขอบเลยเข้าไปในกระดูกนั่งหรือใต้ก้นเล็กน้อย จึงไม่มีรอยแยก */
const FLOOR_HALF: [number, number][] = [
  [0.008, 0.03], [0.02, 0.05], [0.035, 0.06], [0.049, 0.05], [0.058, 0.045], [0.068, 0.038],
  [0.077, 0.032], [0.087, 0.025], [0.096, 0.019], [0.106, 0.014], [0.114, 0.01],
]
/** ความสูงที่กลางตัว อยู่ลึกกว่าขอบล่างของกระดูก */
const FLOOR_HEIGHT: [number, number][] = [[0.008, 0.792], [0.02, 0.782], [0.035, 0.773], [0.06, 0.771], [0.09, 0.773], [0.106, 0.777], [0.114, 0.783]]

/** กล้ามเนื้อพื้นเชิงกรานในต้นฉบับเว้นช่องกลางตัวไว้ จึงปั้นเป็นแผ่นเรียบแผ่นเดียวขึงปิดระหว่างหัวหน่าว กระดูกนั่ง และก้นกบ */
export function sculptPelvicFloor(): Sculpt {
  const [back, front] = [FLOOR_HALF[0][0], FLOOR_HALF.at(-1)![0]]
  const mesh = grid(24, 10, (v, u) => {
    const z = lerp(front, back, v)
    return new Vector3(u * curve(FLOOR_HALF, z), curve(FLOOR_HEIGHT, z) + 0.008 * u ** 2, z)
  }, true)
  // เส้นใยวิ่งขวางจากกระดูกเข้าหากลางตัว
  const fiber = new Float32Array(Array.from({ length: vertexCount(mesh) }, (_, k) => at(mesh, k)).flatMap((p) => [p.z, 0, p.x]))
  return { mesh, fiber, tendon: new Float32Array(vertexCount(mesh)) }
}

// ---------- ปีกหลัง ----------

/** จุดเกาะ ไล่จากกลางหลังลงไปขอบกระดูกสะโพก เว้นช่วงเอวไว้ให้เห็นกล้ามเนื้อหลังล่าง */
const LAT_ORIGIN: [number, number, number][] = [[0, 0.012, 1.205], [0.3, 0.034, 1.12], [0.65, 0.078, 1.03], [1, 0.112, 0.955]]
const LAT_INSERTION = new Vector3(0.16, 1.262, 0.082)
const AXIS_Z = 0.075

/** ปีกหลังไม่มีในต้นฉบับ ปั้นเป็นแผ่นโอบซี่โครงจากหลังไปเกาะต้นแขน */
export function sculptLats(under: Mesh[]): Sculpt {
  const back = bvhOf(merge(under))
  const [rows, cols] = [44, 40]
  const ray = new Ray()
  const surface = (angle: number, y: number) => {
    const out = new Vector3(Math.sin(angle), 0, -Math.cos(angle))
    ray.origin.set(0, y, AXIS_Z).addScaledVector(out, 0.4)
    ray.direction.copy(out).negate()
    const hit = back.raycastFirst(ray, 2)
    // ลำแสงที่ลอดช่องซี่โครงจะไปโดนอีกฝั่งของอก จึงไม่นับ
    return hit ? Math.max(0, 0.4 - hit.distance) : 0
  }
  const radius: number[] = []
  const place = (s: number, t: number) => {
    const x = curve(LAT_ORIGIN.map(([a, b]) => [a, b]), s)
    const y = curve(LAT_ORIGIN.map(([a, , c]) => [a, c]), s)
    // หลังอยู่ที่มุม 0 และด้านซ้ายของลำตัวอยู่ที่ 90°
    const from = Math.asin(Math.min(1, x / 0.115))
    const to = Math.PI / 2 + 0.02
    const spread = LAT_INSERTION.y + (0.5 - s) * 0.03
    return { angle: lerp(from, to, t ** 0.9), y: lerp(y, spread, lerp(t, t ** 1.25, s)) }
  }
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
    const { angle, y } = place(r / rows, c / cols)
    radius.push(surface(angle, y))
  }
  // ขึงข้ามช่องระหว่างซี่โครงโดยใช้ค่าสูงสุดรอบตัว
  const hits = [...radius]
  hits.forEach((_, k) => {
    const [r, c] = [Math.floor(k / (cols + 1)), k % (cols + 1)]
    for (let y = Math.max(0, r - 4); y <= Math.min(rows, r + 4); y++) {
      for (let x = Math.max(0, c - 2); x <= Math.min(cols, c + 2); x++) radius[k] = Math.max(radius[k], hits[y * (cols + 1) + x])
    }
  })
  blur(radius, rows, cols, 10)
  const build = (inner: boolean) => grid(rows, cols, (s, t) => {
    const { angle, y } = place(s, t)
    const edge = Math.min(1, (1 - Math.abs(2 * s - 1)) * 5) * Math.min(1, t * 7)
    const height = inner ? -0.002 : lerp(-0.003, 0.004 + 0.009 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), Math.sqrt(edge))
    const free = smoothstep(0.72, 1, t)
    const r = lerp(radius[Math.round(s * rows) * (cols + 1) + Math.round(t * cols)], LAT_INSERTION.x, free) + height
    return new Vector3(Math.sin(angle) * r, y, AXIS_Z - Math.cos(angle) * r)
  }, inner)
  const [outer, inner] = [build(false), build(true)]
  const mesh = merge([outer, inner])
  // ให้ด้านนอกหันออกจากลำตัว
  const normal = normalsOf(outer)
  const middle = Math.floor(vertexCount(outer) / 2)
  if (at(outer, middle).setY(0).sub(new Vector3(0, 0, AXIS_Z)).dot(new Vector3().fromArray(normal, middle * 3)) < 0) {
    for (let t = 0; t < mesh.i.length; t += 3) [mesh.i[t], mesh.i[t + 1]] = [mesh.i[t + 1], mesh.i[t]]
  }
  const n = vertexCount(mesh)
  const fiber = new Float32Array(n * 3)
  const tendon = new Float32Array(n)
  for (let k = 0; k < n; k++) {
    const g = k % (n / 2)
    const [s, t] = [Math.floor(g / (cols + 1)) / rows, (g % (cols + 1)) / cols]
    fiber.set([s * 0.17, 0, t * 0.25], k * 3)
    tendon[k] = Math.max(1 - smoothstep(0.02, 0.09, t), smoothstep(0.93, 1, t))
  }
  return { mesh, fiber, tendon }
}

// ---------- ใบหน้า ----------

type Region = { tissue: Tissue; across: (p: Vector3) => number; along: (p: Vector3) => number; tendon?: number }
const EYE = new Vector3(0.031, 1.519, 0.155)
const MOUTH = new Vector3(0, 1.468, 0.18)
const CORNER = new Vector3(0.028, 1.468, 0.155)
const ARCH = new Vector3(0.068, 1.522, 0.105)
const ring = (c: Vector3, stretch: number) => ({
  across: (p: Vector3) => Math.hypot((p.x - c.x) / stretch, p.y - c.y),
  along: (p: Vector3) => Math.atan2(p.y - c.y, (p.x - c.x) / stretch) * 0.02,
})
const around = (c: Vector3, stretch: number, p: Vector3) => Math.hypot((p.x - c.x) / stretch, p.y - c.y)

const FACE: Record<string, Region> = {
  scalp: { tissue: 'bone', across: (p) => p.x, along: (p) => p.z },
  nose: { tissue: 'other', across: (p) => p.y, along: (p) => p.x, tendon: 0.55 },
  eye: { tissue: 'other', ...ring(EYE, 1.3) },
  mouth: { tissue: 'other', ...ring(MOUTH, 1.8) },
  forehead: { tissue: 'other', across: (p) => p.x, along: (p) => p.y },
  temple: {
    tissue: 'other', across: (p) => Math.atan2(p.z - ARCH.z, p.y - ARCH.y + 0.012) * 0.045,
    along: (p) => Math.hypot(p.z - ARCH.z, p.y - ARCH.y),
  },
  jaw: { tissue: 'other', across: (p) => p.z - (p.y - 1.47) * 0.35, along: (p) => p.y },
  cheek: { tissue: 'other', across: (p) => Math.atan2(p.y - CORNER.y, Math.hypot(p.x - CORNER.x, p.z - CORNER.z)) * 0.035, along: (p) => p.distanceTo(CORNER) },
  chin: { tissue: 'other', across: (p) => p.x + (1.47 - p.y) * 0.25, along: (p) => p.y },
  nape: { tissue: 'other', across: (p) => p.x, along: (p) => p.y },
  throat: { tissue: 'other', across: (p) => p.x, along: (p) => p.z - p.y },
}

/** ระยะใต้แนวขากรรไกร ติดลบคืออยู่บนใบหน้า */
const underJaw = (p: Vector3) => 1.468 - p.z * 0.24 - p.y
/** ใต้คางส่วนที่ขยับตามคอ 0 คือแข็งไปกับศีรษะ */
export const neckShare = (p: Vector3) => smoothstep(0, 0.03, underJaw(p)) * (1 - smoothstep(0.125, 0.16, p.z))

function regionOf(p: Vector3): string {
  const x = Math.abs(p.x)
  if (underJaw(p) > 0.002 && p.z > 0.05 && p.z < 0.16) return 'throat'
  if (x < 0.013 + (1.53 - p.y) * 0.12 && p.y > 1.484 && p.y < 1.535 && p.z > 0.15) return 'nose'
  if (around(EYE, 1.35, p) < 0.027 && p.z > 0.1) return 'eye'
  if (around(MOUTH, 1.8, p) < 0.0185 && p.z > 0.14) return 'mouth'
  if (p.y > 1.533 && p.z > 0.118 && x < 0.046 && p.y < 1.592 + x * 0.1) return 'forehead'
  if (p.y > 1.52 && Math.hypot(p.z - 0.082, (p.y - 1.522) * 1.05) < 0.056 && x > 0.042) return 'temple'
  if (p.z < 0.012 && p.y > 1.497 && p.y < 1.545) return 'nape'
  if (p.y >= 1.52 || p.z < 0.062) return 'scalp'
  if (p.z < 0.116 - (p.y - 1.47) * 0.2 && x > 0.035) return 'jaw'
  if (p.y < 1.462 && x < 0.034) return 'chin'
  return 'cheek'
}

const EYEBALL = { center: new Vector3(0.029, 1.518, 0.1505), radius: 0.0136 }

/** หย่อนเปลือกตาบนให้คลุมขอบบนของม่านตา ต้นฉบับเบิกตากว้าง */
function relaxLid(p: Vector3) {
  const { center, radius } = EYEBALL
  const near = p.z > 0.135 && p.y > center.y - 0.001 ? 1 - smoothstep(0.009, 0.022, around(center, 1.35, p)) : 0
  if (near === 0) return p
  p.y -= 0.0042 * near
  const out = p.clone().sub(center)
  if (out.length() < radius) p.copy(center).addScaledVector(out.normalize(), radius)
  return p
}

/**
 * ต้นฉบับไม่มีกล้ามเนื้อใบหน้า จึงใช้รูปหน้าจากผิวหนังชุดเดียวกัน แล้วแบ่งเป็นมัดด้วยร่องและแนวเส้นใย
 * คลุมใต้คางลงไปถึงลูกกระเดือก แล้วขอบล่างมุดเข้าใต้คอ
 */
export function sculptFace(skin: Mesh): (Sculpt & { tissue: Tissue[] }) {
  const hem = (p: Vector3) => p.y - curve([[0.06, 1.4536], [0.125, 1.39]], p.z)
  const corners = (t: number) => [0, 1, 2].map((e) => at(skin, skin.i[t + e]))
  const head = pick(skin, (t) => corners(t).every((p) => hem(p) > -0.004) && corners(t).some((p) => p.x > 0))
  const normal = normalsOf(head)
  const near = neighborsOf(head)
  const count = vertexCount(head)
  const region = Array.from({ length: count }, (_, k) => regionOf(at(head, k)))
  let border: number[] = region.map((r, k) => (near[k].some((j) => region[j] !== r) ? 1 : 0))
  for (let round = 0; round < 2; round++) border = border.map((b, k) => Math.max(b, 0.55 * Math.max(...near[k].map((j) => border[j]))))
  for (let k = 0; k < count; k++) {
    const tuck = 1 - smoothstep(0, 0.012, hem(at(head, k)))
    const depth = 0.0015 + 0.0016 * border[k] + 0.012 * tuck
    for (let a = 0; a < 3; a++) head.p[k * 3 + a] -= normal[k * 3 + a] * depth
  }
  for (let k = 0; k < count; k++) relaxLid(at(head, k)).toArray(head.p, k * 3)
  // แยกจุดตามมัด เพราะจุดหนึ่งมีสีได้ชนิดเดียว
  const ids = new Map<string, number>()
  const from: number[] = []
  const names: string[] = []
  const i = head.i.map((v, e) => {
    const name = region[head.i[e - (e % 3)]]
    const key = `${v} ${name}`
    if (!ids.has(key)) {
      ids.set(key, ids.size)
      from.push(v)
      names.push(name)
    }
    return ids.get(key)!
  })
  const mesh = { p: new Float32Array(from.flatMap((v) => [...head.p.subarray(v * 3, v * 3 + 3)])), i }
  const fiber = new Float32Array(from.flatMap((_, k) => {
    const p = at(mesh, k)
    return [FACE[names[k]].across(p), 0, FACE[names[k]].along(p)]
  }))
  const tendon = new Float32Array(from.map((v, k) => (FACE[names[k]].tissue === 'bone' ? 0 : Math.max(FACE[names[k]].tendon ?? 0, border[v] ** 2 * 0.45))))
  return { mesh, fiber, tendon, tissue: names.map((n) => FACE[n].tissue) }
}
