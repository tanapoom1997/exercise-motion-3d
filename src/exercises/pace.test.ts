// @vitest-environment node
import { expect, it } from 'vitest'
import { easedTime } from './pace'

it('เวลาที่ถึงแต่ละระยะ ออกตัวและหยุดนุ่มนวล โดยปลายทั้งสองตรงพอดี', () => {
  expect(easedTime(0)).toBe(0)
  expect(easedTime(1)).toBe(1)
  for (const u of [0.1, 0.25, 0.5, 0.8]) expect(easedTime(u * u * (3 - 2 * u))).toBeCloseTo(u, 9)
})
