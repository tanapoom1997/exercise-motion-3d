import { useEffect, useRef } from 'react'
import { useParams } from 'react-router'
import { exercises } from '../exercises'
import type { CameraView } from '../exercises/types'
import { loadBody } from '../figure/anatomy'
import { Stage } from '../viewer/Stage'

export const TIMES = [0, 1, 2, 3, 4, 5].map((k) => k / 6)
const VIEWS: [CameraView, string][] = [['front', 'หน้า'], ['side', 'ข้าง'], ['back', 'หลัง']]
const SIZE = 320

const nextFrame = () => new Promise((done) => requestAnimationFrame(done))

/** หน้าสำหรับ dev ที่ `#/dev/sheet` เรียงช่วงเวลาของทุกท่าไว้ตรวจด้วยตา ใส่ id ต่อท้ายเพื่อดูท่าเดียว */
export function Sheet({ only }: { only?: string }) {
  const shown = exercises.filter(({ id }) => !only || id === only)
  const page = useRef<HTMLElement>(null)

  // ใช้ฉากเดียววาดทีละช่องแล้วคัดลอกภาพ เพราะเบราว์เซอร์จำกัดจำนวน WebGL context
  useEffect(() => {
    let left = false
    let stage: Stage | undefined
    const source = document.createElement('canvas')
    source.className = 'invisible fixed top-0 left-0'
    source.style.width = source.style.height = `${SIZE}px`
    page.current!.append(source)

    const draw = async () => {
      const body = await loadBody()
      if (left) return
      stage = new Stage(source, body, () => console.error('WebGL context หลุด โหลดหน้าใหม่'))
      stage.resize()
      const cells = page.current!.querySelectorAll<HTMLCanvasElement>('canvas[role=img]')
      let cell = 0
      for (const exercise of exercises.filter(({ id }) => !only || id === only)) {
        stage.setExercise(exercise)
        for (const [view] of VIEWS) {
          stage.setView(view)
          for (const t of TIMES) {
            stage.setTime(t)
            // ฉากขอเฟรมไว้ก่อน จึงวาดเสร็จแล้วเมื่อถึงคิวนี้ และภาพยังอยู่จนจบเฟรม
            await nextFrame()
            if (left) return
            cells[cell++].getContext('2d')!.drawImage(source, 0, 0, SIZE, SIZE)
          }
        }
      }
    }
    draw().catch(console.error)
    return () => {
      left = true
      stage?.dispose()
      source.remove()
    }
  }, [only])

  return (
    <main ref={page} className="flex flex-col gap-8 p-4">
      {shown.map(({ id, nameTh, nameEn }) => (
        <section key={id} aria-labelledby={id} className="flex flex-col gap-1">
          <h2 id={id} className="font-semibold">{nameTh} {nameEn}</h2>
          {VIEWS.map(([view, label]) => (
            <div key={view} className="grid grid-cols-6 gap-1">
              {TIMES.map((t) => (
                <canvas
                  key={t} role="img" aria-label={`${label} t=${t.toFixed(2)}`}
                  width={SIZE} height={SIZE} className="w-full"
                />
              ))}
            </div>
          ))}
        </section>
      ))}
    </main>
  )
}

/** router เรียกชื่อนี้เมื่อเปิด `#/dev/sheet/:id?` */
export const Component = () => <Sheet only={useParams().id} />
