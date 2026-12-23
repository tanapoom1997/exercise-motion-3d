/// <reference types="node" />
/** ตัวช่วยของเทสต์ตัวละคร อ่านไฟล์โมเดลจริงจากดิสก์ */
import { readFileSync } from 'node:fs'
import { MathUtils, Vector3 } from 'three'
import type { Mesh, SkinnedMesh } from 'three'
import { parseBody } from '../figure/anatomy'
import type { Body } from '../figure/anatomy'
import type { Figure, FigureColors } from '../figure/Figure'
import { TISSUES } from '../figure/parts'
import type { Tissue } from '../figure/parts'
import { gripPoint, PROPS } from '../figure/props'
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
export const fistOf = gripPoint

/** องศาที่ต้นแขนยกจากแนวลำตัว 0 คือแขนห้อย 180 คือชูตรง */
export const raiseOf = ({ joints, rotations }: SolvedPose, side: Side) =>
  MathUtils.radToDeg(joints[`elbow${side}`].clone().sub(joints[`shoulder${side}`])
    .angleTo(new Vector3(0, -1, 0).applyQuaternion(rotations.chest)))

/** กระดูกที่มีผลกับแต่ละจุดบนผิวมากที่สุด */
export const ownersOf = ({ geometry, bones }: Body): string[] => {
  const { skinIndex, skinWeight } = geometry.attributes
  return Array.from({ length: skinIndex.count }, (_, k) => {
    const j = [0, 1, 2, 3].reduce((best, i) => (skinWeight.getComponent(k, i) > skinWeight.getComponent(k, best) ? i : best), 0)
    const { name, side = '' } = bones[skinIndex.getComponent(k, j)]
    return name + side
  })
}

/** อุปกรณ์ที่เห็นอยู่ เรียงซ้ายแล้วขวา */
export function propsIn(figure: Figure): Mesh[] {
  const found: Mesh[] = []
  figure.object.traverseVisible((o) => { if (/^(barbell|dumbbell)/.test(o.name)) found.push(o as Mesh) })
  return found
}

/**
 * ระยะจากจุดถึงผิวอุปกรณ์ที่ใกล้สุด ติดลบคือจุดอยู่ในเนื้ออุปกรณ์
 * คิดจากทรงกระบอกที่ใช้สร้างรูปทรง หัวดัมเบลหกเหลี่ยมนับเป็นวงกลมที่ล้อมรอบ
 */
export function gapToProp(prop: Mesh, points: Vector3[]): number {
  const kind = prop.name === 'barbell' ? 'barbell' : 'dumbbell'
  const toLocal = prop.matrixWorld.clone().invert()
  const p = new Vector3()
  let gap = Infinity
  for (const point of points) {
    p.copy(point).applyMatrix4(toLocal)
    const [along, around] = kind === 'barbell' ? [p.x, Math.hypot(p.y, p.z)] : [p.z, Math.hypot(p.x, p.y)]
    for (const { radius, width, at } of PROPS[kind]) {
      const [end, side] = [Math.abs(along - at) - width / 2, around - radius]
      gap = Math.min(gap, end < 0 && side < 0 ? Math.max(end, side) : Math.hypot(Math.max(end, 0), Math.max(side, 0)))
    }
  }
  return gap
}

/** จุดบนผิวของอุปกรณ์ในฉาก */
export const propPoints = (prop: Mesh): Vector3[] =>
  Array.from({ length: prop.geometry.attributes.position.count }, (_, k) =>
    new Vector3().fromBufferAttribute(prop.geometry.attributes.position, k).applyMatrix4(prop.matrixWorld))
