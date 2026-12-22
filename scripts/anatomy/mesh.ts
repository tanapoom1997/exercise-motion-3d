import { existsSync, readFileSync } from 'node:fs'
import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import { MeshBVH } from 'three-mesh-bvh'

await MeshoptSimplifier.ready

/** หน่วยเมตร Y ขึ้น หน้าหันไป +Z และซ้ายของตัวละครคือ +X เหมือนโครงใน `src/rig` */
export type Mesh = { p: Float32Array; i: Uint32Array }

export const vertexCount = (m: Mesh) => m.p.length / 3
export const at = (m: Mesh, k: number) => new Vector3().fromArray(m.p, k * 3)

/** รวมจุดที่อยู่ตำแหน่งเดียวกัน และทิ้งสามเหลี่ยมที่ยุบเหลือเส้น */
export function weld(p: ArrayLike<number>, i: ArrayLike<number>): Mesh {
  const ids = new Map<string, number>()
  const points: number[] = []
  const remap = new Uint32Array(p.length / 3)
  for (let k = 0; k < remap.length; k++) {
    const key = [0, 1, 2].map((a) => Math.round(p[k * 3 + a] * 1e5)).join()
    let id = ids.get(key)
    if (id === undefined) {
      ids.set(key, (id = ids.size))
      points.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2])
    }
    remap[k] = id
  }
  const index: number[] = []
  for (let t = 0; t < i.length; t += 3) {
    const [a, b, c] = [remap[i[t]], remap[i[t + 1]], remap[i[t + 2]]]
    if (a !== b && b !== c && c !== a) index.push(a, b, c)
  }
  return { p: new Float32Array(points), i: new Uint32Array(index) }
}

/** เก็บเฉพาะสามเหลี่ยมที่ `keep` ยอม และตัดจุดที่ไม่ถูกใช้ คืนลำดับจุดเดิมใน `from` */
export function pick(m: Mesh, keep: (t: number) => boolean): Mesh & { from: number[] } {
  const ids = new Map<number, number>()
  const index: number[] = []
  for (let t = 0; t < m.i.length; t += 3) {
    if (!keep(t)) continue
    for (let e = 0; e < 3; e++) {
      const v = m.i[t + e]
      if (!ids.has(v)) ids.set(v, ids.size)
      index.push(ids.get(v)!)
    }
  }
  const from = [...ids.keys()]
  return { p: new Float32Array(from.flatMap((v) => [...m.p.subarray(v * 3, v * 3 + 3)])), i: new Uint32Array(index), from }
}

/** ไฟล์ OBJ ของ BodyParts3D เป็นมิลลิเมตร Z ขึ้น และหน้าหันไป −Y */
export function createLoader(folders: string[]) {
  const cache = new Map<string, Mesh>()
  return (id: string): Mesh => {
    const known = cache.get(id)
    if (known) return known
    const file = folders.map((folder) => `${folder}/${id}.obj`).find(existsSync)
    if (!file) throw new Error(`ไม่พบ ${id}.obj ใน ${folders.join(', ')}`)
    const p: number[] = []
    const i: number[] = []
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      if (line.startsWith('v ')) {
        const [, x, y, z] = line.split(/\s+/).map(Number)
        p.push(x / 1000, z / 1000, -y / 1000)
      } else if (line.startsWith('f ')) {
        const face = line.trim().split(/\s+/).slice(1).map((s) => parseInt(s, 10) - 1)
        for (let k = 2; k < face.length; k++) i.push(face[0], face[k - 1], face[k])
      }
    }
    const mesh = weld(p, i)
    cache.set(id, mesh)
    return mesh
  }
}

/** ลดสามเหลี่ยมให้เหลือราว `triangles` โดยผิวคลาดได้ไม่เกิน `error` เมตร */
export function simplify(m: Mesh, triangles: number, error = 0.0015): Mesh {
  if (m.i.length / 3 <= triangles) return m
  const [index] = MeshoptSimplifier.simplify(m.i, m.p, 3, Math.floor(triangles) * 3, error, ['ErrorAbsolute'])
  return pick({ p: m.p, i: index }, () => true)
}

export function normalsOf(m: Mesh): Float32Array {
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(m.p, 3))
    .setIndex(new BufferAttribute(m.i, 1))
  geometry.computeVertexNormals()
  return geometry.getAttribute('normal').array as Float32Array
}

export function neighborsOf(m: Mesh): number[][] {
  const near = Array.from({ length: vertexCount(m) }, () => new Set<number>())
  for (let t = 0; t < m.i.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const [a, b] = [m.i[t + e], m.i[t + ((e + 1) % 3)]]
      near[a].add(b)
      near[b].add(a)
    }
  }
  return near.map((s) => [...s])
}

export function merge(meshes: Mesh[]): Mesh {
  const p = new Float32Array(meshes.reduce((n, m) => n + m.p.length, 0))
  const i = new Uint32Array(meshes.reduce((n, m) => n + m.i.length, 0))
  let [v, t] = [0, 0]
  for (const m of meshes) {
    p.set(m.p, v * 3)
    i.set(m.i.map((k) => k + v), t)
    v += vertexCount(m)
    t += m.i.length
  }
  return { p, i }
}

export const mirror = (m: Mesh): Mesh => ({
  p: m.p.map((x, k) => (k % 3 === 0 ? -x : x)),
  i: m.i.map((_, k) => m.i[k - (k % 3) + [1, 0, 2][k % 3]]),
})

export const bvhOf = (m: Mesh) => new MeshBVH(new BufferGeometry()
  .setAttribute('position', new BufferAttribute(m.p.slice(), 3))
  .setIndex(new BufferAttribute(m.i.slice(), 1)))

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
