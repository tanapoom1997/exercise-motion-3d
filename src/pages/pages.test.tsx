import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { exercises } from '../exercises'
import type { Exercise } from '../exercises/types'
import * as app from '../router'

// jsdom ไม่มี WebGL
vi.mock('../viewer/Stage', () => ({
  Stage: class {
    setExercise() {}
    setTime() {}
    setView() {}
    resize() {}
    dispose() {}
  },
}))
vi.mock('../figure/anatomy', () => ({ loadBody: async () => ({}) }))
const thumbnails = vi.hoisted(() => ({ render: vi.fn<(e: Exercise) => Promise<string>>() }))
vi.mock('../viewer/thumbnails', () => ({ renderThumbnail: thumbnails.render }))

let createRouter = app.createRouter
let router: ReturnType<typeof createRouter> | undefined
const open = (path = '/') => {
  window.history.replaceState(null, '', `#${path}`)
  router = createRouter()
  return render(<RouterProvider router={router} />)
}
const address = () => decodeURIComponent(window.location.hash)
const user = userEvent.setup()

const categories = () => within(screen.getByRole('navigation', { name: 'หมวด' }))
const category = (name: string) => categories().getByRole('link', { name: new RegExp(`^${name}`) })
const search = () => screen.getByRole('searchbox', { name: 'ค้นหาท่า' })
const groups = () => screen.queryAllByRole('region').map((region) => ({
  name: within(region).getByRole('heading', { level: 2 }).textContent,
  items: within(region).getAllByRole('heading', { level: 3 }).map((h) => h.textContent),
}))
const cards = () => groups().flatMap((g) => g.items)
const card = (name: string) => screen.getByRole('heading', { level: 3, name }).closest('a')!
const pick = (label: string, option: string) => user.selectOptions(screen.getByRole('combobox', { name: label }), option)

beforeEach(() => {
  thumbnails.render.mockReset().mockImplementation(async (e) => `data:image/webp,${e.id}`)
})
afterEach(() => {
  router?.dispose()
  vi.restoreAllMocks()
})

describe('หมวดในหน้าคลัง', () => {
  it('เปิดมาเห็นทุกท่าแบ่ง 5 กลุ่มตามลำดับหมวด', () => {
    open()
    expect(screen.getByRole('heading', { level: 1, name: 'คลังท่าออกกำลังกาย 3D' })).toBeInTheDocument()
    expect(groups()).toEqual([
      { name: 'บอดี้เวท', items: ['สควอต', 'ลันจ์', 'วิดพื้น', 'แพลงก์', 'ซิตอัพ', 'กลูตบริดจ์'] },
      { name: 'คาร์ดิโอ', items: ['จัมปิงแจ็ก', 'เมาน์เทนไคลเมอร์', 'เบอร์พี'] },
      { name: 'ฟรีเวท', items: ['เดดลิฟต์', 'ไบเซปเคิร์ล', 'โชลเดอร์เพรส'] },
      { name: 'มวย', items: ['ท่ายืนและตั้งการ์ด', 'แย็บ', 'หมัดตรง', 'ฮุกหน้า', 'ฮุกหลัง', 'อัปเปอร์คัตหน้า', 'อัปเปอร์คัตหลัง'] },
      { name: 'ชกลม', items: ['ฟุตเวิร์กกับแย็บ', 'คอมโบ 1-2', 'คอมโบ 1-2-3', 'คอมโบ 1-2-หลบ-2'] },
    ])
    expect(category('ทั้งหมด')).toHaveAttribute('aria-current', 'page')
  })

  it('แถบหมวดบอกจำนวนท่าของแต่ละหมวด', () => {
    open()
    expect(categories().getAllByRole('link').map((link) => link.textContent)).toEqual([
      'ทั้งหมด 23 ท่า', 'บอดี้เวท 6 ท่า', 'คาร์ดิโอ 3 ท่า', 'ฟรีเวท 3 ท่า', 'มวย 7 ท่า', 'ชกลม 4 ท่า',
    ])
  })

  it('เลือกคาร์ดิโอแล้วเห็นเฉพาะ 3 ท่าของหมวด และเก็บไว้ใน URL', async () => {
    open()
    await user.click(category('คาร์ดิโอ'))
    expect(cards()).toEqual(['จัมปิงแจ็ก', 'เมาน์เทนไคลเมอร์', 'เบอร์พี'])
    expect(address()).toBe('#/?category=cardio')
    expect(category('คาร์ดิโอ')).toHaveAttribute('aria-current', 'page')
    expect(category('ทั้งหมด')).not.toHaveAttribute('aria-current')
  })

  it('หมวดที่ไม่รู้จักใน URL แสดงทั้งหมด', () => {
    open('/?category=yoga')
    expect(cards()).toHaveLength(23)
    expect(category('ทั้งหมด')).toHaveAttribute('aria-current', 'page')
  })

  it('เปลี่ยนหมวดแล้วคำค้นหาและตัวกรองอื่นยังอยู่ และจำนวนในแถบนับตามตัวกรอง', async () => {
    open()
    await pick('กล้ามเนื้อ', 'ก้น')
    await pick('ความยาก', 'ยาก')
    expect(cards()).toEqual(['เบอร์พี', 'เดดลิฟต์'])
    expect(category('คาร์ดิโอ')).toHaveTextContent('1 ท่า')
    await user.click(category('ฟรีเวท'))
    expect(cards()).toEqual(['เดดลิฟต์'])
    expect(screen.getByRole('combobox', { name: 'กล้ามเนื้อ' })).toHaveDisplayValue('ก้น')
    expect(screen.getByRole('combobox', { name: 'ความยาก' })).toHaveDisplayValue('ยาก')
    await user.click(category('ทั้งหมด'))
    expect(cards()).toEqual(['เบอร์พี', 'เดดลิฟต์'])
  })
})

describe('ค้นหาและกรอง', () => {
  it('พิมพ์แล้วเห็นผลทันทีและบอกจำนวนที่พบ โดยไม่เพิ่มประวัติทุกตัวอักษร', async () => {
    open()
    const before = window.history.length
    await user.type(search(), 'jab')
    expect(search()).toHaveValue('jab')
    expect(cards()).toEqual(['แย็บ', 'ฟุตเวิร์กกับแย็บ', 'คอมโบ 1-2', 'คอมโบ 1-2-3', 'คอมโบ 1-2-หลบ-2'])
    expect(screen.getByRole('status')).toHaveTextContent('พบ 5 ท่า')
    expect(address()).toBe('#/?q=jab')
    expect(window.history.length).toBe(before)
  })

  it('แก้กลางคำได้โดยตัวอักษรไม่กระโดด', async () => {
    open('/?q=sqat')
    await user.type(search(), 'u', { initialSelectionStart: 2, initialSelectionEnd: 2 })
    expect(search()).toHaveValue('squat')
    await user.keyboard('u')
    expect(search()).toHaveValue('squuat')
  })

  it('เปิดจาก URL ที่มีตัวกรองได้ผลและตัวเลือกตรงกัน', () => {
    open('/?category=boxing&q=hook&difficulty=medium')
    expect(cards()).toEqual(['ฮุกหน้า', 'ฮุกหลัง'])
    expect(search()).toHaveValue('hook')
    expect(screen.getByRole('combobox', { name: 'ความยาก' })).toHaveDisplayValue('ปานกลาง')
  })

  it('กรองอุปกรณ์ได้ และเลือกกลับเป็นทั้งหมดได้', async () => {
    open()
    await pick('อุปกรณ์', 'ดัมเบล')
    expect(cards()).toEqual(['ไบเซปเคิร์ล', 'โชลเดอร์เพรส'])
    await pick('อุปกรณ์', 'ทุกอุปกรณ์')
    expect(cards()).toHaveLength(23)
    expect(address()).toBe('#/')
  })

  it('ตัวเลือกกล้ามเนื้อเป็นภาษาไทย และมีเฉพาะมัดที่มีท่าให้ฝึก', () => {
    open()
    const options = within(screen.getByRole('combobox', { name: 'กล้ามเนื้อ' })).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual([
      'ทุกส่วน', 'อก', 'ไหล่', 'หน้าแขน', 'หลังแขน', 'ปลายแขน', 'บ่า', 'หลังส่วนล่าง',
      'หน้าท้อง', 'ข้างลำตัว', 'ก้น', 'ต้นขาหน้า', 'ต้นขาหลัง', 'น่อง',
    ])
  })

  it('ไม่พบท่าแล้วกดล้างตัวกรองได้ โดยยังอยู่หมวดเดิม', async () => {
    open('/?category=cardio')
    await user.type(search(), 'โยคะ')
    expect(cards()).toEqual([])
    expect(screen.getByRole('status')).toHaveTextContent('ไม่พบท่าที่ตรงกับที่เลือกในหมวดคาร์ดิโอ')
    await user.click(screen.getByRole('button', { name: 'ล้างตัวกรอง' }))
    expect(cards()).toHaveLength(3)
    expect(search()).toHaveValue('')
    expect(address()).toBe('#/?category=cardio')
  })

  it('ไม่พบในหมวดนี้แต่หมวดอื่นมี บอกจำนวนและพาไปดูได้โดยคำค้นหายังอยู่', async () => {
    open('/?category=cardio&q=jab')
    await user.click(screen.getByRole('link', { name: 'ดู 5 ท่าในหมวดอื่น' }))
    expect(cards()).toHaveLength(5)
    expect(search()).toHaveValue('jab')
    expect(address()).toBe('#/?q=jab')
  })

  it('ยังไม่ได้กรองอะไรไม่มีปุ่มล้าง', () => {
    open('/?category=cardio')
    expect(screen.queryByRole('button', { name: 'ล้างตัวกรอง' })).not.toBeInTheDocument()
  })
})

describe('การ์ดท่า', () => {
  it('เป็นลิงก์ที่มีภาพ ชื่อสองภาษา กล้ามเนื้อหลัก ความยาก และอุปกรณ์', async () => {
    open()
    const deadlift = card('เดดลิฟต์')
    expect(deadlift).toHaveAttribute('href', '#/e/deadlift')
    for (const text of ['Deadlift', 'ต้นขาหลัง', 'ก้น', 'หลังส่วนล่าง', 'ยาก', 'บาร์เบล']) {
      expect(deadlift).toHaveTextContent(text)
    }
    await waitFor(() => expect(deadlift.querySelector('img')).toHaveAttribute('src', 'data:image/webp,deadlift'))
  })

  it('กรองกล้ามเนื้อที่ท่านั้นใช้เป็นรอง การ์ดบอกว่าเป็นกล้ามเนื้อรอง', () => {
    open('/?muscle=glutes')
    expect(card('เบอร์พี')).toHaveTextContent('ก้น (รอง)')
    expect(card('สควอต')).not.toHaveTextContent('(รอง)')
  })

  it('ท่าที่มีหมัดบอกเลขหมัดตามลำดับบนภาพ คอมโบจึงต่างจากหมัดเดี่ยวที่ท่าเหมือนกัน', () => {
    open()
    const punches = (name: string) => within(card(name)).queryByLabelText(/^ลำดับหมัด/)?.getAttribute('aria-label')
    expect(punches('หมัดตรง')).toBe('ลำดับหมัด 2')
    expect(punches('คอมโบ 1-2')).toBe('ลำดับหมัด 1 2')
    expect(punches('คอมโบ 1-2-3')).toBe('ลำดับหมัด 1 2 3')
    expect(punches('คอมโบ 1-2-หลบ-2')).toBe('ลำดับหมัด 1 2 หลบ 2')
    expect(punches('ท่ายืนและตั้งการ์ด')).toBeUndefined()
    expect(punches('สควอต')).toBeUndefined()
  })

  it('เปิดด้วยคีย์บอร์ดได้', async () => {
    open('/?category=cardio')
    search().focus()
    // ตัวกรองสามช่อง แล้วถึงการ์ดใบแรก
    await user.tab()
    await user.tab()
    await user.tab()
    await user.tab()
    expect(card('จัมปิงแจ็ก')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { level: 1, name: /จัมปิงแจ็ก/ })).toBeInTheDocument()
  })
})

describe('ภาพบนการ์ด', () => {
  // หน้าเว็บจำภาพที่ได้แล้วไว้ จึงเริ่มใหม่ทุกเทสต์
  beforeEach(async () => {
    vi.resetModules()
    ;({ createRouter } = await import('../router'))
  })
  afterEach(() => { createRouter = app.createRouter })

  it('ข้อความขึ้นครบก่อน แล้วภาพเติมทีละใบตามลำดับบนหน้า', async () => {
    const waiting: ((image: string) => void)[] = []
    thumbnails.render.mockImplementation(() => new Promise((done) => waiting.push(done)))
    const { container } = open()
    expect(cards()).toHaveLength(23)
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(container.querySelectorAll('img')).toHaveLength(0)
    waiting[0]('data:image/webp,first')
    await waitFor(() => expect(waiting).toHaveLength(2))
    expect(container.querySelectorAll('img')).toHaveLength(1)
    expect(thumbnails.render.mock.calls.map(([e]) => e.id)).toEqual(['squat', 'lunge'])
  })

  it('ออกจากหน้าคลังแล้วไม่ขอภาพที่เหลือต่อ', async () => {
    const waiting: ((image: string) => void)[] = []
    thumbnails.render.mockImplementation(() => new Promise((done) => waiting.push(done)))
    const { unmount } = open()
    await waitFor(() => expect(waiting).toHaveLength(1))
    unmount()
    waiting[0]('data:image/webp,first')
    await new Promise((done) => setTimeout(done))
    expect(waiting).toHaveLength(1)
  })

  it('วาดภาพไม่ได้ก็มีภาพแทน และยังค้นหากับกดเข้าท่าได้', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    thumbnails.render.mockRejectedValue(new Error('Error creating WebGL context.'))
    open('/?category=cardio')
    await waitFor(() => expect(screen.getAllByTestId('no-image')).toHaveLength(3))
    // สาเหตุมาจากเครื่องหรือเครือข่ายเหมือนกันทุกภาพ จึงไม่ลองซ้ำทุกใบ
    expect(thumbnails.render).toHaveBeenCalledTimes(1)
    expect(logged).toHaveBeenCalledTimes(1)
    await user.type(search(), 'burpee')
    expect(cards()).toEqual(['เบอร์พี'])
    await user.click(card('เบอร์พี'))
    expect(await screen.findByRole('heading', { level: 1, name: /เบอร์พี/ })).toBeInTheDocument()
  })

  it('กลับมาหน้าคลังแล้วภาพเดิมขึ้นพร้อมข้อความ ไม่ต้องรอวาดใหม่', async () => {
    const { container } = open('/?category=cardio')
    await waitFor(() => expect(container.querySelectorAll('img')).toHaveLength(3))
    await user.click(card('เบอร์พี'))
    await loaded()
    await user.click(screen.getByRole('link', { name: 'กลับไปคลังท่า' }))
    await screen.findByRole('navigation', { name: 'หมวด' })
    expect(container.querySelectorAll('img')).toHaveLength(3)
    expect(thumbnails.render).toHaveBeenCalledTimes(3)
  })
})

const loaded = () => screen.findByRole('img', { name: /^ตัวละคร 3D/ })

describe('หน้าท่า', () => {
  it('เปิดได้ครบทุกท่า เห็นชื่อสองภาษาและตัวละครของท่านั้น', async () => {
    for (const { id, nameTh, nameEn } of exercises) {
      const { unmount } = open(`/e/${id}`)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(`${nameTh} ${nameEn}`)
      expect(await loaded()).toHaveAccessibleName(`ตัวละคร 3D ทำท่า${nameTh} ลากหรือกดลูกศรเพื่อหมุน กดบวกหรือลบเพื่อซูม`)
      unmount()
      router!.dispose()
    }
  })

  it.each([
    ['ลิงก์บนหน้า', () => user.click(screen.getByRole('link', { name: 'กลับไปคลังท่า' }))],
    ['ปุ่มย้อนกลับของเบราว์เซอร์', async () => window.history.back()],
  ])('กลับไปคลังแล้วได้หมวดและตัวกรองเดิม: %s', async (_, back) => {
    open('/?category=cardio')
    await pick('ความยาก', 'ปานกลาง')
    await user.click(card('เมาน์เทนไคลเมอร์'))
    await loaded()
    expect(address()).toBe('#/e/mountain-climber')
    await back()
    await waitFor(() => expect(cards()).toEqual(['เมาน์เทนไคลเมอร์']))
    expect(address()).toBe('#/?category=cardio&difficulty=medium')
    expect(category('คาร์ดิโอ')).toHaveAttribute('aria-current', 'page')
  })

  it('วางลิงก์ใหม่ในช่องที่อยู่แล้วช่องค้นหาตรงกับลิงก์นั้น', async () => {
    open('/')
    await user.type(search(), 'jab')
    window.location.hash = '#/?category=boxing&q=hook'
    await waitFor(() => expect(cards()).toEqual(['ฮุกหน้า', 'ฮุกหลัง']))
    expect(search()).toHaveValue('hook')
    window.location.hash = '#/?category=cardio'
    await waitFor(() => expect(cards()).toHaveLength(3))
    expect(search()).toHaveValue('')
  })

  it('ย้อนกลับระหว่างหมวดในหน้าคลังแล้วช่องค้นหาตรงกับ URL', async () => {
    open('/?q=jab')
    await user.click(category('มวย'))
    await user.clear(search())
    window.history.back()
    await waitFor(() => expect(address()).toBe('#/?q=jab'))
    await waitFor(() => expect(search()).toHaveValue('jab'))
  })

  it('เปิดท่าจากลิงก์ตรงแล้วกลับไปคลังที่เห็นทุกท่า', async () => {
    open('/e/jab')
    await loaded()
    await user.click(screen.getByRole('link', { name: 'กลับไปคลังท่า' }))
    await waitFor(() => expect(cards()).toHaveLength(23))
  })

  it('จำการ์ดที่เลือกไว้เมื่อไปดูท่าอื่นแล้วกลับมา', async () => {
    open('/e/jab')
    await loaded()
    await user.click(screen.getByRole('radio', { name: 'ถนัดซ้าย' }))
    await user.click(screen.getByRole('link', { name: 'กลับไปคลังท่า' }))
    await user.click(card('วิดพื้น'))
    await loaded()
    expect(screen.queryByRole('radio', { name: 'ถนัดซ้าย' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'กลับไปคลังท่า' }))
    await waitFor(() => expect(cards()).toHaveLength(23))
    await user.click(card('หมัดตรง'))
    await loaded()
    expect(screen.getByRole('radio', { name: 'ถนัดซ้าย' })).toBeChecked()
  })

  it.each([['ท่าที่ไม่มี', '/e/unknown'], ['หน้าที่ไม่มี', '/nowhere']])('%s ไม่ทำให้หน้าพังและกลับคลังได้', async (_, path) => {
    open(path)
    expect(screen.getByRole('heading', { level: 1, name: /^ไม่พบ/ })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'กลับไปคลังท่า' }))
    await waitFor(() => expect(cards()).toHaveLength(23))
  })
})

it.each([['หน้าคลัง', '/'], ['หน้าท่า', '/e/squat'], ['ท่าที่ไม่มี', '/e/unknown']])(
  'ให้เครดิตโมเดลกายวิภาคตามสัญญาอนุญาต พร้อมลิงก์และบอกว่าดัดแปลง: %s', (_, path) => {
    open(path)
    const credit = screen.getByRole('contentinfo')
    expect(credit).toHaveTextContent('ดัดแปลงจาก')
    expect(credit).toHaveTextContent(
      'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International')
    expect(within(credit).getByRole('link', { name: 'BodyParts3D' }))
      .toHaveAttribute('href', 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html')
    expect(within(credit).getByRole('link', { name: 'CC Attribution 4.0 International' }))
      .toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/')
  })

it('ชื่อแท็บของเบราว์เซอร์บอกท่าที่เปิดอยู่', async () => {
  open('/?category=cardio')
  expect(document.title).toBe('คลังท่าออกกำลังกาย 3D')
  await user.click(card('เบอร์พี'))
  await loaded()
  expect(document.title).toBe('เบอร์พี | คลังท่าออกกำลังกาย 3D')
  window.location.hash = '#/e/unknown'
  await screen.findByRole('heading', { level: 1, name: 'ไม่พบท่านี้' })
  expect(document.title).toBe('ไม่พบท่านี้ | คลังท่าออกกำลังกาย 3D')
})
