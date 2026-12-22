import { useState } from 'react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { exercises, getExercise } from './exercises'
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
      {/* ตัวเลือกชั่วคราวจนกว่าจะมีหน้าคลัง */}
      <ToggleGroup
        type="single" aria-label="เลือกท่า" spacing={0} variant="outline"
        value={id}
        onValueChange={(value) => value && setId(value)}
      >
        {exercises.map((e) => (
          <ToggleGroupItem key={e.id} value={e.id} className="h-10 px-4! data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
            {e.nameTh}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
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
