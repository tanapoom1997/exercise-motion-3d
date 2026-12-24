import { MathUtils, Vector3 } from 'three'
import { BODY } from '../rig/skeleton'
import type { ArmPose, Keyframe } from '../rig/types'
import { easedTime } from './pace'
import { planted, standing } from './standing'
import type { Exercise } from './types'

/**
 * `raise` คือองศาที่ต้นแขนยกจากแขนห้อย, `front` คือองศาที่ศอกเฉียงไปข้างหน้าจากแนวไหล่,
 * `lean` คือองศาที่ปลายแขนเอนออกข้างจากแนวดิ่ง
 */
function press(raise: number, front: number, lean: number): ArmPose {
  const [up, turn, out] = [raise, front, lean].map(MathUtils.degToRad)
  const upper = new Vector3(Math.sin(up) * Math.cos(turn), -Math.cos(up), Math.sin(up) * Math.sin(turn))
  const fore = new Vector3(Math.sin(out), Math.cos(out), 0)
  const elbow = upper.multiplyScalar(BODY.upperArm)
  const wrist = elbow.clone().addScaledVector(fore, BODY.forearm)
  // ทิศที่ศอกชี้คือส่วนของต้นแขนที่ตั้งฉากกับแนวไหล่ถึงข้อมือ
  const pole = elbow.clone().projectOnPlane(wrist.clone().normalize()).normalize()
  return {
    kind: 'chest', hand: 'gripOver', pole: pole.toArray(),
    wrist: [BODY.shoulderHalf + wrist.x, BODY.shoulderUp + wrist.y, wrist.z],
  }
}

/**
 * ศอกเริ่มเฉียงไปข้างหน้า แล้วเปิดออกมาอยู่แนวหูที่จุดบน
 * หยุดที่ 155° เพราะผิวไหล่ของโมเดลเริ่มเป็นเหลี่ยมเมื่อยกเกินราว 160° ปลายแขนตั้งต่อขึ้นไปจนแขนเกือบตรง
 */
const PATH: [raise: number, front: number, lean: number][] = [
  [36, 40, 0], [56, 37, 0], [77, 31, 0], [98, 22, 0], [118, 12, 1], [137, 1, 3], [155, -10, 4],
]
const poses = PATH.map(([raise, front, lean]) => standing(press(raise, front, lean)))
/** เดินตาม `path` ตั้งแต่เวลา `from` ถึง `to` */
const along = (from: number, to: number, path: typeof poses) =>
  path.map((pose, k): Keyframe => ({ t: from + (to - from) * easedTime(k / (path.length - 1)), pose }))

export const shoulderPress: Exercise = {
  id: 'shoulder-press',
  nameTh: 'โชลเดอร์เพรส',
  nameEn: 'Shoulder press',
  category: 'freeWeight',
  primary: ['shoulders'],
  secondary: ['triceps', 'traps'],
  equipment: 'dumbbells',
  difficulty: 'medium',
  duration: 3.5,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 8 }, intermediate: { sets: 2, amount: 10 }, advanced: { sets: 3, amount: 8 } },
    trained: { beginner: { sets: 3, amount: 8 }, intermediate: { sets: 3, amount: 10 }, advanced: { sets: 4, amount: 10 } },
  },
  keyframes: [...along(0, 0.38, poses), ...along(0.45, 0.95, poses.toReversed()), { t: 1, pose: poses[0] }],
  phases: [
    { from: 0, label: 'ดันขึ้น', breath: 'out' },
    { from: 0.43, label: 'ลดลงช้า ๆ', breath: 'in' },
  ],
  contacts: planted,
  thumbT: 0.38,
  view: 'threeQuarter',
  steps: [
    'ยืนตรงแยกเท้ากว้างราวช่วงสะโพก ถือดัมเบลระดับไหล่ หันฝ่ามือไปข้างหน้า',
    'วางศอกใต้ข้อมือและเฉียงไปข้างหน้าลำตัวเล็กน้อย เกร็งหน้าท้องและบีบก้น',
    'ดันดัมเบลขึ้นเหนือศีรษะจนแขนเกือบตรง โดยข้อมืออยู่เหนือศอกตลอด',
    'ลดดัมเบลกลับลงช้า ๆ ตามทางเดิมจนถึงระดับไหล่',
  ],
  breathing: 'หายใจออกตอนดันขึ้น หายใจเข้าตอนลดลง',
  mistakes: [
    { wrong: 'แอ่นหลังช่วยดัน', fix: 'ให้เกร็งหน้าท้องกับก้น หรือลดน้ำหนักลง' },
    { wrong: 'ข้อมือพับหรือเอนออกจากแนวศอก', fix: 'ให้ปลายแขนตั้งตรงตลอดการดัน' },
    { wrong: 'กางศอกออกข้างจนสุด', fix: 'ให้ศอกเฉียงไปข้างหน้าเล็กน้อยเพื่อลดแรงกดที่ไหล่' },
  ],
}
