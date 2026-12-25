import { MathUtils } from 'three'
import { SIDES } from '../rig/skeleton'
import { symmetric } from '../rig/solve'
import type { Keyframe, LegPose, Pose } from '../rig/types'
import { hipHeight } from './jump'
import { hipWidth } from './standing'
import type { Contact, Exercise } from './types'

/** องศาที่เท้าเอียงเมื่อยกส้นสุด */
const HIGHEST = 42

/**
 * `lift` 0 คือยืนเต็มฝ่าเท้า 1 คือยกส้นสุด เข่างอเท่าเดิมทั้งรอบ
 * ตัวเลื่อนไปข้างหน้าเล็กน้อยตามข้อเท้า น้ำหนักจึงอยู่เหนือจมูกเท้าโดยลำตัวไม่เอน
 */
function onToes(lift: number): Pose {
  const leg: LegPose = { ...hipWidth, pitch: HIGHEST * lift }
  const z = MathUtils.lerp(0.022, 0.066, lift)
  return symmetric({
    pelvis: { pos: [0, hipHeight(leg, 7, z), z], pitch: 2 }, abdomen: 0, chest: 0, neck: -1,
    leg, arm: { kind: 'angles', out: 8, fwd: 3, elbow: 10 },
  })
}

/** ไล่มุมเป็นช่วงถี่ เพราะข้อเท้าเดินเป็นเส้นโค้งรอบจมูกเท้า ถ้าห่างไปเข่าจะงอกลางทาง */
const sweep = (from: number, to: number, start: number, end: number): Keyframe[] =>
  [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => ({
    t: MathUtils.lerp(start, end, u),
    pose: onToes(MathUtils.lerp(from, to, MathUtils.smoothstep(u, 0, 1))),
  }))

export const calfRaise: Exercise = {
  id: 'calf-raise',
  nameTh: 'เขย่งปลายเท้า',
  nameEn: 'Calf raise',
  category: 'bodyweight',
  primary: ['calves'],
  secondary: ['quads'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 3.5,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 10 }, intermediate: { sets: 2, amount: 15 }, advanced: { sets: 3, amount: 15 } },
    trained: { beginner: { sets: 3, amount: 15 }, intermediate: { sets: 3, amount: 20 }, advanced: { sets: 4, amount: 25 } },
  },
  keyframes: [{ t: 0, pose: onToes(0) }, ...sweep(0, 1, 0.05, 0.36), ...sweep(1, 0, 0.5, 0.94), { t: 1, pose: onToes(0) }],
  phases: [
    { from: 0, label: 'ยกส้นขึ้น', breath: 'out' },
    { from: 0.36, label: 'ค้างไว้', breath: 'hold' },
    { from: 0.51, label: 'ลดส้นช้า ๆ', breath: 'in' },
  ],
  contacts: SIDES.map((s): Contact => ({ joint: `ball${s}`, segment: `toes${s}`, from: 0, to: 1 })),
  thumbT: 0.43,
  view: 'side',
  steps: [
    'ยืนแยกเท้ากว้างราวช่วงสะโพก ปลายเท้าชี้ไปข้างหน้า เข่าตรงแต่ไม่ล็อก แตะกำแพงเบา ๆ ได้ถ้าทรงตัวยาก',
    'กดจมูกเท้าลงพื้นแล้วยกส้นขึ้นให้สูงที่สุด น้ำหนักอยู่ที่โคนนิ้วโป้งและนิ้วชี้',
    'ค้างที่จุดบนสุดสั้น ๆ และเกร็งน่อง โดยลำตัวตั้งตรง',
    'ลดส้นลงช้า ๆ จนแตะพื้น แล้วทำซ้ำโดยไม่ทิ้งน้ำหนักลงส้น',
  ],
  breathing: 'หายใจออกตอนยกส้น กลั้นสั้น ๆ ที่จุดบนสุด แล้วหายใจเข้าตอนลดลง',
  mistakes: [
    { wrong: 'เด้งขึ้นลงเร็ว ๆ', fix: 'ให้ค้างที่จุดบนสุดและลดส้นลงช้ากว่าตอนยก' },
    { wrong: 'ข้อเท้าแบะ น้ำหนักลงนิ้วก้อย', fix: 'ให้กดโคนนิ้วโป้งลงพื้นและให้ส้นขึ้นตรง ๆ' },
    { wrong: 'งอเข่าช่วยส่งตัวขึ้น', fix: 'ให้เข่าอยู่นิ่งเกือบตรง แล้วขยับเฉพาะข้อเท้า' },
    { wrong: 'เอนตัวไปข้างหน้า', fix: 'ให้เกร็งหน้าท้องและดันศีรษะขึ้นตรง ๆ' },
  ],
}
