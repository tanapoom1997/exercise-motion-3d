import { row } from './bent-over'
import { planted } from './standing'
import type { Exercise } from './types'

export const dumbbellRow: Exercise = {
  id: 'dumbbell-row',
  nameTh: 'ดัมเบลโรว์',
  nameEn: 'Dumbbell row',
  category: 'freeWeight',
  primary: ['lats', 'traps'],
  secondary: ['biceps', 'forearms'],
  equipment: 'dumbbells',
  difficulty: 'easy',
  duration: 3.5,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 8 }, intermediate: { sets: 2, amount: 10 }, advanced: { sets: 3, amount: 10 } },
    trained: { beginner: { sets: 3, amount: 10 }, intermediate: { sets: 3, amount: 12 }, advanced: { sets: 4, amount: 12 } },
  },
  // มืออยู่นอกแนวไหล่พอให้หัวดัมเบลพ้นเข่าและต้นขา
  keyframes: row([0.27, 0.641, 0.11], [0.27, 0.905, -0.075], 'fist'),
  phases: [
    { from: 0, label: 'ดึงขึ้น', breath: 'out' },
    { from: 0.41, label: 'ลดลงช้า ๆ', breath: 'in' },
  ],
  contacts: planted,
  thumbT: 0.38,
  view: 'side',
  steps: [
    'ยืนแยกเท้ากว้างราวช่วงสะโพก ถือดัมเบลข้างลำตัวโดยหันฝ่ามือเข้าหากัน',
    'งอเข่าเล็กน้อยแล้วดันสะโพกไปข้างหลัง ก้มลำตัวลงราวครึ่งทาง ให้แขนห้อยตรงจากไหล่',
    'เกร็งหน้าท้อง หลังตรง และมองพื้นข้างหน้าเพื่อให้คอต่อแนวกับหลัง',
    'ดึงศอกทั้งสองข้างไปข้างหลังชิดลำตัวจนดัมเบลอยู่ข้างเอว แล้วบีบสะบักเข้าหากัน',
    'ลดดัมเบลลงช้า ๆ จนแขนเกือบเหยียดตรง โดยลำตัวอยู่นิ่ง',
  ],
  breathing: 'หายใจออกตอนดึงดัมเบลขึ้น หายใจเข้าตอนลดลง',
  mistakes: [
    { wrong: 'หลังงอหรือห่อไหล่', fix: 'ให้ยืดอกและเกร็งหน้าท้องก่อนดึง ถ้ายังงอให้ลดน้ำหนัก' },
    { wrong: 'เหวี่ยงลำตัวช่วยดึง', fix: 'ให้ลดน้ำหนักและก้มลำตัวเท่าเดิมตลอดรอบ' },
    { wrong: 'ศอกกางออกข้าง', fix: 'ให้ดึงศอกไปข้างหลังเฉียดข้างลำตัว' },
    { wrong: 'งอศอกยกดัมเบลเหมือนไบเซปเคิร์ล', fix: 'ให้นำด้วยศอกและปล่อยปลายแขนห้อยลงตลอด' },
  ],
}
