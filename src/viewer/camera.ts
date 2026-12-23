import { Box3, MathUtils, Vector3 } from 'three'
import type { CameraView } from '../exercises/types'
import { heldProps } from '../figure/props'
import type { PropKind } from '../figure/props'
import { BODY, SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Keyframe } from '../rig/types'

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

/** กล่องที่ครอบตัวละครและอุปกรณ์ตลอดรอบของท่า โดยพื้นอยู่ที่ y = 0 */
export function motionBounds(keyframes: Keyframe[], equipment: PropKind = 'none'): Box3 {
  const bounds = new Box3()
  const props = new Box3()
  const samples = 24
  for (let i = 0; i < samples; i++) {
    const pose = samplePose(keyframes, i / samples)
    const { joints, rotations } = pose
    const crown = new Vector3(0, BODY.head, 0).applyQuaternion(rotations.head).add(joints.head)
    const knuckles = SIDES.map((s) =>
      new Vector3(0, -KNUCKLES, 0).applyQuaternion(rotations[`hand${s}`]).add(joints[`wrist${s}`]))
    const heels = SIDES.map((s) =>
      new Vector3(0, 0, -HEEL).applyQuaternion(rotations[`foot${s}`]).add(joints[`ankle${s}`]))
    for (const point of [...Object.values(joints), crown, ...knuckles, ...heels]) bounds.expandByPoint(point)
    for (const { discs, center, axis } of heldProps(equipment, pose)) {
      for (const { radius, width, at } of discs) {
        // ครึ่งของกล่องที่ครอบแผ่นกลมเอียงตามแกนด้าม
        const half = new Vector3(...axis.toArray().map((a) => Math.abs(a) * width / 2 + radius * Math.sqrt(Math.max(0, 1 - a * a))))
        const middle = center.clone().addScaledVector(axis, at)
        props.expandByPoint(middle.clone().sub(half)).expandByPoint(middle.add(half))
      }
    }
  }
  // ข้อต่ออยู่ในเนื้อ จึงเผื่อความหนาของตัวและความยาวนิ้ว
  bounds.expandByScalar(0.1)
  if (!props.isEmpty()) bounds.union(props.expandByScalar(PROP_MARGIN))
  bounds.min.y = 0
  return bounds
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
