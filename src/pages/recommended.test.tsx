import { readFileSync } from 'node:fs'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider } from 'react-router/dom'
import type { PersistStorage, StorageValue } from 'zustand/middleware'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { exercises } from '../exercises'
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
const BACKGROUNDS = [['none', 'ไม่มีพื้นฐาน'], ['trained', 'มีพื้นฐาน']] as const
const LEVELS = [['beginner', 'เริ่มต้น'], ['intermediate', 'ปานกลาง'], ['advanced', 'สูง']] as const

let router: ReturnType<typeof app.createRouter> | undefined
const open = (path = '/', createRouter = app.createRouter) => {
  window.history.replaceState(null, '', `#${path}`)
  router = createRouter()
  return render(<RouterProvider router={router} />)
}
/** โหลดหน้าใหม่: โค้ดทั้งหมดเริ่มจากศูนย์ เหลือแค่สิ่งที่อยู่ในเบราว์เซอร์ */
const reload = async (path: string) => {
  router!.dispose()
  document.body.replaceChildren()
  vi.resetModules()
  const fresh = await import('../router')
  return open(path, fresh.createRouter)
}
const store = (state: unknown) => localStorage.setItem(KEY, JSON.stringify({ state, version: 1 }))
const user = userEvent.setup()

const advice = () => within(screen.getByRole('region', { name: 'ควรทำกี่ครั้ง' }))
const backgrounds = () => within(advice().getByRole('radiogroup', { name: 'พื้นฐานของคุณ' }))
const levels = () => within(advice().getByRole('radiogroup', { name: 'ระดับของคุณ' }))
const level = (name: string) => levels().getByRole('radio', { name: new RegExp(`^${name}`) })
const plain = (text: string | null) => text!.replace(/\s+/g, ' ').trim()
/** ระดับที่เลือกกับจำนวนของระดับนั้น */
const chosen = () => plain(levels().getByRole('radio', { checked: true }).textContent)
const choice = (name: string) => screen.getByRole('combobox', { name })
const card = (name: string) => screen.getByRole('heading', { level: 3, name }).closest('a')!
const back = async () => {
  await user.click(screen.getByRole('link', { name: 'กลับไปคลังท่า' }))
  await screen.findByRole('navigation', { name: 'หมวด' })
}

beforeEach(async () => {
  localStorage.clear()
  await useLibrary.persist.rehydrate()
})
afterEach(() => {
  router?.dispose()
  vi.restoreAllMocks()
})

/** ตาราง "จำนวนที่แนะนำ" ในดีไซน์ เป็นข้อความที่ควรเห็นบนหน้า เรียงไม่มีพื้นฐานแล้วมีพื้นฐาน จากเริ่มต้นถึงสูง */
const TABLE = new Map(readFileSync('docs/superpowers/specs/2026-12-22-exercise-3d-library-design.md', 'utf8')
  .split('\n').filter((line) => /\d×\d/.test(line) && line.startsWith('|')).map((line) => {
    const [name, unit, ...cells] = line.split('|').map((cell) => cell.trim()).filter(Boolean)
    const [round, count] = unit === 'ยก (วินาที)' ? ['ยก', 'วินาที'] : ['เซ็ต', unit]
    return [name, cells.map((cell) => cell.replace(/^(\d+)×(\d+)$/, `$1 ${round} × $2 ${count}`))]
  }))

describe('ตัวเลขตรงกับตารางในดีไซน์', () => {
  it('ตารางมีครบ 25 ท่า ท่าละ 6 ช่อง', () => {
    expect([...TABLE.keys()]).toEqual(exercises.map((e) => e.nameTh))
    for (const cells of TABLE.values()) expect(cells).toHaveLength(6)
  })

  it('การ์ดในหน้าคลังครบทุกท่าทุกช่อง', async () => {
    open()
    for (const [b, [, background]] of BACKGROUNDS.entries()) {
      await user.selectOptions(choice('พื้นฐานของคุณ'), background)
      for (const [l, [, name]] of LEVELS.entries()) {
        await user.selectOptions(choice('ระดับของคุณ'), `ระดับ${name}`)
        for (const [exercise, cells] of TABLE) expect(card(exercise)).toHaveTextContent(cells[b * 3 + l])
      }
    }
  })

  it('หน้าท่าครบทุกท่า เห็นสามระดับพร้อมกัน', async () => {
    for (const { id, nameTh } of exercises) {
      act(() => useLibrary.getState().setProfile({ background: 'none' }))
      const { unmount } = open(`/e/${id}`)
      const shown = () => levels().getAllByRole('radio').map((row) => plain(row.textContent))
      const expected = (from: number) => LEVELS.map(([, name], l) => `${name} ${TABLE.get(nameTh)![from + l]}`)
      expect(shown()).toEqual(expected(0))
      await user.click(backgrounds().getByRole('radio', { name: 'มีพื้นฐาน' }))
      expect(shown()).toEqual(expected(3))
      unmount()
      router!.dispose()
    }
  })
})

describe('ส่วน "ควรทำกี่ครั้ง" ในหน้าท่า', () => {
  it('สควอต: เริ่มที่ไม่มีพื้นฐาน ระดับเริ่มต้น แล้วเปลี่ยนตามที่เลือก', async () => {
    open('/e/squat')
    expect(backgrounds().getByRole('radio', { name: 'ไม่มีพื้นฐาน' })).toBeChecked()
    expect(chosen()).toBe('เริ่มต้น 2 เซ็ต × 8 ครั้ง')
    await user.click(backgrounds().getByRole('radio', { name: 'มีพื้นฐาน' }))
    await user.click(level('สูง'))
    expect(chosen()).toBe('สูง 4 เซ็ต × 20 ครั้ง')
  })

  it.each([
    ['ลันจ์', 'lunge', '2 เซ็ต × 5 ครั้งต่อข้าง'], ['แพลงก์', 'plank', '2 เซ็ต × 10 วินาที'],
    ['คอมโบ 1-2', 'shadow-1-2', '2 ยก × 30 วินาที'],
  ])('%s ใช้หน่วยของตัวเอง', (_, id, expected) => {
    open(`/e/${id}`)
    expect(chosen()).toBe(`เริ่มต้น ${expected}`)
  })

  it('กดตัวที่เลือกอยู่ซ้ำแล้วไม่หลุด', async () => {
    open('/e/squat')
    await user.click(level('เริ่มต้น'))
    await user.click(backgrounds().getByRole('radio', { name: 'ไม่มีพื้นฐาน' }))
    expect(chosen()).toBe('เริ่มต้น 2 เซ็ต × 8 ครั้ง')
  })

  it('ระดับที่เลือกมีเครื่องหมายถูกให้เห็น ไม่พึ่งสีอย่างเดียว', async () => {
    open('/e/squat')
    const marked = () => levels().getAllByRole('radio').map((row) => row.querySelector('svg') !== null)
    expect(marked()).toEqual([true, false, false])
    await user.click(level('ปานกลาง'))
    expect(marked()).toEqual([false, true, false])
  })

  it('ใช้คีย์บอร์ดเลือกได้ทั้งพื้นฐานและระดับ', async () => {
    open('/e/squat')
    act(() => backgrounds().getByRole('radio', { checked: true }).focus())
    await user.keyboard('{ArrowRight}{Enter}')
    expect(backgrounds().getByRole('radio', { name: 'มีพื้นฐาน' })).toBeChecked()
    await user.tab()
    expect(level('เริ่มต้น')).toHaveFocus()
    await user.keyboard('{ArrowDown}{ArrowDown} ')
    expect(chosen()).toBe('สูง 4 เซ็ต × 20 ครั้ง')
  })

  it('ทุกท่าบอกว่าเป็นแนวทางทั่วไป ยังไม่ผ่านการตรวจ ไม่ใช่คำแนะนำทางการแพทย์ และให้หยุดเมื่อเจ็บ', () => {
    for (const { id, category, equipment } of exercises) {
      const { unmount } = open(`/e/${id}`)
      const boxing = category === 'boxing' || category === 'shadowBoxing'
      const text = plain(screen.getByRole('region', { name: 'ควรทำกี่ครั้ง' }).textContent)
      expect(text).toContain('แนวทางทั่วไป')
      expect(text).toContain(`ยังไม่ผ่านการตรวจจาก${boxing ? 'ครูมวย' : 'เทรนเนอร์'}`)
      expect(text).toContain('ไม่ใช่คำแนะนำทางการแพทย์')
      expect(text).toContain('หยุดเมื่อเจ็บหรือท่าเริ่มเสีย')
      if (boxing) expect(text).not.toContain('ACSM')
      // วิธีเลือกน้ำหนักมีเฉพาะท่าที่ถือน้ำหนัก
      expect(text.includes('เหลือแรงทำต่อได้ราว 2–3 ครั้ง'), id).toBe(equipment !== 'none')
      unmount()
      router!.dispose()
    }
  })
})

describe('ตัวเลือกในหน้าคลัง', () => {
  it('แยกจากตัวกรอง: ไม่ซ่อนท่า ไม่อยู่ใน URL และปุ่มล้างตัวกรองไม่แตะ', async () => {
    open()
    await user.selectOptions(choice('ระดับของคุณ'), 'ระดับปานกลาง')
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(25)
    expect(window.location.hash).toBe('#/')
    expect(screen.queryByRole('button', { name: 'ล้างตัวกรอง' })).not.toBeInTheDocument()
    expect(within(screen.getByRole('search')).queryByRole('combobox', { name: 'ระดับของคุณ' })).not.toBeInTheDocument()
    await user.selectOptions(choice('ความยาก'), 'ง่าย')
    expect(choice('ระดับของคุณ')).toHaveDisplayValue('ระดับปานกลาง')
    await user.click(screen.getByRole('button', { name: 'ล้างตัวกรอง' }))
    expect(card('สควอต')).toHaveTextContent('2 เซ็ต × 12 ครั้ง')
  })

  it('ความยากบนการ์ดบอกว่าเป็นของท่า ไม่ปนกับระดับของผู้ฝึก', () => {
    open()
    expect(card('โชลเดอร์เพรส')).toHaveTextContent('ท่าปานกลาง')
    expect(card('สควอต')).toHaveTextContent('ท่าง่าย')
  })

  it('บอกว่าเป็นแนวทางทั่วไป ยังไม่ผ่านการตรวจ และให้หยุดเมื่อเจ็บ โดยไม่อ้าง ACSM เพราะรวมมวยด้วย', () => {
    open()
    const text = plain(screen.getByRole('main').textContent)
    expect(text).toContain('ยังไม่ผ่านการตรวจจากเทรนเนอร์หรือครูมวย')
    expect(text).toContain('แนวทางทั่วไป')
    expect(text).toContain('ไม่ใช่คำแนะนำทางการแพทย์')
    expect(text).toContain('หยุดเมื่อเจ็บหรือท่าเริ่มเสีย')
    expect(text).not.toContain('ACSM')
  })

  it('เลือกในหน้าคลังแล้วหน้าท่าตรงกัน และกลับกัน', async () => {
    open()
    await user.selectOptions(choice('พื้นฐานของคุณ'), 'มีพื้นฐาน')
    await user.selectOptions(choice('ระดับของคุณ'), 'ระดับปานกลาง')
    await user.click(card('สควอต'))
    await screen.findByRole('heading', { level: 1, name: /สควอต/ })
    expect(backgrounds().getByRole('radio', { name: 'มีพื้นฐาน' })).toBeChecked()
    expect(chosen()).toBe('ปานกลาง 3 เซ็ต × 15 ครั้ง')
    await user.click(level('สูง'))
    await user.click(backgrounds().getByRole('radio', { name: 'ไม่มีพื้นฐาน' }))
    await back()
    expect(choice('พื้นฐานของคุณ')).toHaveDisplayValue('ไม่มีพื้นฐาน')
    expect(choice('ระดับของคุณ')).toHaveDisplayValue('ระดับสูง')
    expect(card('สควอต')).toHaveTextContent('3 เซ็ต × 12 ครั้ง')
  })
})

describe('จำไว้ในเครื่อง', () => {
  it('พื้นฐาน ระดับ และการ์ดอยู่ครบหลังโหลดหน้าใหม่ ตั้งแต่ภาพแรก', async () => {
    open('/e/jab')
    await user.click(backgrounds().getByRole('radio', { name: 'มีพื้นฐาน' }))
    await user.click(level('สูง'))
    await user.click(await screen.findByRole('radio', { name: 'ถนัดซ้าย' }))
    await reload('/e/jab')
    // ไม่รอ: ภาพแรกต้องเป็นค่าที่เลือกไว้แล้ว
    expect(chosen()).toBe('สูง 4 เซ็ต × 25 ครั้ง')
    expect(await screen.findByRole('radio', { name: 'ถนัดซ้าย' })).toBeChecked()
  })

  it('ข้อมูลเสียหรือขาดแล้วหน้าเปิดได้ด้วยค่าเริ่มต้น', async () => {
    store({ profile: { background: 'pro', stance: 'southpaw' } })
    await useLibrary.persist.rehydrate()
    open('/e/jab')
    expect(backgrounds().getByRole('radio', { name: 'ไม่มีพื้นฐาน' })).toBeChecked()
    expect(chosen()).toBe('เริ่มต้น 2 เซ็ต × 10 ครั้ง')
    expect(await screen.findByRole('radio', { name: 'ถนัดซ้าย' })).toBeChecked()
  })

  it('แท็บอื่นเปลี่ยนแล้วหน้านี้เปลี่ยนตาม', () => {
    open()
    store({ profile: { background: 'trained', level: 'advanced', stance: 'orthodox' } })
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: KEY })) })
    expect(card('สควอต')).toHaveTextContent('4 เซ็ต × 20 ครั้ง')
    expect(choice('ระดับของคุณ')).toHaveDisplayValue('ระดับสูง')
  })
})

describe('บันทึกไม่ได้', () => {
  const FAILED = /บันทึกในเครื่องนี้ไม่ได้/

  it('ปิด localStorage แล้วเว็บยังเปิดและเลือกได้ พร้อมบอกว่าจำไว้ไม่ได้', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
    await reload('/')
    expect(card('สควอต')).toHaveTextContent('2 เซ็ต × 8 ครั้ง')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.selectOptions(choice('ระดับของคุณ'), 'ระดับสูง')
    expect(card('สควอต')).toHaveTextContent('3 เซ็ต × 12 ครั้ง')
    expect(screen.getByRole('alert')).toHaveTextContent(FAILED)
  })

  it('ในหน้าท่าข้อความมีที่ของตัวเอง ไม่ลอยทับชื่อท่าหรือปุ่ม', async () => {
    open('/e/squat')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    await user.click(level('สูง'))
    // jsdom ไม่คำนวณตำแหน่ง จึงกันได้แค่ไม่ให้กลับไปลอยนอกหน้า ตำแหน่งจริงต้องดูในเบราว์เซอร์
    for (let box = screen.getByRole('alert').parentElement; box; box = box.parentElement) expect(box.className).not.toMatch(/\b(fixed|absolute)\b/)
  })

  it('ปิดข้อความได้ และขึ้นใหม่เมื่อล้มอีกครั้งหลังเคยบันทึกได้', async () => {
    open('/e/squat')
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    await user.click(level('สูง'))
    expect(screen.getByRole('alert')).toHaveTextContent(FAILED)
    expect(chosen()).toBe('สูง 3 เซ็ต × 12 ครั้ง')
    await user.click(screen.getByRole('button', { name: 'ปิดข้อความ' }))
    await user.click(level('ปานกลาง'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    full.mockRestore()
    await user.click(level('สูง'))
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    await user.click(level('ปานกลาง'))
    expect(screen.getByRole('alert')).toHaveTextContent(FAILED)
  })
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
  const SAVED = { state: { profile: { background: 'trained', level: 'advanced', stance: 'southpaw' }, favorites: [], workoutSets: [] }, version: 1 } as const

  it('หน้าคลัง: เห็นท่าครบแต่ยังไม่แสดงตัวเลขเริ่มต้นและยังเลือกไม่ได้ จนโหลดเสร็จ', async () => {
    open()
    await reload('/')
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(25)
    expect(screen.getByRole('main')).not.toHaveTextContent(/\d (เซ็ต|ยก)/)
    expect(choice('พื้นฐานของคุณ')).toBeDisabled()
    expect(choice('ระดับของคุณ')).toBeDisabled()
    await act(async () => answer({ ...SAVED, state: { ...SAVED.state } } as never))
    expect(card('สควอต')).toHaveTextContent('4 เซ็ต × 20 ครั้ง')
    expect(choice('ระดับของคุณ')).toBeEnabled()
    expect(setItem).not.toHaveBeenCalled()
  })

  it('หน้าท่า: อ่านคำอธิบายได้ก่อน ตัวเลขและตัวละครรอการ์ดที่เลือกไว้', async () => {
    open()
    await reload('/e/jab')
    expect(screen.getByRole('region', { name: 'ขั้นตอน' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'ควรทำกี่ครั้ง' })).not.toHaveTextContent(/\d (เซ็ต|ยก)/)
    for (const radio of advice().getAllByRole('radio')) expect(radio).toBeDisabled()
    expect(levels().queryByRole('radio', { checked: true })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('กำลังโหลดตัวละคร')
    await act(async () => answer({ ...SAVED, state: { ...SAVED.state } } as never))
    expect(chosen()).toBe('สูง 4 เซ็ต × 25 ครั้ง')
    await waitFor(() => expect(screen.getByRole('radio', { name: 'ถนัดซ้าย' })).toBeChecked())
  })
})
