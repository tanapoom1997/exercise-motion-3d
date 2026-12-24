import { gripPoint } from '../figure/grip'
import { solvePose, symmetric } from '../rig/solve'
import type { Keyframe, Pose } from '../rig/types'
import { easedTime } from './pace'
import { hipWidth, planted } from './standing'
import type { Exercise } from './types'

/** บาร์ขึ้นลงเป็นเส้นตรงเหนือกลางเท้า ห่างจากข้อเท้าไปข้างหน้าเท่านี้ (เมตร) */
const BAR_Z = 0.09

/**
 * `bar` คือความสูงของแกนบาร์, `tilt` คือองศาที่ลำตัวก้ม, `arm` คือองศาที่แขนเอนไปข้างหน้าจากแนวดิ่ง
 * แขนและลำตัวตั้งตามค่าเหล่านี้ แล้วเลื่อนทั้งตัวให้มือไปอยู่ที่บาร์ ขาจึงเป็นส่วนที่ปรับตาม
 */
function hold(bar: number, tilt: number, arm: number): Pose {
  const pose = symmetric({
    pelvis: { pos: [0, 0, 0], pitch: tilt },
    abdomen: 0, chest: 0, neck: -0.3 * tilt,
    arm: { kind: 'angles', out: 7, fwd: tilt + arm, elbow: 3, hand: 'gripOver' },
    leg: hipWidth,
  })
  const grip = gripPoint(solvePose(pose), 'L')
  return { ...pose, pelvis: { ...pose.pelvis, pos: [0, bar - grip.y, BAR_Z - grip.z] } }
}

/**
 * เส้นทางจากพื้นถึงยืนตรง องศาก้มแต่ละช่วงเลือกให้บาร์ห่างหน้าขาราว 3 ซม. เท่ากันตลอด
 * ช่วงแรกเข่าเหยียดโดยหลังก้มเท่าเดิม พ้นเข่าแล้วจึงดันสะโพกไปข้างหน้า
 * ที่ความสูง 0.225 ม. แผ่นน้ำหนักแตะพื้นพอดี
 */
const PATH: [bar: number, tilt: number, arm: number][] = [
  [0.225, 60, 0], [0.28, 61.5, 0], [0.34, 59, 0], [0.4, 55.5, 0], [0.46, 51.5, 0], [0.52, 46, 0],
  [0.58, 39, 0], [0.64, 30, 1], [0.69, 21, 2.5], [0.72, 14, 5], [0.735, 8.8, 7.5], [0.75, 2, 11],
]
const [LOWEST, HIGHEST] = [PATH[0][0], PATH.at(-1)![0]]

/** สัดส่วนเวลาที่บาร์ถึงความสูง `bar` */
const timeAt = (bar: number) => easedTime((bar - LOWEST) / (HIGHEST - LOWEST))

const LIFT = 0.08
const TOP = 0.42
const LOWER = 0.5
const DOWN = 0.95

const up = PATH.map(([bar, tilt, arm]): Keyframe =>
  ({ t: LIFT + (TOP - LIFT) * timeAt(bar), pose: hold(bar, tilt, arm) }))
const down = PATH.toReversed().map(([bar, tilt, arm]): Keyframe =>
  ({ t: DOWN - (DOWN - LOWER) * timeAt(bar), pose: hold(bar, tilt, arm) }))

export const deadlift: Exercise = {
  id: 'deadlift',
  nameTh: 'เดดลิฟต์',
  nameEn: 'Deadlift',
  category: 'freeWeight',
  primary: ['hamstrings', 'glutes', 'lowerBack'],
  secondary: ['quads', 'traps', 'forearms'],
  equipment: 'barbell',
  difficulty: 'hard',
  duration: 5,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 6 }, intermediate: { sets: 2, amount: 8 }, advanced: { sets: 3, amount: 8 } },
    trained: { beginner: { sets: 3, amount: 8 }, intermediate: { sets: 4, amount: 6 }, advanced: { sets: 4, amount: 8 } },
  },
  keyframes: [{ t: 0, pose: up[0].pose }, ...up, ...down, { t: 1, pose: up[0].pose }],
  phases: [
    { from: 0, label: 'เกร็งลำตัว', breath: 'hold' },
    { from: LIFT, label: 'ยกขึ้น', breath: 'out' },
    { from: LOWER, label: 'ลดบาร์ลง', breath: 'in' },
  ],
  contacts: planted,
  thumbT: 0,
  view: 'threeQuarter',
  steps: [
    'ยืนแยกเท้ากว้างราวช่วงสะโพกให้บาร์อยู่เหนือกลางเท้า พับสะโพกก้มลง แล้วคว่ำมือจับบาร์นอกแนวขา',
    'ยืดอก หลังตรง แขนเหยียดตึง หายใจเข้าแล้วเกร็งหน้าท้องให้แน่นก่อนยก',
    'กดเท้าลงพื้นให้บาร์ลอยขึ้นชิดหน้าแข้ง โดยสะโพกกับอกขึ้นพร้อมกัน',
    'เมื่อบาร์พ้นเข่าให้ดันสะโพกไปข้างหน้าจนยืนตรง บีบก้นไว้โดยไม่เอนหลัง',
    'ดันสะโพกไปข้างหลังเพื่อลดบาร์ลงชิดต้นขา เมื่อบาร์ลงมาต่ำกว่าเข่าจึงงอเข่าวางบาร์ลงพื้น',
  ],
  breathing: 'หายใจเข้าตอนลดบาร์ลง กลั้นสั้น ๆ เพื่อเกร็งลำตัวก่อนยก แล้วหายใจออกตอนยกขึ้นจนยืนตรง',
  mistakes: [
    { wrong: 'หลังงอตอนยก', fix: 'ให้ยืดอกและเกร็งหน้าท้องก่อนบาร์พ้นพื้น ถ้ายังงอให้ลดน้ำหนัก' },
    { wrong: 'บาร์ลอยห่างจากขา', fix: 'ให้ดึงบาร์ชิดหน้าแข้งและต้นขาตลอดทาง' },
    { wrong: 'สะโพกยกขึ้นก่อนอก', fix: 'ให้กดเท้าลงพื้นและยกอกขึ้นพร้อมสะโพก' },
    { wrong: 'แอ่นหลังที่จุดบน', fix: 'ให้หยุดเมื่อยืนตรงและบีบก้นไว้' },
  ],
}
