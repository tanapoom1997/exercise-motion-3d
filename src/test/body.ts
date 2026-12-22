/// <reference types="node" />
/** ตัวช่วยของเทสต์ตัวละคร อ่านไฟล์โมเดลจริงจากดิสก์ */
import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import type { SkinnedMesh } from 'three'
import { parseBody } from '../figure/anatomy'
import type { Body } from '../figure/anatomy'
import type { Figure, FigureColors } from '../figure/Figure'
import { TISSUES } from '../figure/parts'
import type { Tissue } from '../figure/parts'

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
