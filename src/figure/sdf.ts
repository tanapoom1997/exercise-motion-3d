import { Vector3 } from 'three'
import type { Vec3 } from '../rig/types'

/** ระยะจากจุดถึงผิว ติดลบเมื่ออยู่ด้านใน (signed distance field) */
export type Field = (x: number, y: number, z: number) => number
export type Box = { min: Vec3; max: Vec3 }
/** `box` ครอบผิวทั้งหมดของทรงนั้น */
export type Shape = { distance: Field; box: Box }

// ---------- รูปทรงพื้นฐาน ----------

/** ระยะโดยประมาณของทรงรี แม่นที่ผิวและคลาดเล็กน้อยเมื่อห่างออกไป */
function ellipsoidDistance(x: number, y: number, z: number, a: number, b: number, c: number) {
  const px = x / a
  const py = y / b
  const pz = z / c
  const scaled = Math.sqrt(px * px + py * py + pz * pz)
  const slope = Math.sqrt((px * px) / (a * a) + (py * py) / (b * b) + (pz * pz) / (c * c))
  return slope === 0 ? -Math.min(a, b, c) : (scaled * (scaled - 1)) / slope
}

export function ellipsoid([cx, cy, cz]: Vec3, radii: Vec3): Shape {
  const [a, b, c] = radii
  return {
    distance: (x, y, z) => ellipsoidDistance(x - cx, y - cy, z - cz, a, b, c),
    box: { min: [cx - a, cy - b, cz - c], max: [cx + a, cy + b, cz + c] },
  }
}

/** แท่งปลายมนจาก `from` ถึง `to` ที่รัศมีสองปลายต่างกันได้ */
export function roundCone(from: Vec3, to: Vec3, r1: number, r2: number): Shape {
  const [ax, ay, az] = from
  const [bx, by, bz] = [to[0] - ax, to[1] - ay, to[2] - az]
  const length = Math.hypot(bx, by, bz)
  const taper = (r1 - r2) / length
  const slant = Math.sqrt(1 - taper * taper)
  return {
    distance: (x, y, z) => {
      const px = x - ax
      const py = y - ay
      const pz = z - az
      const along = (px * bx + py * by + pz * bz) / length
      const aside = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - along * along))
      const k = along * slant - aside * taper
      if (k < 0) return Math.sqrt(aside * aside + along * along) - r1
      if (k > length * slant) return Math.sqrt(aside * aside + (along - length) ** 2) - r2
      return aside * slant + along * taper - r1
    },
    box: {
      min: [0, 1, 2].map((i) => Math.min(from[i] - r1, to[i] - r2)) as Vec3,
      max: [0, 1, 2].map((i) => Math.max(from[i] + r1, to[i] + r2)) as Vec3,
    },
  }
}

/**
 * มัดกล้ามเนื้อ: ทรงรีที่ปลายสองข้างอยู่ที่ `from` กับ `to`
 * `width` คือครึ่งความกว้างตามแกน X และ `depth` คือครึ่งความหนา
 */
export function belly(from: Vec3, to: Vec3, width: number, depth: number): Shape {
  const a = new Vector3(...from)
  const b = new Vector3(...to)
  const center = a.clone().lerp(b, 0.5)
  const long = b.clone().sub(a).normalize()
  const wide = new Vector3(1, 0, 0).projectOnPlane(long).normalize()
  const deep = wide.clone().cross(long)
  const half = a.distanceTo(b) / 2
  const [ux, uy, uz, vx, vy, vz, wx, wy, wz] = [...wide.toArray(), ...long.toArray(), ...deep.toArray()]
  const reach = [0, 1, 2].map((i) =>
    Math.hypot(wide.getComponent(i) * width, long.getComponent(i) * half, deep.getComponent(i) * depth))
  const c = center.toArray()
  const [cx, cy, cz] = c
  return {
    distance: (x, y, z) => {
      const px = x - cx
      const py = y - cy
      const pz = z - cz
      return ellipsoidDistance(
        px * ux + py * uy + pz * uz, px * vx + py * vy + pz * vz, px * wx + py * wy + pz * wz, width, half, depth)
    },
    box: { min: c.map((v, i) => v - reach[i]) as Vec3, max: c.map((v, i) => v + reach[i]) as Vec3 },
  }
}

/** ค่าน้อยสุดที่ผิวหลอมเข้าหากันเมื่อระยะต่างกันไม่เกิน `k` */
export function smoothMin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0)
  return Math.min(a, b) - (h * h) / (4 * k)
}

// ---------- แปลงเป็นผิวสามเหลี่ยม ----------

export type Surface = { positions: Float32Array; normals: Float32Array; index: Uint32Array }

/** ทิศที่ระยะเพิ่มเร็วสุด ยังไม่ปรับความยาว (วัดสี่จุดแบบทรงสี่หน้า) */
function gradient(field: Field, x: number, y: number, z: number, out: Vector3) {
  const h = 5e-4
  const a = field(x + h, y - h, z - h)
  const b = field(x - h, y - h, z + h)
  const c = field(x - h, y + h, z - h)
  const d = field(x + h, y + h, z + h)
  return out.set(a - b - c + d, -a - b + c + d, -a + b - c + d).divideScalar(4 * h)
}

/**
 * ค่า `field` ที่ทุกจุดกริด คำนวณทีละก้อน 3×3×3 ก้อนที่ไกลผิวใช้ค่ากลางก้อนแทนทั้งก้อน
 * เพราะการสร้างผิวต้องการแค่ว่าจุดนั้นอยู่ด้านในหรือด้านนอก
 */
function sampleGrid(field: Field, [x0, y0, z0]: number[], [nx, ny, nz]: number[], cell: number) {
  const values = new Float32Array(nx * ny * nz)
  // ระยะจากกลางก้อนถึงมุมคือ √3 ช่อง เผื่ออีกเท่าตัวเพราะระยะของทรงรีเป็นค่าประมาณ
  const far = 2 * Math.sqrt(3) * cell
  for (let k = 0; k < nz; k += 3) {
    for (let j = 0; j < ny; j += 3) {
      for (let i = 0; i < nx; i += 3) {
        const middle = field(x0 + (i + 1) * cell, y0 + (j + 1) * cell, z0 + (k + 1) * cell)
        const skip = Math.abs(middle) > far
        for (let c = k; c < Math.min(k + 3, nz); c++) {
          for (let b = j; b < Math.min(j + 3, ny); b++) {
            for (let a = i; a < Math.min(i + 3, nx); a++) {
              values[a + nx * (b + ny * c)] = skip ? middle : field(x0 + a * cell, y0 + b * cell, z0 + c * cell)
            }
          }
        }
      }
    }
  }
  return values
}

/**
 * สร้างผิวปิดของ `field` ด้วยวิธี surface nets: หนึ่งจุดต่อช่องกริดที่ผิวตัดผ่าน
 * แล้วดึงจุดเข้าหาผิวจริงเพื่อให้เรียบกว่าขนาดช่อง `cell` (เมตร) `box` ต้องครอบผิวทั้งหมด
 */
export function surfaceNets(field: Field, box: Box, cell: number): Surface {
  // เผื่อขอบสองช่อง และจัดกริดให้กึ่งกลางกล่อง ทรงที่สมมาตรจึงได้ผิวที่สมมาตร
  const size = [0, 1, 2].map((i) => Math.ceil((box.max[i] - box.min[i]) / cell) + 4)
  const start = [0, 1, 2].map((i) => (box.min[i] + box.max[i] - size[i] * cell) / 2)
  const [nx, ny, nz] = size.map((n) => n + 1)
  const [sx, sy, sz] = [1, nx, nx * ny]

  const values = sampleGrid(field, start, [nx, ny, nz], cell)

  const positions: number[] = []
  const normals: number[] = []
  const vertexAt = new Int32Array(values.length).fill(-1)
  const corners = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz]
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  const slope = new Vector3()
  const point = new Vector3()

  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const at = i + j * sy + k * sz
        let inside = 0
        for (const corner of corners) if (values[at + corner] < 0) inside++
        if (inside === 0 || inside === 8) continue

        point.set(0, 0, 0)
        let crossings = 0
        for (const [a, b] of edges) {
          const va = values[at + corners[a]]
          const vb = values[at + corners[b]]
          if (va < 0 === vb < 0) continue
          const t = va / (va - vb)
          point.x += (a & 1) + t * ((b & 1) - (a & 1))
          point.y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1))
          point.z += (a >> 2) + t * ((b >> 2) - (a >> 2))
          crossings++
        }
        point.divideScalar(crossings)
        point.set(start[0] + (i + point.x) * cell, start[1] + (j + point.y) * cell, start[2] + (k + point.z) * cell)

        gradient(field, point.x, point.y, point.z, slope)
        for (let step = 0; step < 2; step++) {
          const move = -field(point.x, point.y, point.z) / Math.max(slope.lengthSq(), 0.25)
          point.addScaledVector(slope, Math.min(Math.max(move, -cell / 2), cell / 2))
        }
        gradient(field, point.x, point.y, point.z, slope).normalize()

        vertexAt[at] = positions.length / 3
        positions.push(point.x, point.y, point.z)
        normals.push(slope.x, slope.y, slope.z)
      }
    }
  }

  // ทุกเส้นกริดที่ผิวตัดผ่านได้สี่เหลี่ยมหนึ่งแผ่นจากสี่ช่องที่ล้อมเส้นนั้น
  const index: number[] = []
  const steps = [sx, sy, sz]
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const at = i + j * sy + k * sz
        for (let axis = 0; axis < 3; axis++) {
          const inside = values[at] < 0
          if (inside === values[at + steps[axis]] < 0) continue
          const u = steps[(axis + 1) % 3]
          const v = steps[(axis + 2) % 3]
          const [a, b, c, d] = [vertexAt[at], vertexAt[at - u], vertexAt[at - u - v], vertexAt[at - v]]
          if (inside) index.push(a, b, c, a, c, d)
          else index.push(a, c, b, a, d, c)
        }
      }
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), index: new Uint32Array(index) }
}
