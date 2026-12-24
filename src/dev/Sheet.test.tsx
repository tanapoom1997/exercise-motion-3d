import { render, screen, waitFor, within } from '@testing-library/react'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { exercises } from '../exercises'
import { createRouter } from '../router'
import { Sheet, TIMES } from './Sheet'

// jsdom ไม่มี WebGL และวาดลง canvas ไม่ได้
const stage = vi.hoisted(() => ({
  resize: vi.fn(), setExercise: vi.fn(), setView: vi.fn(), setTime: vi.fn(), dispose: vi.fn(),
}))
vi.mock('../viewer/Stage', () => ({
  Stage: class {
    resize = stage.resize
    setExercise = stage.setExercise
    setView = stage.setView
    setTime = stage.setTime
    dispose = stage.dispose
  },
}))
vi.mock('../figure/anatomy', () => ({ loadBody: async () => ({}) }))

const drawImage = vi.fn()
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D & GPUCanvasContext)
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => setTimeout(run, 0))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

it('เรียง 6 ช่วงเวลาของทุกท่าจากมุมหน้า ข้าง และหลัง', async () => {
  const { unmount } = render(<Sheet />)
  expect(TIMES).toHaveLength(6)
  for (const { nameTh, nameEn } of exercises) {
    const section = screen.getByRole('region', { name: `${nameTh} ${nameEn}` })
    for (const view of ['หน้า', 'ข้าง', 'หลัง']) {
      expect(within(section).getAllByRole('img', { name: new RegExp(`^${view} `) })).toHaveLength(6)
    }
  }
  await waitFor(() => expect(drawImage).toHaveBeenCalledTimes(exercises.length * 3 * 6))
  expect(stage.setExercise.mock.calls.map(([e]) => e.id)).toEqual(exercises.map((e) => e.id))
  expect(stage.setTime.mock.calls.slice(0, 6).map(([t]) => t)).toEqual(TIMES)
  unmount()
  expect(stage.dispose).toHaveBeenCalledOnce()
})

it('เปิดจาก #/dev/sheet/<id> เห็นเฉพาะท่านั้น', async () => {
  window.history.replaceState(null, '', '#/dev/sheet/lunge')
  const router = createRouter()
  render(<RouterProvider router={router} />)
  expect(await screen.findByRole('region', { name: 'ลันจ์ Lunge' })).toBeInTheDocument()
  expect(screen.getAllByRole('region')).toHaveLength(1)
  router.dispose()
})
