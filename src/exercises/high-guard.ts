import { solvePose } from '../rig/solve'
import type { Pose } from '../rig/types'
import { footing, guard } from './boxing'
import type { Exercise } from './types'

/**
 * ยกหมัดทั้งสองขึ้นข้างหน้าผากและหุบศอกบังลำตัว วัดจากศีรษะ แขนจึงบังที่เดิมแม้ตัวย่อลงรับแรง
 * `raised` 0–1 คือยกขึ้นไปแค่ไหนจากระดับคาง
 */
function shell(pose: Pose, raised: number): Pose {
  const { x, y, z } = solvePose(pose).joints.head
  const height = y - 0.07 + 0.075 * raised
  return {
    ...pose,
    armL: { kind: 'world', wrist: [x + 0.108, height, z + 0.185], pole: [0.02, -1, 0.1], hand: 'fist' },
    armR: { kind: 'world', wrist: [x - 0.108, height, z + 0.175], pole: [-0.02, -1, 0.35], hand: 'fist' },
  }
}

const rising = shell({
  ...guard,
  pelvis: { pos: [0.03, 0.832, -0.012], pitch: 5, yaw: -31 },
  abdomen: 6, chest: 8, neck: -5,
}, 0.45)
const closed = shell({
  ...guard,
  pelvis: { pos: [0.028, 0.81, -0.02], pitch: 5, yaw: -24 },
  abdomen: 8, chest: 9, neck: -3,
  legR: { ...guard.legR, pitch: 18 },
}, 1)
/** ย่อและเกร็งรับแรงโดยแขนไม่เปลี่ยนที่จากศีรษะ */
const braced = shell({
  ...guard,
  pelvis: { pos: [0.024, 0.79, -0.032], pitch: 5, yaw: -24 },
  abdomen: 10, chest: 10, neck: -4,
  legR: { ...guard.legR, pitch: 18 },
}, 1)

export const highGuard: Exercise = {
  id: 'high-guard',
  nameTh: 'ปิดการ์ด',
  nameEn: 'High guard',
  category: 'boxing',
  primary: ['shoulders', 'abs'],
  secondary: ['forearms', 'obliques'],
  equipment: 'none',
  difficulty: 'easy',
  duration: 2.6,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 8 }, intermediate: { sets: 2, amount: 12 }, advanced: { sets: 3, amount: 12 } },
    trained: { beginner: { sets: 3, amount: 12 }, intermediate: { sets: 3, amount: 15 }, advanced: { sets: 4, amount: 20 } },
  },
  keyframes: [
    { t: 0, pose: guard },
    { t: 0.14, pose: guard },
    { t: 0.22, pose: rising },
    { t: 0.32, pose: closed },
    { t: 0.42, pose: braced },
    { t: 0.52, pose: braced },
    { t: 0.62, pose: closed },
    { t: 0.74, pose: rising },
    { t: 0.86, pose: guard },
    { t: 1, pose: guard },
  ],
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: 0.14, label: 'ปิดการ์ด', breath: 'out' },
    { from: 0.34, label: 'เกร็งรับแรง', breath: 'out' },
    { from: 0.58, label: 'กลับการ์ด', breath: 'in' },
  ],
  contacts: footing,
  thumbT: 0.5,
  view: 'front',
  steps: [
    'ตั้งการ์ด ย่อเข่าเล็กน้อยและเก็บคาง',
    'ยกหมัดทั้งสองขึ้นชิดหน้าผากข้างขมับ พร้อมหุบศอกเข้าหากันให้ปลายแขนบังหน้าและลำตัว',
    'ย่อลงเล็กน้อย เกร็งหน้าท้องและแขนรับแรงสั้น ๆ โดยยังมองข้างหน้าผ่านช่องระหว่างหมัด',
    'คลายแรงแล้วลดหมัดกลับมาป้องคางในการ์ดปกติทันที',
  ],
  breathing: 'หายใจออกสั้น ๆ ตอนปิดการ์ดและเกร็งรับแรง ไม่กลั้นหายใจ แล้วหายใจเข้าตอนกลับการ์ด',
  mistakes: [
    { wrong: 'กางศอกจนลำตัวเปิด', fix: 'ให้หุบศอกเข้าหากันและชี้ลง' },
    { wrong: 'หมัดห่างจากศีรษะจนแรงกระแทกดันหมัดมาโดนหน้า', fix: 'ให้หมัดชิดหน้าผากและเกร็งแขนไว้' },
    { wrong: 'ก้มหน้าหรือหลับตา', fix: 'ให้เก็บคางแต่ตายังมองข้างหน้า' },
    { wrong: 'ปิดค้างนานหรือเอนหลังหนี', fix: 'ให้ย่อรับสั้น ๆ แล้วกลับการ์ดปกติทันที' },
  ],
}
