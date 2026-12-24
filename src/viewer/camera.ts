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

/** กล่องที่ครอบตัวละครและอุปกรณ์ตลอดรอบของท่า โดยพื้นอยู่ที่ y = 0 */
export function motionBounds(keyframes: Keyframe[], equipment: PropKind = 'none'): Box3 {
  const bounds = new Box3()
  const props = new Box3()
  const samples = 24
  for (let i = 0; i < samples; i++) {
    const pose = samplePose(keyframes, i / samples)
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

/** ถอยกล้องจากระยะพอดีกรอบ ให้มือเท้าไม่ชนขอบภาพ */
const CARD_SPACE = 1.08

/** ตำแหน่งกล้องที่มองจาก `direction` แล้วท่านิ่งหนึ่งท่าเต็มกรอบและอยู่กลางภาพ */
export function framePose(pose: SolvedPose, equipment: PropKind, direction: Vector3, fov: number, aspect: number): Vector3 {
  const right = UP.clone().cross(direction).normalize()
  const above = direction.clone().cross(right)
  const tanY = Math.tan(MathUtils.degToRad(fov / 2))
  const points = [
    ...bodyPoints(pose).map((at) => ({ at, margin: BODY_MARGIN })),
    ...propBoxes(equipment, pose).flatMap(cornersOf).map((at) => ({ at, margin: PROP_MARGIN })),
  ]
  // จุดที่ชิดขอบภาพแต่ละฝั่งกำหนดทั้งระยะที่ใกล้ที่สุดและแนวกลางของแกนนั้น
  const fit = (axis: Vector3, tan: number) => {
    const reach = (sign: number) =>
      Math.max(...points.map(({ at, margin }) => sign * at.dot(axis) + margin + at.dot(direction) * tan))
    const [plus, minus] = [reach(1), reach(-1)]
    return { center: (plus - minus) / 2, distance: (plus + minus) / 2 / tan }
  }
  const [across, up] = [fit(right, tanY * aspect), fit(above, tanY)]
  return new Vector3()
    .addScaledVector(right, across.center).addScaledVector(above, up.center)
    .addScaledVector(direction, Math.max(across.distance, up.distance) * CARD_SPACE)
}

/** ระยะจากกลางกล่องที่เห็นครบทั้งกล่องพอดีจอ `fov` คือมุมแนวตั้งเป็นองศา */
export function fitDistance(bounds: Box3, direction: Vector3, fov: number, aspect: number): number {
  const right = UP.clone().cross(direction).normalize()
  const above = direction.clone().cross(right)
  const tanY = Math.tan(MathUtils.degToRad(fov / 2))
  const tanX = tanY * aspect
  const half = bounds.getSize(new Vector3()).divideScalar(2)

  let distance = 0
  for (const x of [-half.x, half.x]) {
    for (const y of [-half.y, half.y]) {
      for (const z of [-half.z, half.z]) {
        const corner = new Vector3(x, y, z)
        const spread = Math.max(Math.abs(corner.dot(right)) / tanX, Math.abs(corner.dot(above)) / tanY)
        distance = Math.max(distance, spread + corner.dot(direction))
      }
    }
  }
  return distance
}
