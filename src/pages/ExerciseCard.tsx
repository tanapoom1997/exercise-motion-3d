import { PersonStanding } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import { formatDose } from '../exercises/dose'
import { DIFFICULTY_NAMES, EQUIPMENT_NAMES } from '../exercises/labels'
import type { Exercise, Phase } from '../exercises/types'
import type { Muscle } from '../figure/parts'
import { useLibrary } from '../store/library'
import type { FromLibrary } from './BackToLibrary'
import { FavoriteButton } from './FavoriteButton'
import { MuscleName } from './MuscleName'

/**
 * การ์ดเป็นลิงก์ไปหน้าท่าทั้งใบ โดยปุ่มโปรดวางทับมุมขวาบนของภาพ ไม่ได้อยู่ในลิงก์
 * `muscle` คือกล้ามเนื้อที่กำลังกรอง ใช้บอกว่าทำไมท่าที่ใช้มัดนั้นเป็นรองจึงอยู่ในผล
 * `removed` คือเพิ่งถูกเอาออกจากท่าโปรดระหว่างกรองท่าโปรด
 */
export function ExerciseCard({ exercise, image, failed, muscle, removed, from }: {
  exercise: Exercise; image?: string; failed: boolean; muscle: Muscle | null; removed: boolean; from: FromLibrary
}) {
  const { id, nameTh, nameEn, primary, secondary, difficulty, equipment, phases, unit, recommended } = exercise
  const { background, level } = useLibrary((s) => s.profile)
  const ready = useLibrary((s) => s.ready)
  return (
    <div className="relative h-full">
      <Link
        to={`/e/${id}`} state={from}
        className="group flex h-full flex-col gap-3 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
      >
        {/* กรอบจองที่ไว้ก่อนภาพมา หน้าจึงไม่เลื่อน และพื้นสีเดียวกับฉากในภาพ */}
        <div className="relative grid aspect-square place-items-center overflow-hidden rounded-xl bg-(--stage)">
          {image && (
            <img
              src={image} alt="" draggable={false}
              className={cn('size-full transition-[filter,opacity] duration-200 group-hover:brightness-135', removed && 'opacity-35')}
            />
          )}
          {!image && failed && (
            <PersonStanding data-testid="no-image" aria-hidden strokeWidth={1} className="size-1/2 text-muted-foreground/60" />
          )}
          <PunchOrder phases={phases} />
          {/* อยู่ข้างหัวใจ จึงอ่านรู้ว่ากดหัวใจซ้ำเพื่อเอากลับ */}
          {removed && <p className="absolute top-1.5 right-9 text-sm leading-6">เอาออกแล้ว</p>}
        </div>
        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
          <h3 className="text-lg leading-snug font-medium text-foreground group-hover:underline group-hover:underline-offset-4">{nameTh}</h3>
          <p lang="en">{nameEn}</p>
          {/* จองบรรทัดไว้ระหว่างรอระดับที่บันทึกไว้ การ์ดจึงไม่ขยับเมื่อตัวเลขมา */}
          <p className="min-h-6 text-base font-medium text-foreground tabular-nums">
            {ready && formatDose(unit, recommended[background][level])}
          </p>
          <ul aria-label="กล้ามเนื้อหลัก" className="flex flex-wrap gap-x-3 gap-y-0.5 text-foreground">
            {primary.map((m) => <MuscleName key={m} muscle={m} use="primary" />)}
            {muscle && !primary.includes(muscle) && secondary.includes(muscle) && (
              <MuscleName muscle={muscle} use="secondary" note=" (รอง)" />
            )}
          </ul>
          <p className="flex flex-wrap gap-x-3">
            {/* ขึ้นต้นด้วย "ท่า" เพราะ "ปานกลาง" เป็นชื่อระดับของผู้ฝึกด้วย */}
            <span>ท่า{DIFFICULTY_NAMES[difficulty]}</span>
            {equipment !== 'none' && <span>{EQUIPMENT_NAMES[equipment]}</span>}
          </p>
        </div>
      </Link>
      {/* พื้นที่กด 44px แต่หัวใจชิดมุม จึงไม่ทับศีรษะหรือแขนของท่าใด */}
      <FavoriteButton
        exercise={exercise}
        className="absolute top-0 right-0 items-start justify-end rounded-xl p-1.5 hover:bg-transparent"
      />
    </div>
  )
}

/** เลขหมัดเรียงลงมาตามลำดับที่ออก รวมสิ่งที่ทำคั่นระหว่างหมัดเช่นการหลบ อยู่มุมล่างซ้ายซึ่งแขนและขาไม่ผ่าน */
function PunchOrder({ phases }: { phases: Phase[] }) {
  const first = phases.findIndex((p) => p.punch)
  if (first < 0) return null
  const moves = phases.slice(first, phases.findLastIndex((p) => p.punch) + 1)
    // ชื่อจังหวะยาวเกินพื้นที่บนภาพ จึงเหลือแค่คำว่าหลบ
    .map((p) => p.punch ?? p.label.replace(/^หลบ.*/, 'หลบ'))
  return (
    <p role="img" aria-label={`ลำดับหมัด ${moves.join(' ')}`} className="absolute bottom-2 left-2 flex flex-col items-start gap-1 text-sm sm:text-base">
      {moves.map((move, i) => (
        <span
          key={i}
          className={typeof move === 'number'
            ? 'grid size-6 place-items-center rounded-md bg-primary font-semibold text-primary-foreground sm:size-7'
            : 'text-sm'}
        >
          {move}
        </span>
      ))}
    </p>
  )
}
