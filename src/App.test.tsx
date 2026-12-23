import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { App } from './App'
import { exercises } from './exercises'
import { CATEGORIES } from './exercises/categories'

// jsdom ไม่มี WebGL
vi.mock('./viewer/Stage', () => ({
  Stage: class {
    setExercise() {}
    setTime() {}
    setView() {}
    resize() {}
    dispose() {}
  },
}))

vi.mock('./figure/anatomy', () => ({ loadBody: async () => ({}) }))

it('แสดงชื่อเว็บและตัวละครทำสควอต', async () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: 'คลังท่าออกกำลังกาย 3D' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 2, name: /สควอต.*Squat/ })).toBeInTheDocument()
  expect(await screen.findByRole('img', { name: /สควอต/ })).toBeInTheDocument()
})

it('ให้เครดิตโมเดลกายวิภาคตามสัญญาอนุญาต พร้อมลิงก์และบอกว่าดัดแปลง', async () => {
  render(<App />)
  await screen.findByRole('img', { name: /สควอต/ })
  const credit = screen.getByRole('contentinfo')
  expect(credit).toHaveTextContent('ดัดแปลงจาก')
  expect(credit).toHaveTextContent(
    'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International')
  expect(screen.getByRole('link', { name: 'BodyParts3D' })).toHaveAttribute('href', 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html')
  expect(screen.getByRole('link', { name: 'CC Attribution 4.0 International' }))
    .toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/')
})

const picker = (name: string) => within(screen.getByRole('radiogroup', { name }))
const namesIn = (group: string) => picker(group).getAllByRole('radio').map((item) => item.textContent)
const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }))
const heading = () => screen.getByRole('heading', { level: 2 }).textContent
const open = async () => {
  render(<App />)
  await screen.findByRole('img', { name: /สควอต/ })
}

it('แสดงเฉพาะหมวดที่มีท่า เรียงตามลำดับหมวด และเริ่มที่บอดี้เวท', async () => {
  await open()
  const filled = CATEGORIES.filter(({ id }) => exercises.some((e) => e.category === id))
  expect(filled.length).toBeLessThan(CATEGORIES.length)
  expect(namesIn('เลือกหมวด')).toEqual(filled.map((c) => c.nameTh))
  expect(namesIn('เลือกหมวด')).toEqual(['บอดี้เวท', 'คาร์ดิโอ', 'ฟรีเวท', 'มวย'])
  expect(screen.getByRole('radio', { name: 'บอดี้เวท' })).toBeChecked()
})

it('แถบท่าเห็นเฉพาะท่าในหมวดที่เลือก หมัดตรงจึงอยู่ในหมวดมวยและไม่ปนกับบอดี้เวท', async () => {
  await open()
  expect(namesIn('เลือกท่า')).toEqual(['สควอต', 'ลันจ์', 'วิดพื้น', 'แพลงก์', 'ซิตอัพ', 'กลูตบริดจ์'])
  choose('คาร์ดิโอ')
  expect(namesIn('เลือกท่า')).toEqual(['จัมปิงแจ็ก', 'เมาน์เทนไคลเมอร์', 'เบอร์พี'])
  choose('ฟรีเวท')
  expect(namesIn('เลือกท่า')).toEqual(['เดดลิฟต์', 'ไบเซปเคิร์ล', 'โชลเดอร์เพรส'])
  choose('มวย')
  expect(namesIn('เลือกท่า')).toEqual([
    'ท่ายืนและตั้งการ์ด', 'แย็บ', 'หมัดตรง', 'ฮุกหน้า', 'ฮุกหลัง', 'อัปเปอร์คัตหน้า', 'อัปเปอร์คัตหลัง',
  ])
})

it('เปลี่ยนหมวดแล้วเปิดท่าแรกของหมวด ส่วนกดหมวดเดิมซ้ำท่าไม่เปลี่ยน', async () => {
  await open()
  choose('มวย')
  expect(heading()).toBe('ท่ายืนและตั้งการ์ด Boxing stance')
  expect(screen.getByRole('radio', { name: 'ท่ายืนและตั้งการ์ด' })).toBeChecked()
  choose('บอดี้เวท')
  expect(heading()).toBe('สควอต Squat')
  choose('แพลงก์')
  choose('บอดี้เวท')
  expect(heading()).toBe('แพลงก์ Plank')
  expect(screen.getByRole('radio', { name: 'บอดี้เวท' })).toBeChecked()
})

it('เปลี่ยนท่าได้ครบทุกท่า และท่าที่เลือกไม่หลุดเมื่อกดซ้ำ', async () => {
  await open()
  for (const { nameTh, nameEn, category } of exercises) {
    choose(CATEGORIES.find((c) => c.id === category)!.nameTh)
    choose(nameTh)
    choose(nameTh)
    expect(screen.getByRole('radio', { name: nameTh })).toBeChecked()
    expect(heading()).toBe(`${nameTh} ${nameEn}`)
    expect(screen.getByRole('img', { name: new RegExp(nameTh) })).toBeInTheDocument()
  }
})

it('จำการ์ดที่เลือกไว้เมื่อเปลี่ยนหมวดและท่าไปมา', async () => {
  await open()
  choose('มวย')
  choose('ถนัดซ้าย')
  choose('บอดี้เวท')
  choose('วิดพื้น')
  choose('มวย')
  expect(screen.getByRole('radio', { name: 'ถนัดซ้าย' })).toBeChecked()
})
