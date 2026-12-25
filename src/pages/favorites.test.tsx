import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider } from 'react-router/dom'
import type { PersistStorage, StorageValue } from 'zustand/middleware'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as app from '../router'
import { useLibrary } from '../store/library'
import type { LibraryState } from '../store/library'

// jsdom ไม่มี WebGL
vi.mock('../viewer/Stage', () => ({
  Stage: class { setExercise() {} setTime() {} setView() {} resize() {} dispose() {} },
}))
vi.mock('../figure/anatomy', () => ({ loadBody: async () => ({}) }))
vi.mock('../viewer/thumbnails', () => ({ renderThumbnail: async () => 'data:image/webp,x' }))

const KEY = 'exercise-library:v1'
const PROFILE = { background: 'trained', level: 'advanced', stance: 'southpaw' }
const SETS = [{
  id: '6f1c', name: 'วันขา', updatedAt: '2026-12-25T10:00:00.000Z',
  items: [{ key: 'a1', exerciseId: 'squat', sets: 3, amount: 12, note: '' }],
}]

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
const save = (state: Record<string, unknown>) => localStorage.setItem(KEY, JSON.stringify({ state, version: 1 }))
const saved = () => JSON.parse(localStorage.getItem(KEY)!).state
/** เปิดเว็บโดยมีท่าโปรดอยู่แล้ว */
const openWith = async (favorites: string[], path = '/') => {
  save({ profile: PROFILE, favorites, workoutSets: SETS })
  await useLibrary.persist.rehydrate()
  return open(path)
}
const address = () => decodeURIComponent(window.location.hash)
const user = userEvent.setup()

const heart = (name: string) => screen.getByRole('button', { name: `ท่าโปรด ${name}` })
const isFavorite = (name: string) => heart(name).getAttribute('aria-pressed')
const onlyFavorites = () => screen.getByRole('button', { name: 'เฉพาะท่าโปรด' })
const cards = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent)
const card = (name: string) => screen.getByRole('heading', { level: 3, name }).closest('a')!
const counts = () => within(screen.getByRole('navigation', { name: 'หมวด' })).getAllByRole('link').map((link) => link.textContent)
const status = () => screen.getByRole('status')
const pick = (label: string, option: string) => user.selectOptions(screen.getByRole('combobox', { name: label }), option)
const clear = () => user.click(screen.getByRole('button', { name: 'ล้างตัวกรอง' }))
const page = (name: string) => screen.findByRole('heading', { level: 1, name: new RegExp(name) })

beforeEach(async () => {
  localStorage.clear()
  await useLibrary.persist.rehydrate()
})
afterEach(() => {
  router?.dispose()
  vi.restoreAllMocks()
})

describe('ปุ่มโปรด', () => {
  it('ทุกการ์ดมีปุ่มที่บอกชื่อท่าและสถานะ และไม่ซ้อนอยู่ในลิงก์', () => {
    open()
    const hearts = screen.getAllByRole('button', { name: /^ท่าโปรด / })
    expect(hearts.map((b) => b.getAttribute('aria-label'))).toEqual(cards().map((name) => `ท่าโปรด ${name}`))
    for (const button of hearts) {
      expect(button).toHaveAttribute('aria-pressed', 'false')
      expect(button.closest('a')).toBeNull()
    }
  })

  it('กดบนการ์ดแล้วเห็นผลทันทีโดยไม่เปลี่ยนหน้า ส่วนกดการ์ดยังไปหน้าท่า', async () => {
    open()
    await user.click(heart('สควอต'))
    expect(isFavorite('สควอต')).toBe('true')
    expect(isFavorite('ลันจ์')).toBe('false')
    expect(address()).toBe('#/')
    expect(cards()).toHaveLength(23)
    await user.click(card('สควอต'))
    await page('สควอต')
    expect(address()).toBe('#/e/squat')
  })

  it('กดบนการ์ดแล้วหน้าท่าตรงกัน และกลับกัน', async () => {
    open()
    await user.click(heart('แย็บ'))
    await user.click(card('แย็บ'))
    await page('แย็บ')
    expect(isFavorite('แย็บ')).toBe('true')
    await user.click(heart('แย็บ'))
    expect(isFavorite('แย็บ')).toBe('false')
    expect(address()).toBe('#/e/jab')
    await user.click(screen.getByRole('link', { name: 'กลับไปคลังท่า' }))
    await screen.findByRole('navigation', { name: 'หมวด' })
    expect(isFavorite('แย็บ')).toBe('false')
  })

  it('เพิ่มและเอาออกแล้วโหลดเว็บใหม่ได้ผลเดิมตั้งแต่ภาพแรก โดยระดับกับชุดฝึกไม่เปลี่ยน', async () => {
    await openWith(['jab'])
    await user.click(heart('สควอต'))
    await user.click(heart('แย็บ'))
    await reload('/')
    expect(isFavorite('สควอต')).toBe('true')
    expect(isFavorite('แย็บ')).toBe('false')
    expect(saved()).toEqual({ profile: PROFILE, favorites: ['squat'], workoutSets: SETS })
    await reload('/e/squat')
    expect(isFavorite('สควอต')).toBe('true')
  })

  it('ใช้คีย์บอร์ดได้: ปุ่มอยู่ถัดจากการ์ดของตัวเอง', async () => {
    open()
    act(() => card('สควอต').focus())
    await user.tab()
    expect(heart('สควอต')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(isFavorite('สควอต')).toBe('true')
    await user.keyboard(' ')
    expect(isFavorite('สควอต')).toBe('false')
    expect(heart('สควอต')).toHaveFocus()
    expect(address()).toBe('#/')
  })
})

describe('ตัวกรองท่าโปรด', () => {
  it('กดแล้วเหลือเฉพาะท่าโปรดตามลำดับในคลัง จำนวนในแถบหมวดนับตาม และเก็บไว้ใน URL', async () => {
    await openWith(['jab', 'burpee', 'squat'])
    expect(onlyFavorites()).toHaveAttribute('aria-pressed', 'false')
    await user.click(onlyFavorites())
    expect(onlyFavorites()).toHaveAttribute('aria-pressed', 'true')
    expect(cards()).toEqual(['สควอต', 'เบอร์พี', 'แย็บ'])
    expect(status()).toHaveTextContent('พบ 3 ท่า')
    expect(counts()).toEqual(['ทั้งหมด 3 ท่า', 'บอดี้เวท 1 ท่า', 'คาร์ดิโอ 1 ท่า', 'ฟรีเวท 0 ท่า', 'มวย 1 ท่า', 'ชกลม 0 ท่า'])
    expect(address()).toBe('#/?favorite=1')
    await user.click(onlyFavorites())
    expect(cards()).toHaveLength(23)
    expect(address()).toBe('#/')
  })

  it('ใช้ร่วมกับหมวด คำค้น และตัวกรองอื่นได้', async () => {
    await openWith(['squat', 'burpee', 'deadlift', 'jab', 'shadow-1-2'], '/?favorite=1')
    await pick('กล้ามเนื้อ', 'ก้น')
    expect(cards()).toEqual(['สควอต', 'เบอร์พี', 'เดดลิฟต์'])
    await pick('ความยาก', 'ยาก')
    expect(cards()).toEqual(['เบอร์พี', 'เดดลิฟต์'])
    await user.click(screen.getByRole('link', { name: /^ฟรีเวท/ }))
    expect(cards()).toEqual(['เดดลิฟต์'])
    expect(address()).toBe('#/?category=freeWeight&favorite=1&muscle=glutes&difficulty=hard')
    await clear()
    await user.click(screen.getByRole('link', { name: /^ทั้งหมด/ }))
    await user.click(onlyFavorites())
    await user.type(screen.getByRole('searchbox'), 'jab')
    expect(cards()).toEqual(['แย็บ', 'คอมโบ 1-2'])
  })

  it('เปิดจากลิงก์ที่มีตัวกรองนี้ได้ผลถูกตั้งแต่ภาพแรก', async () => {
    save({ profile: PROFILE, favorites: ['jab', 'squat', 'cross'], workoutSets: [] })
    await reload('/?category=boxing&favorite=1')
    expect(cards()).toEqual(['แย็บ', 'หมัดตรง'])
    expect(onlyFavorites()).toHaveAttribute('aria-pressed', 'true')
  })

  it('ล้างตัวกรองแล้วเห็นทุกท่าของหมวด และท่าโปรดยังอยู่', async () => {
    await openWith(['burpee'], '/?category=cardio&favorite=1')
    await clear()
    expect(cards()).toHaveLength(3)
    expect(address()).toBe('#/?category=cardio')
    expect(isFavorite('เบอร์พี')).toBe('true')
    expect(saved().favorites).toEqual(['burpee'])
  })

  it('เข้าหน้าท่าแล้วกลับมา ตัวกรองยังอยู่', async () => {
    await openWith(['jab', 'squat'], '/?favorite=1')
    await user.click(card('แย็บ'))
    await page('แย็บ')
    await user.click(heart('แย็บ'))
    await user.click(screen.getByRole('link', { name: 'กลับไปคลังท่า' }))
    await waitFor(() => expect(cards()).toEqual(['สควอต']))
    expect(address()).toBe('#/?favorite=1')
  })
})

describe('ไม่มีท่าให้แสดง', () => {
  const HOW = 'ยังไม่มีท่าโปรด กดหัวใจบนการ์ดเพื่อเพิ่ม'

  it.each([['ยังไม่เคยเพิ่ม', []], ['มีแต่ท่าที่ไม่มีในคลัง', ['unknown', 'toString']]])(
    '%s บอกวิธีเพิ่ม แม้กรองข้ออื่นอยู่ด้วย', async (_, favorites) => {
      await openWith(favorites, '/?category=cardio&favorite=1&difficulty=hard')
      expect(cards()).toEqual([])
      expect(status()).toHaveTextContent(HOW)
      await clear()
      expect(cards()).toHaveLength(3)
    })

  it('มีท่าโปรดแต่ไม่ตรงตัวกรองอื่น บอกว่าไม่ตรงและพาไปหมวดที่มี', async () => {
    await openWith(['squat', 'lunge'], '/?category=cardio&favorite=1')
    expect(status()).toHaveTextContent('ไม่พบท่าโปรดที่ตรงกับที่เลือกในหมวดคาร์ดิโอ')
    expect(status()).not.toHaveTextContent('ยังไม่มีท่าโปรด')
    await user.click(screen.getByRole('link', { name: 'ดู 2 ท่าในหมวดอื่น' }))
    expect(cards()).toEqual(['สควอต', 'ลันจ์'])
    expect(address()).toBe('#/?favorite=1')
  })

  it('ไม่ได้กรองท่าโปรด ไม่พูดถึงท่าโปรด', () => {
    open('/?q=โยคะ')
    expect(status()).toHaveTextContent('ไม่พบท่าที่ตรงกับที่เลือก')
  })
})

describe('เอาออกระหว่างกรองท่าโปรด', () => {
  it('การ์ดค้างที่เดิมพร้อมบอกว่าเอาออกแล้ว โฟกัสอยู่ที่ปุ่มเดิม และกดซ้ำเพื่อคืนได้', async () => {
    await openWith(['squat', 'lunge', 'jab'], '/?favorite=1')
    act(() => heart('ลันจ์').focus())
    await user.keyboard('{Enter}')
    expect(cards()).toEqual(['สควอต', 'ลันจ์', 'แย็บ'])
    expect(card('ลันจ์')).toHaveTextContent('เอาออกแล้ว')
    expect(card('สควอต')).not.toHaveTextContent('เอาออกแล้ว')
    expect(heart('ลันจ์')).toHaveFocus()
    expect(status()).toHaveTextContent('พบ 2 ท่า')
    expect(counts()[1]).toBe('บอดี้เวท 1 ท่า')
    expect(saved().favorites).toEqual(['squat', 'jab'])
    await user.keyboard('{Enter}')
    expect(card('ลันจ์')).not.toHaveTextContent('เอาออกแล้ว')
    expect(status()).toHaveTextContent('พบ 3 ท่า')
  })

  it('เปลี่ยนตัวกรองแล้วการ์ดที่เอาออกหายไป', async () => {
    await openWith(['squat', 'lunge'], '/?favorite=1')
    await user.click(heart('ลันจ์'))
    await user.click(screen.getByRole('link', { name: /^บอดี้เวท/ }))
    expect(cards()).toEqual(['สควอต'])
  })

  it('เอาออกจนหมด หน้าไม่ขยับใต้นิ้ว เปิดตัวกรองใหม่จึงบอกวิธีเพิ่ม', async () => {
    await openWith(['squat'], '/?category=bodyweight&favorite=1')
    await user.click(heart('สควอต'))
    expect(cards()).toEqual(['สควอต'])
    expect(status()).toHaveTextContent('พบ 0 ท่า')
    await user.click(onlyFavorites())
    await user.click(onlyFavorites())
    expect(cards()).toEqual([])
    expect(status()).toHaveTextContent('ยังไม่มีท่าโปรด')
  })

  it('ท่าที่แท็บอื่นเพิ่งเพิ่มเข้ามาก็ค้างให้คืนได้เหมือนกัน', async () => {
    await openWith(['squat'], '/?favorite=1')
    save({ profile: PROFILE, favorites: ['squat', 'jab'], workoutSets: SETS })
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: KEY })) })
    act(() => heart('แย็บ').focus())
    await user.keyboard('{Enter}')
    expect(cards()).toEqual(['สควอต', 'แย็บ'])
    expect(card('แย็บ')).toHaveTextContent('เอาออกแล้ว')
    expect(heart('แย็บ')).toHaveFocus()
  })

  it('ไม่ได้กรองท่าโปรด การ์ดไม่บอกว่าเอาออก', async () => {
    await openWith(['squat'])
    await user.click(heart('สควอต'))
    expect(card('สควอต')).not.toHaveTextContent('เอาออกแล้ว')
  })
})

it('id ที่ไม่มีในคลังหรือซ้ำกันไม่ทำให้พัง และไม่ถูกนับ', async () => {
  await openWith(['squat', 'unknown', 'squat', '', 'jab'], '/?favorite=1')
  expect(cards()).toEqual(['สควอต', 'แย็บ'])
  expect(status()).toHaveTextContent('พบ 2 ท่า')
  expect(counts()[0]).toBe('ทั้งหมด 2 ท่า')
})

it('แท็บอื่นเปลี่ยนแล้วปุ่ม จำนวน และผลกรองเปลี่ยนตาม', async () => {
  await openWith(['squat'], '/?favorite=1')
  save({ profile: PROFILE, favorites: ['squat', 'jab'], workoutSets: [] })
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: KEY })) })
  expect(cards()).toEqual(['สควอต', 'แย็บ'])
  expect(status()).toHaveTextContent('พบ 2 ท่า')
  save({ profile: PROFILE, favorites: ['jab'], workoutSets: [] })
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: KEY })) })
  expect(isFavorite('สควอต')).toBe('false')
  expect(status()).toHaveTextContent('พบ 1 ท่า')
})

it('บันทึกไม่ได้ก็ยังเพิ่มและกรองได้ พร้อมบอกว่าจำไว้ไม่ได้', async () => {
  open()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
  await user.click(heart('สควอต'))
  expect(isFavorite('สควอต')).toBe('true')
  expect(screen.getByRole('alert')).toHaveTextContent('บันทึกตัวเลือกในเครื่องนี้ไม่ได้')
  await user.click(onlyFavorites())
  expect(cards()).toEqual(['สควอต'])
})

describe('ข้อมูลมาช้า เช่นเมื่อใช้ Backend', () => {
  let answer: (value: StorageValue<LibraryState> | null) => void
  const setItem = vi.fn(async () => {})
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
  const arrive = (favorites: string[]) => act(async () =>
    answer({ state: { profile: PROFILE, favorites, workoutSets: [] }, version: 1 } as unknown as StorageValue<LibraryState>))

  it.each([['การ์ด', '/'], ['หน้าท่า', '/e/squat']])('ปุ่มบน%sกดไม่ได้และไม่บอกสถานะจนโหลดเสร็จ', async (_, path) => {
    await reload(path)
    expect(heart('สควอต')).toBeDisabled()
    expect(heart('สควอต')).not.toHaveAttribute('aria-pressed')
    await user.click(heart('สควอต'))
    expect(address()).toBe(`#${path}`)
    await arrive(['squat'])
    expect(heart('สควอต')).toBeEnabled()
    expect(isFavorite('สควอต')).toBe('true')
    expect(setItem).not.toHaveBeenCalled()
  })

  it('เปิดตัวกรองค้างไว้: บอกว่ากำลังโหลด ไม่บอกว่ายังไม่มี ไม่บอกจำนวน แล้วจึงขึ้นท่า', async () => {
    await reload('/?favorite=1')
    expect(cards()).toEqual([])
    expect(status()).toHaveTextContent(/^กำลังโหลดท่าโปรด$/)
    expect(counts()).toEqual(['ทั้งหมด', 'บอดี้เวท', 'คาร์ดิโอ', 'ฟรีเวท', 'มวย', 'ชกลม'])
    await arrive(['jab'])
    expect(cards()).toEqual(['แย็บ'])
    expect(status()).toHaveTextContent('พบ 1 ท่า')
    expect(counts()[0]).toBe('ทั้งหมด 1 ท่า')
  })

  it('ไม่ได้กรองท่าโปรด จำนวนในแถบหมวดขึ้นได้เลยไม่ต้องรอ', async () => {
    await reload('/')
    expect(counts()[0]).toBe('ทั้งหมด 23 ท่า')
  })
})
