// @vitest-environment node
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, FrontSide, Mesh, MeshStandardMaterial, Ray, ShaderLib, Vector3 } from 'three'
import type { Side } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { describe, expect, it } from 'vitest'
import { exercises } from '../exercises'
import { squat } from '../exercises/squat'
import { BALL_Y, SIDES, STANDING_HIP } from '../rig/skeleton'
import { samplePose, solvePose, symmetric } from '../rig/solve'
import type { ArmPose, Hand, Joint, LegPose, Pose, SolvedPose } from '../rig/types'
import { COLORS, gapToProp, ownersOf, posedPoints, skinOf, testBody, tissuesOf } from '../test/body'
import { Figure } from './Figure'
import { FINGERS, MUSCLES, TISSUES } from './parts'
import type { Muscle, Tissue } from './parts'

const body = await testBody()
const TISSUE = tissuesOf(body)
const COUNT = TISSUE.length
const OWNER = ownersOf(body)

const armDown = (hand: Hand = 'follow'): ArmPose => ({ kind: 'angles', out: 8, fwd: 0, elbow: 5, hand })
const planted: LegPose = { ball: [0.1, BALL_Y, 0.13], pitch: 0, knee: [0, 0, 1] }
const stand = (over: Partial<Pose> = {}, arm = armDown(), leg = planted): Pose => ({
  ...symmetric({ pelvis: { pos: [0, STANDING_HIP - 0.005, 0], pitch: 0 }, abdomen: 0, chest: 0, neck: 0, arm, leg }),
  ...over,
})
const figureOf = (solved: SolvedPose) => {
  const figure = new Figure(COLORS, body)
  figure.apply(solved)
  return figure
}
const figureIn = (pose: Pose) => figureOf(solvePose(pose))

const lowest = (points: Vector3[]) => points.reduce((y, p) => Math.min(y, p.y), Infinity)

/** ผิวหลังขยับ ยิงลำแสงเข้าหาจุดใดจุดหนึ่งเพื่อดูว่าเห็นอะไร */
function surfaceOf(figure: Figure) {
  const points = posedPoints(figure)
  const index = body.geometry.index!.array
  const bvh = new MeshBVH(new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(points.flatMap((p) => p.toArray())), 3))
    .setIndex(new BufferAttribute(index.slice(), 1)))
  /** ผิวนอกสุดเมื่อมองเข้าหา `center` จากทิศ `out` ระบุ FrontSide เพื่อนับเฉพาะด้านที่หน้าจอวาดจริง */
  return (center: Vector3, out: Vector3, from: number, far = from, faces: Side = DoubleSide) => {
    const ray = new Ray(center.clone().addScaledVector(out, from), out.clone().negate())
    const hit = bvh.raycastFirst(ray, faces, 0, far)
    return hit && { radius: from - hit.distance, tissue: TISSUE[hit.face!.a], outside: hit.face!.normal.dot(out) > 0 }
  }
}

describe('ท่าทางของตัวละคร', () => {
  it('ยืนตรงแล้วเท้าแตะพื้นพอดีและสูงราว 1.72 ม.', () => {
    const figure = figureIn(stand())
    expect(Math.abs(figure.lowestY())).toBeLessThan(0.01)
    for (const s of SIDES) {
      expect(Math.abs(figure.lowestY(`foot${s}`))).toBeLessThan(0.01)
      expect(Math.abs(figure.lowestY(`toes${s}`))).toBeLessThan(0.01)
    }
    const top = posedPoints(figure).reduce((y, p) => Math.max(y, p.y), 0)
    expect(top).toBeGreaterThan(1.7)
    expect(top).toBeLessThan(1.76)
  })

  it('lowestY ตรงกับจุดต่ำสุดของผิวที่วาดจริงในท่าที่หมุนทุกท่อน', () => {
    const figure = figureIn(stand({
      pelvis: { pos: [0, 0.8, 0], pitch: 40, yaw: 30 }, twist: 30, lean: 10,
      armL: { kind: 'angles', out: 30, fwd: 70, elbow: 80, hand: 'fist' },
    }))
    const drawn = posedPoints(figure)
    expect(figure.lowestY()).toBeCloseTo(lowest(drawn), 4)
    const parts = {
      head: ['head'], handL: ['hand', 'thumb', 'index', 'middle', 'ring', 'little'], footL: ['foot', 'ankleHalf'],
      forearmR: ['forearm', 'elbowHalf'],
    } as const
    for (const [segment, bones] of Object.entries(parts)) {
      const side = segment === 'head' ? '' : segment.slice(-1)
      const mine = drawn.filter((_, k) => OWNER[k].endsWith(side) && bones.some((b) => OWNER[k].startsWith(b)))
      expect(figure.lowestY(segment as keyof typeof parts), segment).toBeCloseTo(lowest(mine), 4)
    }
    // ใช้พิกัดของท่า จึงไม่ขึ้นกับตำแหน่งที่วางตัวละครในฉาก
    const before = figure.lowestY()
    figure.object.position.y = 2
    figure.object.updateMatrixWorld(true)
    expect(figure.lowestY()).toBeCloseTo(before, 5)
  })

  it('เท้าวางเสมอพื้นตั้งแต่ส้นถึงจมูกเท้า', () => {
    const points = posedPoints(figureIn(stand()))
    const touching = points.filter((p) => p.x > 0 && p.y < 0.012).map((p) => p.z)
    expect(Math.max(...touching) - Math.min(...touching)).toBeGreaterThan(0.12)
  })

  it('ยกส้นเท้าแล้วผิวเท้าไม่จมพื้น และนิ้วเท้ายังแตะพื้น', () => {
    const figure = figureIn(stand({}, armDown(), { ...planted, pitch: 45 }))
    expect(figure.lowestY()).toBeGreaterThan(-0.01)
    expect(Math.abs(figure.lowestY('toesL'))).toBeLessThan(0.01)
  })

  it('ผิวซ้ายขวาสะท้อนกันในท่าสมมาตร', () => {
    const points = posedPoints(figureIn(stand({ pelvis: { pos: [0, 0.6, -0.15], pitch: 30 } }, armDown('fist'))))
    const half = COUNT / 2
    let worst = 0
    for (let k = 0; k < half; k++) {
      const [l, r] = [points[k], points[k + half]]
      worst = Math.max(worst, Math.hypot(l.x + r.x, l.y - r.y, l.z - r.z))
    }
    expect(worst).toBeLessThan(1e-4)
  })

  it('กล้ามเนื้ออยู่ถูกที่บนร่างกาย', () => {
    const points = posedPoints(figureIn(stand()))
    const at = Object.fromEntries(MUSCLES.map((m) => {
      const mine = points.filter((p, k) => TISSUE[k] === m && p.x > 0)
      return [m, mine.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(mine.length)]
    })) as Record<Muscle, Vector3>
    const inFront: [Muscle, Muscle][] = [
      ['quads', 'hamstrings'], ['biceps', 'triceps'], ['abs', 'lowerBack'], ['chest', 'lats'], ['chest', 'traps'],
      ['abs', 'glutes'],
    ]
    for (const [front, back] of inFront) expect(at[front].z - at[back].z, `${front}/${back}`).toBeGreaterThan(0.03)
    const above: [Muscle, Muscle][] = [
      ['traps', 'lats'], ['lats', 'lowerBack'], ['lowerBack', 'glutes'], ['glutes', 'hamstrings'], ['quads', 'calves'],
      ['chest', 'abs'], ['shoulders', 'biceps'], ['biceps', 'forearms'],
    ]
    for (const [high, low] of above) expect(at[high].y - at[low].y, `${high}/${low}`).toBeGreaterThan(0.03)
    expect(at.obliques.x).toBeGreaterThan(at.abs.x + 0.03)
    expect(at.shoulders.x).toBeGreaterThan(at.chest.x + 0.05)
  })
})

describe('ผิวตอนขยับ', () => {
  const overhead = stand({}, { kind: 'angles', out: 172, fwd: 0, elbow: 8 })
  const deep = stand({ pelvis: { pos: [0, 0.42, -0.2], pitch: 35 } }, { kind: 'angles', out: 0, fwd: 175, elbow: 0 })
  const twisted = stand({ pelvis: { pos: [0, 0.8, 0], pitch: 10, yaw: -35 }, abdomen: 20, chest: 20, neck: -20, twist: -40, lean: 12 })
  const bent = (() => {
    const solved = solvePose(stand({}, { kind: 'angles', out: 20, fwd: 30, elbow: 120 }))
    // พับหน้าแข้งไปด้านหลัง 120° โดยไม่ผ่าน IK
    solved.rotations.shinL.copy(solved.rotations.thighL).multiply(
      solved.rotations.shinL.clone().setFromAxisAngle(new Vector3(1, 0, 0), (120 * Math.PI) / 180))
    return solved
  })()

  it.each<[string, SolvedPose, Joint[]]>([
    ['งอเข่าและศอก 120°', bent, ['elbowL', 'kneeL']],
    ['บิด ก้ม และเอียงลำตัว', solvePose(twisted), ['abdomen', 'chest', 'neck', 'head']],
    ['ยกแขนเหนือศีรษะและงอสะโพกลึก', solvePose(deep), ['shoulderL', 'hipL']],
  ])('%s แล้วมองไม่ทะลุข้อต่อจากทุกทิศ', (_name, solved, joints) => {
    const surface = surfaceOf(figureOf(solved))
    for (const joint of joints) {
      let open = 0
      for (let i = 0; i < 300; i++) {
        // กระจายทิศให้ทั่วทรงกลม (Fibonacci sphere)
        const y = 1 - (2 * (i + 0.5)) / 300
        const angle = i * Math.PI * (3 - Math.sqrt(5))
        const out = new Vector3(Math.cos(angle) * Math.sqrt(1 - y * y), y, Math.sin(angle) * Math.sqrt(1 - y * y))
        // ต้องเจอผิวก่อนเลยข้อต่อไป 12 ซม. ซึ่งพ้นอีกฝั่งของท่อนนั้นแล้ว
        if (!surface(solved.joints[joint], out, 1, 1.12)) open++
      }
      expect(open, joint).toBe(0)
    }
  })

  it.each([
    ['ย่อสุด', samplePose(squat.keyframes, 0.5)], ['ชูแขน', solvePose(overhead)], ['ยกแขนย่อลึก', solvePose(deep)],
  ])('ผิวไม่ถูกดึงเป็นหนาม: %s', (_name, solved) => {
    const [rest, points] = [posedPoints(figureIn(stand())), posedPoints(figureOf(solved))]
    const index = body.geometry.index!.array
    let stretch = 0
    for (let t = 0; t < index.length; t++) {
      const [a, b] = [index[t], index[t - (t % 3) + ((t + 1) % 3)]]
      stretch = Math.max(stretch, points[a].distanceTo(points[b]) - rest[a].distanceTo(rest[b]))
    }
    expect(stretch).toBeLessThan(0.07)
  })

  it.each([['ครึ่งทาง', 0.25], ['เกือบสุด', 0.35], ['ล่างสุด', 0.5]])('ก้นต่อเนื่องตั้งแต่สะโพกถึงต้นขาโดยไม่มีร่อง: %s', (_name, t) => {
    const solved = samplePose(squat.keyframes, t)
    const surface = surfaceOf(figureOf(solved))
    const behind = (segment: 'pelvis' | 'thighL') =>
      new Vector3(0, 0, -1).applyQuaternion(solved.rotations[segment]).setX(0).normalize()
    // ไล่ทิศจากแนวหลังของสะโพกไปทางแนวหลังของต้นขา
    const seen = Array.from({ length: 25 }, (_, i) =>
      surface(solved.joints.hipL, behind('pelvis').lerp(behind('thighL'), (i / 24) * 0.75).normalize(), 0.3)!)
    expect(seen.map((s) => s.tissue)).toEqual(seen.map(() => 'glutes'))
    const steps = seen.slice(1).map((s, i) => Math.abs(s.radius - seen[i].radius))
    expect(Math.max(...steps)).toBeLessThan(0.008)
  })
})

describe('ผิวที่เห็นจากภายนอก', () => {
  const side = new Vector3(1, 0, 0)
  const front = new Vector3(0, 0, 1)
  /** ชนิดผิวที่เห็นจากทิศ `out` บนตารางจุดรอบ `center` */
  const seenFrom = (figure: Figure, center: Vector3, out: Vector3, xs: number[], ys: number[]) => {
    const surface = surfaceOf(figure)
    const across = new Vector3(0, 1, 0).cross(out)
    return ys.map((y) => xs.map((x) => surface(center.clone().addScaledVector(across, x).setY(center.y + y), out, 1, 1.1)?.tissue))
  }
  const range = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, k) => from + k * step)

  it.each([['ตรง', 0], ['ก้ม', 15], ['เงย', -30]])('ใต้คางปิดสนิทเมื่อคอ%s', (_name, neck) => {
    const solved = solvePose(stand({ neck }))
    const surface = surfaceOf(figureOf(solved))
    const local = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(solved.rotations.head)
    // กลางพื้นปาก ระหว่างปลายคางกับลูกกระเดือก ก้มแค่ 15° เพราะที่ 30° จุดเริ่มมองจมอยู่ในอก
    const holes: string[] = []
    for (const z of [0.085, 0.1, 0.115]) {
      for (const x of [0.004, 0.015, 0.028]) {
        const target = solved.joints.head.clone().add(local(x, -0.045, z))
        for (const [ox, oy, oz] of [[0, -1, 0.6], [0, -0.5, 1], [0.7, -1, 0.6], [1, -0.4, 0.3]]) {
          const hit = surface(target, local(ox, oy, oz).normalize(), 0.065, 0.1)
          if (!hit?.outside) holes.push(`x ${x} z ${z} จาก ${[ox, oy, oz]}`)
        }
      }
    }
    expect(holes).toEqual([])
  })

  // ช่วงที่กางขาหรือยกสะโพกจนเห็นใต้เชิงกราน
  it.each([
    ['squat', 0], ['squat', 0.5], ['lunge', 0.26], ['push-up', 0], ['plank', 0],
    ['sit-up', 0], ['sit-up', 0.44], ['glute-bridge', 0], ['glute-bridge', 0.45], ['cross', 0.4],
  ])('ใต้เชิงกรานปิดสนิท ไม่เห็นข้างในตัว: %s ที่ %f', (id, t) => {
    const solved = samplePose(exercises.find((e) => e.id === id)!.keyframes, t)
    const surface = surfaceOf(figureOf(solved))
    const turned = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(solved.rotations.pelvis)
    // ครึ่งความกว้างของช่องระหว่างกระดูกนั่งสองข้าง ไล่จากหลังหัวหน่าวไปถึงก้นกบ
    const holes: string[] = []
    for (const [z, width] of [[0.02, 0.008], [0.01, 0.016], [0, 0.024], [-0.015, 0.032], [-0.03, 0.036], [-0.045, 0.036]]) {
      for (const x of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((k) => k * width)) {
        const target = turned(x, -0.035, z).add(solved.joints.pelvis)
        for (const [ox, oz] of [[0, 0], [0, 0.4], [0, 0.8], [0, -0.4], [0, -0.8], [0.35, 0.4], [-0.35, 0.4], [0.35, -0.4], [-0.35, -0.4]]) {
          const hit = surface(target, turned(ox, -1, oz).normalize(), 1, 1.035, FrontSide)
          if (!hit) holes.push(`x ${x.toFixed(3)} z ${z} จาก ${[ox, oz]}`)
        }
      }
    }
    expect(holes).toEqual([])
  })

  it('มองจากด้านหน้าไม่เห็นสีของก้นลอดขาหนีบ', () => {
    const solved = solvePose(stand())
    const seen = seenFrom(figureOf(solved), solved.joints.hipL.clone().setX(0), front, range(0.02, 0.14, 0.004), range(-0.12, 0.08, 0.004))
    expect(seen.flat().filter((t) => t === 'glutes')).toEqual([])
  })

  it('แถบเอ็นข้างต้นขาแคบ และเห็นต้นขาหน้ากับหลังขนาบสองข้าง', () => {
    const solved = solvePose(stand({}, { kind: 'angles', out: 95, fwd: 0, elbow: 5 }))
    // แกนขวางของมุมข้างชี้ไปด้านหลัง
    const rows = seenFrom(figureOf(solved), solved.joints.hipL, side, range(-0.12, 0.12, 0.002), range(-0.3, -0.12, 0.02))
    for (const row of rows) {
      const band = row.filter((t) => t === 'tendon').length * 0.002
      expect(band).toBeGreaterThan(0.015)
      expect(band).toBeLessThan(0.045)
      expect(row.indexOf('quads')).toBeGreaterThan(-1)
      expect(row.indexOf('quads')).toBeLessThan(row.indexOf('tendon'))
      expect(row.lastIndexOf('hamstrings')).toBeGreaterThan(row.lastIndexOf('tendon'))
    }
  })

  it.each([['ยืน', 0], ['ย่อครึ่งทาง', 0.25], ['ย่อสุด', 0.5]])('มุมข้างเห็นก้นคลุมสะโพก ไม่ใช่แผ่นเอ็น: %s', (_name, t) => {
    const solved = samplePose(squat.keyframes, t)
    // แขนอยู่คนละฝั่งกับกล้องในท่าย่อ แต่บังสะโพกตอนยืน จึงกางแขนออก
    const pose = t === 0 ? solvePose(stand({}, { kind: 'angles', out: 95, fwd: 0, elbow: 5 })) : solved
    const surface = surfaceOf(figureOf(pose))
    const seen = range(0.06, 0.11, 0.005).flatMap((up) => range(-0.03, 0.03, 0.005).map((back) => surface(
      new Vector3(0, up, -back).applyQuaternion(pose.rotations.pelvis).add(pose.joints.hipL), side, 1, 1.1)?.tissue))
    expect(seen.filter((x) => x === 'tendon')).toEqual([])
    expect(seen.filter((x) => x === 'glutes').length / seen.length).toBeGreaterThan(0.5)
  })
})

describe('highlight', () => {
  const tints = (figure: Figure) => Object.fromEntries(TISSUES.map((t) => [t, `#${figure.tintOf(t).getHexString()}`])) as Record<Tissue, string>
  const plain = { ...Object.fromEntries([...MUSCLES, 'other'].map((m) => [m, COLORS.muscle])),
    tendon: COLORS.tendon, bone: COLORS.bone, eye: COLORS.bone, iris: COLORS.eye }

  it('เปลี่ยนสีเฉพาะกล้ามเนื้อที่เลือก และค่าว่างคืนสีเดิม', () => {
    const figure = new Figure(COLORS, body)
    expect(tints(figure)).toEqual(plain)
    figure.highlight(['quads', 'glutes'], ['glutes', 'calves'])
    // มัดที่อยู่ทั้งสองกลุ่มใช้สีหลัก
    expect(tints(figure)).toEqual({ ...plain, quads: COLORS.musclePrimary, glutes: COLORS.musclePrimary, calves: COLORS.muscleSecondary })
    figure.highlight(['biceps'], [])
    expect(tints(figure)).toEqual({ ...plain, biceps: COLORS.musclePrimary })
    figure.highlight([], [])
    expect(tints(figure)).toEqual(plain)
  })

  /** shader ที่ส่งให้การ์ดจอ หลังวัสดุแทรกโค้ดของตัวเอง */
  const compiled = (figure: Figure) => {
    const { vertexShader, fragmentShader } = ShaderLib.standard
    const shader = { vertexShader, fragmentShader, uniforms: {} as Record<string, { value: unknown }> }
    ;(skinOf(figure).material as MeshStandardMaterial).onBeforeCompile(shader as never, undefined as never)
    return shader
  }

  it('สีที่เน้นไปถึง shader จริงโดยไม่ต้องสร้างวัสดุใหม่', () => {
    const figure = new Figure(COLORS, body)
    const { uniforms, fragmentShader, vertexShader } = compiled(figure)
    figure.highlight(['quads'], [])
    const value = uniforms.tints.value as Color[]
    expect(value[TISSUES.indexOf('quads')]).toEqual(new Color(COLORS.musclePrimary))
    // three เปลี่ยนชื่อ chunk แล้วการแทรกจะเงียบหาย
    expect(vertexShader).toContain('vPaint = paint;')
    for (const code of ['uniform vec3 tints', 'mix(flesh, tendonTint', 'dFdx(relief)']) expect(fragmentShader).toContain(code)
  })
})

describe('หลายตัวพร้อมกัน', () => {
  it('ใช้รูปทรงร่วมกัน แต่สีและท่าแยกกัน', () => {
    const [a, b] = [figureIn(stand()), figureIn(stand())]
    expect(skinOf(a).geometry.index).toBe(skinOf(b).geometry.index)
    for (const name of ['position', 'normal', 'fiber', 'paint', 'skinIndex', 'skinWeight']) {
      expect(skinOf(a).geometry.getAttribute(name)).toBe(skinOf(b).geometry.getAttribute(name))
    }
    a.highlight(['chest'], ['abs'])
    a.apply(solvePose(stand({ pelvis: { pos: [0, 0.5, 0], pitch: 0 } })))
    expect(b.tintOf('chest')).toEqual(new Color(COLORS.muscle))
    expect(Math.abs(b.lowestY())).toBeLessThan(0.01)
  })

  it('dispose ตัวหนึ่งไม่ปล่อยรูปทรงที่อีกตัวยังใช้', () => {
    const [a, b] = [figureIn(stand()), figureIn(stand())]
    a.setProp('barbell')
    b.setProp('barbell')
    const inUse = new Set<unknown>()
    b.object.traverse((o) => {
      if (o instanceof Mesh) inUse.add(o.geometry.index).add(o.material).add(o.geometry)
        .add(o.geometry.getAttribute('position')).add(o.geometry.getAttribute('normal'))
    })
    // renderer ลบ buffer ของทุก attribute ที่ยังอยู่บน geometry ในจังหวะที่ dispose ถูกเรียก
    const released: unknown[] = []
    const geometries = new Set<Mesh['geometry']>()
    a.object.traverse((o) => {
      if (!(o instanceof Mesh)) return
      geometries.add(o.geometry)
      o.geometry.addEventListener('dispose', () => {
        released.push(o.geometry, o.geometry.index, ...Object.values(o.geometry.attributes))
      })
      ;(o.material as MeshStandardMaterial).addEventListener('dispose', () => released.push(o.material))
    })
    a.dispose()
    expect(geometries.size).toBe(4)
    for (const geometry of geometries) expect(released).toContain(geometry)
    expect(released.filter((r) => r !== null && inUse.has(r))).toEqual([])

    b.apply(solvePose(stand()))
    expect(Math.abs(b.lowestY())).toBeLessThan(0.01)
    expect(Math.abs(figureIn(stand()).lowestY())).toBeLessThan(0.01)
  })
})

describe('มือ', () => {
  const hanging = solvePose(stand({}, { kind: 'angles', out: 0, fwd: 0, elbow: 0 }))
  const withGrip = (value: number) => figureOf({ ...hanging, grip: { L: value, R: 0 } })
  const handOf = (figure: Figure) => {
    const points = posedPoints(figure)
    return points.filter((_, k) => /^(hand|thumb|index|middle|ring|little).*L$/.test(OWNER[k]))
  }
  const height = (points: Vector3[]) => {
    const box = new Box3().setFromPoints(points)
    return box.max.y - box.min.y
  }

  it('กำมือแล้วนิ้วพับเก็บ ส่วนอีกข้างยังแบ', () => {
    expect(height(handOf(withGrip(0)))).toBeGreaterThan(0.17)
    const fist = withGrip(1)
    expect(height(handOf(fist))).toBeLessThan(0.15)
    expect(fist.lowestY('handR')).toBeLessThan(fist.lowestY('handL') - 0.05)
  })

  it('นิ้วขยับต่อเนื่องตามค่ากำ', () => {
    let before = handOf(withGrip(0))
    for (let i = 1; i <= 8; i++) {
      const now = handOf(withGrip(i / 8))
      expect(now.reduce((far, p, k) => Math.max(far, p.distanceTo(before[k])), 0)).toBeLessThan(0.04)
      before = now
    }
  })
})

describe('อุปกรณ์', () => {
  const holding = stand({}, { kind: 'world', wrist: [0.25, 0.8, 0.2], pole: [0, 0, -1], hand: 'gripOver' })
  const uneven = stand({
    armL: { kind: 'world', wrist: [0.28, 1.1, 0.3], pole: [0.3, -1, 0], hand: 'gripOver' },
    armR: { kind: 'world', wrist: [-0.24, 1.0, 0.36], pole: [-0.3, -1, 0], hand: 'gripOver' },
  })
  /** กึ่งกลางช่องที่นิ้วโอบ วัดจากผิวมือจริง */
  const gripCenter = (figure: Figure, side: 'L' | 'R') => {
    const points = posedPoints(figure)
    const fingers = ['index', 'middle', 'ring', 'little'].flatMap((f) => [1, 2, 3].map((k) => `${f}${k}${side}`))
    return new Box3().setFromPoints(points.filter((_, k) => fingers.includes(OWNER[k]))).getCenter(new Vector3())
  }
  const prop = (figure: Figure, name: string) => {
    figure.object.updateMatrixWorld(true)
    return figure.object.getObjectByName(name)
  }

  it.each([['สมมาตร', holding], ['มือไม่เท่ากัน', uneven]])('บาร์เบลอยู่กึ่งกลางระหว่างสองมือในท่า%s', (_name, pose) => {
    const figure = figureIn(pose)
    figure.setProp('barbell')
    const bar = prop(figure, 'barbell')!
    const center = new Box3().setFromObject(bar, true).getCenter(new Vector3())
    const grips = SIDES.map((s) => prop(figure, `grip${s}`)!.getWorldPosition(new Vector3()))
    expect(center.distanceTo(grips[0].clone().lerp(grips[1], 0.5))).toBeLessThan(0.005)
    // แกนบาร์ผ่านมือทั้งสองข้าง
    const axis = new Vector3(1, 0, 0).transformDirection(bar.matrixWorld)
    for (const grip of grips) {
      const offset = grip.clone().sub(center)
      expect(offset.sub(axis.clone().multiplyScalar(offset.dot(axis))).length()).toBeLessThan(0.005)
    }
    // จุดจับอยู่ในอุ้งมือจริง
    SIDES.forEach((s, i) => expect(gripCenter(figure, s).distanceTo(grips[i])).toBeLessThan(0.03))
  })

  it('ทุกนิ้วโอบด้ามพอดี: แตะด้าม ไม่จมเข้าไปในเนื้อด้าม และไม่ลอยห่าง', () => {
    const figure = figureIn(holding)
    figure.setProp('dumbbells')
    const points = posedPoints(figure)
    for (const finger of FINGERS) {
      const gaps = [1, 2, 3].map((k) =>
        gapToProp(prop(figure, 'dumbbellL') as Mesh, points.filter((_, v) => OWNER[v] === `${finger}${k}L`)))
      expect(Math.min(...gaps), `${finger} จมด้าม`).toBeGreaterThan(-0.002)
      expect(Math.min(...gaps), `${finger} แตะด้าม`).toBeLessThan(0.003)
      // ปลายนิ้วทั้งสี่พับกลับมาหาด้าม
      if (finger !== 'thumb') expect(gaps[2], `ปลาย ${finger}`).toBeLessThan(0.008)
    }
  })

  it('บาร์เบลตามมือเมื่อเปลี่ยนท่าหลังหยิบ', () => {
    const figure = figureIn(holding)
    figure.setProp('barbell')
    const before = prop(figure, 'barbell')!.getWorldPosition(new Vector3())
    figure.apply(solvePose(uneven))
    const after = prop(figure, 'barbell')!.getWorldPosition(new Vector3())
    expect(after.y - before.y).toBeGreaterThan(0.15)
  })

  it('ดัมเบลอยู่ในมือทั้งสองข้าง', () => {
    const figure = figureIn(uneven)
    figure.setProp('dumbbells')
    for (const s of SIDES) {
      const center = new Box3().setFromObject(prop(figure, `dumbbell${s}`)!, true).getCenter(new Vector3())
      expect(center.distanceTo(prop(figure, `grip${s}`)!.getWorldPosition(new Vector3()))).toBeLessThan(0.005)
    }
  })

  it('เห็นเฉพาะอุปกรณ์ที่เลือก และ none ไม่เหลืออุปกรณ์', () => {
    const figure = figureIn(holding)
    const visible = () => {
      const names: string[] = []
      figure.object.traverseVisible((o) => { if (/^(barbell|dumbbell)/.test(o.name)) names.push(o.name) })
      return names.sort()
    }
    expect(visible()).toEqual([])
    figure.setProp('dumbbells')
    expect(visible()).toEqual(['dumbbellL', 'dumbbellR'])
    figure.setProp('barbell')
    expect(visible()).toEqual(['barbell'])
    figure.setProp('none')
    expect(visible()).toEqual([])
  })

  it('อุปกรณ์ไม่นับเป็นผิวของตัวละคร', () => {
    const figure = figureIn(stand({}, armDown('fist')))
    const before = figure.lowestY('handL')
    figure.setProp('dumbbells')
    expect(Math.abs(figure.lowestY('handL') - before)).toBeLessThan(0.02)
  })
})

describe('สีในธีม', () => {
  it.each([
    '--figure-muscle', '--figure-tendon', '--figure-bone', '--figure-eye', '--figure-prop', '--muscle-primary', '--muscle-secondary',
  ])('%s มีใน styles.css และเป็นค่าที่ three อ่านได้', (name) => {
    const css = readFileSync('src/styles.css', 'utf8')
    const value = css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]
    // three อ่าน oklch() ไม่ได้
    expect(value).toMatch(/^#[0-9a-f]{6}$/i)
  })
})
