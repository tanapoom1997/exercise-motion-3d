import { lazy, Suspense } from 'react'
import { LoaderCircle } from 'lucide-react'
import { useParams } from 'react-router'
import { getExercise } from '../exercises'
import type { Exercise } from '../exercises/types'
import { BackToLibrary } from './BackToLibrary'
import { NotFound } from './NotFound'
import { useStance } from './stance'
import { useTitle } from './title'

// ตัวแสดงผลมี Three.js มาด้วย จึงโหลดเมื่อเปิดท่า
const ExerciseViewer = lazy(async () => ({ default: (await import('../viewer/ExerciseViewer')).ExerciseViewer }))

export function ExercisePage() {
  const { id = '' } = useParams()
  const exercise = getExercise(id)
  return exercise ? <Details exercise={exercise} /> : <NotFound what="ท่านี้" />
}

function Details({ exercise }: { exercise: Exercise }) {
  const { stance, setStance } = useStance()
  useTitle(exercise.nameTh)
  return (
    <main className="flex flex-1 flex-col gap-4">
      <header>
        <BackToLibrary />
        <h1 className="text-2xl font-semibold">
          {exercise.nameTh} <span lang="en" className="font-normal text-muted-foreground">{exercise.nameEn}</span>
        </h1>
      </header>
      <Suspense fallback={(
        <p role="status" className="flex min-h-80 flex-1 items-center justify-center gap-2 rounded-2xl bg-(--stage) text-muted-foreground">
          <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" /> กำลังโหลดตัวละคร
        </p>
      )}>
        <ExerciseViewer exercise={exercise} stance={stance} onStanceChange={setStance} />
      </Suspense>
    </main>
  )
}
