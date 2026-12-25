import { solvePose } from '../rig/solve'
import type { Pose } from '../rig/types'
import { covered, footing, guard, rearSlip } from './boxing'
import type { Exercise } from './types'

/** หลบออกทางมือหน้า: ย่อเข่า ถ่ายน้ำหนักลงเท้าหน้า และบิดไหล่หลังมาข้างหน้า ศีรษะจึงออกจากแนวกลางไปกับลำตัว */
const leaning = covered({
  ...guard,
  pelvis: { pos: [0.045, 0.785, 0.012], pitch: 1, yaw: -20 },
  abdomen: 2, chest: 4, neck: -2,
  twist: 8, lean: 18,
  legR: { ...guard.legR, pitch: 24, yaw: -42, knee: [-0.5, 0, 1] },
})
/** ไหล่หลังมาข้างหน้าแล้ว หมัดหลังจึงห่างคางออกมาเล็กน้อยให้ปลายแขนพ้นอก */
const [x, y, z] = solvePose(leaning).joints.wristR
const leadSlip: Pose = {
  ...leaning,
  armR: { ...guard.armR, wrist: [x - 0.01, y - 0.005, z + 0.035], pole: [-0.6, -1, 0.15] },
}

export const slip: Exercise = {
  id: 'slip',
  nameTh: 'หลบซ้าย/ขวา',
  nameEn: 'Slip',
  category: 'boxing',
  primary: ['obliques', 'abs'],
  secondary: ['quads', 'calves'],
  equipment: 'none',
  difficulty: 'medium',
  duration: 3.6,
  unit: 'repsPerSide',
  recommended: {
    none: { beginner: { sets: 2, amount: 5 }, intermediate: { sets: 2, amount: 8 }, advanced: { sets: 3, amount: 8 } },
    trained: { beginner: { sets: 3, amount: 8 }, intermediate: { sets: 3, amount: 10 }, advanced: { sets: 4, amount: 12 } },
  },
  keyframes: [
    { t: 0, pose: guard },
    { t: 0.12, pose: guard },
    { t: 0.26, pose: rearSlip },
    { t: 0.34, pose: rearSlip },
    { t: 0.5, pose: guard },
    { t: 0.62, pose: guard },
    { t: 0.76, pose: leadSlip },
    { t: 0.84, pose: leadSlip },
    { t: 1, pose: guard },
  ],
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: 0.12, label: 'หลบไปมือหลัง', breath: 'out' },
    { from: 0.34, label: 'กลับการ์ด', breath: 'in' },
    { from: 0.62, label: 'หลบไปมือหน้า', breath: 'out' },
    { from: 0.84, label: 'กลับการ์ด', breath: 'in' },
  ],
  contacts: footing,
  // ข้างมือหลังเป็นภาพของคอมโบ 1-2-หลบ-2 อยู่แล้ว
  thumbT: 0.8,
  view: 'front',
  steps: [
    'ตั้งการ์ด ย่อเข่าเล็กน้อย เก็บคาง และมองไปที่คู่ชก',
    'ย่อเข่าและบิดลำตัว พาศีรษะออกไปทางมือหลังราวหนึ่งช่วงศีรษะ โดยน้ำหนักลงเท้าหลัง',
    'กลับมาที่การ์ดตรงกลางด้วยขาและลำตัว ไม่ใช้การเหวี่ยงศีรษะ',
    'ย่อเข่าและบิดลำตัวอีกทาง พาศีรษะออกไปทางมือหน้า โดยน้ำหนักลงเท้าหน้า',
    'กลับมาที่การ์ด หลบครบทั้งสองข้างนับเป็นหนึ่งครั้งต่อข้าง',
  ],
  breathing: 'หายใจออกสั้น ๆ ทุกครั้งที่หลบ แล้วหายใจเข้าตอนกลับการ์ด',
  mistakes: [
    { wrong: 'ก้มเอวหรือเอียงแต่คอ', fix: 'ให้ย่อเข่าและบิดลำตัวพาศีรษะไป' },
    { wrong: 'หลบไกลจนเสียหลัก', fix: 'ให้พ้นแนวหมัดแค่ราวหนึ่งช่วงศีรษะ' },
    { wrong: 'ก้มมองพื้นหรือหลับตา', fix: 'ให้ตามองข้างหน้าตลอด' },
    { wrong: 'ลดมือตอนหลบ', fix: 'ให้หมัดทั้งสองเลื่อนตามคางไปด้วย' },
  ],
}
