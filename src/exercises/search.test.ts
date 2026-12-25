import { describe, expect, it } from 'vitest'
import { exercises } from '.'
import { filterExercises, groupByCategory, NO_FILTERS } from './search'
import type { Filters } from './search'

const find = (f: Partial<Filters>) => filterExercises(exercises, { ...NO_FILTERS, ...f })
const names = (f: Partial<Filters>) => find(f).map((e) => e.nameTh)

describe('filterExercises', () => {
  it('ไม่กรองอะไรได้ครบทุกท่าตามลำดับเดิม', () => {
    expect(find({})).toEqual(exercises)
  })

  it('เลือกหมวดได้เฉพาะท่าในหมวดนั้น', () => {
    expect(names({ category: 'cardio' })).toEqual(['จัมปิงแจ็ก', 'เมาน์เทนไคลเมอร์', 'เบอร์พี'])
  })

  it.each(['squat', '  SQUAT ', 'สควอต', ' สควอต'])('ค้นหา "%s" เจอสควอต', (query) => {
    expect(names({ query })).toEqual(['สควอต'])
  })

  it('ค้นหา "jab" เจอแย็บและทุกคอมโบที่มีแย็บ', () => {
    expect(names({ query: 'jab' })).toEqual(['แย็บ', 'ฟุตเวิร์กกับแย็บ', 'คอมโบ 1-2', 'คอมโบ 1-2-3', 'คอมโบ 1-2-หลบ-2'])
  })

  it.each([
    ['push up', 'วิดพื้น'], ['pushup', 'วิดพื้น'], ['jab-cross-hook', 'คอมโบ 1-2-3'], ['jab  cross  hook', 'คอมโบ 1-2-3'],
    ['คอมโบ 1 2 3', 'คอมโบ 1-2-3'],
  ])('พิมพ์ขีดหรือเว้นวรรคไม่ตรงก็ยังเจอ: "%s"', (query, name) => {
    expect(names({ query })).toEqual([name])
  })

  it.each(['row', 'โรว์', 'Row'])('ค้นหา "%s" เจอท่าโรว์ทั้งสองท่า', (query) => {
    expect(names({ query })).toEqual(['ดัมเบลโรว์', 'บาร์เบลโรว์'])
  })

  it('กรองปีกหลังเจอท่าโรว์ทั้งสองท่า', () => {
    expect(names({ muscle: 'lats' })).toEqual(['ดัมเบลโรว์', 'บาร์เบลโรว์'])
  })

  it.each([
    ['lowerBack', ['ซูเปอร์แมน', 'เดดลิฟต์'], 'โรมาเนียนเดดลิฟต์'],
    ['hamstrings', ['เดดลิฟต์', 'โรมาเนียนเดดลิฟต์'], 'ซูเปอร์แมน'],
    ['calves', ['เขย่งปลายเท้า'], undefined],
  ] as const)('กรอง %s เจอท่าที่เพิ่มมาเพื่อมัดนี้เป็นท่าหลักก่อน', (muscle, main, helper) => {
    const found = names({ muscle })
    expect(found.slice(0, main.length)).toEqual(main)
    if (helper) expect(found.slice(main.length)).toContain(helper)
  })

  it('ค้นหา "deadlift" เจอทั้งเดดลิฟต์และโรมาเนียนเดดลิฟต์', () => {
    expect(names({ query: 'deadlift' })).toEqual(['เดดลิฟต์', 'โรมาเนียนเดดลิฟต์'])
    expect(names({ query: 'romanian' })).toEqual(['โรมาเนียนเดดลิฟต์'])
  })

  it.each([
    ['slip', ['หลบซ้าย/ขวา', 'คอมโบ 1-2-หลบ-2']], ['หลบ', ['หลบซ้าย/ขวา', 'มุดหลบ', 'คอมโบ 1-2-หลบ-2']],
    ['หลบซ้าย', ['หลบซ้าย/ขวา']], ['weave', ['มุดหลบ']], ['มุดหลบ', ['มุดหลบ']],
    ['high guard', ['ปิดการ์ด']], ['ปิดการ์ด', ['ปิดการ์ด']],
  ])('ค้นหา "%s" เจอท่าป้องกัน', (query, found) => {
    expect(names({ query })).toEqual(found)
  })

  it('ช่องค้นหาที่มีแต่ช่องว่างไม่กรองอะไร ส่วนคำที่ไม่มีได้รายการว่าง', () => {
    expect(find({ query: '   ' })).toEqual(exercises)
    expect(find({ query: 'โยคะ' })).toEqual([])
  })

  it('กรองก้นได้ทั้งท่าที่ใช้เป็นกล้ามเนื้อหลักและรอง โดยท่าหลักขึ้นก่อน', () => {
    const found = find({ muscle: 'glutes' })
    const primary = exercises.filter((e) => e.primary.includes('glutes'))
    const secondary = exercises.filter((e) => e.secondary.includes('glutes'))
    expect(primary.length).toBeGreaterThan(0)
    expect(secondary.length).toBeGreaterThan(0)
    expect(found).toEqual([...primary, ...secondary])
  })

  it('กรองอุปกรณ์และความยากได้', () => {
    expect(names({ equipment: 'barbell' })).toEqual(['เดดลิฟต์', 'บาร์เบลโรว์', 'โรมาเนียนเดดลิฟต์'])
    expect(names({ equipment: 'dumbbells' })).toEqual(['ไบเซปเคิร์ล', 'โชลเดอร์เพรส', 'ดัมเบลโรว์'])
    expect(names({ difficulty: 'hard' })).toEqual(['เบอร์พี', 'เดดลิฟต์', 'คอมโบ 1-2-หลบ-2'])
  })

  it('ตัวกรองหลายตัวต้องตรงทุกข้อพร้อมกัน', () => {
    expect(names({ muscle: 'glutes', difficulty: 'hard' })).toEqual(['เดดลิฟต์', 'เบอร์พี'])
    expect(names({ muscle: 'glutes', difficulty: 'hard', equipment: 'none' })).toEqual(['เบอร์พี'])
    expect(names({ muscle: 'glutes', difficulty: 'hard', equipment: 'none', category: 'boxing' })).toEqual([])
    expect(names({ query: 'hook', category: 'boxing' })).toEqual(['ฮุกหน้า', 'ฮุกหลัง'])
  })

  it('ไม่แก้รายการเดิม', () => {
    const before = [...exercises]
    find({ muscle: 'glutes' })
    expect(exercises).toEqual(before)
  })
})

describe('groupByCategory', () => {
  it('แบ่งครบ 5 กลุ่มตามลำดับหมวด จำนวน 8/3/6/10/4', () => {
    expect(groupByCategory(exercises).map((g) => [g.category, g.items.length])).toEqual([
      ['bodyweight', 8], ['cardio', 3], ['freeWeight', 6], ['boxing', 10], ['shadowBoxing', 4],
    ])
  })

  it('ลำดับหมวดคงเดิมแม้ท่าหลักของหมวดหลังขึ้นก่อน และข้ามหมวดที่ว่าง', () => {
    const groups = groupByCategory(find({ muscle: 'glutes', difficulty: 'hard' }))
    expect(groups.map((g) => [g.category, g.items.map((e) => e.nameTh)])).toEqual([
      ['cardio', ['เบอร์พี']], ['freeWeight', ['เดดลิฟต์']],
    ])
    expect(groupByCategory([])).toEqual([])
  })
})
