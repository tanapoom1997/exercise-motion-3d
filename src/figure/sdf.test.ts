import { describe, expect, it } from 'vitest'
import { belly, ellipsoid, roundCone, smoothMin, surfaceNets } from './sdf'
import { meshProblems, signedVolume } from '../test/mesh'

const CELL = 0.01
const radiusOf = (positions: Float32Array) => {
  const radii: number[] = []
  for (let i = 0; i < positions.length; i += 3) radii.push(Math.hypot(positions[i], positions[i + 1], positions[i + 2]))
  return { min: Math.min(...radii), max: Math.max(...radii) }
}

describe('รูปทรงพื้นฐาน', () => {
  it('ให้ค่าลบด้านใน ศูนย์ที่ผิว และบวกด้านนอก', () => {
    const egg = ellipsoid([1, 0, 0], [0.1, 0.2, 0.3])
    expect(egg.distance(1, 0, 0)).toBeLessThan(0)
    expect(egg.distance(1, 0.2, 0)).toBeCloseTo(0, 6)
    expect(egg.distance(1.2, 0, 0)).toBeGreaterThan(0.05)

    const limb = roundCone([0, 0, 0], [0, -0.4, 0], 0.05, 0.03)
    expect(limb.distance(0, 0.05, 0)).toBeCloseTo(0, 6)
    expect(limb.distance(0, -0.43, 0)).toBeCloseTo(0, 6)
    expect(limb.distance(0, -0.2, 0)).toBeLessThan(-0.03)
    expect(limb.distance(0.1, -0.2, 0)).toBeGreaterThan(0.05)
  })

  it('belly ทอดจากจุดเกาะหนึ่งถึงอีกจุด โดยกว้างตาม X และหนาตาม Z', () => {
    const muscle = belly([0, 0, 0], [0, -0.2, 0], 0.03, 0.02)
    for (const [x, y, z] of [[0, 0, 0], [0, -0.2, 0], [0.03, -0.1, 0], [0, -0.1, 0.02]]) {
      expect(muscle.distance(x, y, z)).toBeCloseTo(0, 6)
    }
  })

  it('หลอมผิวเฉพาะบริเวณที่สองทรงอยู่ใกล้กัน', () => {
    expect(smoothMin(0.1, 0.1, 0.02)).toBeLessThan(0.1)
    expect(smoothMin(0.1, 0.2, 0.02)).toBe(0.1)
    expect(smoothMin(0.2, 0.1, 0.02)).toBe(0.1)
  })
})

describe('surfaceNets', () => {
  const ball = ellipsoid([0, 0, 0], [0.1, 0.1, 0.1])
  const mesh = surfaceNets(ball.distance, ball.box, CELL)

  it('ทรงกลมเป็นผิวปิด หันออกด้านนอก และรัศมีคลาดไม่เกินหนึ่งช่องกริด', () => {
    expect(mesh.positions.length / 3).toBeGreaterThan(500)
    expect(meshProblems(mesh.positions, mesh.index)).toEqual([])
    const { min, max } = radiusOf(mesh.positions)
    expect(min).toBeGreaterThan(0.1 - CELL)
    expect(max).toBeLessThan(0.1 + CELL)
    expect(signedVolume(mesh.positions, mesh.index)).toBeCloseTo((4 / 3) * Math.PI * 0.1 ** 3, 4)
  })

  it('normal ยาวหนึ่งหน่วยและชี้ออกจากผิว', () => {
    for (let i = 0; i < mesh.positions.length; i += 3) {
      const [x, y, z] = mesh.positions.subarray(i, i + 3)
      const [nx, ny, nz] = mesh.normals.subarray(i, i + 3)
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 5)
      expect((x * nx + y * ny + z * nz) / Math.hypot(x, y, z)).toBeGreaterThan(0.99)
    }
  })

  it('กล่องที่พอดีผิวไม่ทำให้ผิวขาด', () => {
    const cone = roundCone([0, 0, 0], [0.05, -0.2, 0.03], 0.04, 0.02)
    const { positions, index } = surfaceNets(cone.distance, cone.box, CELL)
    expect(meshProblems(positions, index)).toEqual([])
  })
})
