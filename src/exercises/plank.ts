import { SIDES } from '../rig/skeleton'
import { bodyLine } from './body-line'
import type { Contact, Exercise } from './types'

/** ศอกอยู่ใต้ไหล่ กำมือวางสันมือลง ปลายแขนชี้ไปข้างหน้า */
const straight = bodyLine(82.65, {
  kind: 'world', wrist: [0.17, 0.042, 0.782], pole: [0, -1, -0.2], hand: 'fist',
})

/** หายใจเข้าแล้วกลางลำตัวขยับขึ้นราว 5 มม. มุมทั้งสามหักล้างกัน สะโพก ไหล่ และศอกจึงอยู่ที่เดิม */
const inhaled = {
  ...straight,
  pelvis: { ...straight.pelvis, pitch: straight.pelvis.pitch - 3 }, abdomen: 3, chest: 1.5, neck: -1.5,
}

export const plank: Exercise = {
  id: 'plank',
  nameTh: 'แพลงก์',
  nameEn: 'Plank',
  category: 'bodyweight',
  primary: ['abs', 'obliques'],
  secondary: ['shoulders', 'lowerBack'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 4,
  unit: 'seconds',
  recommended: {
    none: { beginner: { sets: 2, amount: 10 }, intermediate: { sets: 2, amount: 20 }, advanced: { sets: 3, amount: 20 } },
    trained: { beginner: { sets: 3, amount: 30 }, intermediate: { sets: 3, amount: 45 }, advanced: { sets: 3, amount: 60 } },
  },
  keyframes: [
    { t: 0, pose: straight },
    { t: 0.45, pose: inhaled },
    { t: 1, pose: straight },
  ],
  phases: [
    { from: 0, label: 'ค้างไว้', breath: 'in' },
    { from: 0.45, label: 'ค้างไว้', breath: 'out' },
  ],
  contacts: SIDES.flatMap((s): Contact[] => [
    { joint: `elbow${s}`, segment: `forearm${s}`, from: 0, to: 1 },
    { joint: `wrist${s}`, segment: `hand${s}`, from: 0, to: 1 },
    { joint: `ball${s}`, segment: `toes${s}`, from: 0, to: 1 },
  ]),
  thumbT: 0,
  view: 'threeQuarter',
  steps: [
    'คว่ำหน้า วางศอกใต้ไหล่พอดี ปลายแขนชี้ไปข้างหน้าขนานกัน',
    'เหยียดขาไปข้างหลัง ยันพื้นด้วยจมูกเท้า แล้วยกเข่าและสะโพกขึ้นจากพื้น',
    'เกร็งหน้าท้องและก้น ให้ศีรษะ หลัง สะโพก และส้นเท้าเป็นแนวเดียวกัน มองพื้นระหว่างมือ',
    'กดศอกลงพื้นและค้างไว้ตามเวลาที่ตั้ง เมื่อแนวลำตัวเริ่มเสียให้วางเข่าลงพัก',
  ],
  breathing: 'หายใจเข้าออกช้า ๆ สม่ำเสมอตลอดเวลาที่ค้าง ไม่กลั้นหายใจ',
  mistakes: [
    { wrong: 'สะโพกตกจนหลังแอ่น', fix: 'ให้เกร็งหน้าท้องและก้น หรือวางเข่าลงแล้วเริ่มใหม่' },
    { wrong: 'ยกก้นสูงเป็นภูเขา', fix: 'ให้ลดสะโพกลงมาอยู่แนวเดียวกับไหล่และส้นเท้า' },
    { wrong: 'เงยหน้าหรือปล่อยศีรษะห้อย', fix: 'ให้คอต่อแนวหลังและมองพื้น' },
    { wrong: 'กลั้นหายใจเพื่อค้างให้นานขึ้น', fix: 'ให้หายใจต่อเนื่องและหยุดเมื่อคุมท่าไม่ได้' },
  ],
}
