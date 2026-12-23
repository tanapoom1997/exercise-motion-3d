import { CylinderGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SIDES, sideSign } from '../rig/skeleton'
import type { Side, SolvedPose, Vec3 } from '../rig/types'

/** กลางด้ามจับในพิกัดของมือซ้าย มือขวากลับด้านตามแกน X */
export const GRIP: Vec3 = [-0.027, -0.092, 0]
/** รัศมีด้ามดัมเบลและบาร์เบล (เมตร) */
export const HANDLE_RADIUS = 0.0135

export type PropKind = 'none' | 'dumbbells' | 'barbell'

/** แผ่นกลมหนา `width` มีจุดกลางอยู่ที่ `at` บนแกนของด้าม `sides` คือจำนวนเหลี่ยม */
export type Disc = { radius: number; width: number; at: number; sides?: number }
const pair = (radius: number, width: number, at: number, sides?: number): Disc[] =>
  [{ radius, width, at, sides }, { radius, width, at: -at, sides }]

/** รูปทรงของอุปกรณ์แต่ละชิ้น วัดจากกลางด้ามจับ */
export const PROPS = {
  dumbbell: [
    { radius: HANDLE_RADIUS, width: 0.14, at: 0 },
    ...pair(0.046, 0.05, 0.085, 6), ...pair(0.036, 0.012, 0.114, 6),
  ],
  // แผ่นใหญ่รัศมี 22.5 ซม. เท่าแผ่นมาตรฐาน บาร์จึงสูงถูกต้องเมื่อวางพื้น
  barbell: [
    { radius: HANDLE_RADIUS, width: 1.3, at: 0 },
    ...pair(0.025, 0.32, 0.79), ...pair(0.035, 0.025, 0.64),
    ...pair(0.225, 0.04, 0.675, 64), ...pair(0.17, 0.03, 0.715, 64), ...pair(0.036, 0.03, 0.75),
  ],
} satisfies Record<string, Disc[]>

/** กลางกำมือในพิกัดของท่า */
export const gripPoint = ({ joints, rotations }: SolvedPose, side: Side) =>
  new Vector3(sideSign(side) * GRIP[0], GRIP[1], GRIP[2])
    .applyQuaternion(rotations[`hand${side}`]).add(joints[`wrist${side}`])

/** ตำแหน่งและแนวด้ามของอุปกรณ์แต่ละชิ้นที่ตัวละครถืออยู่ */
export function heldProps(kind: PropKind, pose: SolvedPose): { discs: Disc[]; center: Vector3; axis: Vector3 }[] {
  if (kind === 'none') return []
  const [left, right] = SIDES.map((s) => gripPoint(pose, s))
  if (kind === 'barbell') {
    return [{ discs: PROPS.barbell, center: left.clone().lerp(right, 0.5), axis: left.sub(right).normalize() }]
  }
  return SIDES.map((s, i) => ({
    discs: PROPS.dumbbell, center: [left, right][i], axis: new Vector3(0, 0, 1).applyQuaternion(pose.rotations[`hand${s}`]),
  }))
}

const build = (discs: Disc[]) => mergeGeometries(discs.map(({ radius, width, at, sides = 40 }) =>
  new CylinderGeometry(radius, radius, width, sides).translate(0, at, 0)))

let shared: { dumbbell: BufferGeometry; barbell: BufferGeometry } | undefined

/**
 * รูปทรงอุปกรณ์ มีจุดเริ่มที่กลางด้ามจับ ดัมเบลทอดตามแกน Z (แนวนิ้วโป้งของมือ) บาร์เบลทอดตามแกน X
 * สร้างครั้งเดียวและใช้ร่วมกันทุกตัวละคร
 */
export const getProps = () => (shared ??= {
  dumbbell: build(PROPS.dumbbell).rotateX(Math.PI / 2),
  barbell: build(PROPS.barbell).rotateZ(Math.PI / 2),
})
