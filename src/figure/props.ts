import { CylinderGeometry } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Vec3 } from '../rig/types'

/** กลางด้ามจับในพิกัดของมือซ้าย มือขวากลับด้านตามแกน X */
export const GRIP: Vec3 = [-0.027, -0.092, 0]
/** รัศมีด้ามดัมเบลและบาร์เบล (เมตร) */
export const HANDLE_RADIUS = 0.0135

export type PropKind = 'none' | 'dumbbells' | 'barbell'

/** ทรงกระบอกตามแกน Y ที่มีจุดกลางอยู่ที่ `at` */
const disc = (radius: number, width: number, at: number, sides = 40) =>
  new CylinderGeometry(radius, radius, width, sides).translate(0, at, 0)
const pair = (radius: number, width: number, at: number, sides?: number) =>
  [disc(radius, width, at, sides), disc(radius, width, -at, sides)]

let shared: { dumbbell: BufferGeometry; barbell: BufferGeometry } | undefined

/**
 * รูปทรงอุปกรณ์ มีจุดเริ่มที่กลางด้ามจับ ดัมเบลทอดตามแกน Z (แนวนิ้วโป้งของมือ) บาร์เบลทอดตามแกน X
 * สร้างครั้งเดียวและใช้ร่วมกันทุกตัวละคร
 */
export const getProps = () => (shared ??= {
  dumbbell: mergeGeometries([
    disc(HANDLE_RADIUS, 0.14, 0),
    ...pair(0.046, 0.05, 0.085, 6), ...pair(0.036, 0.012, 0.114, 6),
  ]).rotateX(Math.PI / 2),
  // แผ่นใหญ่รัศมี 22.5 ซม. เท่าแผ่นมาตรฐาน บาร์จึงสูงถูกต้องเมื่อวางพื้น
  barbell: mergeGeometries([
    disc(HANDLE_RADIUS, 1.3, 0),
    ...pair(0.025, 0.32, 0.79), ...pair(0.035, 0.025, 0.64),
    ...pair(0.225, 0.04, 0.675, 64), ...pair(0.17, 0.03, 0.715, 64), ...pair(0.036, 0.03, 0.75),
  ]).rotateZ(Math.PI / 2),
})
