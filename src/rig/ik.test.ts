import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { solveTwoBone } from './ik'

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

describe('solveTwoBone', () => {
  it('รักษาความยาวกระดูกและงอไปทาง pole', () => {
    const root = v(0.1, 0.9, 0)
    const target = v(0.15, 0.3, 0.1)
    const r = solveTwoBone(root, target, v(0, 0, 1), 0.42, 0.4)
    expect(r.mid.distanceTo(root)).toBeCloseTo(0.42, 6)
    expect(r.end.distanceTo(r.mid)).toBeCloseTo(0.4, 6)
    expect(r.end.distanceTo(target)).toBeLessThan(1e-6)
    expect(r.overreach).toBe(0)
    const straight = root.clone().lerp(target, 0.5)
    expect(r.mid.clone().sub(straight).z).toBeGreaterThan(0.05)
  })

  it('เหยียดตรงและบอกระยะที่ขาดเมื่อเป้าหมายไกลเกิน', () => {
    const r = solveTwoBone(v(0, 0, 0), v(0, -1, 0), v(0, 0, 1), 0.42, 0.42)
    expect(r.overreach).toBeCloseTo(0.16, 6)
    expect(r.end.distanceTo(v(0, -0.84, 0))).toBeLessThan(1e-6)
    expect(r.mid.distanceTo(v(0, -0.42, 0))).toBeLessThan(1e-6)
  })

  it('บอกระยะที่ขาดเมื่อเป้าหมายใกล้เกินกว่าจะพับถึง', () => {
    const r = solveTwoBone(v(0, 0, 0), v(0, -0.01, 0), v(0, 0, 1), 0.29, 0.26)
    expect(r.overreach).toBeCloseTo(0.02, 6)
    expect(r.end.distanceTo(v(0, -0.03, 0))).toBeLessThan(1e-6)
  })

  it.each([
    ['เป้าหมายซ้อนจุดเริ่ม', v(0, 0, 0), v(0, 0, 1), 0.26],
    ['เป้าหมายซ้อนจุดเริ่มและกระดูกยาวเท่ากัน', v(0, 0, 0), v(0, 0, 1), 0.29],
    ['pole ขนานกับแนวเป้าหมาย', v(0, 0, 0.5), v(0, 0, 1), 0.26],
    ['pole ขนานกับแนวเป้าหมายบนแกน X', v(0.5, 0, 0), v(-1, 0, 0), 0.26],
    ['pole เป็นศูนย์', v(0, -0.5, 0), v(0, 0, 0), 0.26],
  ])('ไม่เกิด NaN เมื่อ%s', (_name, target, pole, l2) => {
    const r = solveTwoBone(v(0, 0, 0), target, pole, 0.29, l2)
    for (const p of [r.mid, r.end]) expect(p.toArray().every(Number.isFinite)).toBe(true)
    expect(Number.isFinite(r.overreach)).toBe(true)
    expect(r.mid.length()).toBeCloseTo(0.29, 6)
    expect(r.end.distanceTo(r.mid)).toBeCloseTo(l2, 6)
  })
})
