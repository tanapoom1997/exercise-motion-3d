import type { Pose } from '../rig/types'
import { covering, footing, guard } from './boxing'
import type { Exercise } from './types'

/** มือทั้งสองเลื่อนตามศีรษะ การ์ดจึงปิดคางตลอดที่ตัวขยับ */
const covered = (pose: Pose) => covering(covering(pose, 'L'), 'R')

/** ย่อลงบนเท้าหน้า */
const forward = covered({
  ...guard,
  pelvis: { ...guard.pelvis, pos: [0.04, 0.825, 0.012], yaw: -36 },
  legR: { ...guard.legR, pitch: 19 },
})

/** เด้งขึ้นกลางทาง */
const middle = covered({
  ...guard,
  pelvis: { ...guard.pelvis, pos: [0.03, 0.848, -0.008] },
  legR: { ...guard.legR, pitch: 16 },
})

/** ย่อลงบนเท้าหลัง */
const backward = covered({
  ...guard,
  pelvis: { ...guard.pelvis, pos: [0.02, 0.827, -0.03], yaw: -40 },
  legR: { ...guard.legR, pitch: 12 },
})

export const boxingStance: Exercise = {
  id: 'boxing-stance',
  nameTh: 'ท่ายืนและตั้งการ์ด',
  nameEn: 'Boxing stance',
  category: 'boxing',
  primary: ['calves', 'shoulders'],
  secondary: ['abs', 'quads'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 2.4,
  unit: 'seconds',
  recommended: {
    none: { beginner: { sets: 2, amount: 20 }, intermediate: { sets: 2, amount: 30 }, advanced: { sets: 3, amount: 30 } },
    trained: { beginner: { sets: 3, amount: 30 }, intermediate: { sets: 3, amount: 45 }, advanced: { sets: 3, amount: 60 } },
  },
  keyframes: [
    { t: 0, pose: guard },
    { t: 0.25, pose: forward },
    { t: 0.5, pose: middle },
    { t: 0.75, pose: backward },
    { t: 1, pose: guard },
  ],
  phases: [
    { from: 0, label: 'ลงเท้าหน้า', breath: 'in' },
    { from: 0.5, label: 'ลงเท้าหลัง', breath: 'out' },
  ],
  contacts: footing,
  thumbT: 0,
  view: 'threeQuarter',
  steps: [
    'ยืนเท้านำอยู่หน้า เท้าหลังเฉียงออก ห่างกันราวช่วงไหล่ และให้ลำตัวหันเฉียง',
    'ยกส้นเท้าหลังเล็กน้อย งอเข่าทั้งสองพอให้ขยับได้ และทิ้งน้ำหนักเท่ากันสองเท้า',
    'เก็บคาง ยกหมัดทั้งสองป้องคาง และแนบศอกบังลำตัว',
    'ถ่ายน้ำหนักไปหน้าและหลังเบา ๆ โดยมือไม่ตกและเท้ายังอยู่ที่เดิม',
  ],
  breathing: 'หายใจเข้าออกเบา ๆ สม่ำเสมอ ไม่กลั้นหายใจ',
  mistakes: [
    'มือตกเมื่อเริ่มล้า ให้หมัดอยู่ระดับคางตลอด ถ้ายกไม่ไหวให้พัก',
    'ยืนเข่าตึงหรือส้นเท้าหลังติดพื้น ให้งอเข่าและยกส้นไว้พร้อมขยับ',
    'ยืนเท้าเรียงเป็นเส้นเดียวจนเสียหลัก ให้เท้าสองข้างห่างกันราวช่วงไหล่',
    'เกร็งไหล่และเงยคาง ให้ผ่อนไหล่และเก็บคางลงหลังหมัด',
  ],
}
