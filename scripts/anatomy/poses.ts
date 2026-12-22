import { SkinnedMesh, Vector3 } from 'three'
import { squat } from '../../src/exercises/squat'
import { parseBody } from '../../src/figure/anatomy'
import { Figure } from '../../src/figure/Figure'
import { BALL_Y, STANDING_HIP } from '../../src/rig/skeleton'
import { samplePose, solvePose, symmetric } from '../../src/rig/solve'
import type { ArmPose } from '../../src/rig/types'

const stand = (arm: ArmPose) => solvePose(symmetric({
  pelvis: { pos: [0, STANDING_HIP - 0.005, 0], pitch: 0 }, abdomen: 0, chest: 0, neck: 0, arm,
  leg: { ball: [0.1, BALL_Y, 0.13], pitch: 0, knee: [0, 0, 1] },
}))
/** ท่าแรกกางแขนพ้นลำตัวไว้คิดเงาในร่อง ที่เหลือคือท่าที่เผยผิวต่างออกไปมากที่สุด */
const POSES = [
  stand({ kind: 'angles', out: 35, fwd: 0, elbow: 10 }),
  samplePose(squat.keyframes, 0.25),
  samplePose(squat.keyframes, 0.5),
  stand({ kind: 'angles', out: 95, fwd: 0, elbow: 5 }),
  stand({ kind: 'angles', out: 172, fwd: 0, elbow: 8 }),
  stand({ kind: 'angles', out: 20, fwd: 70, elbow: 110, hand: 'fist' }),
]

/** ตำแหน่งผิวข้างซ้ายในแต่ละท่า ใช้ตัวละครตัวเดียวกับหน้าเว็บ */
export async function posed(glb: ArrayBuffer): Promise<Float32Array[]> {
  const color = '#ffffff'
  const figure = new Figure({ muscle: color, tendon: color, bone: color, eye: color, musclePrimary: color, muscleSecondary: color, prop: color }, await parseBody(glb))
  const skin = figure.object.getObjectByName('body') as SkinnedMesh
  const count = skin.geometry.attributes.position.count / 2
  const p = new Vector3()
  return POSES.map((pose) => {
    figure.apply(pose)
    const out = new Float32Array(count * 3)
    for (let k = 0; k < count; k++) skin.getVertexPosition(k, p).toArray(out, k * 3)
    return out
  })
}
