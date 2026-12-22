import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { App } from './App'

it('แสดงชื่อเว็บ', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'คลังท่าออกกำลังกาย 3D' })).toBeInTheDocument()
})
