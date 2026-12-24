import { BALL_Y, SIDES } from '../rig/skeleton'
import type { ArmPose, LegPose, Pose } from '../rig/types'
import type { Contact, Exercise } from './types'

type Arms = Record<'armL' | 'armR', ArmPose>
/** ไขว้แขนบนอก แขนติดไปกับอกทั้งรอบ มือจึงไม่ดึงคอ แขนขวาทับแขนซ้าย ตอนนอนศอกพักข้างซี่โครง */
const resting: Arms = {
  armL: { kind: 'chest', wrist: [-0.02, 0.08, 0.175], pole: [1, -1, 0.15] },
  armR: { kind: 'chest', wrist: [0.02, 0.05, 0.22], pole: [-1, -1, 0.2] },
}
/** ใกล้จุดบนสุดยกศอกขึ้นให้พ้นต้นขา */
const raised: Arms = {
  armL: { kind: 'chest', wrist: [-0.02, 0.15, 0.17], pole: [0.7, -0.8, 0.8] },
  armR: { kind: 'chest', wrist: [0.02, 0.095, 0.23], pole: [-0.7, -0.8, 0.8] },
}
const leg = (x: number): LegPose => ({ ball: [x, BALL_Y, 0.92], pitch: 0, knee: [0, 1, 0.3] })

/** `y` คือความสูงของสะโพกที่ทำให้ก้นแตะพื้นพอดีเมื่อเชิงกรานกลิ้งถึง `pitch` */
const curl = (y: number, pitch: number, abdomen: number, chest: number, neck: number, arms: Arms): Pose => ({
  pelvis: { pos: [0, y, 0.2], pitch }, abdomen, chest, neck,
  ...arms, legL: leg(0.1), legR: leg(-0.1),
})

const lying = curl(0.112, -90, 0, 0, -2, resting)
const headUp = curl(0.114, -90, 2, 12, 16, resting)
const shouldersUp = curl(0.114, -88, 16, 24, 14, resting)
const halfway = curl(0.108, -62, 26, 24, 8, raised)
const top = curl(0.1, -31, 16, 16, 2, raised)

export const sitUp: Exercise = {
  id: 'sit-up',
  nameTh: 'ซิตอัพ',
  nameEn: 'Sit-up',
  category: 'bodyweight',
  primary: ['abs'],
  secondary: ['obliques'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 4,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 6 }, intermediate: { sets: 2, amount: 10 }, advanced: { sets: 3, amount: 10 } },
    trained: { beginner: { sets: 3, amount: 12 }, intermediate: { sets: 3, amount: 15 }, advanced: { sets: 4, amount: 20 } },
  },
  keyframes: [
    { t: 0, pose: lying },
    { t: 0.04, pose: lying },
    { t: 0.11, pose: headUp },
    { t: 0.19, pose: shouldersUp },
    { t: 0.29, pose: halfway },
    { t: 0.41, pose: top },
    { t: 0.47, pose: top },
    { t: 0.62, pose: halfway },
    { t: 0.76, pose: shouldersUp },
    { t: 0.87, pose: headUp },
    { t: 0.96, pose: lying },
    { t: 1, pose: lying },
  ],
  phases: [
    { from: 0, label: 'ม้วนตัวขึ้น', breath: 'out' },
    { from: 0.45, label: 'วางหลังลง', breath: 'in' },
  ],
  contacts: SIDES.flatMap((s): Contact[] => [
    { joint: `ball${s}`, segment: `toes${s}`, from: 0, to: 1 },
    { joint: `ankle${s}`, segment: `foot${s}`, from: 0, to: 1 },
  ]),
  thumbT: 0.29,
  view: 'threeQuarter',
  steps: [
    'นอนหงาย ชันเข่าราว 90° วางเท้าเต็มฝ่าเท้ากว้างเท่าสะโพก ไขว้แขนไว้บนอก',
    'เก็บคางเล็กน้อย เกร็งหน้าท้อง แล้วม้วนศีรษะ ไหล่ และหลังขึ้นจากพื้นทีละส่วน',
    'ขึ้นต่อจนลำตัวเกือบตั้ง โดยเท้าทั้งสองยังติดพื้น',
    'ค่อย ๆ วางหลังส่วนล่าง หลังส่วนบน และศีรษะกลับลงพื้นตามลำดับ',
  ],
  breathing: 'หายใจออกตอนม้วนตัวขึ้น แล้วหายใจเข้าตอนวางหลังลง',
  mistakes: [
    { wrong: 'ใช้มือดึงคอหรือยื่นคางนำ', fix: 'ให้วางมือบนอกและเก็บคางห่างอกราวหนึ่งกำมือ' },
    { wrong: 'เหวี่ยงตัวขึ้นด้วยแรงกระชาก', fix: 'ให้ขึ้นช้าลงและเริ่มจากการเกร็งหน้าท้อง' },
    { wrong: 'เท้าลอยหรือทิ้งหลังลงกระแทกพื้น', fix: 'ให้กดเท้าไว้และวางหลังลงทีละส่วน' },
  ],
}
