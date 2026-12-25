import { Check } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatDose } from '../exercises/dose'
import { BACKGROUND_NAMES, LEVEL_NAMES } from '../exercises/labels'
import { hasStance } from '../exercises/stance'
import type { Background, Exercise, Level } from '../exercises/types'
import { useLibrary } from '../store/library'

/** จำนวนที่แนะนำของท่านี้ เห็นทั้งสามระดับพร้อมกัน และเลือกระดับของผู้ฝึกได้จากตรงนี้ */
export function Recommendation({ exercise }: { exercise: Exercise }) {
  const { background, level } = useLibrary((s) => s.profile)
  const ready = useLibrary((s) => s.ready)
  const setProfile = useLibrary((s) => s.setProfile)
  const { unit, recommended, equipment } = exercise
  return (
    <>
      {/* ก่อนข้อมูลที่บันทึกไว้มาถึง ปุ่มอยู่ครบแต่ยังไม่มีตัวเลขและยังไม่มีตัวที่เลือก */}
      <ToggleGroup
        type="single" aria-label="พื้นฐานของคุณ" spacing={0} variant="outline" className="w-full"
        disabled={!ready} value={ready ? background : ''}
        onValueChange={(value) => value && setProfile({ background: value as Background })}
      >
        {Object.entries(BACKGROUND_NAMES).map(([value, name]) => (
          <ToggleGroupItem
            key={value} value={value}
            className="h-11 flex-1 text-base data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <ToggleGroup
        type="single" aria-label="ระดับของคุณ" orientation="vertical" spacing={1} className="mt-3 w-full"
        disabled={!ready} value={ready ? level : ''}
        onValueChange={(value) => value && setProfile({ level: value as Level })}
      >
        {(Object.keys(LEVEL_NAMES) as Level[]).map((value) => {
          const chosen = ready && value === level
          return (
            // สูงเท่ากันทุกแถว เปลี่ยนระดับแล้วแถวอื่นไม่ขยับ
            <ToggleGroupItem
              key={value} value={value}
              className="group/level h-13 w-full justify-start gap-2 px-3 text-base font-normal text-muted-foreground data-[state=on]:font-semibold data-[state=on]:text-foreground"
            >
              <span className="grid size-5 place-items-center rounded-full border border-muted-foreground group-data-[state=on]/level:border-primary group-data-[state=on]/level:bg-primary">
                {chosen && <Check aria-hidden strokeWidth={3} className="size-3.5 text-primary-foreground" />}
              </span>
              {LEVEL_NAMES[value]}{' '}
              <span className="ml-auto tabular-nums group-data-[state=on]/level:text-xl">
                {ready && formatDose(unit, recommended[background][value])}
              </span>
            </ToggleGroupItem>
          )
        })}
      </ToggleGroup>
      <div className="mt-3 flex flex-col gap-1.5 text-sm text-balance text-muted-foreground">
        {equipment !== 'none' && (
          <p className="text-base text-foreground">เลือกน้ำหนักที่ทำครบแล้วยังเหลือแรงทำต่อได้ราว 2–3 ครั้งโดยท่าไม่เสีย</p>
        )}
        <p>
          หยุดเมื่อเจ็บหรือท่าเริ่มเสีย ตัวเลขเป็นแนวทางทั่วไป ยังไม่ผ่านการตรวจจาก{hasStance(exercise) ? 'ครูมวย' : 'เทรนเนอร์'}{' '}
          และไม่ใช่คำแนะนำทางการแพทย์
        </p>
      </div>
    </>
  )
}
