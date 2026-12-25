import { row } from './bent-over'
import { planted } from './standing'
import type { Exercise } from './types'

export const barbellRow: Exercise = {
  id: 'barbell-row',
  nameTh: 'บาร์เบลโรว์',
  nameEn: 'Barbell row',
  category: 'freeWeight',
  primary: ['lats', 'traps'],
  secondary: ['biceps', 'lowerBack', 'hamstrings'],
  equipment: 'barbell',
  difficulty: 'medium',
  duration: 3.5,
  unit: 'reps',
  recommended: {
    none: { beginner: { sets: 2, amount: 6 }, intermediate: { sets: 2, amount: 8 }, advanced: { sets: 3, amount: 8 } },
    trained: { beginner: { sets: 3, amount: 8 }, intermediate: { sets: 3, amount: 10 }, advanced: { sets: 4, amount: 10 } },
  },
  // บาร์ผ่านหน้าเข่าและต้นขาห่างราว 2–3 ซม. แล้วหยุดเกือบแตะท้อง
  keyframes: row([0.26, 0.641, 0.122], [0.26, 0.912, -0.026], 'gripOver'),
  phases: [
    { from: 0, label: 'ดึงขึ้น', breath: 'out' },
    { from: 0.41, label: 'ลดลงช้า ๆ', breath: 'in' },
  ],
  contacts: planted,
  thumbT: 0.38,
  view: 'side',
  steps: [
    'ยืนแยกเท้ากว้างราวช่วงสะโพก คว่ำมือจับบาร์กว้างกว่าไหล่เล็กน้อย แล้วยืนถือบาร์ไว้หน้าต้นขา',
    'งอเข่าเล็กน้อยแล้วดันสะโพกไปข้างหลัง ก้มลำตัวลงราวครึ่งทาง ให้แขนห้อยตรงและบาร์อยู่เหนือกลางเท้า',
    'เกร็งหน้าท้อง หลังตรง และมองพื้นข้างหน้าเพื่อให้คอต่อแนวกับหลัง',
    'ดึงศอกไปข้างหลังชิดลำตัวจนบาร์ถึงท้อง แล้วบีบสะบักเข้าหากัน',
    'ลดบาร์ลงช้า ๆ จนแขนเกือบเหยียดตรง โดยลำตัวอยู่นิ่ง',
  ],
  breathing: 'หายใจออกตอนดึงบาร์ขึ้น หายใจเข้าตอนลดลง',
  mistakes: [
    { wrong: 'หลังงอหรือห่อไหล่', fix: 'ให้ยืดอกและเกร็งหน้าท้องก่อนดึง ถ้ายังงอให้ลดน้ำหนัก' },
    { wrong: 'ยกลำตัวขึ้นช่วยดึง', fix: 'ให้ลดน้ำหนักและก้มลำตัวเท่าเดิมตลอดรอบ' },
    { wrong: 'ดึงบาร์เข้าหาอกจนศอกกาง', fix: 'ให้ดึงบาร์เข้าหาท้องและเก็บศอกใกล้ลำตัว' },
    { wrong: 'เงยหน้ามองกระจก', fix: 'ให้มองพื้นข้างหน้าโดยคอต่อแนวกับหลัง' },
  ],
}
