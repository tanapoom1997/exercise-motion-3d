import { BufferAttribute, BufferGeometry, Bone as SkeletonBone, Color, Euler, Group, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three'
import type { ColorRepresentation } from 'three'
import { SIDES, sideSign } from '../rig/skeleton'
import type { Joint, Segment, Side, SolvedPose, Vec3 } from '../rig/types'
import type { Body } from './anatomy'
import { createFlesh } from './material'
import { FINGERS, MUSCLES, TISSUES } from './parts'
import type { Bone, Finger, Muscle, Tissue } from './parts'
import { GRIP } from './grip'
import { getProps, heldProps } from './props'
import type { PropKind } from './props'

/** ชุดสีจากตัวแปรธีม ต้องเป็นรูปแบบที่ three อ่านได้ เช่น `#rrggbb` (`oklch()` ใช้ไม่ได้) */
export type FigureColors = {
  /** `--figure-muscle` กล้ามเนื้อที่ไม่ได้เน้น */
  muscle: ColorRepresentation
  /** `--figure-tendon` */
  tendon: ColorRepresentation
  /** `--figure-bone` */
  bone: ColorRepresentation
  /** `--figure-eye` ม่านตา */
  eye: ColorRepresentation
  /** `--muscle-primary` */
  musclePrimary: ColorRepresentation
  /** `--muscle-secondary` */
  muscleSecondary: ColorRepresentation
  /** `--figure-prop` */
  prop: ColorRepresentation
}

/** ข้อต่อที่เป็นจุดหมุนของกระดูกแต่ละชิ้น */
const JOINT_OF: Partial<Record<Bone, string>> = {
  upperArm: 'shoulder', forearm: 'elbow', forearmTwist: 'elbow', hand: 'wrist',
  thigh: 'hip', shin: 'knee', foot: 'ankle', toes: 'ball', scapula: 'shoulder',
  shoulderHalf: 'shoulder', elbowHalf: 'elbow', hipHalf: 'hip', kneeHalf: 'knee', ankleHalf: 'ankle',
}
/** กระดูกครึ่งทางหมุนอยู่ระหว่างสองท่อนนี้ */
const HALVES: Partial<Record<Bone, [Bone, Bone]>> = {
  shoulderHalf: ['scapula', 'upperArm'], elbowHalf: ['upperArm', 'forearm'],
  hipHalf: ['pelvis', 'thigh'], kneeHalf: ['thigh', 'shin'], ankleHalf: ['shin', 'foot'],
}
/** ท่อนของท่าที่กระดูกแต่ละชิ้นนับรวมอยู่ ใช้หาจุดต่ำสุดของท่อน */
const SEGMENT_OF: Partial<Record<Bone, string>> = {
  scapula: 'chest', forearmTwist: 'forearm', shoulderHalf: 'upperArm', elbowHalf: 'forearm',
  hipHalf: 'thigh', kneeHalf: 'shin', ankleHalf: 'foot',
}

/**
 * มุมพับของแต่ละข้อนิ้ว (องศา) มือซ้าย แกน Z ลบคือพับเข้าหาฝ่ามือ มือเปล่ากำสนิทกว่ามือที่จับด้าม
 * มือที่จับด้ามพับแต่ละนิ้วไม่เท่ากัน เพราะโคนนิ้วโค้งเข้าหาข้อมือทางนิ้วก้อย ส่วนด้ามเป็นเส้นตรง
 * บาร์เบลขนานพื้นแต่มือเอนตามแขนราว 7° นิ้วจึงพับต่างจากดัมเบลเล็กน้อย
 */
type Curl = [Vec3, Vec3, Vec3]
const folded = (a: number, b: number, c: number): Curl => [[0, 0, -a], [0, 0, -b], [0, 0, -c]]
const FIST = folded(85, 105, 68)
const THUMB_OVER: Curl = [[-4, -10, -20], [54, 10, 0], [19, -13, 9]]
const CURL: Record<PropKind, Record<Finger, Curl>> = {
  none: { thumb: [[20, -12, -20], [25, 22, 0], [33, 5, 21]], index: FIST, middle: FIST, ring: FIST, little: FIST },
  dumbbells: {
    thumb: THUMB_OVER,
    index: folded(75, 85, 50), middle: folded(65, 100, 60), ring: folded(43, 104, 50), little: folded(20, 85, 35),
  },
  barbell: {
    thumb: THUMB_OVER,
    index: folded(80, 80, 55), middle: folded(64, 102, 50), ring: folded(40, 104, 48), little: folded(16, 72, 55),
  },
}

const turn = ([x, y, z]: Vec3) =>
  new Quaternion().setFromEuler(new Euler(...[x, y, z].map(MathUtils.degToRad) as Vec3))
/** กลับด้านการหมุนของข้างซ้ายเป็นข้างขวา */
const mirrored = (q: Quaternion, side: Side) => (side === 'R' ? q.set(q.x, -q.y, -q.z, q.w) : q)

/** สะบักหมุนขึ้นตามแขนที่ยกสูงกว่า 40° ช่วยให้ไหล่ไม่พับเมื่อชูแขน */
function scapulaTurn(chest: Quaternion, upperArm: Quaternion, side: Side) {
  const down = new Vector3(0, -1, 0).applyQuaternion(upperArm).applyQuaternion(chest.clone().invert())
  const raised = MathUtils.radToDeg(Math.acos(MathUtils.clamp(-down.y, -1, 1)))
  const angle = MathUtils.degToRad(Math.max(0, raised - 40) * 0.22)
  return chest.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), sideSign(side) * angle))
}

/** ส่วนของการบิดมือเทียบกับปลายแขนรอบแกนยาวของแขน */
function twistOf(forearm: Quaternion, hand: Quaternion) {
  const local = forearm.clone().invert().multiply(hand)
  const twist = new Quaternion(0, local.y, 0, local.w)
  return twist.lengthSq() < 1e-6 ? twist.identity() : twist.normalize()
}

/** geometry ของตัวเองที่ชี้ไปยังข้อมูลส่วนกลาง เพื่อ dispose แยกกันได้ */
function borrow(source: BufferGeometry) {
  const own = new BufferGeometry().setIndex(source.index)
  for (const [name, attribute] of Object.entries(source.attributes)) own.setAttribute(name, attribute)
  return own
}

/**
 * ตัวละครกายวิภาค เพิ่ม `object` เข้าฉากแล้วเรียก `apply` ทุกเฟรม
 * `object` ใช้พิกัดเดียวกับท่า คือพื้นอยู่ที่ y = 0
 */
export class Figure {
  readonly object = new Group()
  readonly #body: Body
  readonly #palette: Record<keyof FigureColors, Color>
  readonly #tints: Color[]
  readonly #flesh: MeshStandardMaterial
  readonly #metal = new MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 })
  readonly #skeleton: Skeleton
  readonly #skin: SkinnedMesh
  readonly #bones = new Map<string, SkeletonBone>()
  readonly #rest = new Map<string, Vector3>()
  readonly #dumbbells: Mesh[] = []
  readonly #barbell: Mesh
  readonly #vertices = new Map<Segment, number[]>()
  #prop: PropKind = 'none'
  #grip: SolvedPose['grip'] = { L: 0, R: 0 }

  constructor(colors: FigureColors, body: Body) {
    this.#body = body
    this.#palette = Object.fromEntries(Object.entries(colors).map(([name, c]) => [name, new Color(c)])) as Record<keyof FigureColors, Color>
    const { material, tints } = createFlesh(this.#palette.tendon)
    this.#flesh = material
    this.#tints = tints
    this.#metal.color.set(colors.prop)

    const bones = body.bones.map(({ name, side = '', rest }) => {
      const bone = new SkeletonBone()
      bone.name = name + side
      bone.position.copy(rest)
      this.#bones.set(bone.name, bone)
      this.#rest.set(bone.name, rest)
      this.object.add(bone)
      return bone
    })
    this.#skeleton = new Skeleton(bones, body.bones.map(({ rest }) => new Matrix4().makeTranslation(rest.clone().negate())))
    this.#skin = new SkinnedMesh(borrow(body.geometry), this.#flesh)
    this.#skin.name = 'body'
    // ขอบเขตของ mesh คิดจากท่ายืน จึงใช้ตัดภาพตอนขยับไม่ได้
    this.#skin.frustumCulled = false
    this.#skin.bind(this.#skeleton, new Matrix4())
    this.object.add(this.#skin)

    this.#barbell = this.#addProp('barbell', getProps().barbell, this.object)
    for (const s of SIDES) {
      const grip = new Group()
      grip.name = `grip${s}`
      grip.position.set(sideSign(s) * GRIP[0], GRIP[1], GRIP[2])
      this.#bones.get(`hand${s}`)!.add(grip)
      this.#dumbbells.push(this.#addProp(`dumbbell${s}`, getProps().dumbbell, grip))
    }
    this.setProp('none')
    this.highlight([], [])
  }

  #addProp(name: string, geometry: BufferGeometry, parent: Group | SkeletonBone) {
    const mesh = new Mesh(borrow(geometry), this.#metal)
    mesh.name = name
    parent.add(mesh)
    return mesh
  }

  /** จัดตัวละครตามท่าที่คำนวณแล้ว */
  apply(pose: SolvedPose) {
    const turns = new Map<string, Quaternion>(Object.entries(pose.rotations))
    for (const s of SIDES) {
      const [forearm, hand] = [pose.rotations[`forearm${s}`], pose.rotations[`hand${s}`]]
      turns.set(`forearmTwist${s}`, forearm.clone().multiply(new Quaternion().slerp(twistOf(forearm, hand), 0.85)))
      turns.set(`scapula${s}`, scapulaTurn(pose.rotations.chest, pose.rotations[`upperArm${s}`], s))
    }
    for (const { name, side = '' } of this.#body.bones) {
      const joint = name in pose.joints ? name : JOINT_OF[name] && JOINT_OF[name] + side
      // ข้อนิ้วต่อจากมือ จัดหลังจากนี้
      if (!joint) continue
      const bone = this.#bones.get(name + side)!
      bone.position.copy(pose.joints[joint as Joint])
      const between = HALVES[name]
      if (between) {
        const [from, to] = between.map((b) => (turns.get(b + side) ?? turns.get(b))!)
        bone.quaternion.slerpQuaternions(from, to, 0.5)
      } else bone.quaternion.copy(turns.get(name + side)!)
    }
    this.#grip = { ...pose.grip }
    this.#curlFingers()
    this.#placeBarbell(pose)
    this.object.updateMatrixWorld(true)
  }

  #curlFingers() {
    const curl = CURL[this.#prop]
    for (const side of SIDES) {
      for (const finger of FINGERS) {
        let parent = `hand${side}`
        curl[finger].forEach((angles, k) => {
          const name = `${finger}${k + 1}${side}`
          const [from, bone] = [this.#bones.get(parent)!, this.#bones.get(name)!]
          const bend = new Quaternion().slerp(mirrored(turn(angles), side), this.#grip[side])
          bone.position.subVectors(this.#rest.get(name)!, this.#rest.get(parent)!).applyQuaternion(from.quaternion).add(from.position)
          bone.quaternion.multiplyQuaternions(from.quaternion, bend)
          parent = name
        })
      }
    }
  }

  #placeBarbell(pose: SolvedPose) {
    const [{ center, axis }] = heldProps('barbell', pose)
    this.#barbell.position.copy(center)
    // มือซ้อนกันพอดีจะไม่มีทิศ ให้คงทิศเดิมไว้
    if (axis.lengthSq() > 0) this.#barbell.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), axis)
  }

  /** เน้นสีกล้ามเนื้อหลักและรอง ส่วนที่เหลือกลับเป็นสีเดิม มัดที่อยู่ทั้งสองกลุ่มใช้สีหลัก */
  highlight(primary: Muscle[], secondary: Muscle[]) {
    const { muscle, tendon, bone, eye, musclePrimary, muscleSecondary } = this.#palette
    const fixed: Partial<Record<Tissue, Color>> = { tendon, bone, eye: bone, iris: eye }
    TISSUES.forEach((tissue, k) => {
      const name = MUSCLES.find((m) => m === tissue)
      this.#tints[k].copy(fixed[tissue] ?? (name && primary.includes(name) ? musclePrimary
        : name && secondary.includes(name) ? muscleSecondary : muscle))
    })
  }

  /** สีที่ใช้กับส่วนหนึ่งของร่างกายอยู่ตอนนี้ */
  tintOf(tissue: Tissue): Color {
    return this.#tints[TISSUES.indexOf(tissue)].clone()
  }

  setProp(kind: PropKind) {
    this.#prop = kind
    this.#barbell.visible = kind === 'barbell'
    for (const dumbbell of this.#dumbbells) dumbbell.visible = kind === 'dumbbells'
    this.#curlFingers()
    this.object.updateMatrixWorld(true)
  }

  /** จุดบนผิวที่ขยับตามท่อนนี้มากที่สุด */
  #verticesOf(segment: Segment) {
    if (this.#vertices.size === 0) {
      const { skinIndex, skinWeight } = this.#body.geometry.attributes
      const segments = this.#body.bones.map(({ name, side = '' }) => {
        const finger = FINGERS.some((f: Finger) => name.startsWith(f))
        return (name === 'scapula' ? 'chest' : (finger ? 'hand' : SEGMENT_OF[name] ?? name) + side) as Segment
      })
      for (let v = 0; v < skinIndex.count; v++) {
        let best = 0
        for (let j = 1; j < 4; j++) if (skinWeight.getComponent(v, j) > skinWeight.getComponent(v, best)) best = j
        const name = segments[skinIndex.getComponent(v, best)]
        if (!this.#vertices.has(name)) this.#vertices.set(name, [])
        this.#vertices.get(name)!.push(v)
      }
    }
    return this.#vertices.get(segment) ?? []
  }

  /** ความสูงของจุดต่ำสุดบนผิวหลัง `apply` ในพิกัดของท่า ไม่นับอุปกรณ์ ไม่ระบุ `segment` คือทั้งตัว */
  lowestY(segment?: Segment): number {
    const { position, skinIndex, skinWeight } = this.#body.geometry.attributes as Record<string, BufferAttribute>
    // แถวความสูงของเมทริกซ์แต่ละกระดูก
    const rows = this.#skeleton.bones.map((bone, k) => {
      const e = new Matrix4().compose(bone.position, bone.quaternion, bone.scale).multiply(this.#skeleton.boneInverses[k]).elements
      return [e[1], e[5], e[9], e[13]]
    })
    const p = position.array
    let lowest = Infinity
    const visit = (v: number) => {
      let y = 0
      for (let j = v * 4; j < v * 4 + 4; j++) {
        const w = skinWeight.array[j] / 255
        if (w === 0) continue
        const row = rows[skinIndex.array[j]]
        y += w * (row[0] * p[v * 3] + row[1] * p[v * 3 + 1] + row[2] * p[v * 3 + 2] + row[3])
      }
      lowest = Math.min(lowest, y)
    }
    if (segment) this.#verticesOf(segment).forEach(visit)
    else for (let v = 0; v < position.count; v++) visit(v)
    return lowest
  }

  /** คืนหน่วยความจำของตัวนี้ โดยตัวละครอื่นยังใช้รูปทรงส่วนกลางต่อได้ */
  dispose() {
    this.object.removeFromParent()
    this.object.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const geometry = o.geometry as BufferGeometry
      // renderer จะลบ buffer ของทุก attribute ที่ยังอยู่บน geometry จึงต้องถอดของส่วนกลางออกก่อน
      geometry.setIndex(null)
      for (const name of Object.keys(geometry.attributes)) geometry.deleteAttribute(name)
      geometry.dispose()
    })
    this.#skeleton.dispose()
    this.#flesh.dispose()
    this.#metal.dispose()
  }
}
