import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { App } from './App'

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

it('เปลี่ยนท่าได้ครบทุกท่า และท่าที่เลือกไม่หลุดเมื่อกดซ้ำ', async () => {
  render(<App />)
  await screen.findByRole('img', { name: /สควอต/ })
  const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }))
  for (const [nameTh, nameEn] of [['วิดพื้น', 'Push-up'], ['หมัดตรง', 'Cross'], ['สควอต', 'Squat']]) {
    choose(nameTh)
    choose(nameTh)
    expect(screen.getByRole('radio', { name: nameTh })).toBeChecked()
    expect(screen.getByRole('heading', { level: 2, name: `${nameTh} ${nameEn}` })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: new RegExp(nameTh) })).toBeInTheDocument()
  }
})

it('จำการ์ดที่เลือกไว้เมื่อเปลี่ยนท่าไปมา', async () => {
  render(<App />)
  await screen.findByRole('img', { name: /สควอต/ })
  const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }))
  choose('หมัดตรง')
  choose('ถนัดซ้าย')
  choose('วิดพื้น')
  choose('หมัดตรง')
  expect(screen.getByRole('radio', { name: 'ถนัดซ้าย' })).toBeChecked()
})
