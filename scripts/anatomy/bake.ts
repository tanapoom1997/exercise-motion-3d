/**
 * สร้าง `src/figure/anatomy.glb` จาก BodyParts3D
 *
 *   node scripts/anatomy/bake.ts <โฟลเดอร์ไฟล์ .obj>...
 *
 * ดาวน์โหลด isa_BP3D_4.0_obj_99.zip และ partof_BP3D_4.0_obj_99.zip จาก
 * https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html แล้วแตกไฟล์ก่อน
 */
import { writeFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { runnerImport } from 'vite'
import { BONES, FINGERS, TISSUES } from '../../src/figure/parts.ts'
import type { Bone, Finger, Tissue } from '../../src/figure/parts.ts'
import { BONE_PARTS, EYE, FINGER_BONES, MIDDLE, MUSCLE_PARTS, SKIN } from './catalog.ts'
import { exposeAll } from './expose.ts'
import type { Data } from './glb.ts'
import { buildGlb } from './glb.ts'
import type { Mesh } from './mesh.ts'
import { at, createLoader, normalsOf, pick, simplify, smoothstep, vertexCount, weld } from './mesh.ts'
import type { Anchor, Field, Weights } from './rig.ts'
import { bind, createWarp, restPositions, sampleSurface, slim, straightenFingers, trunk, weigh } from './rig.ts'
import { neckShare, outerShell, paintOblique, sculptAbs, sculptBand, sculptFace, sculptLats, sculptPelvicFloor, splitDeep, tuckGlute } from './sculpt.ts'
import type { Paint } from './surface.ts'
import { grainOf, inflate } from './surface.ts'

console.time('bake')
const folders = process.argv.slice(2)
if (folders.length === 0) throw new Error('ระบุโฟลเดอร์ไฟล์ .obj ของ BodyParts3D อย่างน้อยหนึ่งโฟลเดอร์')
const read = createLoader(folders)
const slimmed = new Map<string, Mesh>()
/** ชิ้นต้นฉบับหลังปรับรูปร่าง */
const load = (id: string): Mesh => {
  let mesh = slimmed.get(id)
  if (!mesh) {
    const raw = read(id)
    mesh = { p: raw.p.slice(), i: raw.i }
    for (let k = 0; k < vertexCount(mesh); k++) slim(at(mesh, k)).toArray(mesh.p, k * 3)
    slimmed.set(id, mesh)
  }
  return mesh
}
const bones = (anchor: Anchor) => BONE_PARTS[anchor].map((n) => load(`FJ${n}`))

const fingers = straightenFingers(Object.fromEntries(
  FINGERS.map((f) => [f, FINGER_BONES[f].map((n) => load(`FJ${n}`))]),
) as Record<Finger, Mesh[]>)
const warp = createWarp(fingers)

const BONE_OF: Partial<Record<Anchor, Bone>> = { patella: 'kneeHalf' }
const samples = new Map<Anchor, Field[]>()
const fieldsOf = (anchor: Anchor): Field[] => {
  let fields = samples.get(anchor)
  if (!fields) {
    fields = anchor === 'fingers'
      ? FINGERS.flatMap((f) => FINGER_BONES[f].map((n, k) => ({ bone: `${f}${k + 1}` as Bone, samples: sampleSurface([load(`FJ${n}`)]) })))
      : [{ bone: anchor === 'trunk' ? 'trunk' : BONE_OF[anchor] ?? (anchor as Bone), samples: sampleSurface(bones(anchor)) }]
    samples.set(anchor, fields)
  }
  return fields
}

// ---------- รวบรวมชิ้น ----------

type Part = Paint & { name: string; mesh: Mesh; tissue: Tissue | Tissue[]; weights: Weights[] }
const parts: Part[] = []
const plain = (mesh: Mesh): Paint => ({ fiber: mesh.p.slice(), tendon: new Float32Array(vertexCount(mesh)) })
const rigid = (mesh: Mesh, bone: Bone) => Array.from({ length: vertexCount(mesh) }, (): Weights => ({ [bone]: 1 }))
/** กล้ามเนื้อหน้าสะโพกกับปลายบนของแถบเอ็นต่อกัน จึงงอไล่จากสะโพกไปต้นขาด้วยสัดส่วนเดียวกัน */
const acrossHip = (y: number): Weights => {
  const pelvis = smoothstep(0.75, 0.9, y)
  return { pelvis, thigh: 1 - pelvis }
}
const alongTrunk = (mesh: Mesh) => Array.from({ length: vertexCount(mesh) }, (_, k) => trunk(mesh.p[k * 3 + 1]))

for (const { id, tissue, anchors, grain, bulge = 0, tendon } of MUSCLE_PARTS) {
  const source = load(id)
  const mesh = simplify(source, Math.min(3600, Math.max(450, source.i.length / 3 * 0.365)))
  const paint = grainOf(mesh, grain, tendon)
  if (tissue === 'tendon') paint.tendon.fill(1)
  if (id === 'FJ1452M') paintOblique(mesh, paint.tendon)
  if (bulge > 0) inflate(mesh, bulge / 1000, paint)
  if (id === 'FJ1418M') tuckGlute(mesh)
  const cut = id === 'FJ1418M' ? splitDeep({ mesh, fiber: paint.fiber, tendon: paint.tendon }) : { mesh, fiber: paint.fiber, tendon: paint.tendon, tissue }
  const weights = anchors.length === 1 && anchors[0] === 'trunk' ? alongTrunk(mesh)
    : id === 'FJ1438M' ? Array.from({ length: vertexCount(mesh) }, (_, k) => acrossHip(mesh.p[k * 3 + 1]))
      : weigh(cut.mesh, anchors.flatMap(fieldsOf))
  parts.push({ name: id, weights, ...cut })
}
const muscle = (id: string) => parts.find((p) => p.name === id)!.mesh

const abs = sculptAbs([muscle('FJ1452M'), ...bones('trunk')])
parts.push({ name: 'abs', tissue: 'abs', weights: alongTrunk(abs.mesh), ...abs })

const lats = sculptLats([
  ...bones('trunk'), ...bones('scapula'),
  ...['FJ1452M', 'FJ1459M', 'FJ1527M', 'FJ1528M', 'FJ1535M', 'FJ1507M'].map(muscle),
])
parts.push({ name: 'lats', tissue: 'lats', ...lats,
  weights: alongTrunk(lats.mesh).map((w, k) => {
    // ปลายที่เกาะต้นแขนตามแขน ส่วนที่เหลืออยู่กับซี่โครง
    const arm = smoothstep(0.7, 1, lats.fiber[k * 3 + 2] / 0.25)
    return { ...Object.fromEntries(Object.entries(w).map(([bone, x]) => [bone, x * (1 - arm)])), upperArm: arm }
  }),
})

const band = sculptBand([...bones('thigh'), ...bones('shin'), ...['FJ1433M', 'FJ1442M', 'FJ1443M', 'FJ1395M', 'FJ1418M', 'FJ1438M'].map(muscle)])
parts.push({ name: 'band', ...band,
  weights: weigh(band.mesh, (['pelvis', 'thigh', 'shin'] as const).flatMap(fieldsOf)).map((w, k): Weights => {
    const p = at(band.mesh, k)
    const front = smoothstep(0.07, 0.1, p.z) * smoothstep(0.66, 0.72, p.y)
    const hip = acrossHip(p.y)
    const mix = (bone: 'pelvis' | 'thigh') => (w[bone] ?? 0) * (1 - front) + hip[bone]! * front
    return { pelvis: mix('pelvis'), thigh: mix('thigh'), shin: (w.shin ?? 0) * (1 - front) }
  }),
})

const floor = sculptPelvicFloor()
parts.push({ name: 'pelvicFloor', tissue: 'other', weights: rigid(floor.mesh, 'pelvis'), ...floor })

const skin = load(SKIN)
const face = sculptFace(simplify(outerShell(skin, (t) => skin.p[skin.i[t] * 3 + 1] > 1.36 && skin.p[skin.i[t] * 3] > -0.02), 9000, 0.0008))
parts.push({ name: 'face', ...face,
  weights: rigid(face.mesh, 'head').map((_, k): Weights => {
    const p = at(face.mesh, k)
    const share = neckShare(p)
    const { head = 0, ...rest } = trunk(p.y)
    return { ...Object.fromEntries(Object.entries(rest).map(([bone, x]) => [bone, x * share])), head: 1 - share + head * share }
  }),
})
for (const [tissue, id] of [['eye', EYE.white], ['iris', EYE.iris]] as const) {
  const mesh = simplify(load(id), 400)
  parts.push({ name: tissue, mesh, tissue, weights: rigid(mesh, 'head'), ...plain(mesh) })
}

for (const [anchor, ids] of Object.entries(BONE_PARTS) as [Anchor, string[]][]) {
  for (const n of ids) {
    const id = `FJ${n}`
    const mesh = simplify(load(id), 520)
    const finger = fingers.find((f) => FINGER_BONES[f.bone.slice(0, -1) as Finger][Number(f.bone.slice(-1)) - 1] === n)
    const weights = id === 'FJ3237'
      ? weigh(mesh, [{ bone: 'chest', samples: sampleSurface([load('FJ3290')]) }, ...fieldsOf('scapula')])
      : anchor === 'trunk' ? alongTrunk(mesh)
        : anchor === 'scapula' ? rigid(mesh, 'chest').map((): Weights => ({ chest: 0.5, scapula: 0.5 }))
        : rigid(mesh, finger?.bone ?? BONE_OF[anchor] ?? (anchor as Bone))
    parts.push({ name: id, mesh, tissue: 'bone', weights, ...plain(mesh) })
  }
}

// ---------- ย้ายเข้าโครง ตัดส่วนที่มองไม่เห็น ----------

const middle = new Set(['abs', 'face', 'pelvicFloor', ...[...MIDDLE].map((n) => `FJ${n}`)])
const placed = parts.map((part) => {
  const p = new Float32Array(part.mesh.p.length)
  part.weights.forEach((w, k) => warp(at(part.mesh, k), w).toArray(p, k * 3))
  let mesh: Mesh = { p, i: part.mesh.i }
  let from = part.weights.map((_, k) => k)
  if (middle.has(part.name)) {
    // เก็บครึ่งซ้าย ครึ่งขวาได้จากการสะท้อน
    const half = pick(mesh, (t) => [0, 1, 2].some((e) => p[mesh.i[t + e] * 3] > 0.0002))
    from = half.from
    for (let k = 0; k < half.p.length; k += 3) half.p[k] = Math.max(0, half.p[k])
    mesh = half
  }
  return { part, mesh, from }
})
/** normal ต่อเนื่องข้ามจุดที่ซ้อนกัน และไม่หักที่แนวกลางตัว */
function smoothNormals(mesh: Mesh) {
  const joined = weld(mesh.p, mesh.i)
  const normal = normalsOf(joined)
  const ids = new Map<string, number>()
  const key = (p: Float32Array, k: number) => [0, 1, 2].map((a) => Math.round(p[k * 3 + a] * 1e5)).join()
  for (let k = 0; k < vertexCount(joined); k++) ids.set(key(joined.p, k), k)
  return Array.from({ length: vertexCount(mesh) }, (_, k) => {
    const n = new Vector3().fromArray(normal, ids.get(key(mesh.p, k))! * 3)
    if (mesh.p[k * 3] === 0) n.x = 0
    return n.normalize()
  })
}

const out: Data = { position: [], normal: [], fiber: [], joints: [], weights: [], paint: [], index: [] }
for (const { part, mesh, from } of placed) {
  const base = out.position.length / 3
  smoothNormals(mesh).forEach((normal, v) => {
    const k = from[v]
    const p = at(mesh, v)
    out.position.push(...p.toArray())
    out.normal.push(...normal.toArray(), 0)
    out.fiber.push(...part.fiber.subarray(k * 3, k * 3 + 3), 0)
    const pairs = bind(part.weights[k], p)
    for (let j = 0; j < 4; j++) {
      out.joints.push(pairs[j]?.[0] ?? 0)
      out.weights.push(pairs[j]?.[1] ?? 0)
    }
    const tissue = typeof part.tissue === 'string' ? part.tissue : part.tissue[k]
    out.paint.push(TISSUES.indexOf(tissue), part.tendon[k] * 255, 255, 0)
  })
  for (const v of mesh.i) out.index.push(v + base)
}
const rest = restPositions(fingers)
const joints = BONES.map((name) => ({ name, at: rest[name] }))
console.timeLog('bake', `ผูกกระดูกแล้ว ${out.position.length / 3} จุด`)

const { module } = await runnerImport<typeof import('./poses.ts')>('./scripts/anatomy/poses.ts')
const poses = await module.posed(buildGlb(out, joints).buffer)
const light = await exposeAll(poses, new Uint32Array(out.index))
console.timeLog('bake', 'คิดเงาในร่องแล้ว')

const shown = pick({ p: new Float32Array(out.position), i: new Uint32Array(out.index) }, (t) => [0, 1, 2].some((e) => light[out.index[t + e]] >= 0))
light.forEach((x, k) => { out.paint[k * 4 + 2] = Math.max(0, x) * 255 })
const kept = Object.fromEntries((Object.entries(out) as [keyof Data, number[]][]).map(([name, values]) => {
  const size = values.length / light.length
  return [name, name === 'index' ? [...shown.i] : shown.from.flatMap((k) => values.slice(k * size, k * size + size))]
})) as Data
const file = buildGlb(kept, joints)
writeFileSync(new URL('../../src/figure/anatomy.glb', import.meta.url), file)
console.log(`จุด ${shown.from.length} สามเหลี่ยม ${shown.i.length / 3} (ข้างเดียว) ขนาด ${(file.length / 1e6).toFixed(2)} MB`)
console.timeEnd('bake')
