import { lazy, Suspense, useId } from 'react'
import type { ReactNode } from 'react'
import { LoaderCircle, RotateCcw } from 'lucide-react'
import { useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getExercise } from '../exercises'
import { CATEGORIES } from '../exercises/categories'
import { DIFFICULTY_NAMES, EQUIPMENT_NAMES } from '../exercises/labels'
import { hasStance } from '../exercises/stance'
import type { Exercise } from '../exercises/types'
import type { Muscle } from '../figure/parts'
import { useLibrary } from '../store/library'
import { AddToSet } from './AddToSet'
import { BackFromExercise } from './BackLink'
import { FavoriteButton } from './FavoriteButton'
import { MuscleName } from './MuscleName'
import { NotFound } from './NotFound'
import { Recommendation } from './Recommendation'
import { useTitle } from './title'

// ตัวแสดงผลมี Three.js มาด้วย จึงโหลดเมื่อเปิดท่า ถ้าโหลดไม่ได้ให้เสียแค่ช่องภาพ คำอธิบายยังอ่านได้
const ExerciseViewer = lazy(() => import('../viewer/ExerciseViewer').then(
  (module) => ({ default: module.ExerciseViewer }),
  (error: unknown) => {
    console.error(error)
    return { default: ViewerMissing }
  },
))

export function ExercisePage() {
  const { id = '' } = useParams()
  const exercise = getExercise(id)
  return exercise ? <Details exercise={exercise} /> : <NotFound what="ท่านี้" />
}

/**
 * มือถือเรียงลงมาเป็นหัวเรื่อง ตัวละคร แล้วคำอธิบาย
 * จอกว้างตรึงตัวละครไว้ซ้ายให้เห็นตลอดขณะเลื่อนอ่านทางขวา
 */
function Details({ exercise }: { exercise: Exercise }) {
  const stance = useLibrary((s) => s.profile.stance)
  const ready = useLibrary((s) => s.ready)
  const setProfile = useLibrary((s) => s.setProfile)
  useTitle(exercise.nameTh)
  return (
    <main className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_auto_1fr] lg:gap-x-10 xl:grid-cols-[minmax(0,1fr)_27rem] xl:gap-x-14">
      <div className="flex justify-between bg-background lg:sticky lg:top-0 lg:z-20 lg:col-span-2 lg:py-1.5">
        <BackFromExercise />
        <div className="flex gap-1 sm:gap-3">
          <AddToSet key={exercise.id} exercise={exercise} />
          {/* จอแคบไม่พอสำหรับข้อความทั้งสองปุ่ม หัวใจอ่านออกได้เองและมีชื่อให้โปรแกรมอ่านหน้าจออยู่แล้ว */}
          <FavoriteButton exercise={exercise} className="-mr-2.5 gap-2"><span className="max-sm:hidden">ท่าโปรด</span></FavoriteButton>
        </div>
      </div>
      <Summary exercise={exercise} />
      {/*
        สูงคงที่ไม่ว่าโหลดเสร็จหรือยัง คำอธิบายด้านล่างจึงไม่ขยับ
        จอแคบให้หัวเรื่องกับตัวละครพอดีจอแรก ปุ่มควบคุมจึงอยู่ใกล้นิ้วโป้งและขั้นตอนอยู่ถัดลงมาทันที
        ใช้ svh เพราะแถบที่อยู่ของมือถือหดได้ ส่วนจอกว้างเว้นที่ให้แถบบนกับเครดิต เลื่อนจนสุดแล้วภาพจึงไม่ถูกดันไปอยู่ใต้แถบ
      */}
      <div className={cn(
        'mt-3 h-[calc(100svh-15.5rem)] max-h-192 min-h-108',
        // ท่าที่สลับการ์ดได้มีปุ่มเพิ่มอีกแถวบนจอแคบ
        hasStance(exercise) && 'max-sm:h-[calc(100svh-13rem)] max-sm:min-h-120',
        'lg:sticky lg:top-16 lg:col-start-1 lg:row-span-2 lg:row-start-2 lg:mt-0 lg:h-[calc(100dvh-8rem)] lg:max-h-224 lg:min-h-112',
      )}>
        <Suspense fallback={<ViewerLoading />}>
          {/* รอการ์ดที่บันทึกไว้ก่อน ตัวละครจึงไม่พลิกข้างหลังขึ้นมาแล้ว */}
          {ready
            ? <ExerciseViewer exercise={exercise} stance={stance} onStanceChange={(next) => setProfile({ stance: next })} />
            : <ViewerLoading />}
        </Suspense>
      </div>
      <Instructions exercise={exercise} />
    </main>
  )
}

function ViewerLoading() {
  return (
    <p role="status" className="flex h-full items-center justify-center gap-2 rounded-2xl bg-(--stage) text-muted-foreground">
      <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" /> กำลังโหลดตัวละคร
    </p>
  )
}

function Summary({ exercise }: { exercise: Exercise }) {
  const { nameTh, nameEn, category, difficulty, equipment, primary, secondary } = exercise
  return (
    <header className="lg:col-start-2 lg:row-start-2">
      <h1 className="text-2xl font-semibold lg:text-4xl">
        {nameTh}{' '}
        <span lang="en" className="inline-block text-lg font-normal text-muted-foreground lg:mt-1 lg:block lg:text-xl">{nameEn}</span>
      </h1>
      <dl className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-muted-foreground lg:mt-3 lg:text-base">
        <Fact label="หมวด">{CATEGORIES.find((c) => c.id === category)!.nameTh}</Fact>
        <Fact label="ความยาก" shown>{DIFFICULTY_NAMES[difficulty]}</Fact>
        <Fact label="อุปกรณ์">{EQUIPMENT_NAMES[equipment]}</Fact>
      </dl>
      <div className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm lg:mt-5 lg:gap-y-2 lg:text-base">
        <Muscles label="กล้ามเนื้อหลัก" muscles={primary} use="primary" />
        <Muscles label="กล้ามเนื้อรอง" muscles={secondary} use="secondary" />
      </div>
    </header>
  )
}

/** ค่าที่อ่านเองรู้เรื่องไม่ต้องมีชื่อกำกับบนจอ แต่โปรแกรมอ่านหน้าจอยังได้ยิน */
function Fact({ label, shown = false, children }: { label: string; shown?: boolean; children: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className={shown ? undefined : 'sr-only'}>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function Muscles({ label, muscles, use }: { label: string; muscles: Muscle[]; use: 'primary' | 'secondary' }) {
  const id = useId()
  return (
    <>
      <p id={id} className="text-muted-foreground">{label}</p>
      <ul aria-labelledby={id} className="flex flex-wrap gap-x-3 gap-y-0.5">
        {muscles.map((m) => <MuscleName key={m} muscle={m} use={use} />)}
      </ul>
    </>
  )
}

/** ไม้ยมกต้องอยู่บรรทัดเดียวกับคำที่ซ้ำ */
const keepRepeat = (text: string) => text.replaceAll(' ๆ', '\u00a0ๆ')

/** หัวข้อเรียงต่อกันลงมา เพิ่มหัวข้อใหม่ได้โดยแทรก `Section` */
function Instructions({ exercise }: { exercise: Exercise }) {
  const { steps, breathing, mistakes } = exercise
  return (
    <div className="mt-8 flex flex-col gap-9 leading-relaxed lg:col-start-2 lg:row-start-3 lg:mt-10 lg:pb-10">
      <Section title="ควรทำกี่ครั้ง">
        <Recommendation exercise={exercise} />
      </Section>
      <Section title="ขั้นตอน">
        <ol className="flex list-decimal flex-col gap-4 pl-7 marker:text-lg marker:font-semibold marker:text-muted-foreground">
          {steps.map((step) => <li key={step} className="pl-1">{keepRepeat(step)}</li>)}
        </ol>
      </Section>
      <Section title="จังหวะหายใจ">
        <p>{keepRepeat(breathing)}</p>
      </Section>
      <Section title="ข้อผิดพลาดที่พบบ่อย">
        <ul className="flex flex-col gap-4">
          {mistakes.map(({ wrong, fix }) => (
            <li key={wrong}>
              <strong className="block font-semibold">{keepRepeat(wrong)}</strong>{' '}
              <span className="text-muted-foreground">{keepRepeat(fix)}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/** ไฟล์ของตัวแสดงผลโหลดไม่ได้ เบราว์เซอร์จำผลที่ล้มไว้ จึงต้องโหลดหน้าใหม่ */
function ViewerMissing() {
  return (
    <div role="alert" className="grid h-full content-center justify-items-center gap-3 rounded-2xl bg-(--stage) p-6 text-center">
      <p className="text-lg font-medium">โหลดตัวละครไม่สำเร็จ</p>
      <p className="max-w-sm text-sm text-balance text-muted-foreground">ตรวจการเชื่อมต่ออินเทอร์เน็ต แล้วโหลดหน้าใหม่ ระหว่างนี้ยังอ่านคำอธิบายได้</p>
      <Button className="mt-2 h-11 px-5" onClick={() => window.location.reload()}>
        <RotateCcw aria-hidden /> โหลดหน้าใหม่
      </Button>
    </div>
  )
}
