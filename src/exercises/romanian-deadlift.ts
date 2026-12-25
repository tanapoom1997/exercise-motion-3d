import { gripPoint } from '../figure/grip'
import { solvePose, symmetric } from '../rig/solve'
import type { Keyframe, Pose } from '../rig/types'
import { hipHeight } from './jump'
import { easedTime } from './pace'
import { hipWidth, planted } from './standing'
import type { Exercise } from './types'

/**
 * ต่างจากเดดลิฟต์ที่กำหนดความสูงของบาร์แล้วให้เข่าปรับตาม ท่านี้กำหนดมุมเข่าไว้ บาร์จึงลงเท่าที่สะโพกพับ
 * `tilt` คือองศาที่ลำตัวก้ม, `arm` คือองศาที่แขนเอนไปข้างหน้าจากแนวดิ่ง ติดลบคือดึงบาร์เข้าหาขา,
 * `knee` คือองศาที่เข่างอ และ `barZ` คือระยะจากข้อเท้าไปข้างหน้าถึงบาร์
 */
function hinge(tilt: number, arm: number, knee: number, barZ: number): Pose {
  const pose = symmetric({
    pelvis: { pos: [0, 0, 0], pitch: tilt },
    abdomen: 0, chest: 0, neck: -0.3 * tilt,
    arm: { kind: 'angles', out: 7, fwd: tilt + arm, elbow: 3, hand: 'gripOver' },
    leg: hipWidth,
  })
  const z = barZ - gripPoint(solvePose(pose), 'L').z
  return { ...pose, pelvis: { ...pose.pelvis, pos: [0, hipHeight(hipWidth, knee, z), z] } }
}

/**
 * จากยืนตรงถึงจุดล่าง มุมแขนแต่ละช่วงเลือกให้บาร์ห่างหน้าขาราว 3 ซม. ช่วงที่อยู่เหนือเข่า
 * พ้นเข่าแล้วหน้าแข้งตั้งตรง บาร์จึงห่างขึ้นเล็กน้อยเพื่อให้อยู่เหนือกลางเท้า
 */
const PATH = ([
  [2, 12.6, 13, 0.095], [6, 10.1, 14, 0.093], [10, 7.8, 15, 0.092], [15, 4.9, 16.2, 0.089],
  [21, 1.7, 17.6, 0.087], [28, -1.3, 19.3, 0.084], [35, -3.8, 21, 0.08], [42, -5.8, 22.6, 0.077],
  [49, -7.8, 23.6, 0.076], [55, -9.4, 24, 0.075], [60, -10.3, 24, 0.074], [66, -11, 24, 0.074],
] as const).map(([tilt, arm, knee, barZ]) => {
  const pose = hinge(tilt, arm, knee, barZ)
  return { pose, bar: gripPoint(solvePose(pose), 'L').y }
})
const [HIGHEST, LOWEST] = [PATH[0].bar, PATH.at(-1)!.bar]

const START = 0.05
const BOTTOM = 0.48
const RISE = 0.55
const END = 0.93

const down = PATH.map(({ pose, bar }): Keyframe =>
  ({ t: START + (BOTTOM - START) * easedTime((HIGHEST - bar) / (HIGHEST - LOWEST)), pose }))
const up = PATH.toReversed().map(({ pose, bar }): Keyframe =>
  ({ t: RISE + (END - RISE) * easedTime((bar - LOWEST) / (HIGHEST - LOWEST)), pose }))

export const romanianDeadlift: Exercise = {
  id: 'romanian-deadlift',
  nameTh: 'โรมาเนียนเดดลิฟต์',
  nameEn: 'Romanian deadlift',
  category: 'freeWeight',
  primary: ['hamstrings', 'glutes'],
  secondary: ['lowerBack', 'forearms'],
  equipment: 'barbell',
  difficulty: 'medium',
  duration: 4.5,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 8 }, intermediate: { sets: 2, amount: 10 }, advanced: { sets: 3, amount: 8 } },
    trained: { beginner: { sets: 3, amount: 8 }, intermediate: { sets: 3, amount: 10 }, advanced: { sets: 4, amount: 10 } },
  },
  keyframes: [{ t: 0, pose: PATH[0].pose }, ...down, ...up, { t: 1, pose: PATH[0].pose }],
  phases: [
    { from: 0, label: 'พับสะโพกลง', breath: 'in' },
    { from: 0.52, label: 'ดันสะโพกกลับ', breath: 'out' },
  ],
  contacts: planted,
  thumbT: 0.5,
  view: 'side',
  steps: [
    'ยืนแยกเท้ากว้างราวช่วงสะโพก คว่ำมือถือบาร์ไว้หน้าต้นขา ท่านี้เริ่มจากยืน ไม่ได้ยกจากพื้นเหมือนเดดลิฟต์',
    'งอเข่าเล็กน้อยแล้วคงมุมเข่าไว้เกือบเท่าเดิมตลอดท่า ยืดอกและเกร็งหน้าท้อง',
    'ดันสะโพกไปข้างหลังเหมือนใช้ก้นปิดประตู ให้ลำตัวก้มตามและบาร์เลื่อนลงชิดต้นขา',
    'หยุดเมื่อบาร์ต่ำกว่าเข่าเล็กน้อยหรือรู้สึกตึงต้นขาหลัง โดยหลังยังตรงและไม่วางบาร์ลงพื้น',
    'กดเท้าลงพื้นแล้วดันสะโพกไปข้างหน้าจนยืนตรง บีบก้นไว้โดยไม่เอนหลัง',
  ],
  breathing: 'หายใจเข้าและเกร็งลำตัวตอนพับสะโพกลง แล้วหายใจออกตอนดันสะโพกกลับขึ้นมา',
  mistakes: [
    { wrong: 'ย่อเข่าลงเหมือนสควอต', fix: 'ให้คงมุมเข่าไว้แล้วดันสะโพกไปข้างหลังแทน' },
    { wrong: 'หลังงอเพื่อให้บาร์ลงต่ำ', fix: 'ให้หยุดแค่จุดที่หลังยังตรง ไม่ต้องให้บาร์ถึงพื้น' },
    { wrong: 'บาร์ลอยห่างจากขา', fix: 'ให้ดึงบาร์เข้าหาต้นขาและหน้าแข้งตลอดทาง' },
    { wrong: 'แอ่นหลังที่จุดบน', fix: 'ให้หยุดเมื่อยืนตรงและบีบก้นไว้' },
  ],
}
