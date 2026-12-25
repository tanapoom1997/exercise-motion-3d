import { MathUtils, Vector3 } from 'three'
import { BODY } from '../rig/skeleton'
import { solvePose, symmetric } from '../rig/solve'
import type { Keyframe, Pose } from '../rig/types'
import type { Exercise } from './types'

/** ความสูงของสะโพกเมื่อท้องน้อยแนบพื้น */
const HIP_Y = 0.1135
/** แขนและขาสั้นกว่าเหยียดสุดเล็กน้อย เพื่อไม่ให้ศอกและเข่าล็อก */
const ARM = BODY.upperArm + BODY.forearm - 0.004
const LEG = BODY.thigh + BODY.shin - 0.002
/** แขนกางจากแนวศีรษะเป็นรูปตัว Y */
const ARM_OUT = MathUtils.degToRad(24)

/**
 * นอนคว่ำ ศีรษะอยู่ทาง +Z `lift` 0 คือวางทั้งตัว 1 คือยกสุด
 * สะโพกอยู่กับที่ ส่วนอก แขน และขายกขึ้นรอบจุดนี้
 */
function prone(lift: number): Pose {
  const at = (from: number, to: number) => MathUtils.lerp(from, to, lift)
  const rad = (from: number, to: number) => MathUtils.degToRad(at(from, to))
  const torso = {
    pelvis: { pos: [0, HIP_Y, 0] as [number, number, number], pitch: 86 },
    abdomen: at(-7, -9), chest: at(6.5, -15), neck: at(11.5, 3),
  }

  const legUp = rad(-3, 7)
  // เขียนมุมเท้าเป็นค่าลบ (เท่ากับ 150° บวกขึ้นไป) นิ้วเท้าจึงเหยียดตามเท้าแทนที่จะราบกับพื้น
  const pitch = at(-216, -199)
  const ankleToBall = new Vector3(0, -BODY.ballDown, BODY.ballForward)
    .applyAxisAngle(new Vector3(1, 0, 0), MathUtils.degToRad(pitch))
  const leg = {
    ball: [BODY.hipHalf + 0.02, HIP_Y + LEG * Math.sin(legUp) + ankleToBall.y, -LEG * Math.cos(legUp) + ankleToBall.z] as [number, number, number],
    pitch, knee: [0, -1, 0] as [number, number, number],
  }

  const armUp = rad(-9, 1)
  const pose = (wrist: Vector3) => symmetric({
    ...torso, leg, arm: { kind: 'world', wrist: wrist.toArray(), pole: [1, 0.3, 0] },
  })
  // หาไหล่จากลำตัวก่อน แล้ววางข้อมือจากไหล่
  const shoulder = solvePose(pose(new Vector3(0.3, 0, 1))).joints.shoulderL
  return pose(new Vector3(
    Math.sin(ARM_OUT) * Math.cos(armUp), Math.sin(armUp), Math.cos(ARM_OUT) * Math.cos(armUp),
  ).multiplyScalar(ARM).add(shoulder))
}

/** ไล่มุมเป็นช่วงถี่ เพราะมือและเท้าเดินเป็นเส้นโค้ง */
const sweep = (from: number, to: number, start: number, end: number): Keyframe[] =>
  [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => ({
    t: MathUtils.lerp(start, end, u),
    pose: prone(MathUtils.lerp(from, to, MathUtils.smoothstep(u, 0, 1))),
  }))

export const superman: Exercise = {
  id: 'superman',
  nameTh: 'ซูเปอร์แมน',
  nameEn: 'Superman',
  category: 'bodyweight',
  primary: ['lowerBack'],
  secondary: ['glutes', 'hamstrings'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 4.5,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 6 }, intermediate: { sets: 2, amount: 10 }, advanced: { sets: 3, amount: 10 } },
    trained: { beginner: { sets: 3, amount: 10 }, intermediate: { sets: 3, amount: 12 }, advanced: { sets: 4, amount: 15 } },
  },
  keyframes: [{ t: 0, pose: prone(0) }, ...sweep(0, 1, 0.04, 0.36), ...sweep(1, 0, 0.52, 0.95), { t: 1, pose: prone(0) }],
  phases: [
    { from: 0, label: 'ยกแขนและขา', breath: 'out' },
    { from: 0.36, label: 'ค้างไว้', breath: 'hold' },
    { from: 0.53, label: 'ลดลงช้า ๆ', breath: 'in' },
  ],
  contacts: [
    { joint: 'pelvis', segment: 'pelvis', from: 0, to: 1 },
    { joint: 'abdomen', segment: 'abdomen', from: 0, to: 1 },
  ],
  thumbT: 0.44,
  view: 'side',
  steps: [
    'นอนคว่ำ เหยียดแขนไปเหนือศีรษะและกางออกเล็กน้อย คว่ำฝ่ามือ ขาเหยียดตรงกว้างราวช่วงสะโพก',
    'ก้มหน้ามองพื้นให้คอต่อแนวกับหลัง แล้วเกร็งหน้าท้องและก้นเบา ๆ',
    'ยกแขน อก และขาขึ้นจากพื้นพร้อมกันเล็กน้อย โดยท้องและสะโพกยังแนบพื้น',
    'ค้างไว้สั้น ๆ เหยียดปลายมือกับปลายเท้าออกจากกัน แทนการยกให้สูงขึ้น',
    'ลดแขน อก และขาลงพื้นช้า ๆ พร้อมกัน แล้วทำซ้ำ',
  ],
  breathing: 'หายใจออกตอนยกขึ้น กลั้นสั้น ๆ ที่จุดบนสุด แล้วหายใจเข้าตอนลดลง',
  mistakes: [
    { wrong: 'เงยหน้ามองไปข้างหน้า', fix: 'ให้มองพื้นโดยคอต่อแนวกับหลัง' },
    { wrong: 'ยกสูงจนหลังแอ่นมาก', fix: 'ให้ยกแค่พ้นพื้นแล้วเหยียดตัวให้ยาว ถ้าเจ็บหลังให้หยุด' },
    { wrong: 'เหวี่ยงแขนขาขึ้นเร็ว ๆ', fix: 'ให้ยกช้า ๆ ด้วยหลังและก้น แล้วค้างก่อนลดลง' },
    { wrong: 'งอเข่าเพื่อยกเท้าให้สูง', fix: 'ให้เหยียดเข่าและยกต้นขาขึ้นจากสะโพก' },
  ],
}
