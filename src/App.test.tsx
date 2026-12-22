import { render, screen } from '@testing-library/react'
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

it('แสดงชื่อเว็บและตัวละครทำสควอต', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: 'คลังท่าออกกำลังกาย 3D' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 2, name: /สควอต.*Squat/ })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /สควอต/ })).toBeInTheDocument()
})
