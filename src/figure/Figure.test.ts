/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { Box3, BufferAttribute, Color, MathUtils, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { BALL_Y, SIDES, STANDING_HIP } from '../rig/skeleton'
import { squat } from '../exercises/squat'
import { samplePose, solvePose, symmetric } from '../rig/solve'
import type { ArmPose, Hand, LegPose, Pose, Segment, SolvedPose } from '../rig/types'
import { muscleWeight } from '../test/mesh'
import { FADE, getBody, MUSCLES } from './body'
import type { Muscle } from './body'
import { Figure } from './Figure'
import type { FigureColors } from './Figure'

const COLORS: FigureColors = {
  skin: '#c8c8c8', musclePrimary: '#ff5030', muscleSecondary: '#804030', prop: '#606870',
}
const armDown = (hand: Hand = 'follow'): ArmPose => ({ kind: 'angles', out: 8, fwd: 0, elbow: 5, hand })
const planted: LegPose = { ball: [0.1, BALL_Y, 0.13], pitch: 0, knee: [0, 0, 1] }
const stand = (over: Partial<Pose> = {}, arm = armDown(), leg = planted): Pose => ({
  ...symmetric({ pelvis: { pos: [0, STANDING_HIP - 0.005, 0], pitch: 0 }, abdomen: 0, chest: 0, neck: 0, arm, leg }),
  ...over,
})
const figureIn = (pose: Pose, colors = COLORS) => {
  const figure = new Figure(colors)
  figure.apply(solvePose(pose))
  return figure
}

type Skin = Mesh<Mesh['geometry'], MeshStandardMaterial>
/** mesh ของผิวตัวละคร ไม่รวมอุปกรณ์ */
const skins = (figure: Figure, segment?: Segment): Skin[] => {
  const found: Skin[] = []
  figure.object.updateMatrixWorld(true)
  figure.object.traverse((o) => {
    if (!(o instanceof Mesh) || !o.geometry.hasAttribute('color')) return
    let owner = o.parent
    while (owner && owner.parent !== figure.object) owner = owner.parent
    if (!segment || owner?.name === segment) found.push(o as Skin)
  })
  return found
}
const partOf = (mesh: Skin) => getBody().find((p) => p.name === mesh.name)!
/** สีที่เห็นจริงที่แต่ละจุด ผสมแบบเดียวกับ shader */
const colorsOf = (figure: Figure) => skins(figure).map((mesh) => {
  const depth = mesh.geometry.getAttribute('depth').array
  const skin = new Color(COLORS.skin).toArray()
  return Array.from(mesh.geometry.getAttribute('color').array, (c, i) =>
    MathUtils.lerp(skin[i % 3], c, MathUtils.smoothstep(depth[Math.floor(i / 3)], -FADE, FADE)))
})
const worldPoints = (mesh: Skin) => {
  const position = mesh.geometry.getAttribute('position')
  return Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld))
}
const centerOf = (figure: Figure, muscle: Muscle, side: 'L' | 'R' = 'L') => {
  const points = skins(figure).flatMap((mesh) => {
    const part = partOf(mesh)
    return worldPoints(mesh).filter((p, i) =>
      muscleWeight(part, i) > 0.5 && MUSCLES[part.muscle[i]] === muscle && (side === 'L' ? p.x > 0 : p.x < 0))
  })
  return points.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(points.length)
}

describe('ท่าทางของตัวละคร', () => {
  it('ยืนตรงแล้วเท้าแตะพื้นพอดีและสูงราว 1.76 ม.', () => {
    const figure = figureIn(stand())
    expect(Math.abs(figure.lowestY())).toBeLessThan(0.01)
    for (const s of SIDES) {
      expect(Math.abs(figure.lowestY(`foot${s}`))).toBeLessThan(0.01)
      expect(Math.abs(figure.lowestY(`toes${s}`))).toBeLessThan(0.01)
    }
    const top = Math.max(...skins(figure, 'head').flatMap((m) => worldPoints(m).map((p) => p.y)))
    expect(top).toBeGreaterThan(1.73)
    expect(top).toBeLessThan(1.79)
  })

  it('lowestY ตรงกับจุดต่ำสุดของผิวที่วาดจริงในท่าที่หมุนทุกท่อน', () => {
    const figure = figureIn(stand({
      pelvis: { pos: [0, 0.8, 0], pitch: 40, yaw: 30 }, twist: 30, lean: 10,
      armL: { kind: 'angles', out: 30, fwd: 70, elbow: 80, hand: 'fist' },
    }))
    const drawn = (segment?: Segment) =>
      Math.min(...skins(figure, segment).flatMap((m) => worldPoints(m).map((p) => p.y)))
    expect(figure.lowestY()).toBeCloseTo(drawn(), 5)
    for (const s of ['handL', 'head', 'forearmR', 'footL'] as const) {
      expect(figure.lowestY(s), s).toBeCloseTo(drawn(s), 5)
    }
    // ใช้พิกัดของท่า จึงไม่ขึ้นกับตำแหน่งที่วางตัวละครในฉาก
    const before = figure.lowestY()
    figure.object.position.y = 2
    figure.object.updateMatrixWorld(true)
    expect(figure.lowestY()).toBeCloseTo(before, 5)
  })

  it('ฝ่าเท้าราบเสมอพื้นตั้งแต่ส้นถึงจมูกเท้า', () => {
    const figure = figureIn(stand({ pelvis: { pos: [0, STANDING_HIP - 0.02, 0], pitch: 0 } }))
    const sole = skins(figure, 'footL').flatMap(worldPoints)
    expect(Math.min(...sole.map((p) => p.y))).toBeGreaterThan(-0.002)
    const touching = sole.filter((p) => p.y < 0.002).map((p) => p.z)
    expect(Math.max(...touching) - Math.min(...touching)).toBeGreaterThan(0.12)
  })

  it('ยกส้นเท้าแล้วผิวเท้าไม่จมพื้น และนิ้วเท้ายังแตะพื้น', () => {
    const figure = figureIn(stand({}, armDown(), { ...planted, pitch: 45 }))
    expect(figure.lowestY()).toBeGreaterThan(-0.01)
    expect(Math.abs(figure.lowestY('toesL'))).toBeLessThan(0.01)
  })

  it('ผิวซ้ายขวาสะท้อนกันในท่าสมมาตร', () => {
    const figure = figureIn(stand({ pelvis: { pos: [0, 0.6, -0.15], pitch: 30 } }, armDown('fist')))
    for (const name of ['upperArm', 'forearm', 'hand', 'thigh', 'shin', 'foot', 'toes'] as const) {
      const left = skins(figure, `${name}L`).flatMap(worldPoints)
      const right = skins(figure, `${name}R`).flatMap(worldPoints)
      expect(right).toHaveLength(left.length)
      const worst = Math.max(...left.map((p, i) => right[i].distanceTo(new Vector3(-p.x, p.y, p.z))))
      expect(worst, name).toBeLessThan(1e-4)
    }
    for (const name of ['pelvis', 'abdomen', 'chest', 'neck', 'head'] as const) {
      const box = new Box3().setFromPoints(skins(figure, name).flatMap(worldPoints))
      expect(box.min.x, name).toBeCloseTo(-box.max.x, 3)
    }
  })

  it('กล้ามเนื้ออยู่ถูกที่บนร่างกาย', () => {
    const figure = figureIn(stand())
    const at = Object.fromEntries(MUSCLES.map((m) => [m, centerOf(figure, m)])) as Record<Muscle, Vector3>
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

describe('ข้อต่อ', () => {
  /** ระยะจากข้อต่อถึงผิวนอกสุดที่มองเห็น ในทิศที่ผิวใกล้ข้อต่อที่สุด */
  const thinnest = (figure: Figure, solved: SolvedPose, joint: keyof SolvedPose['joints'], segments: Segment[]) => {
    const meshes = segments.flatMap((s) => skins(figure, s))
    const center = solved.joints[joint]
    let least = Infinity
    for (let i = 0; i < 150; i++) {
      // กระจายทิศให้ทั่วทรงกลม (Fibonacci sphere)
      const y = 1 - (2 * (i + 0.5)) / 150
      const angle = i * Math.PI * (3 - Math.sqrt(5))
      const out = new Vector3(Math.cos(angle) * Math.sqrt(1 - y * y), y, Math.sin(angle) * Math.sqrt(1 - y * y))
      const ray = new Raycaster(center.clone().addScaledVector(out, 1), out.clone().negate(), 0, 1)
      const [hit] = ray.intersectObjects(meshes, false)
      least = Math.min(least, hit ? 1 - hit.distance : 0)
    }
    return least
  }

  it('งอเข่าและศอก 120° แล้วไม่เห็นช่องว่าง', () => {
    const bent = stand({}, { kind: 'angles', out: 20, fwd: 30, elbow: 120 }, planted)
    const solved = solvePose(bent)
    // พับหน้าแข้งไปด้านหลัง 120° โดยไม่ผ่าน IK
    const shin = solved.rotations.thighL.clone().multiply(
      solved.rotations.shinL.clone().setFromAxisAngle(new Vector3(1, 0, 0), (120 * Math.PI) / 180))
    solved.rotations.shinL.copy(shin)
    const figure = new Figure(COLORS)
    figure.apply(solved)
    expect(thinnest(figure, solved, 'elbowL', ['upperArmL', 'forearmL'])).toBeGreaterThan(0.03)
    expect(thinnest(figure, solved, 'kneeL', ['thighL', 'shinL'])).toBeGreaterThan(0.045)
  })

  it('บิด ก้ม และเอียงลำตัวแล้วไม่เห็นช่องว่าง', () => {
    const pose = stand({ pelvis: { pos: [0, 0.8, 0], pitch: 10, yaw: -35 }, abdomen: 20, chest: 20, neck: -20, twist: -40, lean: 12 })
    const solved = solvePose(pose)
    const figure = figureIn(pose)
    expect(thinnest(figure, solved, 'abdomen', ['pelvis', 'abdomen'])).toBeGreaterThan(0.06)
    expect(thinnest(figure, solved, 'chest', ['abdomen', 'chest'])).toBeGreaterThan(0.06)
    expect(thinnest(figure, solved, 'neck', ['chest', 'neck'])).toBeGreaterThan(0.045)
    expect(thinnest(figure, solved, 'head', ['neck', 'head'])).toBeGreaterThan(0.045)
  })

  it('ยกแขนเหนือศีรษะและงอสะโพกลึกแล้วไม่เห็นช่องว่าง', () => {
    const pose = stand({ pelvis: { pos: [0, 0.42, -0.2], pitch: 35 } }, { kind: 'angles', out: 0, fwd: 175, elbow: 0 })
    const solved = solvePose(pose)
    const figure = figureIn(pose)
    expect(thinnest(figure, solved, 'shoulderL', ['chest', 'upperArmL'])).toBeGreaterThan(0.04)
    expect(thinnest(figure, solved, 'hipL', ['pelvis', 'thighL'])).toBeGreaterThan(0.07)
  })
})

describe('ก้นตอนย่อ', () => {
  const squatting = [['ครึ่งทาง', 0.25], ['เกือบสุด', 0.35], ['ล่างสุด', 0.5]] as const
  const DIRECTIONS = 25
  /** ผิวนอกสุดด้านหลังสะโพก ไล่จากแนวหลังของสะโพกไปแนวหลังของต้นขา `aside` คือเบนออกข้างกี่องศา */
  const hipAt = (t: number) => {
    const solved = samplePose(squat.keyframes, t)
    const figure = new Figure(COLORS)
    figure.apply(solved)
    const meshes = [...skins(figure, 'pelvis'), ...skins(figure, 'thighL')]
    const behind = (segment: Segment) =>
      new Vector3(0, 0, -1).applyQuaternion(solved.rotations[segment]).setX(0).normalize()
    const [from, to] = [behind('pelvis'), behind('thighL')]
    const hip = solved.joints.hipL
    return (direction: number, aside: number) => {
      const out = from.clone().lerp(to, direction / (DIRECTIONS - 1)).normalize()
        .multiplyScalar(Math.cos(MathUtils.degToRad(aside))).setX(Math.sin(MathUtils.degToRad(aside)))
      const ray = new Raycaster(hip.clone().addScaledVector(out, 0.2), out.clone().negate(), 0, 0.2)
      const [hit] = ray.intersectObjects(meshes, false)
      const part = partOf(hit.object as Skin)
      const isGlute = [hit.face!.a, hit.face!.b, hit.face!.c].every((v) =>
        MUSCLES[part.muscle[v]] === 'glutes' && muscleWeight(part, v) > 0.5)
      return { radius: 0.2 - hit.distance, isGlute }
    }
  }
  const everyDirection = Array.from({ length: DIRECTIONS }, (_, i) => i)

  it.each(squatting)('ผิวไม่มีร่องหรือขั้นระหว่างสะโพกกับต้นขา: %s', (_name, t) => {
    const surface = hipAt(t)
    const radii = everyDirection.map((i) => surface(i, 0).radius)
    expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(0.005)
  })

  it.each(squatting)('สีก้นต่อเนื่องไปถึงด้านข้างสะโพกโดยไม่มีสีผิวแทรก: %s', (_name, t) => {
    const surface = hipAt(t)
    for (const aside of [0, 25, 50]) {
      expect(everyDirection.map((i) => surface(i, aside).isGlute), `เบนออก ${aside}°`).not.toContain(false)
    }
  })
})

describe('highlight', () => {
  const expected = (muscle: Muscle) => (figure: Figure) =>
    skins(figure).map((mesh) => {
      const part = partOf(mesh)
      return Array.from(part.muscle, (m, i) => MUSCLES[m] === muscle && muscleWeight(part, i) > 0)
    })
  const changed = (before: number[][], after: number[][]) =>
    before.map((mesh, m) =>
      Array.from({ length: mesh.length / 3 }, (_, i) =>
        [0, 1, 2].some((c) => mesh[i * 3 + c] !== after[m][i * 3 + c])))

  it('เปลี่ยนสีเฉพาะจุดของกล้ามเนื้อที่เลือก และค่าว่างคืนสีเดิม', () => {
    const figure = figureIn(stand())
    const before = colorsOf(figure)
    figure.highlight(['quads'], [])
    expect(changed(before, colorsOf(figure))).toEqual(expected('quads')(figure))
    figure.highlight([], [])
    expect(colorsOf(figure)).toEqual(before)
  })

  /** สีของจุดที่อยู่กลางมัดกล้ามเนื้อ ซึ่งไม่ปนสีผิว */
  const pureColor = (figure: Figure, muscle: Muscle) => {
    for (const mesh of skins(figure)) {
      const part = partOf(mesh)
      const i = part.muscle.findIndex((m, k) => MUSCLES[m] === muscle && muscleWeight(part, k) === 1)
      if (i >= 0) return new Color().fromBufferAttribute(mesh.geometry.getAttribute('color') as BufferAttribute, i)
    }
    throw new Error(`ไม่พบจุดกลางของ ${muscle}`)
  }
  const near = (a: Color, b: string) => {
    const c = new Color(b)
    return Math.max(Math.abs(a.r - c.r), Math.abs(a.g - c.g), Math.abs(a.b - c.b))
  }

  it('ใช้สีหลักและสีรองตามชุดสีที่รับมา โดยมัดที่อยู่ทั้งสองกลุ่มใช้สีหลัก', () => {
    const figure = figureIn(stand())
    figure.highlight(['quads', 'glutes'], ['glutes', 'calves'])
    expect(near(pureColor(figure, 'quads'), COLORS.musclePrimary as string)).toBeLessThan(1e-3)
    expect(near(pureColor(figure, 'glutes'), COLORS.musclePrimary as string)).toBeLessThan(1e-3)
    expect(near(pureColor(figure, 'calves'), COLORS.muscleSecondary as string)).toBeLessThan(1e-3)
  })

  it('ขอบระหว่างมัดที่เน้นกับมัดข้างเคียงที่ไม่เน้น เปลี่ยนสีต่อเนื่องตามระยะบนผิว', () => {
    const figure = figureIn(stand())
    figure.highlight(['quads', 'glutes'], ['lowerBack', 'abs'])
    let crossings = 0
    let steep = 0
    for (const mesh of skins(figure)) {
      const depth = mesh.geometry.getAttribute('depth').array
      const position = mesh.geometry.getAttribute('position')
      const tri = mesh.geometry.index!.array
      for (let t = 0; t < tri.length; t += 3) {
        const [a, b] = [tri[t], tri[t + 1]]
        if (depth[a] < 0 === depth[b] < 0) continue
        const length = new Vector3().fromBufferAttribute(position, a).distanceTo(new Vector3().fromBufferAttribute(position, b))
        crossings++
        if (Math.abs(depth[a] - depth[b]) > 2 * length) steep++
      }
    }
    expect(crossings).toBeGreaterThan(200)
    expect(steep / crossings).toBeLessThan(0.02)
    // มัดที่ติดกันและใช้สีเดียวกันไม่มีเส้นสีผิวคั่น
    const glute = skins(figure, 'thighL').find((m) => m.name === 'thigh')!
    const part = partOf(glute)
    const between = Array.from(part.gap).flatMap((gap, i) =>
      gap < 0.004 && part.edge[i] > 0.008
      && ['quads', 'glutes'].includes(MUSCLES[part.muscle[i]]) && ['quads', 'glutes'].includes(MUSCLES[part.beside[i]])
        ? [glute.geometry.getAttribute('depth').getX(i)] : [])
    for (const depth of between) expect(depth).toBeGreaterThan(FADE)
  })

  it('เรียกซ้ำแล้วไม่เหลือสีของมัดเดิม', () => {
    const figure = figureIn(stand())
    const other = figureIn(stand())
    figure.highlight(['quads'], ['abs'])
    figure.highlight(['biceps'], [])
    other.highlight(['biceps'], [])
    expect(colorsOf(figure)).toEqual(colorsOf(other))
  })
})

describe('หลายตัวพร้อมกัน', () => {
  it('ใช้รูปทรงร่วมกัน แต่สีและท่าแยกกัน', () => {
    const a = figureIn(stand())
    const b = figureIn(stand())
    const meshes = [skins(a), skins(b)]
    meshes[0].forEach((mesh, i) => {
      expect(mesh.geometry.getAttribute('position')).toBe(meshes[1][i].geometry.getAttribute('position'))
      expect(mesh.geometry.index).toBe(meshes[1][i].geometry.index)
    })
    const before = colorsOf(b)
    a.highlight(['chest'], ['abs'])
    a.apply(solvePose(stand({ pelvis: { pos: [0, 0.5, 0], pitch: 0 } })))
    expect(colorsOf(b)).toEqual(before)
    expect(Math.abs(b.lowestY())).toBeLessThan(0.01)
  })

  it('dispose ตัวหนึ่งไม่ปล่อยรูปทรงที่อีกตัวยังใช้', () => {
    const a = figureIn(stand())
    const b = figureIn(stand())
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
    for (const geometry of geometries) expect(released).toContain(geometry)
    expect(released.filter((r) => r !== null && inUse.has(r))).toEqual([])

    b.apply(solvePose(stand()))
    b.highlight(['quads'], [])
    expect(Math.abs(b.lowestY())).toBeLessThan(0.01)
    expect(Math.abs(figureIn(stand()).lowestY())).toBeLessThan(0.01)
  })
})

describe('มือ', () => {
  const spread = (figure: Figure) => {
    const box = new Box3().setFromPoints(skins(figure, 'handL').flatMap(worldPoints))
    return box.max.y - box.min.y
  }
  const withGrip = (value: number) => {
    const solved = solvePose(stand({}, { kind: 'angles', out: 0, fwd: 0, elbow: 0 }))
    const figure = new Figure(COLORS)
    figure.apply({ ...solved, grip: { L: value, R: 0 } })
    return figure
  }

  it('กำมือแล้วนิ้วพับเก็บ ส่วนอีกข้างยังแบ', () => {
    expect(spread(withGrip(0))).toBeGreaterThan(0.16)
    const fist = withGrip(1)
    expect(spread(fist)).toBeLessThan(0.145)
    expect(fist.lowestY('handR')).toBeLessThan(fist.lowestY('handL') - 0.05)
  })

  it('นิ้วขยับต่อเนื่องตามค่ากำ', () => {
    let before = skins(withGrip(0), 'handL').flatMap(worldPoints)
    for (let i = 1; i <= 20; i++) {
      const now = skins(withGrip(i / 20), 'handL').flatMap(worldPoints)
      expect(Math.max(...now.map((p, k) => p.distanceTo(before[k])))).toBeLessThan(0.02)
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
  const gripCenter = (figure: Figure, side: 'L' | 'R') =>
    new Box3().setFromPoints(skins(figure, `hand${side}`).filter((m) => m.name.startsWith('finger')).flatMap(worldPoints))
      .getCenter(new Vector3())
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
  it.each(['--figure-skin', '--figure-prop', '--muscle-primary', '--muscle-secondary'])(
    '%s มีใน styles.css และเป็นค่าที่ three อ่านได้', (name) => {
      const css = readFileSync('src/styles.css', 'utf8')
      const value = css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]
      // three อ่าน oklch() ไม่ได้
      expect(value).toMatch(/^#[0-9a-f]{6}$/i)
    })
})
