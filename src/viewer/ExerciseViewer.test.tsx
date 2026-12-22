import { StrictMode } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getExercise } from '../exercises'
import type { Exercise } from '../exercises/types'
import { ExerciseViewer } from './ExerciseViewer'

type FakeStage = {
  canvas: HTMLCanvasElement
  loseContext: () => void
  setExercise: ReturnType<typeof vi.fn>
  setTime: ReturnType<typeof vi.fn>
  setView: ReturnType<typeof vi.fn>
  resize: ReturnType<typeof vi.fn>
  dispose: ReturnType<typeof vi.fn>
}
const stages = vi.hoisted(() => ({ made: [] as FakeStage[], fail: false }))
vi.mock('./Stage', () => ({
  Stage: class {
    setExercise = vi.fn()
    setTime = vi.fn()
    setView = vi.fn()
    resize = vi.fn()
    dispose = vi.fn()
    constructor(public canvas: HTMLCanvasElement, public loseContext: () => void) {
      if (stages.fail) throw new Error('Error creating WebGL context.')
      stages.made.push(this)
    }
  },
}))

const squat = getExercise('squat')!
/** รอบละ 10 วินาที สามจังหวะ เพื่อให้คำนวณเวลาในเทสต์ได้ง่าย */
const exercise: Exercise = {
  ...squat,
  duration: 10,
  phases: [
    { from: 0, label: 'ย่อลง', breath: 'in' },
    { from: 0.5, label: 'จุดล่างสุด', breath: 'hold' },
    { from: 0.6, label: 'ดันตัวขึ้น', breath: 'out' },
  ],
}

const FRAME = 16
const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000))
const slider = () => screen.getByRole('slider', { name: 'เวลาในรอบของท่า' })
const time = () => Number(slider().getAttribute('aria-valuenow'))
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }))
const stage = () => stages.made.at(-1)!
/** คลาดได้ไม่กี่เฟรม */
const FRAMES = (4 * FRAME) / 1000 / exercise.duration

beforeEach(() => {
  stages.made = []
  stages.fail = false
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'],
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('การเล่น', () => {
  it('เล่นวนเองตั้งแต่เปิด และส่งเวลาให้ฉาก', () => {
    render(<ExerciseViewer exercise={exercise} />)
    wait(2)
    expect(Math.abs(time() - 0.2)).toBeLessThan(FRAMES)
    expect(stage().setTime).toHaveBeenLastCalledWith(time())
    wait(9)
    expect(Math.abs(time() - 0.1)).toBeLessThan(FRAMES)
  })

  it('กดหยุดแล้วเวลาไม่เดิน กดเล่นแล้วเดินต่อจากเดิม', () => {
    render(<ExerciseViewer exercise={exercise} />)
    wait(1)
    press('หยุด')
    const paused = time()
    expect(paused).toBeGreaterThan(0)
    wait(3)
    expect(time()).toBe(paused)
    press('เล่น')
    wait(1)
    expect(Math.abs(time() - paused - 0.1)).toBeLessThan(FRAMES)
  })

  it('ความเร็ว 0.5× เดินครึ่งหนึ่ง และกดซ้ำแล้วไม่หลุดจากที่เลือก', () => {
    render(<ExerciseViewer exercise={exercise} />)
    choose('0.5 เท่า')
    choose('0.5 เท่า')
    const start = time()
    wait(2)
    expect(Math.abs(time() - start - 0.1)).toBeLessThan(FRAMES)
    expect(screen.getByRole('radio', { name: '0.5 เท่า' })).toBeChecked()
  })

  it('กลับมาหลังแท็บถูกพักไว้นาน เวลาไม่กระโดด', () => {
    let tick: FrameRequestCallback = () => {}
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((next) => { tick = next; return 1 })
    render(<ExerciseViewer exercise={exercise} />)
    act(() => tick(1000))
    act(() => tick(1016))
    act(() => tick(6016))
    expect(time()).toBeLessThan(0.02)
  })

  it('เริ่มแบบหยุดเมื่อผู้ใช้ตั้งค่าลดการเคลื่อนไหว', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      ({ matches: query === '(prefers-reduced-motion: reduce)' }) as MediaQueryList)
    render(<ExerciseViewer exercise={exercise} />)
    wait(2)
    expect(time()).toBe(0)
    expect(screen.getByRole('button', { name: 'เล่น' })).toBeInTheDocument()
  })
})

describe('จังหวะ', () => {
  it('แสดงชื่อจังหวะกับการหายใจตามเวลา', () => {
    render(<ExerciseViewer exercise={exercise} />)
    expect(screen.getByText('ย่อลง')).toBeInTheDocument()
    expect(screen.getByText('หายใจเข้า')).toBeInTheDocument()
    wait(5.5)
    expect(screen.getByText('จุดล่างสุด')).toBeInTheDocument()
    expect(screen.getByText('กลั้นหายใจ')).toBeInTheDocument()
    wait(1)
    expect(screen.getByText('ดันตัวขึ้น')).toBeInTheDocument()
    expect(screen.getByText('หายใจออก')).toBeInTheDocument()
  })

  it('จังหวะถัดไปจากจังหวะสุดท้ายวนไปจังหวะแรกและหยุดเล่น', () => {
    render(<ExerciseViewer exercise={exercise} />)
    wait(7)
    press('จังหวะถัดไป')
    expect(time()).toBe(0)
    wait(2)
    expect(time()).toBe(0)
    press('จังหวะถัดไป')
    expect(time()).toBe(0.5)
  })

  it('จังหวะก่อนหน้าไปต้นจังหวะที่แล้ว และวนจากจังหวะแรกไปจังหวะสุดท้าย', () => {
    render(<ExerciseViewer exercise={exercise} />)
    wait(7)
    press('จังหวะก่อนหน้า')
    expect(time()).toBe(0.5)
    press('จังหวะก่อนหน้า')
    expect(time()).toBe(0)
    press('จังหวะก่อนหน้า')
    expect(time()).toBe(0.6)
  })

  it('เลื่อนแถบเวลาด้วยคีย์บอร์ดแล้วหยุดเล่น และอ่านชื่อจังหวะได้', () => {
    render(<ExerciseViewer exercise={exercise} />)
    fireEvent.keyDown(slider(), { key: 'End' })
    expect(time()).toBe(1)
    expect(slider()).toHaveAttribute('aria-valuetext', expect.stringContaining('ดันตัวขึ้น'))
    wait(2)
    expect(time()).toBe(1)
    expect(stage().setTime).toHaveBeenLastCalledWith(1)
  })
})

describe('มุมกล้อง', () => {
  it('เปิดด้วยมุมของท่า และเลือกหน้า ข้าง หลังได้', () => {
    render(<ExerciseViewer exercise={exercise} />)
    expect(stage().setView).toHaveBeenLastCalledWith('threeQuarter')
    for (const [name, view] of [['หน้า', 'front'], ['ข้าง', 'side'], ['หลัง', 'back']]) {
      choose(name)
      expect(stage().setView).toHaveBeenLastCalledWith(view)
    }
  })

  it('กดมุมเดิมซ้ำแล้วกล้องกลับไปมุมนั้น', () => {
    render(<ExerciseViewer exercise={exercise} />)
    choose('ข้าง')
    stage().setView.mockClear()
    choose('ข้าง')
    expect(stage().setView).toHaveBeenCalledExactlyOnceWith('side')
    expect(screen.getByRole('radio', { name: 'ข้าง' })).toBeChecked()
  })
})

describe('เมื่อแสดงภาพ 3D ไม่ได้', () => {
  const message = 'อุปกรณ์นี้แสดงภาพ 3D ไม่ได้'

  it('สร้างฉากไม่ได้แล้วเห็นข้อความ และลองใหม่สำเร็จ', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    stages.fail = true
    const { container } = render(<ExerciseViewer exercise={exercise} />)
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(container.querySelector('canvas')).toBeNull()
    stages.fail = false
    press('ลองใหม่')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(stage().setExercise).toHaveBeenCalledWith(exercise)
  })

  it('context หลุดระหว่างเล่นแล้วลองใหม่บน canvas ใหม่ โดยเล่นต่อจากเวลาและมุมเดิม', () => {
    const { container } = render(<ExerciseViewer exercise={exercise} />)
    choose('หลัง')
    wait(3)
    const first = stage()
    act(() => first.loseContext())
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(first.dispose).toHaveBeenCalled()
    wait(2)
    press('ลองใหม่')
    expect(stage()).not.toBe(first)
    expect(stage().canvas).not.toBe(first.canvas)
    expect(container.querySelectorAll('canvas')).toHaveLength(1)
    expect(stage().setView).toHaveBeenLastCalledWith('back')
    expect(Math.abs(time() - 0.3)).toBeLessThan(FRAMES)
    wait(1)
    expect(Math.abs(time() - 0.4)).toBeLessThan(FRAMES)
  })
})

describe('วงจรชีวิต', () => {
  it('StrictMode เหลือ canvas และฉากที่ใช้งานอยู่อย่างละหนึ่ง', () => {
    const { container, unmount } = render(<StrictMode><ExerciseViewer exercise={exercise} /></StrictMode>)
    expect(container.querySelectorAll('canvas')).toHaveLength(1)
    expect(stages.made.filter((s) => s.dispose.mock.calls.length === 0)).toEqual([stage()])
    expect(container.querySelector('canvas')).toBe(stage().canvas)
    unmount()
    expect(stages.made.every((s) => s.dispose.mock.calls.length > 0)).toBe(true)
  })

  it('เปลี่ยนท่าโดยใช้ฉากเดิม เริ่มรอบใหม่และใช้มุมของท่านั้น', () => {
    const { rerender } = render(<ExerciseViewer exercise={exercise} />)
    wait(3)
    const other: Exercise = { ...exercise, id: 'other', nameTh: 'ท่าอื่น', view: 'side' }
    rerender(<ExerciseViewer exercise={other} />)
    expect(stages.made).toHaveLength(1)
    expect(stage().setExercise).toHaveBeenLastCalledWith(other)
    expect(stage().setView).toHaveBeenLastCalledWith('side')
    expect(time()).toBeLessThan(FRAMES)
    expect(screen.getByRole('img', { name: /ท่าอื่น/ })).toBeInTheDocument()
  })
})
