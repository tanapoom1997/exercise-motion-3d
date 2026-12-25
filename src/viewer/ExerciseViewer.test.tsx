import { StrictMode, useState } from 'react'
import type { ReactElement } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getExercise } from '../exercises'
import { inStance } from '../exercises/stance'
import type { Exercise, Stance } from '../exercises/types'
import { ExerciseViewer } from './ExerciseViewer'

type FakeStage = {
  canvas: HTMLCanvasElement
  body: unknown
  loseContext: () => void
  drawn: () => void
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
    constructor(public canvas: HTMLCanvasElement, public body: unknown, public loseContext: () => void, public drawn: () => void) {
      if (stages.fail) throw new Error('Error creating WebGL context.')
      stages.made.push(this)
    }
  },
}))

const model = vi.hoisted(() => ({ load: vi.fn<() => Promise<unknown>>() }))
vi.mock('../figure/anatomy', () => ({ loadBody: model.load }))

const BODY = { name: 'โมเดล' }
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

/** หน้าที่ใช้ตัวแสดงผลเป็นผู้จำการ์ดที่เลือก */
function Viewer({ exercise }: { exercise: Exercise }) {
  const [stance, setStance] = useState<Stance>('orthodox')
  return <ExerciseViewer exercise={exercise} stance={stance} onStanceChange={setStance} />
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

/** เปิดหน้าแล้วรอให้โมเดลโหลดเสร็จ */
const open = async (ui: ReactElement) => {
  const view = render(ui)
  await act(async () => {})
  return view
}

beforeEach(() => {
  model.load.mockReset().mockResolvedValue(BODY)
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
  it('เล่นวนเองตั้งแต่เปิด และส่งเวลาให้ฉาก', async () => {
    await open(<Viewer exercise={exercise} />)
    wait(2)
    expect(Math.abs(time() - 0.2)).toBeLessThan(FRAMES)
    expect(stage().setTime).toHaveBeenLastCalledWith(time())
    wait(9)
    expect(Math.abs(time() - 0.1)).toBeLessThan(FRAMES)
  })

  it('กดหยุดแล้วเวลาไม่เดิน กดเล่นแล้วเดินต่อจากเดิม', async () => {
    await open(<Viewer exercise={exercise} />)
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

  it('ความเร็ว 0.5× เดินครึ่งหนึ่ง และกดซ้ำแล้วไม่หลุดจากที่เลือก', async () => {
    await open(<Viewer exercise={exercise} />)
    choose('0.5 เท่า')
    choose('0.5 เท่า')
    const start = time()
    wait(2)
    expect(Math.abs(time() - start - 0.1)).toBeLessThan(FRAMES)
    expect(screen.getByRole('radio', { name: '0.5 เท่า' })).toBeChecked()
  })

  it('กลับมาหลังแท็บถูกพักไว้นาน เวลาไม่กระโดด', async () => {
    let tick: FrameRequestCallback = () => {}
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((next) => { tick = next; return 1 })
    await open(<Viewer exercise={exercise} />)
    act(() => tick(1000))
    act(() => tick(1016))
    act(() => tick(6016))
    expect(time()).toBeLessThan(0.02)
  })

  it('เริ่มแบบหยุดเมื่อผู้ใช้ตั้งค่าลดการเคลื่อนไหว', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      ({ matches: query === '(prefers-reduced-motion: reduce)' }) as MediaQueryList)
    await open(<Viewer exercise={exercise} />)
    wait(2)
    expect(time()).toBe(0)
    expect(screen.getByRole('button', { name: 'เล่น' })).toBeInTheDocument()
  })
})

describe('จังหวะ', () => {
  it('แสดงชื่อจังหวะกับการหายใจตามเวลา', async () => {
    await open(<Viewer exercise={exercise} />)
    expect(screen.getByText('ย่อลง')).toBeInTheDocument()
    expect(screen.getByText('หายใจเข้า')).toBeInTheDocument()
    wait(5.5)
    expect(screen.getByText('จุดล่างสุด')).toBeInTheDocument()
    expect(screen.getByText('กลั้นหายใจ')).toBeInTheDocument()
    wait(1)
    expect(screen.getByText('ดันตัวขึ้น')).toBeInTheDocument()
    expect(screen.getByText('หายใจออก')).toBeInTheDocument()
  })

  it('จังหวะถัดไปจากจังหวะสุดท้ายวนไปจังหวะแรกและหยุดเล่น', async () => {
    await open(<Viewer exercise={exercise} />)
    wait(7)
    press('จังหวะถัดไป')
    expect(time()).toBe(0)
    wait(2)
    expect(time()).toBe(0)
    press('จังหวะถัดไป')
    expect(time()).toBe(0.5)
  })

  it('จังหวะก่อนหน้าไปต้นจังหวะที่แล้ว และวนจากจังหวะแรกไปจังหวะสุดท้าย', async () => {
    await open(<Viewer exercise={exercise} />)
    wait(7)
    press('จังหวะก่อนหน้า')
    expect(time()).toBe(0.5)
    press('จังหวะก่อนหน้า')
    expect(time()).toBe(0)
    press('จังหวะก่อนหน้า')
    expect(time()).toBe(0.6)
  })

  it('เลื่อนแถบเวลาด้วยคีย์บอร์ดแล้วหยุดเล่น และอ่านชื่อจังหวะได้', async () => {
    await open(<Viewer exercise={exercise} />)
    fireEvent.keyDown(slider(), { key: 'End' })
    expect(time()).toBe(1)
    expect(slider()).toHaveAttribute('aria-valuetext', expect.stringContaining('ดันตัวขึ้น'))
    wait(2)
    expect(time()).toBe(1)
    expect(stage().setTime).toHaveBeenLastCalledWith(1)
  })
})

describe('มุมกล้อง', () => {
  it('เปิดด้วยมุมของท่า และเลือกหน้า ข้าง หลังได้', async () => {
    await open(<Viewer exercise={exercise} />)
    expect(stage().setView).toHaveBeenLastCalledWith('threeQuarter')
    for (const [name, view] of [['หน้า', 'front'], ['ข้าง', 'side'], ['หลัง', 'back']]) {
      choose(name)
      expect(stage().setView).toHaveBeenLastCalledWith(view)
    }
  })

  it('กดมุมเดิมซ้ำแล้วกล้องกลับไปมุมนั้น', async () => {
    await open(<Viewer exercise={exercise} />)
    choose('ข้าง')
    stage().setView.mockClear()
    choose('ข้าง')
    expect(stage().setView).toHaveBeenCalledExactlyOnceWith('side')
    expect(screen.getByRole('radio', { name: 'ข้าง' })).toBeChecked()
  })
})

describe('การ์ดมวย', () => {
  const cross: Exercise = {
    ...getExercise('cross')!,
    duration: 10,
    phases: [
      { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
      { from: 0.3, label: 'ออกหมัด', breath: 'out', punch: 2 },
      { from: 0.6, label: 'ดึงกลับ', breath: 'free' },
    ],
  }

  it('สลับเป็นถนัดซ้ายแล้วฉากได้ท่ากลับด้าน โดยเวลาไม่กระโดดและกล้องอยู่มุมเดิม', async () => {
    await open(<Viewer exercise={cross} />)
    expect(screen.getByRole('radio', { name: 'ถนัดขวา' })).toBeChecked()
    expect(stage().setExercise).toHaveBeenLastCalledWith(cross)
    wait(4)
    stage().setView.mockClear()
    const before = time()
    choose('ถนัดซ้าย')
    expect(screen.getByRole('radio', { name: 'ถนัดซ้าย' })).toBeChecked()
    expect(stage().setExercise).toHaveBeenLastCalledWith(inStance(cross, 'southpaw'))
    expect(time()).toBe(before)
    expect(stage().setView).not.toHaveBeenCalled()
    wait(1)
    expect(Math.abs(time() - before - 0.1)).toBeLessThan(FRAMES)
  })

  it('กดการ์ดเดิมซ้ำแล้วไม่หลุดจากที่เลือก และกลับมาถนัดขวาได้ท่าเดิม', async () => {
    await open(<Viewer exercise={cross} />)
    choose('ถนัดซ้าย')
    choose('ถนัดซ้าย')
    expect(screen.getByRole('radio', { name: 'ถนัดซ้าย' })).toBeChecked()
    choose('ถนัดขวา')
    expect(stage().setExercise).toHaveBeenLastCalledWith(cross)
  })

  it('ไม่ตั้งท่าใหม่ทุกเฟรมระหว่างเล่นแบบถนัดซ้าย', async () => {
    await open(<Viewer exercise={cross} />)
    choose('ถนัดซ้าย')
    stage().setExercise.mockClear()
    wait(2)
    expect(stage().setExercise).not.toHaveBeenCalled()
  })

  it.each(['squat', 'push-up'])('%s ไม่มีปุ่มสลับการ์ดและเลขหมัด', async (id) => {
    await open(<Viewer exercise={getExercise(id)!} />)
    expect(screen.queryByRole('radio', { name: 'ถนัดซ้าย' })).toBeNull()
    expect(screen.queryByText(/^หมัด \d$/)).toBeNull()
  })

  it('แสดงเลขหมัดเฉพาะจังหวะที่ชก', async () => {
    await open(<Viewer exercise={cross} />)
    const number = () => screen.queryByText('หมัด 2')
    wait(2)
    expect(number()).toBeNull()
    wait(2)
    expect(number()).toBeInTheDocument()
    wait(3)
    expect(number()).toBeNull()
  })
})

describe('เมื่อแสดงภาพ 3D ไม่ได้', () => {
  const message = 'อุปกรณ์นี้แสดงภาพ 3D ไม่ได้'

  it('ลองใหม่แล้วบอกว่ากำลังโหลดอีกครั้ง จนฉากใหม่วาดภาพแรก', async () => {
    await open(<Viewer exercise={exercise} />)
    act(() => stage().drawn())
    expect(screen.queryByRole('status')).toBeNull()
    act(() => stage().loseContext())
    press('ลองใหม่')
    expect(screen.getByRole('status')).toHaveTextContent('กำลังโหลดตัวละคร')
    act(() => stage().drawn())
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('สร้างฉากไม่ได้แล้วเห็นข้อความ และลองใหม่สำเร็จ', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    stages.fail = true
    const { container } = await open(<Viewer exercise={exercise} />)
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(container.querySelector('canvas')).toBeNull()
    stages.fail = false
    press('ลองใหม่')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(stage().setExercise).toHaveBeenCalledWith(exercise)
  })

  it('context หลุดระหว่างเล่นแล้วลองใหม่บน canvas ใหม่ โดยเล่นต่อจากเวลาและมุมเดิม', async () => {
    const { container } = await open(<Viewer exercise={exercise} />)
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

describe('โหลดโมเดล', () => {
  const loading = () => screen.queryByRole('status')

  it('ระหว่างโหลดบอกสถานะและเวลายังไม่เดิน จนตัวละครขึ้นจริงแล้วเริ่มเล่นจากต้น', async () => {
    let finish: (body: unknown) => void = () => {}
    model.load.mockReturnValue(new Promise((resolve) => { finish = resolve }))
    const { container } = await open(<Viewer exercise={exercise} />)
    expect(loading()).toHaveTextContent('กำลังโหลดตัวละคร')
    expect(container.querySelector('canvas')).toBeNull()
    wait(3)
    expect(time()).toBe(0)
    await act(async () => finish(BODY))
    // โมเดลมาแล้วแต่ฉากยังไม่ได้วาด ช่องยังว่างอยู่
    expect(container.querySelector('canvas')).not.toBeNull()
    expect(loading()).toHaveTextContent('กำลังโหลดตัวละคร')
    act(() => stage().drawn())
    expect(loading()).toBeNull()
    expect(stage().body).toBe(BODY)
    expect(stage().setExercise).toHaveBeenCalledWith(exercise)
    wait(1)
    expect(Math.abs(time() - 0.1)).toBeLessThan(FRAMES)
  })

  it('โหลดไม่สำเร็จแล้วบอกให้ตรวจอินเทอร์เน็ต และลองใหม่ได้', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    model.load.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await open(<Viewer exercise={exercise} />)
    expect(screen.getByRole('alert')).toHaveTextContent('โหลดตัวละครไม่สำเร็จ')
    expect(screen.getByRole('alert')).not.toHaveTextContent('อุปกรณ์นี้แสดงภาพ 3D ไม่ได้')
    press('ลองใหม่')
    await act(async () => {})
    expect(screen.queryByRole('alert')).toBeNull()
    expect(stage().body).toBe(BODY)
  })

  it('ออกจากหน้าก่อนโหลดเสร็จแล้วไม่สร้างฉาก', async () => {
    let finish: (body: unknown) => void = () => {}
    model.load.mockReturnValue(new Promise((resolve) => { finish = resolve }))
    const { unmount } = await open(<Viewer exercise={exercise} />)
    unmount()
    await act(async () => finish(BODY))
    expect(stages.made).toEqual([])
  })
})

describe('วงจรชีวิต', () => {
  it('StrictMode เหลือ canvas และฉากที่ใช้งานอยู่อย่างละหนึ่ง', async () => {
    const { container, unmount } = await open(<StrictMode><Viewer exercise={exercise} /></StrictMode>)
    expect(container.querySelectorAll('canvas')).toHaveLength(1)
    expect(stages.made.filter((s) => s.dispose.mock.calls.length === 0)).toEqual([stage()])
    expect(container.querySelector('canvas')).toBe(stage().canvas)
    unmount()
    expect(stages.made.every((s) => s.dispose.mock.calls.length > 0)).toBe(true)
  })

  it('เปลี่ยนท่าโดยใช้ฉากเดิม เริ่มรอบใหม่และใช้มุมของท่านั้น', async () => {
    const { rerender } = await open(<Viewer exercise={exercise} />)
    wait(3)
    const other: Exercise = { ...exercise, id: 'other', nameTh: 'ท่าอื่น', view: 'side' }
    rerender(<Viewer exercise={other} />)
    expect(stages.made).toHaveLength(1)
    expect(stage().setExercise).toHaveBeenLastCalledWith(other)
    expect(stage().setView).toHaveBeenLastCalledWith('side')
    expect(time()).toBeLessThan(FRAMES)
    expect(screen.getByRole('img', { name: /ท่าอื่น/ })).toBeInTheDocument()
  })
})
