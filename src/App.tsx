import { squat } from './exercises/squat'
import { ExerciseViewer } from './viewer/ExerciseViewer'

export function App() {
  return (
    <main className="mx-auto flex h-dvh min-h-[36rem] max-w-5xl flex-col gap-4 p-4 sm:p-6">
      <header>
        <h1 className="text-sm text-muted-foreground">คลังท่าออกกำลังกาย 3D</h1>
        <h2 className="text-2xl font-semibold">
          {squat.nameTh} <span lang="en" className="font-normal text-muted-foreground">{squat.nameEn}</span>
        </h2>
      </header>
      <ExerciseViewer exercise={squat} />
    </main>
  )
}
