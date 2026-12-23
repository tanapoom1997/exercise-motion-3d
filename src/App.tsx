import { useState } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { exercises, getExercise } from './exercises'
import { CATEGORIES } from './exercises/categories'
import type { Stance } from './exercises/types'
import { ExerciseViewer } from './viewer/ExerciseViewer'

export function App() {
  const [id, setId] = useState(exercises[0].id)
  const [stance, setStance] = useState<Stance>('orthodox')
  const exercise = getExercise(id)!

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-4 p-4 sm:p-6">
      <header>
        <h1 className="text-sm text-muted-foreground">คลังท่าออกกำลังกาย 3D</h1>
        <h2 className="text-2xl font-semibold">
          {exercise.nameTh} <span lang="en" className="font-normal text-muted-foreground">{exercise.nameEn}</span>
        </h2>
      </header>
      {/* ตัวเลือกชั่วคราวจนกว่าจะมีหน้าคลัง หมวดเป็นแท็บ ส่วนท่าในหมวดเป็นปุ่ม */}
      <nav aria-label="ท่าออกกำลังกาย" className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-3 text-sm">
        <span aria-hidden className="text-muted-foreground">หมวด</span>
        <ToggleGroup
          type="single" aria-label="เลือกหมวด" spacing={1} className="w-full flex-wrap rounded-none border-b"
          value={exercise.category}
          onValueChange={(category) => category && setId(exercises.find((e) => e.category === category)!.id)}
        >
          {CATEGORIES.filter((c) => exercises.some((e) => e.category === c.id)).map((c) => (
            <ToggleGroupItem
              key={c.id} value={c.id}
              className="-mb-px h-10 grow rounded-none border-b-2 border-transparent px-1 text-base text-muted-foreground data-[state=on]:border-primary data-[state=on]:bg-transparent data-[state=on]:text-foreground sm:grow-0 sm:px-3"
            >
              {c.nameTh}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <span aria-hidden className="text-muted-foreground">ท่า</span>
        <ToggleGroup
          type="single" aria-label="เลือกท่า" variant="outline" className="w-full flex-wrap"
          value={id}
          onValueChange={(value) => value && setId(value)}
        >
          {exercises.filter((e) => e.category === exercise.category).map((e) => (
            <ToggleGroupItem
              key={e.id} value={e.id}
              className="h-10 rounded-full px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {e.nameTh}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </nav>
      <ExerciseViewer exercise={exercise} stance={stance} onStanceChange={setStance} />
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
