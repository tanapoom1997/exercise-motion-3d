import type { Category } from './types'

/** ชื่อและเป้าหมายของหมวดทั้งหมด ตามลำดับที่แสดงบนหน้าเว็บ */
export const CATEGORIES: { id: Category; nameTh: string; goal: string }[] = [
  { id: 'bodyweight', nameTh: 'บอดี้เวท', goal: 'สร้างกล้ามเนื้อด้วยน้ำหนักตัว' },
  { id: 'cardio', nameTh: 'คาร์ดิโอ', goal: 'ทำต่อเนื่องให้หัวใจเต้นเร็ว' },
  { id: 'freeWeight', nameTh: 'ฟรีเวท', goal: 'สร้างกล้ามเนื้อด้วยดัมเบลหรือบาร์เบล' },
  { id: 'boxing', nameTh: 'มวย', goal: 'เรียนหมัดและการป้องกันทีละท่าให้ถูก' },
  { id: 'shadowBoxing', nameTh: 'ชกลม', goal: 'ต่อหมัดเป็นชุด พร้อมฟุตเวิร์กและการหลบ' },
]
