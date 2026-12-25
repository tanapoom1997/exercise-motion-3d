import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider } from 'react-router/dom'
import type { PersistStorage, StorageValue } from 'zustand/middleware'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as app from '../router'
import { useLibrary } from '../store/library'
import type { LibraryState, SetItem, WorkoutSet } from '../store/library'

// jsdom ไม่มี WebGL
vi.mock('../viewer/Stage', () => ({
  Stage: class { setExercise() {} setTime() {} setView() {} resize() {} dispose() {} },
}))
vi.mock('../figure/anatomy', () => ({ loadBody: async () => ({}) }))
vi.mock('../viewer/thumbnails', () => ({ renderThumbnail: async () => 'data:image/webp,x' }))

const KEY = 'exercise-library:v1'
const PROFILE = { background: 'none', level: 'beginner', stance: 'orthodox' } as const
const item = (key: string, exerciseId: string, rest: Partial<SetItem> = {}): SetItem =>
  ({ key, exerciseId, sets: 3, amount: 12, note: '', ...rest })
const legs = (...items: SetItem[]): WorkoutSet => ({ id: 'legs', name: 'วันขา', updatedAt: '2026-12-25T10:00:00.000Z', items })
const ARMS: WorkoutSet = { id: 'arms', name: 'วันแขน', updatedAt: '2026-12-20T10:00:00.000Z', items: [item('z', 'biceps-curl')] }
const THREE = legs(item('a', 'squat'), item('b', 'lunge', { note: 'ช้า' }), item('c', 'plank', { amount: 30 }))

let router: ReturnType<typeof app.createRouter> | undefined
const open = (path = '/', createRouter = app.createRouter) => {
  window.history.replaceState(null, '', `#${path}`)
  router = createRouter()
  return render(<RouterProvider router={router} />)
}
/** โหลดหน้าใหม่: โค้ดทั้งหมดเริ่มจากศูนย์ เหลือแค่สิ่งที่อยู่ในเบราว์เซอร์ */
const reload = async (path: string) => {
  router?.dispose()
  document.body.replaceChildren()
  vi.resetModules()
  const fresh = await import('../router')
  return open(path, fresh.createRouter)
}
const stateOf = (...workoutSets: WorkoutSet[]): LibraryState => ({ profile: PROFILE, favorites: ['jab'], workoutSets })
const save = (state: LibraryState) => localStorage.setItem(KEY, JSON.stringify({ state, version: 1 }))
const saved = (): LibraryState => JSON.parse(localStorage.getItem(KEY)!).state
const savedLegs = () => saved().workoutSets.find((s) => s.id === 'legs')!
/** เปิดเว็บโดยมีชุดฝึกเหล่านี้อยู่แล้ว */
const openWith = async (path: string, ...sets: WorkoutSet[]) => {
  save(stateOf(...sets))
  await useLibrary.persist.rehydrate()
  return open(path)
}
/** แท็บอื่นบันทึกชุดฝึกเป็นแบบนี้ */
const changedElsewhere = (...sets: WorkoutSet[]) => act(() => {
  save(stateOf(...sets))
  window.dispatchEvent(new StorageEvent('storage', { key: KEY }))
})
const address = () => decodeURIComponent(window.location.hash)
const user = userEvent.setup()

const page = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const link = (name: string | RegExp) => screen.getByRole('link', { name })
const box = (name: string) => screen.getByRole('textbox', { name })
const number = (name: string) => screen.getByRole('spinbutton', { name })
const alert = () => screen.queryByRole('alert')
/** แถวในหน้าชุดเดียว รวมแถวที่เพิ่งเอาออก */
const rows = () => within(screen.getByRole('list', { name: 'ท่าในชุด' })).getAllByRole('listitem')
const names = () => rows().map((row) => within(row).getByRole('heading', { level: 2 }).textContent)
/** กดย้อนกลับของเบราว์เซอร์และรอจนย้อนจริง ไม่รอแล้วการย้อนจะไปเกิดในเทสต์ถัดไป */
const goBack = () => act(() => new Promise<void>((done) => {
  window.addEventListener('popstate', () => done(), { once: true })
  window.history.back()
}))
const retype = async (field: HTMLElement, text: string) => {
  await user.clear(field)
  if (text) await user.type(field, text)
}

beforeEach(async () => {
  localStorage.clear()
  await useLibrary.persist.rehydrate()
})
afterEach(() => {
  router?.dispose()
  vi.restoreAllMocks()
})

describe('หน้ารายการชุดฝึก', () => {
  it('เข้าได้จากหน้าคลัง และกลับไปหน้าคลังที่กรองไว้เดิม', async () => {
    open('/?category=cardio')
    await user.click(link('ชุดฝึก'))
    await page('ชุดฝึก')
    expect(address()).toBe('#/sets')
    expect(document.title).toBe('ชุดฝึก | คลังท่าออกกำลังกาย 3D')
    await user.click(link('กลับไปคลังท่า'))
    await waitFor(() => expect(address()).toBe('#/?category=cardio'))
  })

  it('ยังไม่มีชุดฝึก บอกวิธีเริ่ม แล้วสร้างชุดแรกและไปหน้าชุดนั้นได้ทันที', async () => {
    open('/sets')
    expect(screen.getByRole('main')).toHaveTextContent('ยังไม่มีชุดฝึก')
    await user.type(box('ชื่อชุดใหม่'), 'วันขา{Enter}')
    await page('วันขา')
    expect(saved().workoutSets).toMatchObject([{ name: 'วันขา', items: [] }])
    expect(address()).toBe(`#/sets/${saved().workoutSets[0].id}`)
    await user.click(link('ชุดฝึกทั้งหมด'))
    await page('ชุดฝึก')
    expect(screen.getByRole('main')).not.toHaveTextContent('ยังไม่มีชุดฝึก')
  })

  it('ไม่ตั้งชื่อก็สร้างได้ในชื่อ "ชุดฝึกใหม่"', async () => {
    open('/sets')
    await user.click(button('สร้างชุดฝึก'))
    expect(await page('ชุดฝึกใหม่')).toBeInTheDocument()
  })

  it('แต่ละชุดบอกชื่อ จำนวนท่า และชื่อท่าตามลำดับ กดแล้วไปหน้าชุดนั้น', async () => {
    await openWith('/sets', legs(item('a', 'squat'), item('b', 'plank'), item('c', 'squat'), item('d', 'unknown')), ARMS, { ...ARMS, id: 'x', name: 'ว่าง', items: [] })
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['วันขา', 'วันแขน', 'ว่าง'])
    expect(link(/^วันขา/)).toHaveTextContent('4 ท่า')
    expect(link(/^วันขา/)).toHaveTextContent('สควอต, แพลงก์, สควอต')
    expect(link(/^ว่าง/)).toHaveTextContent('ยังไม่มีท่า')
    await user.click(link(/^วันขา/))
    await page('วันขา')
    expect(address()).toBe('#/sets/legs')
  })
})

describe('หน้าชุดเดียว', () => {
  it('ชุดที่ยังไม่มีท่าบอกวิธีเพิ่มและพาไปคลัง', async () => {
    await openWith('/sets/legs', legs())
    expect(screen.getByRole('main')).toHaveTextContent('ชุดนี้ยังไม่มีท่า')
    await user.click(link('เลือกท่าจากคลัง'))
    await screen.findByRole('navigation', { name: 'หมวด' })
  })

  it.each([
    ['squat', 'เซ็ต', 'ครั้ง'], ['lunge', 'เซ็ต', 'ครั้งต่อข้าง'], ['plank', 'เซ็ต', 'วินาที'], ['shadow-1-2', 'ยก', 'วินาที'],
  ])('%s ใช้หน่วย %s × %s', async (id, round, count) => {
    await openWith('/sets/legs', legs(item('a', id, { sets: 4, amount: 25 })))
    const [name] = names()
    expect(number(`${round} ${name}`)).toHaveValue('4')
    expect(number(`${count} ${name}`)).toHaveValue('25')
  })

  it('แก้ชื่อ เซ็ต จำนวน โน้ต ลำดับ และเอาออก แล้วโหลดเว็บใหม่ได้ผลเดิม โดยอย่างอื่นไม่เปลี่ยน', async () => {
    await openWith('/sets/legs', THREE, ARMS)
    await retype(box('ชื่อชุด'), 'ขาหนัก')
    await retype(number('เซ็ต สควอต'), '5')
    await retype(number('ครั้ง สควอต'), '15')
    await user.type(box('โน้ต สควอต'), 'ลงช้า{Enter}ขึ้นเร็ว')
    await user.click(button('เลื่อนแพลงก์ขึ้น'))
    await user.click(button('เอาลันจ์ออก'))
    const { container } = await reload('/sets/legs')
    expect(names()).toEqual(['สควอต', 'แพลงก์'])
    expect(box('ชื่อชุด')).toHaveValue('ขาหนัก')
    expect(number('เซ็ต สควอต')).toHaveValue('5')
    expect(box('โน้ต สควอต')).toHaveValue('ลงช้า\nขึ้นเร็ว')
    expect(container).toHaveTextContent('ขาหนัก')
    expect(saved()).toEqual(stateOf({
      ...THREE, name: 'ขาหนัก', updatedAt: expect.any(String),
      items: [item('a', 'squat', { sets: 5, amount: 15, note: 'ลงช้า\nขึ้นเร็ว' }), THREE.items[2]],
    }, ARMS))
  })

  it('ปุ่มบวกลบทีละหนึ่ง ท่าที่จับเวลาทีละ 5 วินาที และหยุดที่ขอบช่วง', async () => {
    await openWith('/sets/legs', legs(item('a', 'squat', { sets: 19 }), item('b', 'plank', { sets: 2, amount: 32 })))
    await user.click(button('เพิ่มเซ็ต สควอต'))
    await user.click(button('เพิ่มเซ็ต สควอต'))
    expect(number('เซ็ต สควอต')).toHaveValue('20')
    await user.click(button('ลดครั้ง สควอต'))
    expect(number('ครั้ง สควอต')).toHaveValue('11')
    await user.click(button('ลดเซ็ต แพลงก์'))
    await user.click(button('ลดเซ็ต แพลงก์'))
    expect(number('เซ็ต แพลงก์')).toHaveValue('1')
    await user.click(button('เพิ่มวินาที แพลงก์'))
    expect(number('วินาที แพลงก์')).toHaveValue('35')
    await user.click(button('ลดวินาที แพลงก์'))
    expect(number('วินาที แพลงก์')).toHaveValue('30')
    expect(savedLegs().items).toMatchObject([{ sets: 20, amount: 11 }, { sets: 1, amount: 30 }])
  })

  it('ปุ่มที่สุดช่วงแล้วยังรับโฟกัสได้ แต่บอกว่ากดไม่ได้', async () => {
    await openWith('/sets/legs', legs(item('a', 'squat', { sets: 2 })))
    act(() => button('ลดเซ็ต สควอต').focus())
    await user.keyboard('{Enter}')
    expect(button('ลดเซ็ต สควอต')).toHaveFocus()
    expect(button('ลดเซ็ต สควอต')).toHaveAttribute('aria-disabled', 'true')
  })

  it.each([
    ['ว่าง', '', '12'], ['ไม่ใช่ตัวเลข', 'abc', '12'], ['ติดลบ', '-5', '1'], ['ศูนย์', '0', '1'],
    ['มากเกิน', '5000', '999'], ['ทศนิยม', '9.6', '10'], ['เลขไทย', '๒๕', '25'], ['มีช่องว่าง', ' 7 ', '7'],
  ])('จำนวนที่พิมพ์เป็น%s ค่าไม่เด้งระหว่างพิมพ์ ออกจากช่องแล้วจึงได้ค่าที่ใช้ได้', async (_, typed, result) => {
    await openWith('/sets/legs', THREE)
    const field = number('ครั้ง สควอต')
    await retype(field, typed)
    expect(field).toHaveValue(typed)
    await user.tab()
    expect(field).toHaveValue(result)
    expect(savedLegs().items[0].amount).toBe(Number(result))
  })

  it('แตะช่องจำนวนแล้วพิมพ์ทับได้เลย ไม่ต้องลบของเดิมก่อน', async () => {
    await openWith('/sets/legs', THREE)
    await user.click(button('เพิ่มครั้ง สควอต'))
    await user.tab({ shift: true })
    await user.keyboard('15')
    expect(number('ครั้ง สควอต')).toHaveValue('15')
    act(() => number('เซ็ต สควอต').focus())
    await user.keyboard('4')
    expect(number('เซ็ต สควอต')).toHaveValue('4')
  })

  it('ลบทีละตัวจนว่างแล้วออกจากช่อง ได้ค่าก่อนเริ่มแก้ ไม่ใช่ค่าที่ค้างระหว่างลบ', async () => {
    await openWith('/sets/legs', THREE)
    await user.click(number('ครั้ง สควอต'))
    await user.keyboard('{End}{Backspace}')
    expect(number('ครั้ง สควอต')).toHaveValue('1')
    await user.keyboard('{Backspace}')
    expect(number('ครั้ง สควอต')).toHaveValue('')
    await user.tab()
    expect(number('ครั้ง สควอต')).toHaveValue('12')
    expect(savedLegs().items[0].amount).toBe(12)
  })

  it('ในช่องจำนวนกดลูกศรขึ้นลงได้ และ Enter ปรับเข้าช่วงโดยโฟกัสอยู่ที่เดิม', async () => {
    await openWith('/sets/legs', THREE)
    const field = number('เซ็ต สควอต')
    await user.click(field)
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowDown}')
    expect(field).toHaveValue('4')
    expect(field).toHaveAttribute('aria-valuenow', '4')
    await retype(field, '99')
    await user.keyboard('{Enter}')
    expect(field).toHaveValue('20')
    expect(field).toHaveFocus()
  })

  it('ลบชื่อจนว่างระหว่างแก้ได้ ออกจากช่องแล้วจึงเป็น "ชุดฝึกใหม่"', async () => {
    await openWith('/sets/legs', THREE)
    await user.clear(box('ชื่อชุด'))
    expect(box('ชื่อชุด')).toHaveValue('')
    await user.tab()
    expect(box('ชื่อชุด')).toHaveValue('ชุดฝึกใหม่')
    expect(savedLegs().name).toBe('ชุดฝึกใหม่')
  })

  it('ท่าเดียวกันซ้ำในชุดแก้แยกกัน', async () => {
    await openWith('/sets/legs', legs(item('a', 'squat'), item('b', 'squat')))
    await user.type(within(rows()[1]).getByRole('textbox'), 'รอบสอง')
    expect(savedLegs().items.map((i) => i.note)).toEqual(['', 'รอบสอง'])
  })

  it('ท่าที่ไม่มีในคลังแล้วยังเห็น แก้ และเลื่อนได้ และข้อมูลไม่หาย', async () => {
    await openWith('/sets/legs', legs(item('a', 'squat'), item('b', 'unknown', { note: 'ของเดิม' })))
    expect(names()).toEqual(['สควอต', 'ท่าที่ไม่มีในคลังแล้ว'])
    const row = within(rows()[1])
    expect(row.queryByRole('link')).not.toBeInTheDocument()
    expect(row.getByRole('textbox')).toHaveValue('ของเดิม')
    await user.click(row.getByRole('button', { name: /ขึ้น$/ }))
    expect(savedLegs().items).toEqual([item('b', 'unknown', { note: 'ของเดิม' }), item('a', 'squat')])
  })

  it.each([
    ['ทางกลับบนหน้า', () => user.click(link('กลับไปชุดฝึก'))],
    ['ปุ่มย้อนกลับของเบราว์เซอร์', async () => window.history.back()],
  ])('กดไปดูหน้าท่าแล้วกลับมาที่ชุดเดิม: %s', async (_, back) => {
    await openWith('/sets/legs', THREE, ARMS)
    const position = () => window.history.state.idx
    const before = position()
    await user.click(link('ลันจ์'))
    await page(/ลันจ์/)
    expect(address()).toBe('#/e/lunge')
    await back()
    await page('วันขา')
    expect(address()).toBe('#/sets/legs')
    // ย้อนกลับมาที่เดิมจริง ไม่ใช่เปิดซ้ำ ตำแหน่งที่เลื่อนไว้จึงกลับมาด้วย
    expect(position()).toBe(before)
  })
})

describe('เลื่อนลำดับ', () => {
  it('โฟกัสตามท่าที่เลื่อน กดซ้ำได้จนสุด และบอกตำแหน่งใหม่', async () => {
    await openWith('/sets/legs', THREE)
    act(() => button('เลื่อนแพลงก์ขึ้น').focus())
    await user.keyboard('{Enter}')
    expect(names()).toEqual(['สควอต', 'แพลงก์', 'ลันจ์'])
    expect(button('เลื่อนแพลงก์ขึ้น')).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent('แพลงก์อยู่ลำดับที่ 2 จาก 3')
    await user.keyboard('{Enter}{Enter}')
    expect(names()).toEqual(['แพลงก์', 'สควอต', 'ลันจ์'])
    expect(button('เลื่อนแพลงก์ขึ้น')).toHaveFocus()
    expect(button('เลื่อนแพลงก์ขึ้น')).toHaveAttribute('aria-disabled', 'true')
    expect(button('เลื่อนลันจ์ลง')).toHaveAttribute('aria-disabled', 'true')
    expect(savedLegs().items.map((i) => i.key)).toEqual(['c', 'a', 'b'])
  })
})

it('ชื่อท่าที่ลงท้ายด้วยตัวเลขไม่ติดกับคำที่ตามมา', async () => {
  await openWith('/sets/legs', legs(item('a', 'squat'), item('b', 'shadow-1-2')))
  await user.click(button('เลื่อนคอมโบ 1-2 ขึ้น'))
  expect(screen.getByRole('status')).toHaveTextContent('คอมโบ 1-2 อยู่ลำดับที่ 1 จาก 2')
  expect(button('เลื่อนคอมโบ 1-2 ลง')).toBeInTheDocument()
  await user.click(button('เอาคอมโบ 1-2 ออก'))
  expect(button('เอาคอมโบ 1-2 กลับมา')).toBeInTheDocument()
})

describe('เอาท่าออก', () => {
  it('ท่าค้างที่เดิมให้เอากลับมาได้พร้อมจำนวนกับโน้ต โดยโฟกัสไม่หลุด', async () => {
    await openWith('/sets/legs', THREE)
    act(() => button('เอาลันจ์ออก').focus())
    await user.keyboard('{Enter}')
    expect(savedLegs().items.map((i) => i.key)).toEqual(['a', 'c'])
    expect(names()).toEqual(['สควอต', 'ลันจ์', 'แพลงก์'])
    expect(rows()[1]).toHaveTextContent('เอาออกแล้ว')
    expect(button('เอาลันจ์กลับมา')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(button('เอาลันจ์ออก')).toHaveFocus()
    expect(savedLegs().items).toEqual(THREE.items)
    expect(rows()[1]).not.toHaveTextContent('เอาออกแล้ว')
  })

  it('เอาออกหมดแล้วเอากลับมาคนละลำดับ ยังได้ลำดับเดิม', async () => {
    await openWith('/sets/legs', THREE)
    for (const name of ['ลันจ์', 'สควอต', 'แพลงก์']) await user.click(button(`เอา${name}ออก`))
    expect(savedLegs().items).toEqual([])
    for (const name of ['แพลงก์', 'ลันจ์', 'สควอต']) await user.click(button(`เอา${name}กลับมา`))
    expect(savedLegs().items).toEqual(THREE.items)
  })

  it('เลื่อนท่าอื่นระหว่างที่มีท่าถูกเอาออก ท่าที่เอาออกยังให้คืนได้', async () => {
    await openWith('/sets/legs', THREE)
    await user.click(button('เอาลันจ์ออก'))
    await user.click(button('เลื่อนแพลงก์ขึ้น'))
    expect(savedLegs().items.map((i) => i.key)).toEqual(['c', 'a'])
    await user.click(button('เอาลันจ์กลับมา'))
    expect(savedLegs().items).toHaveLength(3)
  })

  it('เปิดหน้าใหม่แล้วท่าที่เอาออกหายไป', async () => {
    await openWith('/sets/legs', THREE)
    await user.click(button('เอาลันจ์ออก'))
    await reload('/sets/legs')
    expect(names()).toEqual(['สควอต', 'แพลงก์'])
  })
})

describe('ลบชุดฝึก', () => {
  it('ยกเลิกแล้วชุดยังอยู่ และโฟกัสกลับมาที่ปุ่มเดิม', async () => {
    await openWith('/sets/legs', THREE, ARMS)
    await user.click(button('ลบชุดฝึก'))
    const dialog = screen.getByRole('alertdialog', { name: /วันขา/ })
    await user.click(within(dialog).getByRole('button', { name: 'ยกเลิก' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(button('ลบชุดฝึก')).toHaveFocus()
    await user.keyboard('{Enter}{Escape}')
    expect(saved().workoutSets).toEqual([THREE, ARMS])
  })

  it('ยืนยันแล้วลบเฉพาะชุดนั้น กลับไปหน้ารายการโดยไม่ผ่านหน้าไม่พบ และกดย้อนกลับไม่เจอชุดที่ลบ', async () => {
    await openWith('/sets', THREE, ARMS)
    await user.click(link(/^วันขา/))
    await page('วันขา')
    await user.click(button('ลบชุดฝึก'))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'ลบชุดฝึก' }))
    expect(screen.queryByRole('heading', { name: /^ไม่พบ/ })).not.toBeInTheDocument()
    await page('ชุดฝึก')
    expect(address()).toBe('#/sets')
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['วันแขน'])
    expect(saved()).toEqual(stateOf(ARMS))
    await goBack()
    await page('ชุดฝึก')
    await reload('/sets')
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1)
  })
})

describe('ข้อความที่พิมพ์ค้าง', () => {
  it('พิมพ์แล้วปิดแท็บทันทีโดยไม่ออกจากช่อง ชื่อ โน้ต และจำนวนไม่หาย', async () => {
    await openWith('/sets/legs', THREE)
    await user.type(box('โน้ต สควอต'), 'ค้าง')
    expect(savedLegs().items[0].note).toBe('ค้าง')
    await retype(number('เซ็ต สควอต'), '7')
    await user.type(box('ชื่อชุด'), 'หนัก')
    await reload('/sets/legs')
    expect(box('ชื่อชุด')).toHaveValue('วันขาหนัก')
    expect(box('โน้ต สควอต')).toHaveValue('ค้าง')
    expect(number('เซ็ต สควอต')).toHaveValue('7')
  })

  it('แท็บอื่นแก้ช่องอื่น หน้านี้เปลี่ยนตามโดยข้อความที่กำลังพิมพ์ยังอยู่และไม่มีคำเตือน', async () => {
    await openWith('/sets/legs', THREE)
    await user.type(box('โน้ต สควอต'), 'ของฉัน')
    changedElsewhere({ ...savedLegs(), name: 'ชื่อใหม่' })
    expect(box('ชื่อชุด')).toHaveValue('ชื่อใหม่')
    expect(box('โน้ต สควอต')).toHaveValue('ของฉัน')
    expect(box('โน้ต สควอต')).toHaveFocus()
    expect(alert()).not.toBeInTheDocument()
  })

  const noteElsewhere = (note: string) => {
    const [first, ...rest] = savedLegs().items
    changedElsewhere({ ...savedLegs(), items: [{ ...first, note }, ...rest] })
  }

  it('แท็บอื่นแก้โน้ตเดียวกัน: ข้อความที่พิมพ์ยังอยู่ บอกให้รู้ และเลือกใช้ของแท็บอื่นได้', async () => {
    await openWith('/sets/legs', THREE)
    await user.type(box('โน้ต สควอต'), 'ของฉัน')
    noteElsewhere('ของแท็บอื่น')
    expect(box('โน้ต สควอต')).toHaveValue('ของฉัน')
    expect(alert()).toHaveTextContent('แท็บอื่นแก้โน้ตนี้เป็น “ของแท็บอื่น”')
    // พิมพ์ต่อแล้วคำเตือนยังอยู่ จึงไม่ทับของแท็บอื่นเงียบ ๆ
    await user.type(box('โน้ต สควอต'), '!')
    expect(savedLegs().items[0].note).toBe('ของฉัน!')
    await user.click(button('ใช้ของแท็บอื่น'))
    expect(box('โน้ต สควอต')).toHaveValue('ของแท็บอื่น')
    expect(box('โน้ต สควอต')).toHaveFocus()
    expect(savedLegs().items[0].note).toBe('ของแท็บอื่น')
    expect(alert()).not.toBeInTheDocument()
  })

  it('แท็บอื่นแก้โน้ตเดียวกันแล้วเลือกเก็บของตัวเอง', async () => {
    await openWith('/sets/legs', THREE)
    await user.type(box('โน้ต สควอต'), 'ของฉัน')
    noteElsewhere('')
    expect(alert()).toHaveTextContent('แท็บอื่นลบโน้ตนี้')
    await user.click(button('ใช้ที่พิมพ์ไว้'))
    expect(savedLegs().items[0].note).toBe('ของฉัน')
    expect(box('โน้ต สควอต')).toHaveValue('ของฉัน')
    expect(alert()).not.toBeInTheDocument()
  })

  it('ชื่อและจำนวนที่กำลังพิมพ์ก็ไม่ถูกแท็บอื่นเขียนทับเงียบ ๆ', async () => {
    await openWith('/sets/legs', THREE)
    await user.type(box('ชื่อชุด'), 'หนัก')
    changedElsewhere({ ...savedLegs(), name: 'ชื่ออื่น' })
    expect(box('ชื่อชุด')).toHaveValue('วันขาหนัก')
    expect(alert()).toHaveTextContent('แท็บอื่นแก้ชื่อชุดเป็น “ชื่ออื่น”')
    await user.click(button('ใช้ของแท็บอื่น'))
    await retype(number('เซ็ต สควอต'), '5')
    changedElsewhere({ ...savedLegs(), items: [item('a', 'squat', { sets: 9 })] })
    expect(number('เซ็ต สควอต')).toHaveValue('5')
    expect(alert()).toHaveTextContent('แท็บอื่นแก้เซ็ตเป็น “9”')
  })

  it('แท็บอื่นแก้จำนวนที่กำลังพิมพ์ แล้วกดบวก นับต่อจากตัวเลขที่เห็นในช่อง', async () => {
    await openWith('/sets/legs', THREE)
    await retype(number('ครั้ง สควอต'), '71')
    changedElsewhere({ ...savedLegs(), items: [item('a', 'squat', { amount: 55 })] })
    expect(number('ครั้ง สควอต')).toHaveValue('71')
    await user.click(button('เพิ่มครั้ง สควอต'))
    expect(number('ครั้ง สควอต')).toHaveValue('72')
    expect(savedLegs().items[0].amount).toBe(72)
  })

  it('แค่สลับหน้าต่างไม่นับว่าพิมพ์เสร็จ', async () => {
    await openWith('/sets/legs', THREE)
    await user.type(box('โน้ต สควอต'), 'ของฉัน')
    // เบราว์เซอร์ส่ง blur ให้ช่องเมื่อสลับหน้าต่าง ทั้งที่ช่องยังเป็น activeElement
    fireEvent.blur(box('โน้ต สควอต'))
    noteElsewhere('ของแท็บอื่น')
    expect(box('โน้ต สควอต')).toHaveValue('ของฉัน')
    expect(alert()).toBeInTheDocument()
  })

  it('พิมพ์เสร็จแล้วแท็บอื่นแก้ ก็เปลี่ยนตามปกติ', async () => {
    await openWith('/sets/legs', THREE)
    await user.type(box('โน้ต สควอต'), 'ของฉัน')
    await user.tab()
    noteElsewhere('ของแท็บอื่น')
    expect(box('โน้ต สควอต')).toHaveValue('ของแท็บอื่น')
    expect(alert()).not.toBeInTheDocument()
  })

  it('แท็บอื่นเอาท่าที่กำลังแก้ออก: ยังเห็นและเอากลับมาพร้อมโน้ตได้', async () => {
    await openWith('/sets/legs', THREE)
    await user.type(box('โน้ต สควอต'), 'ของฉัน')
    changedElsewhere({ ...savedLegs(), items: savedLegs().items.slice(1) })
    expect(rows()[0]).toHaveTextContent('เอาออกแล้ว')
    await user.click(button('เอาสควอตกลับมา'))
    expect(savedLegs().items[0]).toEqual(item('a', 'squat', { note: 'ของฉัน' }))
  })
})

describe('เพิ่มเข้าชุดฝึกจากหน้าท่า', () => {
  const openDialog = async () => {
    await user.click(button('เพิ่มเข้าชุดฝึก'))
    return within(screen.getByRole('dialog', { name: 'เพิ่มเข้าชุดฝึก' }))
  }

  it('ยังไม่มีชุดฝึก: สร้างชุดใหม่พร้อมเพิ่มท่าในครั้งเดียว แล้วไปดูชุดนั้นได้', async () => {
    open('/e/lunge')
    const dialog = await openDialog()
    expect(screen.getByRole('dialog')).toHaveTextContent('2 เซ็ต × 5 ครั้งต่อข้าง')
    await user.type(dialog.getByRole('textbox', { name: 'ชื่อชุดใหม่' }), 'วันขา{Enter}')
    expect(screen.getByRole('dialog')).toHaveTextContent('เพิ่มลันจ์เข้า “วันขา” แล้ว')
    expect(link('ดูชุดฝึก')).toHaveFocus()
    await user.click(link('ดูชุดฝึก'))
    await page('วันขา')
    expect(names()).toEqual(['ลันจ์'])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(saved().workoutSets).toMatchObject([{ name: 'วันขา', items: [{ exerciseId: 'lunge', sets: 2, amount: 5, note: '' }] }])
  })

  it('บอกผลโดยเว้นวรรคหลังชื่อท่าที่ลงท้ายด้วยตัวเลข', async () => {
    await openWith('/e/shadow-1-2', ARMS)
    await user.click((await openDialog()).getByRole('button', { name: /วันแขน/ }))
    expect(screen.getByRole('dialog', { name: 'เพิ่มคอมโบ 1-2 เข้า “วันแขน” แล้ว' })).toBeInTheDocument()
  })

  it('เลือกชุดที่มีอยู่: ชุดที่แก้ล่าสุดอยู่บนสุด บอกว่าชุดไหนมีท่านี้แล้ว และเพิ่มซ้ำได้', async () => {
    await openWith('/e/squat', ARMS, THREE)
    const dialog = await openDialog()
    const choices = within(dialog.getByRole('list')).getAllByRole('button')
    expect(choices.map((b) => b.textContent)).toEqual([expect.stringMatching(/^วันขา.*3 ท่า.*มีท่านี้แล้ว/), expect.stringMatching(/^วันแขน.*1 ท่า$/)])
    await user.click(choices[0])
    expect(savedLegs().items).toHaveLength(4)
    expect(savedLegs().items[3]).toMatchObject({ exerciseId: 'squat', sets: 2, amount: 8 })
    expect(saved().workoutSets[0]).toEqual(ARMS)
    // หน้าจอเปลี่ยนเป็นบอกผล กดซ้ำโดยไม่ตั้งใจจึงไม่เพิ่มอีก
    expect(within(screen.getByRole('dialog')).queryByRole('list')).not.toBeInTheDocument()
  })

  it('ปิดแล้วเปิดใหม่ เริ่มที่รายการชุด ไม่ค้างที่ผลเดิม และโฟกัสกลับมาที่ปุ่ม', async () => {
    await openWith('/e/plank', THREE)
    const dialog = await openDialog()
    await user.click(dialog.getByRole('button', { name: /^วันขา/ }))
    await user.click(button('ดูท่านี้ต่อ'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(button('เพิ่มเข้าชุดฝึก')).toHaveFocus()
    expect((await openDialog()).getByRole('button', { name: /^วันขา/ })).toBeInTheDocument()
  })

  it.each([
    ['squat', '4 เซ็ต × 20 ครั้ง'], ['shadow-1-2', /\d+ ยก × \d+ วินาที/],
  ])('%s ได้จำนวนตามระดับของผู้ฝึก และเปลี่ยนระดับภายหลังไม่แก้ชุด', async (id, dose) => {
    await openWith(`/e/${id}`, legs())
    act(() => useLibrary.getState().setProfile({ background: 'trained', level: 'advanced' }))
    const dialog = await openDialog()
    expect(screen.getByRole('dialog')).toHaveTextContent(dose)
    await user.click(dialog.getByRole('button', { name: /^วันขา/ }))
    const [added] = savedLegs().items
    act(() => useLibrary.getState().setProfile({ background: 'none', level: 'beginner' }))
    expect(savedLegs().items).toEqual([added])
  })

  it('ใช้คีย์บอร์ดได้ตั้งแต่เปิด เลือก จนไปหน้าชุด และ Escape ปิดโดยไม่เพิ่ม', async () => {
    await openWith('/e/plank', legs())
    act(() => button('เพิ่มเข้าชุดฝึก').focus())
    await user.keyboard('{Enter}{Escape}')
    expect(savedLegs().items).toEqual([])
    expect(button('เพิ่มเข้าชุดฝึก')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(button(/^วันขา/)).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Enter}')
    await page('วันขา')
    expect(names()).toEqual(['แพลงก์'])
  })

  it('ชุดที่เลือกเพิ่งถูกแท็บอื่นลบ ไม่บอกว่าเพิ่มแล้วทั้งที่ไม่ได้เพิ่ม', async () => {
    await openWith('/e/plank', THREE, ARMS)
    const dialog = await openDialog()
    changedElsewhere(ARMS)
    expect(dialog.queryByRole('button', { name: /^วันขา/ })).not.toBeInTheDocument()
    expect(dialog.getByRole('button', { name: /^วันแขน/ })).toBeInTheDocument()
  })
})

describe('ชุดที่ไม่มีอยู่', () => {
  it('ขึ้นหน้าไม่พบ พร้อมทางกลับไปหน้ารายการ และเครดิตโมเดลยังอยู่', async () => {
    await openWith('/sets/unknown', THREE)
    expect(screen.getByRole('heading', { level: 1, name: 'ไม่พบชุดฝึกนี้' })).toBeInTheDocument()
    expect(document.title).toBe('ไม่พบชุดฝึกนี้ | คลังท่าออกกำลังกาย 3D')
    await user.click(link('ดูชุดฝึกทั้งหมด'))
    await page('ชุดฝึก')
  })

  it('แท็บอื่นลบชุดที่เปิดอยู่ บอกว่าไม่พบแทนที่จะพัง', async () => {
    await openWith('/sets/legs', THREE)
    changedElsewhere(ARMS)
    expect(await page('ไม่พบชุดฝึกนี้')).toBeInTheDocument()
  })

  it('วางลิงก์ของอีกชุด ช่องที่แก้ค้างและท่าที่เอาออกไม่ปนกัน', async () => {
    await openWith('/sets/legs', THREE, ARMS)
    await user.click(button('เอาลันจ์ออก'))
    await user.type(box('ชื่อชุด'), '!')
    act(() => { window.location.hash = '#/sets/arms' })
    await page('วันแขน')
    expect(box('ชื่อชุด')).toHaveValue('วันแขน')
    expect(names()).toEqual(['ไบเซปเคิร์ล'])
    expect(saved().workoutSets[1]).toEqual(ARMS)
  })
})

it.each([['หน้ารายการ', '/sets'], ['หน้าชุดเดียว', '/sets/legs'], ['ชุดที่ไม่มี', '/sets/unknown']])(
  'เครดิตโมเดลอยู่ใน%s', async (_, path) => {
    await openWith(path, THREE)
    expect(screen.getByRole('contentinfo')).toHaveTextContent(
      'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International')
  })

it('บันทึกไม่ได้ก็ยังแก้ชุดได้ พร้อมบอกด้วยคำที่ถูกกับชุดฝึก', async () => {
  await openWith('/sets/legs', THREE)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
  await user.click(button('เพิ่มเซ็ต สควอต'))
  expect(number('เซ็ต สควอต')).toHaveValue('4')
  expect(alert()).toHaveTextContent('บันทึกในเครื่องนี้ไม่ได้')
  expect(alert()).not.toHaveTextContent('ตัวเลือก')
})

describe('ข้อมูลมาช้า เช่นเมื่อใช้ Backend', () => {
  let answer: (value: StorageValue<LibraryState> | null) => void
  const setItem = vi.fn<(name: string, value: StorageValue<LibraryState>) => Promise<void>>(async () => {})
  beforeEach(() => {
    setItem.mockClear()
    vi.doMock('../store/storage', () => ({
      KEY,
      onOtherTabChange: () => {},
      libraryStorage: {
        getItem: () => new Promise((done) => { answer = done }), setItem, removeItem: async () => {},
      } satisfies PersistStorage<LibraryState>,
    }))
  })
  afterEach(() => {
    vi.doUnmock('../store/storage')
    vi.resetModules()
  })
  const arrive = (...sets: WorkoutSet[]) => act(async () => answer({ state: stateOf(...sets), version: 1 }))

  it('หน้ารายการ: บอกว่ากำลังโหลด ไม่บอกว่ายังไม่มี และยังสร้างไม่ได้', async () => {
    await reload('/sets')
    expect(screen.getByRole('status')).toHaveTextContent('กำลังโหลดชุดฝึก')
    expect(screen.getByRole('main')).not.toHaveTextContent('ยังไม่มีชุดฝึก')
    expect(screen.queryByRole('button', { name: 'สร้างชุดฝึก' })?.hasAttribute('disabled') ?? true).toBe(true)
    await arrive(THREE)
    expect(link(/^วันขา/)).toBeInTheDocument()
    expect(setItem).not.toHaveBeenCalled()
  })

  it.each([['มีจริง', '/sets/legs', 'วันขา'], ['ไม่มีจริง', '/sets/unknown', 'ไม่พบชุดฝึกนี้']])(
    'หน้าชุดที่%s: ไม่ขึ้นหน้าไม่พบก่อนโหลดเสร็จ', async (_, path, title) => {
      await reload(path)
      expect(screen.queryByRole('heading', { name: /^ไม่พบ/ })).not.toBeInTheDocument()
      expect(screen.getByRole('status')).toHaveTextContent('กำลังโหลดชุดฝึก')
      await arrive(THREE)
      expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
      expect(setItem).not.toHaveBeenCalled()
    })

  it('หน้าท่า: ปุ่มเพิ่มเข้าชุดฝึกกดได้หลังโหลดเสร็จ และบันทึกผ่านที่เก็บเดียวกัน', async () => {
    await reload('/e/squat')
    expect(button('เพิ่มเข้าชุดฝึก')).toBeDisabled()
    await arrive(legs())
    await user.click(button('เพิ่มเข้าชุดฝึก'))
    await user.click(button(/^วันขา/))
    expect(setItem.mock.lastCall![1].state.workoutSets[0].items).toMatchObject([{ exerciseId: 'squat', sets: 2, amount: 8 }])
  })
})
