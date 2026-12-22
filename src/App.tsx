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
      {/* ข้อความเครดิตตามที่เจ้าของข้อมูลกำหนด ห้ามแปลหรือตัด */}
      <footer className="text-xs text-muted-foreground [&_a]:underline [&_a]:underline-offset-2">
        โมเดลกายวิภาคดัดแปลงจาก{' '}
        <span lang="en">
          <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html">BodyParts3D</a>, © The Database Center for Life Science
          licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC Attribution 4.0 International</a>
        </span>
      </footer>
    </main>
  )
}
