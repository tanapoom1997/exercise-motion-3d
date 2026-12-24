import { MUSCLE_NAMES } from '../exercises/labels'
import type { Muscle } from '../figure/parts'

const DOTS = { primary: 'bg-(--muscle-primary)', secondary: 'bg-(--muscle-secondary)' }

/** จุดสีเดียวกับที่ระบายบนตัวละคร จึงอ่านภาพได้ว่าสีส้มคือมัดไหน `note` ต่อท้ายชื่อเมื่อไม่มีหัวข้อบอกว่าหลักหรือรอง */
export function MuscleName({ muscle, use, note = '' }: { muscle: Muscle; use: keyof typeof DOTS; note?: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${DOTS[use]}`} />
      {MUSCLE_NAMES[muscle]}{note}
    </li>
  )
}
