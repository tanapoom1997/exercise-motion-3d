import { useMemo } from 'react'
import { PersonStanding } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { getExercise } from '../exercises'
import type { Exercise } from '../exercises/types'
import { useLibrary } from '../store/library'
import type { WorkoutSet } from '../store/library'
import { useThumbnails } from '../viewer/useThumbnails'
import { BackToLibrary } from './BackLink'
import type { From } from './BackLink'
import { Backup } from './Backup'
import { NewSetForm } from './NewSetForm'
import { useTitle } from './title'

const FROM: From = { sets: true }

/** ท่าในชุดที่ยังมีในคลัง */
const known = ({ items }: WorkoutSet) => items.flatMap(({ exerciseId }) => getExercise(exerciseId) ?? [])

/** รายการชุดฝึกทั้งหมด */
export function Sets() {
  const workoutSets = useLibrary((s) => s.workoutSets)
  const ready = useLibrary((s) => s.ready)
  const navigate = useNavigate()
  const used = useMemo(() => [...new Set(workoutSets.flatMap(known))], [workoutSets])
  const { images, failed } = useThumbnails(used)
  useTitle('ชุดฝึก')
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col">
      <div><BackToLibrary /></div>
      <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">ชุดฝึก</h1>
      <div className="mt-5 sm:max-w-lg">
        <NewSetForm action="สร้างชุดฝึก" onCreate={(id) => navigate(`/sets/${id}`, { state: FROM })} />
      </div>
      {!ready && <p role="status" className="mt-8 text-muted-foreground">กำลังโหลดชุดฝึก</p>}
      {ready && workoutSets.length === 0 && (
        <div className="mt-10 max-w-lg">
          <p className="text-xl font-medium">ยังไม่มีชุดฝึก</p>
          <p className="mt-1 text-balance text-muted-foreground">
            ตั้งชื่อชุดด้านบนแล้วกดสร้าง จากนั้นเลือกท่าจากคลังมาใส่ จำนวนที่แนะนำจะตามมาให้เอง
          </p>
        </div>
      )}
      <ul className="mt-8 flex flex-col">
        {workoutSets.map((set) => (
          <li key={set.id} className="border-t">
            <SetLink set={set} images={images} failed={failed} />
          </li>
        ))}
      </ul>
      {ready && <Backup />}
    </main>
  )
}

/** ตัวละครของทุกท่าเรียงแถวตามลำดับที่ฝึก จึงจำชุดได้จากท่าก่อนอ่านชื่อ */
function SetLink({ set, images, failed }: { set: WorkoutSet; images: ReadonlyMap<string, string>; failed: boolean }) {
  const { id, name, items } = set
  const exercises = known(set)
  return (
    <Link
      to={`/sets/${id}`} state={FROM}
      className="group flex flex-col gap-3 rounded-lg py-5 outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div>
        <h2 className="text-xl font-semibold wrap-anywhere group-hover:underline group-hover:underline-offset-4 sm:text-2xl">{name}</h2>
        <p className="mt-0.5 line-clamp-2 text-muted-foreground">
          <span className="text-foreground">{items.length > 0 ? `${items.length} ท่า` : 'ยังไม่มีท่า'}</span>{' '}
          <span className="ml-2">{exercises.map((e) => e.nameTh.replaceAll(' ', '\u00a0')).join(', ')}</span>
        </p>
      </div>
      {exercises.length > 0 && (
        // แสดงเท่าที่พอในแถวเดียว ภาพที่เกินขึ้นแถวใหม่ซึ่งถูกซ่อนไว้ จึงไม่มีภาพที่โดนตัดครึ่ง
        <div aria-hidden className="flex h-18 flex-wrap gap-1.5 overflow-hidden sm:h-24 sm:gap-2">
          {exercises.map((exercise, i) => (
            <Thumbnail key={i} exercise={exercise} images={images} failed={failed} className="size-18 sm:size-24" />
          ))}
        </div>
      )}
    </Link>
  )
}

/** ภาพตัวละครของท่า พื้นสีเดียวกับฉากในภาพ และจองที่ไว้ก่อนภาพมา */
export function Thumbnail({ exercise, images, failed, className }: {
  exercise?: Exercise; images: ReadonlyMap<string, string>; failed: boolean; className: string
}) {
  const image = exercise && images.get(exercise.id)
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-lg bg-(--stage) ${className}`}>
      {image && <img src={image} alt="" draggable={false} className="size-full" />}
      {!image && (failed || !exercise) && <PersonStanding aria-hidden strokeWidth={1} className="size-1/2 text-muted-foreground/60" />}
    </span>
  )
}
