import { BufferAttribute, BufferGeometry, Color, Euler, Group, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import type { ColorRepresentation } from 'three'
import { SEGMENTS, SIDES, sideSign } from '../rig/skeleton'
import type { Joint, Segment, Side, SolvedPose, Vec3 } from '../rig/types'
import { FADE, getBody, GRIP, MUSCLES } from './body'
import type { BodyPart, Hinge, Muscle } from './body'
import { getProps } from './props'
import type { PropKind } from './props'

/** ชุดสีจากตัวแปรธีม ต้องเป็นรูปแบบที่ three อ่านได้ เช่น `#rrggbb` (`oklch()` ใช้ไม่ได้) */
export type FigureColors = {
  /** `--figure-skin` */
  skin: ColorRepresentation
  /** `--muscle-primary` */
  musclePrimary: ColorRepresentation
  /** `--muscle-secondary` */
  muscleSecondary: ColorRepresentation
  /** `--figure-prop` */
  prop: ColorRepresentation
}

/** ข้อต่อที่เป็นจุดเริ่มของแต่ละท่อน */
const ORIGIN = {
  pelvis: 'pelvis', abdomen: 'abdomen', chest: 'chest', neck: 'neck', head: 'head',
  ...Object.fromEntries(SIDES.flatMap((s) => [
    [`upperArm${s}`, `shoulder${s}`], [`forearm${s}`, `elbow${s}`], [`hand${s}`, `wrist${s}`],
    [`thigh${s}`, `hip${s}`], [`shin${s}`, `knee${s}`], [`foot${s}`, `ankle${s}`], [`toes${s}`, `ball${s}`],
  ])),
} as Record<Segment, Joint>

const sideOf = (segment: Segment): Side | undefined => SIDES.find((s) => segment.endsWith(s))

type Surface = { mesh: Mesh<BufferGeometry, MeshStandardMaterial>; part: BodyPart }
type Knuckle = { group: Group; side: Side; hinge: Hinge }
type Bridge = { group: Group; side: Side; from: Segment; to: Segment }

const turn = ([x, y, z]: Vec3) =>
  new Quaternion().setFromEuler(new Euler(...[x, y, z].map(MathUtils.degToRad) as Vec3))
const OPEN = new Quaternion()

/**
 * geometry ของตัวละครหนึ่งตัวที่ชี้ไปยังรูปทรงส่วนกลาง
 * แต่ละตัวมี geometry ของตัวเองเพราะสีของจุดต่างกัน
 */
function borrow(source: { position: BufferAttribute; normal: BufferAttribute; index: BufferAttribute }) {
  return new BufferGeometry()
    .setAttribute('position', source.position)
    .setAttribute('normal', source.normal)
    .setIndex(source.index)
}

/**
 * วัสดุผิวที่ผสมสีผิวกับสีของจุดต่อพิกเซล ตามระยะถึงขอบสีใน attribute `depth`
 * ถ้าผสมที่จุดแทน ขอบสีจะหยักตามรูปสามเหลี่ยม
 */
function createSkin(skin: Color) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.skin = { value: skin }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float depth;\nvarying float vDepth;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDepth = depth;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 skin;\nvarying float vDepth;')
      .replace('#include <color_fragment>',
        `diffuseColor.rgb = mix(skin, vColor.rgb, smoothstep(${-FADE}, ${FADE}, vDepth));`)
  }
  return material
}

/**
 * ตัวละครหุ่นสาธิต เพิ่ม `object` เข้าฉากแล้วเรียก `apply` ทุกเฟรม
 * `object` ใช้พิกัดเดียวกับท่า คือพื้นอยู่ที่ y = 0
 */
export class Figure {
  readonly object = new Group()
  readonly #skin: MeshStandardMaterial
  readonly #metal = new MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 })
  readonly #palette: Record<'skin' | 'primary' | 'secondary', Color>
  readonly #segments = {} as Record<Segment, Group>
  readonly #surfaces = {} as Record<Segment, Surface[]>
  readonly #knuckles: Knuckle[] = []
  readonly #bridges: Bridge[] = []
  readonly #dumbbells: Mesh[] = []
  readonly #barbell: Mesh
  #prop: PropKind = 'none'
  #grip: SolvedPose['grip'] = { L: 0, R: 0 }

  constructor(colors: FigureColors) {
    this.#palette = {
      skin: new Color(colors.skin),
      primary: new Color(colors.musclePrimary),
      secondary: new Color(colors.muscleSecondary),
    }
    this.#skin = createSkin(this.#palette.skin)
    this.#metal.color.set(colors.prop)
    for (const segment of SEGMENTS) this.#addSegment(segment)

    this.#barbell = this.#addProp('barbell', getProps().barbell, this.object)
    for (const s of SIDES) {
      const grip = new Group()
      grip.name = `grip${s}`
      grip.position.set(...GRIP)
      this.#segments[`hand${s}`].add(grip)
      this.#dumbbells.push(this.#addProp(`dumbbell${s}`, getProps().dumbbell, grip))
    }
    this.setProp('none')
    this.highlight([], [])
  }

  #addSegment(segment: Segment) {
    const side = sideOf(segment)
    const group = new Group()
    group.name = segment
    // รูปทรงแขนขาเป็นข้างซ้าย ข้างขวากลับด้านด้วยสเกลติดลบ
    if (side === 'R') group.scale.x = -1
    this.object.add(group)
    this.#segments[segment] = group

    const name = side ? segment.slice(0, -1) : segment
    const hinges = new Map<string, Group>()
    this.#surfaces[segment] = getBody().filter((part) => part.segment === name).map((part) => {
      const geometry = borrow(part)
      geometry.setAttribute('depth', new BufferAttribute(new Float32Array(part.position.count), 1))
      geometry.setAttribute('color', new BufferAttribute(new Float32Array(part.position.count * 3), 3))
      const mesh = new Mesh(geometry, this.#skin)
      mesh.name = part.name

      let parent = group
      if (part.hinge && side) {
        parent = new Group()
        parent.position.set(...part.hinge.pivot)
        hinges.set(part.name, parent)
        ;(hinges.get(part.hinge.parent ?? '') ?? group).add(parent)
        this.#knuckles.push({ group: parent, side, hinge: part.hinge })
      } else if (part.halfwayTo && side) {
        parent = new Group()
        group.add(parent)
        this.#bridges.push({ group: parent, side, from: segment, to: part.halfwayTo })
      }
      parent.add(mesh)
      return { mesh, part }
    })
  }

  #addProp(name: string, geometry: BufferGeometry, parent: Group) {
    const { position, normal } = geometry.attributes as Record<string, BufferAttribute>
    const mesh = new Mesh(borrow({ position, normal, index: geometry.index! }), this.#metal)
    mesh.name = name
    parent.add(mesh)
    return mesh
  }

  /** จัดตัวละครตามท่าที่คำนวณแล้ว */
  apply(pose: SolvedPose) {
    for (const segment of SEGMENTS) {
      const group = this.#segments[segment]
      group.position.copy(pose.joints[ORIGIN[segment]])
      group.quaternion.copy(pose.rotations[segment])
    }
    for (const { group, side, from, to } of this.#bridges) {
      const own = pose.rotations[from]
      group.quaternion.copy(own).invert().multiply(own.clone().slerp(pose.rotations[to], 0.5))
      // พิกัดข้างขวากลับด้านตามแกน X
      if (side === 'R') group.quaternion.set(group.quaternion.x, -group.quaternion.y, -group.quaternion.z, group.quaternion.w)
    }
    this.#grip = { ...pose.grip }
    this.#curlFingers()
    this.#placeBarbell()
    this.object.updateMatrixWorld(true)
  }

  #curlFingers() {
    const curl = this.#prop === 'none' ? 'fist' : 'hold'
    for (const { group, side, hinge } of this.#knuckles) {
      group.quaternion.slerpQuaternions(OPEN, turn(hinge[curl]), this.#grip[side])
    }
  }

  #placeBarbell() {
    const [left, right] = SIDES.map((s) => {
      const hand = this.#segments[`hand${s}`]
      return new Vector3(sideSign(s) * GRIP[0], GRIP[1], GRIP[2]).applyQuaternion(hand.quaternion).add(hand.position)
    })
    this.#barbell.position.lerpVectors(left, right, 0.5)
    const axis = left.sub(right)
    // มือซ้อนกันพอดีจะไม่มีทิศ ให้คงทิศเดิมไว้
    if (axis.lengthSq() > 1e-9) this.#barbell.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), axis.normalize())
  }

  /** เน้นสีกล้ามเนื้อหลักและรอง ส่วนที่เหลือกลับเป็นสีผิว มัดที่อยู่ทั้งสองกลุ่มใช้สีหลัก */
  highlight(primary: Muscle[], secondary: Muscle[]) {
    const tints = MUSCLES.map((muscle) =>
      primary.includes(muscle) ? this.#palette.primary
        : secondary.includes(muscle) ? this.#palette.secondary : undefined)
    for (const { mesh, part } of Object.values(this.#surfaces).flat()) {
      const color = mesh.geometry.getAttribute('color') as BufferAttribute
      const depth = mesh.geometry.getAttribute('depth') as BufferAttribute
      for (let i = 0; i < color.count; i++) {
        const own = tints[part.muscle[i]]
        const other = tints[part.beside[i]]
        const edge = part.edge[i]
        const gap = part.gap[i]
        // ระยะติดลบต่อเนื่องไปในมัดที่ไม่เน้น ขอบสีจึงเรียบ ส่วนมัดสีเดียวกันไม่ต้องมีเส้นคั่น
        depth.array[i] = !own ? Math.min(edge, -gap - 2 * FADE) : own === other ? edge : Math.min(edge, gap - 2 * FADE)
        ;(own ?? other ?? this.#palette.skin).toArray(color.array, i * 3)
      }
      color.needsUpdate = true
      depth.needsUpdate = true
    }
  }

  setProp(kind: PropKind) {
    this.#prop = kind
    this.#barbell.visible = kind === 'barbell'
    for (const dumbbell of this.#dumbbells) dumbbell.visible = kind === 'dumbbells'
    // มือเปล่ากำสนิทกว่ามือที่จับด้าม
    this.#curlFingers()
    this.object.updateMatrixWorld(true)
  }

  /** ความสูงของจุดต่ำสุดบนผิวหลัง `apply` ในพิกัดของท่า ไม่นับอุปกรณ์ ไม่ระบุ `segment` คือทั้งตัว */
  lowestY(segment?: Segment): number {
    const surfaces = segment ? this.#surfaces[segment] : Object.values(this.#surfaces).flat()
    const toPose = this.object.matrixWorld.clone().invert()
    const matrix = new Matrix4()
    let lowest = Infinity
    for (const { mesh, part } of surfaces) {
      const e = matrix.multiplyMatrices(toPose, mesh.matrixWorld).elements
      const p = part.position.array
      for (let i = 0; i < p.length; i += 3) {
        lowest = Math.min(lowest, e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13])
      }
    }
    return lowest
  }

  /** คืนหน่วยความจำของตัวนี้ โดยตัวละครอื่นยังใช้รูปทรงส่วนกลางต่อได้ */
  dispose() {
    this.object.removeFromParent()
    this.object.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const geometry = o.geometry as BufferGeometry
      // renderer จะลบ buffer ของทุก attribute ที่ยังอยู่บน geometry จึงต้องถอดของส่วนกลางออกก่อน
      geometry.setIndex(null).deleteAttribute('position').deleteAttribute('normal')
      geometry.dispose()
    })
    this.#skin.dispose()
    this.#metal.dispose()
  }
}
