import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { BACKGROUND_NAMES, LEVEL_NAMES } from '../exercises/labels'
import type { Background, Level } from '../exercises/types'
import { useLibrary } from '../store/library'

/**
 * พื้นฐานและระดับของผู้ฝึก มีผลกับจำนวนบนการ์ดทุกใบ
 * เขียนเป็นประโยคที่เปลี่ยนคำได้ และอยู่เหนือหมวด จึงไม่ปนกับตัวกรองที่ซ่อนท่า
 */
export function TraineeBar() {
  const { background, level } = useLibrary((s) => s.profile)
  const setProfile = useLibrary((s) => s.setProfile)
  return (
    <div role="group" aria-label="จำนวนที่แนะนำ">
      <div className="flex items-center gap-x-2 sm:gap-x-3">
        <span className="shrink-0">จำนวนสำหรับ</span>
        <Word<Background>
          label="พื้นฐานของคุณ" value={background} names={BACKGROUND_NAMES} onChange={(value) => setProfile({ background: value })}
        />
        <Word<Level>
          label="ระดับของคุณ" prefix="ระดับ" value={level} names={LEVEL_NAMES} onChange={(value) => setProfile({ level: value })}
        />
      </div>
      {/* จอแคบขึ้นบรรทัดใหม่ระหว่างสองข้อ ไม่ตัดกลางคำ */}
      <p className="text-sm text-muted-foreground">
        <span className="inline-block">แนวทางทั่วไป ไม่ใช่คำแนะนำทางการแพทย์</span>{' '}
        <span className="inline-block">หยุดเมื่อเจ็บหรือท่าเริ่มเสีย</span>
      </p>
    </div>
  )
}

/** คำในประโยคที่กดเปลี่ยนได้ */
function Word<T extends string>({ label, prefix = '', value, names, onChange }: {
  label: string; prefix?: string; value: T; names: Record<T, string>; onChange: (value: T) => void
}) {
  const ready = useLibrary((s) => s.ready)
  return (
    <NativeSelect
      aria-label={label} disabled={!ready} value={ready ? value : ''}
      className="[&>select]:h-11 [&>select]:field-sizing-content [&>select]:rounded-none [&>select]:border-0 [&>select]:bg-transparent! [&>select]:pr-5 [&>select]:pl-0 [&>select]:text-base [&>select]:font-semibold [&>select]:underline [&>select]:decoration-muted-foreground [&>select]:underline-offset-6 [&>svg]:right-0"
      onChange={({ target }) => onChange(target.value as T)}
    >
      {!ready && <NativeSelectOption value="">กำลังโหลด</NativeSelectOption>}
      {(Object.keys(names) as T[]).map((id) => <NativeSelectOption key={id} value={id}>{prefix}{names[id]}</NativeSelectOption>)}
    </NativeSelect>
  )
}
