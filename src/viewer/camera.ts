import { Box3, MathUtils, Vector3 } from 'three'
import type { CameraView } from '../exercises/types'
import { heldProps } from '../figure/props'
import type { PropKind } from '../figure/props'
import { BODY, SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Keyframe, SolvedPose } from '../rig/types'

const UP = new Vector3(0, 1, 0)

/** ระยะจากข้อมือถึงโคนนิ้ว (เมตร) */
const KNUCKLES = 0.1
/** ระยะจากข้อเท้าไปถึงกระดูกส้นเท้า ซึ่งยื่นไปข้างหลังเลยข้อต่อ */
const HEEL = 0.03

/** ทิศจากตัวละครไปหากล้อง เป็นองศา: หมุนรอบตัวจากด้านหน้าไปทางซ้ายของตัวละคร และความสูง */
const VIEWS: Record<CameraView, { around: number; above: number }> = {
  front: { around: 0, above: 6 },
  threeQuarter: { around: 38, above: 10 },
  side: { around: 90, above: 6 },
  back: { around: 180, above: 8 },
}

export function viewDirection(view: CameraView): Vector3 {
  const { around, above } = VIEWS[view]
  return new Vector3().setFromSphericalCoords(1, MathUtils.degToRad(90 - above), MathUtils.degToRad(around))
}

/** ที่ว่างรอบอุปกรณ์ (เมตร) น้อยกว่าของตัวละคร เพราะรู้ขอบที่แท้จริง */
const PROP_MARGIN = 0.03

/** ที่ว่างรอบข้อต่อ (เมตร) เพราะข้อต่ออยู่ในเนื้อ จึงเผื่อความหนาของตัวและความยาวนิ้ว */
const BODY_MARGIN = 0.1

/** จุดปลายของร่างกายในท่าหนึ่ง */
function bodyPoints({ joints, rotations }: SolvedPose): Vector3[] {
  const crown = new Vector3(0, BODY.head, 0).applyQuaternion(rotations.head).add(joints.head)
  const knuckles = SIDES.map((s) =>
    new Vector3(0, -KNUCKLES, 0).applyQuaternion(rotations[`hand${s}`]).add(joints[`wrist${s}`]))
  const heels = SIDES.map((s) =>
    new Vector3(0, 0, -HEEL).applyQuaternion(rotations[`foot${s}`]).add(joints[`ankle${s}`]))
  return [...Object.values(joints), crown, ...knuckles, ...heels]
}

/** กล่องที่ครอบแผ่นกลมแต่ละแผ่นของอุปกรณ์ในท่าหนึ่ง */
const propBoxes = (equipment: PropKind, pose: SolvedPose): Box3[] =>
  heldProps(equipment, pose).flatMap(({ discs, center, axis }) => discs.map(({ radius, width, at }) => {
    // ครึ่งของกล่องที่ครอบแผ่นกลมเอียงตามแกนด้าม
    const half = new Vector3(...axis.toArray().map((a) => Math.abs(a) * width / 2 + radius * Math.sqrt(Math.max(0, 1 - a * a))))
    const middle = center.clone().addScaledVector(axis, at)
    return new Box3(middle.clone().sub(half), middle.add(half))
  }))

/** จุดปลายของตัวละครหรืออุปกรณ์ พร้อมที่ว่างที่ต้องเผื่อรอบจุดนั้น */
export type Extent = { at: Vector3; margin: number }

const extentsOf = (pose: SolvedPose, equipment: PropKind): Extent[] => [
  ...bodyPoints(pose).map((at) => ({ at, margin: BODY_MARGIN })),
  ...propBoxes(equipment, pose).flatMap(cornersOf).map((at) => ({ at, margin: PROP_MARGIN })),
]

/** จำนวนช่วงเวลาที่ดูต่อรอบ ถี่พอให้เจอจุดสูงสุดของการกระโดด */
const SAMPLES = 24

/** จุดปลายทุกจุดตลอดรอบของท่า */
export const motionExtents = (keyframes: Keyframe[], equipment: PropKind = 'none'): Extent[] =>
  Array.from({ length: SAMPLES }, (_, i) => extentsOf(samplePose(keyframes, i / SAMPLES), equipment)).flat()

/** กล่องที่ครอบตัวละครและอุปกรณ์ตลอดรอบของท่า โดยพื้นอยู่ที่ y = 0 */
export function motionBounds(keyframes: Keyframe[], equipment: PropKind = 'none'): Box3 {
  const bounds = new Box3()
  const props = new Box3()
  for (let i = 0; i < SAMPLES; i++) {
    const pose = samplePose(keyframes, i / SAMPLES)
    for (const point of bodyPoints(pose)) bounds.expandByPoint(point)
    for (const box of propBoxes(equipment, pose)) props.union(box)
  }
  bounds.expandByScalar(BODY_MARGIN)
  if (!props.isEmpty()) bounds.union(props.expandByScalar(PROP_MARGIN))
  bounds.min.y = 0
  return bounds
}

const cornersOf = ({ min, max }: Box3) => [min.x, max.x].flatMap((x) =>
  [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new Vector3(x, y, z))))

/** แกนของภาพเมื่อมองจาก `direction` และครึ่งความกว้างกับความสูงของภาพที่ระยะ 1 เมตร */
function frustum(direction: Vector3, fov: number, aspect: number) {
  const right = UP.clone().cross(direction).normalize()
  const tanY = Math.tan(MathUtils.degToRad(fov / 2))
  return { right, above: direction.clone().cross(right), tanX: tanY * aspect, tanY }
}

/**
 * จุดที่ชิดขอบภาพที่สุดทางบวกและทางลบของ `axis`
 * รวมผลของความใกล้กล้องแล้ว จึงบอกได้ทั้งระยะที่ใกล้ที่สุดและแนวกลางของแกนนั้น
 */
function reach(extents: Extent[], axis: Vector3, direction: Vector3, tan: number): [number, number] {
  let [plus, minus] = [-Infinity, -Infinity]
  for (const { at, margin } of extents) {
    const [side, near] = [at.dot(axis), margin + at.dot(direction) * tan]
    plus = Math.max(plus, near + side)
    minus = Math.max(minus, near - side)
  }
  return [plus, minus]
}

/** ทิศรอบตัวทุก 15° ที่ความสูงของมุมกล้องต่ำสุดและสูงสุด */
const AROUND = [6, 10].flatMap((above) => Array.from({ length: 24 }, (_, i) =>
  new Vector3().setFromSphericalCoords(1, MathUtils.degToRad(90 - above), MathUtils.degToRad(i * 15))))

/**
 * จุดหมุนและระยะกล้องที่เห็นครบตลอดรอบของท่า แม้ลากหมุนไปรอบตัว
 * ดูจากจุดปลายจริงแทนมุมกล่องที่ครอบทั้งรอบ เพราะท่าที่ทั้งนอนและกระโดดมีมุมกล่องที่ว่างเปล่า
 */
export function frameOrbit(extents: Extent[], center: Vector3, fov: number, aspect: number): { target: Vector3; distance: number } {
  const views = AROUND.map((direction) => ({ direction, ...frustum(direction, fov, aspect) }))
  // เลื่อนจุดหมุนขึ้นลงให้ที่ว่างบนกับล่างเท่ากัน ส่วนแนวราบคงไว้กลางตัว ภาพจึงไม่เหวี่ยงเมื่อหมุน
  const heights = views.map(({ direction, above, tanY }) => reach(extents, above, direction, tanY))
  const [top, bottom] = [0, 1].map((i) => Math.max(...heights.map((h) => h[i])))
  const target = center.clone().setY((top - bottom) / 2)
  const distances = views.flatMap(({ direction, right, above, tanX, tanY }) =>
    ([[right, tanX], [above, tanY]] as const).map(([axis, tan]) => {
      const [plus, minus] = reach(extents, axis, direction, tan)
      const middle = target.dot(axis)
      return Math.max(plus - middle, minus + middle) / tan - target.dot(direction)
    }))
  return { target, distance: Math.max(...distances) }
}

/** ถอยกล้องจากระยะพอดีกรอบ ให้มือเท้าไม่ชนขอบภาพ */
const CARD_SPACE = 1.08

/** ตำแหน่งกล้องที่มองจาก `direction` แล้วท่านิ่งหนึ่งท่าเต็มกรอบและอยู่กลางภาพ */
export function framePose(pose: SolvedPose, equipment: PropKind, direction: Vector3, fov: number, aspect: number): Vector3 {
  const { right, above, tanX, tanY } = frustum(direction, fov, aspect)
  const extents = extentsOf(pose, equipment)
  const fit = (axis: Vector3, tan: number) => {
    const [plus, minus] = reach(extents, axis, direction, tan)
    return { center: (plus - minus) / 2, distance: (plus + minus) / 2 / tan }
  }
  const [across, up] = [fit(right, tanX), fit(above, tanY)]
  return new Vector3()
    .addScaledVector(right, across.center).addScaledVector(above, up.center)
    .addScaledVector(direction, Math.max(across.distance, up.distance) * CARD_SPACE)
}

/** ระยะจาก `target` ที่เห็นครบทั้งกล่องพอดีจอ ไม่ระบุคือกลางกล่อง `fov` คือมุมแนวตั้งเป็นองศา */
export function fitDistance(
  bounds: Box3, direction: Vector3, fov: number, aspect: number, target = bounds.getCenter(new Vector3()),
): number {
  const { right, above, tanX, tanY } = frustum(direction, fov, aspect)
  return Math.max(...cornersOf(bounds).map((at) => {
    const corner = at.sub(target)
    const spread = Math.max(Math.abs(corner.dot(right)) / tanX, Math.abs(corner.dot(above)) / tanY)
    return spread + corner.dot(direction)
  }))
}
