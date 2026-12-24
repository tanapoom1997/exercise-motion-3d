import { PersonStanding } from 'lucide-react'
import { Link } from 'react-router'
import { DIFFICULTY_NAMES, EQUIPMENT_NAMES, MUSCLE_NAMES } from '../exercises/labels'
import type { Exercise, Phase } from '../exercises/types'
import type { Muscle } from '../figure/parts'
import type { FromLibrary } from './BackToLibrary'

/**
 * การ์ดเป็นลิงก์ไปหน้าท่าทั้งใบ
 * `muscle` คือกล้ามเนื้อที่กำลังกรอง ใช้บอกว่าทำไมท่าที่ใช้มัดนั้นเป็นรองจึงอยู่ในผล
 */
export function ExerciseCard({ exercise, image, failed, muscle, from }: {
  exercise: Exercise; image?: string; failed: boolean; muscle: Muscle | null; from: FromLibrary
}) {
  const { id, nameTh, nameEn, primary, secondary, difficulty, equipment, phases } = exercise
  return (
    <Link
      to={`/e/${id}`} state={from}
      className="group flex h-full flex-col gap-3 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
    >
      {/* กรอบจองที่ไว้ก่อนภาพมา หน้าจึงไม่เลื่อน และพื้นสีเดียวกับฉากในภาพ */}
      <div className="relative grid aspect-square place-items-center overflow-hidden rounded-xl bg-(--stage)">
        {image && (
          <img
            src={image} alt="" draggable={false}
            className="size-full transition-[filter] duration-200 group-hover:brightness-135"
          />
        )}
        {!image && failed && (
          <PersonStanding data-testid="no-image" aria-hidden strokeWidth={1} className="size-1/2 text-muted-foreground/60" />
        )}
        <PunchOrder phases={phases} />
      </div>
      <div className="flex flex-col gap-1 text-sm text-muted-foreground">
        <h3 className="text-lg leading-snug font-medium text-foreground group-hover:underline group-hover:underline-offset-4">{nameTh}</h3>
        <p lang="en">{nameEn}</p>
        <ul aria-label="กล้ามเนื้อหลัก" className="flex flex-wrap gap-x-3 gap-y-0.5 text-foreground">
          {primary.map((m) => <MuscleName key={m} name={MUSCLE_NAMES[m]} dot="bg-(--muscle-primary)" />)}
          {muscle && !primary.includes(muscle) && secondary.includes(muscle) && (
            <MuscleName name={`${MUSCLE_NAMES[muscle]} (รอง)`} dot="bg-(--muscle-secondary)" />
          )}
        </ul>
        <p className="flex flex-wrap gap-x-3">
          <span>{DIFFICULTY_NAMES[difficulty]}</span>
          {equipment !== 'none' && <span>{EQUIPMENT_NAMES[equipment]}</span>}
        </p>
      </div>
    </Link>
  )
}

/** จุดสีเดียวกับที่ระบายบนตัวละคร จึงอ่านภาพได้ว่าสีส้มคือมัดไหน */
function MuscleName({ name, dot }: { name: string; dot: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${dot}`} />
      {name}
    </li>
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
