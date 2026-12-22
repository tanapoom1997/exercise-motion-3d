import { describe, expect, it } from 'vitest'
import { getBody, MUSCLES } from './body'
import type { BodyPart, Muscle } from './body'
import { meshProblems, signedVolume } from '../test/mesh'

const vertices = (part: BodyPart) => part.position.count

describe('ผิวร่างกาย', () => {
  it('ทุกชิ้นเป็นผิวปิดที่หันออกด้านนอก', () => {
    for (const part of getBody()) {
      expect(meshProblems(part.position.array, part.index.array), part.name).toEqual([])
      expect(signedVolume(part.position.array, part.index.array), part.name).toBeGreaterThan(0)
    }
  })

  it('มีชิ้นส่วนครบทุกท่อน โดยแขนขาเก็บเฉพาะข้างซ้าย', () => {
    const segments = new Set(getBody().map((p) => p.segment))
    expect([...segments].sort()).toEqual([
      'abdomen', 'chest', 'foot', 'forearm', 'hand', 'head', 'neck', 'pelvis', 'shin', 'thigh', 'toes', 'upperArm',
    ])
  })

  it('กล้ามเนื้อทั้ง 14 มัดมีจุดบนผิวอย่างน้อย 20 จุด', () => {
    const count = new Map<Muscle, number>()
    for (const part of getBody()) {
      for (let i = 0; i < vertices(part); i++) {
        const muscle = part.muscle[i]
        if (part.weight[i] > 0.5) count.set(MUSCLES[muscle], (count.get(MUSCLES[muscle]) ?? 0) + 1)
      }
    }
    expect(MUSCLES).toHaveLength(14)
    for (const muscle of MUSCLES) expect(count.get(muscle) ?? 0, muscle).toBeGreaterThanOrEqual(20)
  })

  it('สร้างครั้งเดียว และจำนวนจุดรวมไม่มากเกินสำหรับมือถือ', () => {
    expect(getBody()).toBe(getBody())
    const total = getBody().reduce((sum, part) => sum + vertices(part), 0)
    expect(total).toBeLessThan(40_000)
  })
})
