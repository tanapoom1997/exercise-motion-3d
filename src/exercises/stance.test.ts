import { expect, it } from 'vitest'
import { mirrorKeyframes } from '../rig/solve'
import { hasStance, inStance } from './stance'
import { getExercise } from './index'

const cross = getExercise('cross')!
const squat = getExercise('squat')!

it('สลับการ์ดได้เฉพาะหมวดมวยและชกลม', () => {
  expect(hasStance(cross)).toBe(true)
  expect(hasStance({ ...cross, category: 'shadowBoxing' })).toBe(true)
  for (const category of ['bodyweight', 'cardio', 'freeWeight'] as const) {
    expect(hasStance({ ...squat, category })).toBe(false)
  }
})

it('ถนัดขวาคือข้อมูลเดิม และหมวดอื่นไม่กลับด้าน', () => {
  expect(inStance(cross, 'orthodox')).toBe(cross)
  expect(inStance(squat, 'southpaw')).toBe(squat)
})

it('ถนัดซ้ายกลับทั้งท่าและจุดที่วางพื้น ส่วนข้อมูลอื่นเหมือนเดิม', () => {
  const { keyframes, contacts, ...rest } = inStance(cross, 'southpaw')
  expect(keyframes).toEqual(mirrorKeyframes(cross.keyframes))
  expect(contacts).toEqual(cross.contacts.map((contact) => ({
    ...contact,
    joint: contact.joint.replace(/[LR]$/, (s) => (s === 'L' ? 'R' : 'L')),
    segment: contact.segment.replace(/[LR]$/, (s) => (s === 'L' ? 'R' : 'L')),
  })))
  expect({ ...cross, ...rest }).toEqual(cross)
})

it('จุดที่วางพื้นกลางลำตัวไม่ถูกเปลี่ยนชื่อ', () => {
  const lying = { ...cross, contacts: [{ joint: 'pelvis', segment: 'pelvis', from: 0, to: 1 } as const] }
  expect(inStance(lying, 'southpaw').contacts).toEqual(lying.contacts)
})
