import { expect, it } from 'vitest'
import { NO_FILTERS } from '../exercises/search'
import type { Filters } from '../exercises/search'
import { readFilters, writeFilters } from './filters'

const read = (search: string) => readFilters(new URLSearchParams(search))

it('ตัวกรองทุกข้อไปกลับผ่าน URL ได้ครบ', () => {
  const all: Filters = {
    category: 'cardio', query: 'เบอร์พี & 1-2', favorite: true, muscle: 'glutes', equipment: 'none', difficulty: 'hard',
  }
  expect(read(writeFilters(all).toString())).toEqual(all)
})

it('ไม่ได้กรองอะไร URL ไม่มีค่าต่อท้าย', () => {
  expect(writeFilters(NO_FILTERS).toString()).toBe('')
  expect(writeFilters({ ...NO_FILTERS, query: '  ' }).toString()).toBe('')
  expect(read('')).toEqual(NO_FILTERS)
})

it.each(['yoga', 'toString', '', 'Cardio'])('ค่าที่ไม่รู้จัก "%s" นับเป็นไม่กรอง โดยข้ออื่นยังใช้ได้', (bad) => {
  expect(read(`category=${bad}&muscle=${bad}&equipment=${bad}&difficulty=hard`)).toEqual({ ...NO_FILTERS, difficulty: 'hard' })
})

it.each(['', '0', 'true', 'squat'])('favorite=%s ไม่ใช่ค่าที่เว็บเขียน นับเป็นไม่กรอง', (bad) => {
  expect(read(`favorite=${bad}`)).toEqual(NO_FILTERS)
})
