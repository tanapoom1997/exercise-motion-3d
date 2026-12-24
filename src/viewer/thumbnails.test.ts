import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getExercise } from '../exercises'
import type { Exercise } from '../exercises/types'

const stages = vi.hoisted(() => ({
  made: [] as { lose: () => void; dispose: ReturnType<typeof vi.fn> }[],
  fail: false,
  snapshot: vi.fn<(e: Exercise) => string>(),
}))
vi.mock('./Stage', () => ({
  Stage: class {
    snapshot = stages.snapshot
    dispose = vi.fn()
    constructor(_canvas: HTMLCanvasElement, _body: unknown, public lose: () => void) {
      if (stages.fail) throw new Error('Error creating WebGL context.')
      stages.made.push(this)
    }
  },
}))
const model = vi.hoisted(() => ({ load: vi.fn<() => Promise<unknown>>() }))
vi.mock('../figure/anatomy', () => ({ loadBody: model.load }))

const [squat, lunge, jab] = ['squat', 'lunge', 'jab'].map((id) => getExercise(id)!)
let renderThumbnail: typeof import('./thumbnails').renderThumbnail

/** รอผลโดยเดินเวลาให้งานที่เว้นจังหวะไว้ทำต่อ */
const settle = async <T>(work: Promise<T>) => {
  const result = Promise.allSettled([work])
  await vi.advanceTimersByTimeAsync(100)
  const [outcome] = await result
  if (outcome.status === 'rejected') throw outcome.reason
  return outcome.value
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.resetModules()
  stages.made = []
  stages.fail = false
  stages.snapshot.mockReset().mockImplementation((e) => `data:${e.id}`)
  model.load.mockReset().mockResolvedValue({})
  ;({ renderThumbnail } = await import('./thumbnails'))
})
afterEach(() => vi.useRealTimers())

it('เรียกท่าเดิมซ้ำแล้วใช้ภาพเดิม ไม่วาดใหม่', async () => {
  const [first, second] = [renderThumbnail(squat), renderThumbnail(squat)]
  expect(await settle(first)).toBe('data:squat')
  expect(await settle(second)).toBe('data:squat')
  await vi.runAllTimersAsync()
  expect(await settle(renderThumbnail(squat))).toBe('data:squat')
  expect(stages.snapshot).toHaveBeenCalledOnce()
  expect(stages.made).toHaveLength(1)
})

it('ทุกท่าใช้ renderer ตัวเดียว ทั้งที่ขอพร้อมกันและขอทีละภาพ', async () => {
  await settle(Promise.all([renderThumbnail(squat), renderThumbnail(lunge)]))
  await settle(renderThumbnail(jab))
  expect(stages.snapshot.mock.calls.map(([e]) => e.id)).toEqual(['squat', 'lunge', 'jab'])
  expect(stages.made).toHaveLength(1)
})

it('หน้าเว็บได้ทำงานแทรกระหว่างภาพ', async () => {
  const order: string[] = []
  stages.snapshot.mockImplementation((e) => {
    order.push(e.id)
    setTimeout(() => order.push('หน้าเว็บ'))
    return 'data:'
  })
  await settle(Promise.all([renderThumbnail(squat), renderThumbnail(lunge)]))
  expect(order).toEqual(['squat', 'หน้าเว็บ', 'lunge', 'หน้าเว็บ'])
})

it('ไม่มีงานต่อแล้วคืน WebGL context และสร้างใหม่เมื่อต้องใช้อีก', async () => {
  await settle(renderThumbnail(squat))
  expect(stages.made[0].dispose).not.toHaveBeenCalled()
  await vi.runAllTimersAsync()
  expect(stages.made[0].dispose).toHaveBeenCalledOnce()
  await settle(renderThumbnail(lunge))
  expect(stages.made).toHaveLength(2)
})

it('ไม่มี WebGL แล้ว reject แต่ลองใหม่ได้ภายหลัง', async () => {
  stages.fail = true
  await expect(settle(renderThumbnail(squat))).rejects.toThrow('WebGL')
  stages.fail = false
  expect(await settle(renderThumbnail(squat))).toBe('data:squat')
})

it('ภาพหนึ่งวาดไม่ได้ไม่ทำให้ภาพถัดไปในคิวพังตาม', async () => {
  model.load.mockRejectedValueOnce(new Error('โหลดไม่สำเร็จ'))
  const [first, second] = [renderThumbnail(squat), renderThumbnail(lunge)]
  await expect(settle(first)).rejects.toThrow('โหลดไม่สำเร็จ')
  expect(await settle(second)).toBe('data:lunge')
})

it('context หลุดระหว่างทาง ภาพถัดไปใช้ renderer ใหม่', async () => {
  await settle(renderThumbnail(squat))
  stages.made[0].lose()
  expect(stages.made[0].dispose).toHaveBeenCalled()
  await settle(renderThumbnail(lunge))
  expect(stages.made).toHaveLength(2)
})
