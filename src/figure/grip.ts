import { Vector3 } from 'three'
import { sideSign } from '../rig/skeleton'
import type { Side, SolvedPose, Vec3 } from '../rig/types'

// แยกจาก props.ts เพื่อให้ข้อมูลท่าใช้ได้โดยไม่ดึงรูปทรง 3D มาในไฟล์แรกของเว็บ

/** กลางด้ามจับในพิกัดของมือซ้าย มือขวากลับด้านตามแกน X */
export const GRIP: Vec3 = [-0.027, -0.092, 0]

/** กลางกำมือในพิกัดของท่า */
export const gripPoint = ({ joints, rotations }: SolvedPose, side: Side) =>
  new Vector3(sideSign(side) * GRIP[0], GRIP[1], GRIP[2])
    .applyQuaternion(rotations[`hand${side}`]).add(joints[`wrist${side}`])
