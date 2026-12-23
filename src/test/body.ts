/// <reference types="node" />
/** ตัวช่วยของเทสต์ตัวละคร อ่านไฟล์โมเดลจริงจากดิสก์ */
import { readFileSync } from 'node:fs'
import { MathUtils, Vector3 } from 'three'
import type { SkinnedMesh } from 'three'
import { parseBody } from '../figure/anatomy'
import type { Body } from '../figure/anatomy'
import type { Figure, FigureColors } from '../figure/Figure'
import { TISSUES } from '../figure/parts'
import type { Tissue } from '../figure/parts'
import { GRIP } from '../figure/props'
import { sideSign } from '../rig/skeleton'
import type { Side, SolvedPose } from '../rig/types'

export const COLORS: FigureColors = {
  muscle: '#906058', tendon: '#d8d0c0', bone: '#d8c8b0', eye: '#282018',
  musclePrimary: '#ff5030', muscleSecondary: '#804030', prop: '#606870',
}

export const readModel = () => new Uint8Array(readFileSync('src/figure/anatomy.glb')).buffer as ArrayBuffer

let shared: Promise<Body> | undefined
export const testBody = () => (shared ??= parseBody(readModel()))

export const skinOf = (figure: Figure) => figure.object.getObjectByName('body') as SkinnedMesh

/** ตำแหน่งในฉากของจุดบนผิวทุกจุดหลังขยับตามท่า คิดด้วยสูตรเดียวกับที่ three วาด */
export function posedPoints(figure: Figure): Vector3[] {
  figure.object.updateMatrixWorld(true)
  const skin = skinOf(figure)
  return Array.from({ length: skin.geometry.attributes.position.count }, (_, k) =>
    skin.getVertexPosition(k, new Vector3()).applyMatrix4(skin.matrixWorld))
}

/** ชนิดผิวของแต่ละจุด */
export const tissuesOf = ({ geometry }: Body): Tissue[] =>
  Array.from({ length: geometry.attributes.paint.count }, (_, k) => TISSUES[geometry.attributes.paint.getX(k)])

/** ปลายคางของตัวละคร วัดจากผิวจริงเทียบกับข้อต่อศีรษะ */
export const chinOf = ({ joints, rotations }: SolvedPose) =>
  new Vector3(0, 0, 0.14).applyQuaternion(rotations.head).add(joints.head)

/** กลางกำมือ */
export const fistOf = ({ joints, rotations }: SolvedPose, side: Side) =>
  new Vector3(sideSign(side) * GRIP[0], GRIP[1], GRIP[2]).applyQuaternion(rotations[`hand${side}`]).add(joints[`wrist${side}`])

/** องศาที่ต้นแขนยกจากแนวลำตัว 0 คือแขนห้อย 180 คือชูตรง */
export const raiseOf = ({ joints, rotations }: SolvedPose, side: Side) =>
  MathUtils.radToDeg(joints[`elbow${side}`].clone().sub(joints[`shoulder${side}`])
    .angleTo(new Vector3(0, -1, 0).applyQuaternion(rotations.chest)))
