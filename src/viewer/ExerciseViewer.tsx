import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, StepBack, StepForward, Wind } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { CameraView, Exercise, Phase } from '../exercises/types'
import { Stage } from './Stage'

const SPEEDS = [0.25, 0.5, 1, 1.5]
const VIEWS: [CameraView, string][] = [['front', 'หน้า'], ['side', 'ข้าง'], ['back', 'หลัง']]
const BREATH: Record<Phase['breath'], string> = {
  in: 'หายใจเข้า', out: 'หายใจออก', hold: 'กลั้นหายใจ', free: 'หายใจตามปกติ',
}
const choice = 'h-10 px-3! tabular-nums data-[state=on]:bg-primary data-[state=on]:text-primary-foreground'
/** เฟรมที่ห่างกันเกินนี้คือแท็บถูกพักหรือเครื่องค้าง ให้เดินต่อโดยไม่กระโดด */
const LONGEST_FRAME = 0.1

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** ตัวละคร 3D ทำท่าวนซ้ำพร้อมปุ่มควบคุม */
export function ExerciseViewer({ exercise }: { exercise: Exercise }) {
  const { phases, duration } = exercise
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage>(null)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const [speed, setSpeed] = useState(1)
  const [time, setTime] = useState(0)
  // เป็น object เพื่อให้กดมุมเดิมซ้ำแล้วกล้องกลับไปมุมนั้นได้
  const [camera, setCamera] = useState({ view: exercise.view })

  const [shownId, setShownId] = useState(exercise.id)
  if (shownId !== exercise.id) {
    setShownId(exercise.id)
    setTime(0)
    setCamera({ view: exercise.view })
  }

  // สร้าง canvas ใหม่ทุกครั้ง เพราะ canvas ที่ context หลุดหรือคืนไปแล้วใช้ต่อไม่ได้
  useEffect(() => {
    if (failed) return
    const canvas = document.createElement('canvas')
    canvas.className = 'absolute inset-0 size-full cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:-outline-offset-2'
    canvas.tabIndex = 0
    canvas.setAttribute('role', 'img')
    let made: Stage
    try {
      made = new Stage(canvas, () => setFailed(true))
    } catch (error) {
      console.error(error)
      setFailed(true)
      return
    }
    host.current!.append(canvas)
    stage.current = made
    made.resize()
    const observer = new ResizeObserver(() => made.resize())
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      made.dispose()
      canvas.remove()
      stage.current = null
    }
  }, [failed])

  // ลำดับสำคัญ: ตั้งท่าก่อน แล้วจึงจัดกล้องให้พอดีกับท่านั้น
  useEffect(() => {
    stage.current?.setExercise(exercise)
    host.current?.querySelector('canvas')?.setAttribute(
      'aria-label', `ตัวละคร 3D ทำท่า${exercise.nameTh} ลากหรือกดลูกศรเพื่อหมุน กดบวกหรือลบเพื่อซูม`)
  }, [exercise, failed])
  useEffect(() => stage.current?.setView(camera.view), [camera, failed])
  useEffect(() => stage.current?.setTime(time), [time, failed])

  useEffect(() => {
    if (!playing || failed) return
    let last: number | undefined
    const tick = (now: number) => {
      const elapsed = Math.min((now - (last ?? now)) / 1000, LONGEST_FRAME)
      last = now
      setTime((t) => (t + (elapsed * speed) / duration) % 1)
      frame = requestAnimationFrame(tick)
    }
    let frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, failed, speed, duration])

  const seek = (t: number) => {
    setPlaying(false)
    setTime(t)
  }
  const current = phases.findLastIndex((p) => p.from <= time)
  const phase = phases[current]
  const next = phases[(current + 1) % phases.length]
  const previous = phases.at(current - 1)!

  return (
    <section aria-label={`ภาพเคลื่อนไหวท่า${exercise.nameTh}`} className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="relative flex min-h-80 flex-1 flex-col overflow-hidden rounded-2xl bg-(--stage)">
        {failed ? (
          <div role="alert" className="m-auto grid justify-items-center gap-3 p-6 text-center">
            <p className="text-lg font-medium">อุปกรณ์นี้แสดงภาพ 3D ไม่ได้</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              ลองปิดแท็บอื่นที่ใช้กราฟิกหนัก หรืออัปเดตเบราว์เซอร์ แล้วกดลองใหม่
            </p>
            <Button className="mt-2 h-11 px-5" onClick={() => setFailed(false)}>
              <RotateCcw aria-hidden /> ลองใหม่
            </Button>
          </div>
        ) : (
          // จอแคบแยกแถวนี้ไว้เหนือภาพ ปุ่มจะได้ไม่บังศีรษะ จอกว้างวางทับมุมภาพที่ว่างอยู่
          <div className="pointer-events-none z-10 flex items-start justify-between gap-3 p-4 sm:absolute sm:inset-x-0 sm:top-0">
            <div>
              <p className="text-2xl leading-snug font-semibold sm:text-3xl">{phase.label}</p>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground sm:text-base">
                <Wind aria-hidden className="size-4" />
                <span>{BREATH[phase.breath]}</span>
              </p>
            </div>
            <ToggleGroup
              type="single" aria-label="มุมกล้อง" spacing={0} variant="outline"
              className="pointer-events-auto bg-(--stage)"
              value={camera.view}
              onValueChange={(view) => setCamera({ view: (view || camera.view) as CameraView })}
            >
              {VIEWS.map(([view, label]) => (
                <ToggleGroupItem key={view} value={view} className={choice}>{label}</ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        )}
        <div ref={host} className={failed ? 'hidden' : 'relative min-h-0 flex-1'} />
      </div>

      {!failed && (
        <div className="flex flex-col gap-3">
          <Timeline phases={phases} time={time} label={phase.label} onSeek={seek} />
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 sm:justify-between">
            <div className="flex items-center gap-2">
              <Button variant="ghost" className="size-11" aria-label="จังหวะก่อนหน้า" onClick={() => seek(previous.from)}>
                <StepBack aria-hidden className="size-5" />
              </Button>
              <Button className="size-12 rounded-full" aria-label={playing ? 'หยุด' : 'เล่น'} onClick={() => setPlaying(!playing)}>
                {playing ? <Pause aria-hidden className="size-5" /> : <Play aria-hidden className="size-5" />}
              </Button>
              <Button variant="ghost" className="size-11" aria-label="จังหวะถัดไป" onClick={() => seek(next.from)}>
                <StepForward aria-hidden className="size-5" />
              </Button>
            </div>
            <ToggleGroup
              type="single" aria-label="ความเร็ว" spacing={0} variant="outline"
              value={String(speed)}
              onValueChange={(value) => value && setSpeed(Number(value))}
            >
              {SPEEDS.map((s) => (
                <ToggleGroupItem key={s} value={String(s)} aria-label={`${s} เท่า`} className={choice}>
                  {s}×
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>
      )}
    </section>
  )
}

/** เส้นผ่านศูนย์กลางของปุ่มเลื่อน (`size-4`) Radix เลื่อนปุ่มให้ไม่ล้นราง ขีดจึงต้องชดเชยเท่ากัน */
const THUMB = 16

function Timeline({ phases, time, label, onSeek }: {
  phases: Phase[]; time: number; label: string; onSeek: (t: number) => void
}) {
  return (
    <div className="relative">
      <Slider
        aria-label="เวลาในรอบของท่า" aria-valuetext={`${label} ${Math.round(time * 100)}%`}
        className="h-11" min={0} max={1} step={0.01}
        value={[time]} onValueChange={([t]) => onSeek(t)}
      />
      {phases.map(({ from }) => (
        <span
          key={from} aria-hidden
          className="pointer-events-none absolute bottom-1 h-2 w-0.5 -translate-x-1/2 rounded-full bg-muted-foreground"
          style={{ left: `calc(${from * 100}% + ${THUMB / 2 - from * THUMB}px)` }}
        />
      ))}
    </div>
  )
}
