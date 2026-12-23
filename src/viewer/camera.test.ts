// @vitest-environment node
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { exercises } from '../exercises'
import { Figure } from '../figure/Figure'
import { samplePose } from '../rig/solve'
import { COLORS, posedPoints, propPoints, propsIn, testBody } from '../test/body'
import { fitDistance, motionBounds, viewDirection } from './camera'

const body = await testBody()

describe('motionBounds', () => {
  it.each(exercises.map((e) => [e.nameEn, e] as const))('ครอบผิวตัวละครและอุปกรณ์ตลอดรอบโดยไม่เผื่อเกิน 30 ซม. ต่อด้าน: %s', (_, { keyframes, equipment }) => {
    const bounds = motionBounds(keyframes, equipment)
    const actual = new Box3()
    const figure = new Figure(COLORS, body)
    figure.setProp(equipment)
    // ถี่พอให้เจอจุดสูงสุดของการกระโดด และเยื้องจากเวลาที่ motionBounds ใช้ เพื่อจับช่วงที่กรอบมองข้าม
    for (let i = 0; i < 24; i++) {
      figure.apply(samplePose(keyframes, (i + 0.5) / 24))
      for (const p of [...posedPoints(figure), ...propsIn(figure).flatMap(propPoints)]) actual.expandByPoint(p)
    }
    expect(bounds.min.y).toBe(0)
    for (const axis of ['x', 'y', 'z'] as const) {
      expect(bounds.max[axis] - actual.max[axis], `max ${axis}`).toBeGreaterThanOrEqual(0)
      expect(bounds.max[axis] - actual.max[axis], `max ${axis}`).toBeLessThan(0.3)
      if (axis === 'y') continue
      expect(actual.min[axis] - bounds.min[axis], `min ${axis}`).toBeGreaterThanOrEqual(0)
      expect(actual.min[axis] - bounds.min[axis], `min ${axis}`).toBeLessThan(0.3)
    }
  })
})

describe('fitDistance', () => {
  it.each([
    ['จอกว้าง', 1.8], ['จอมือถือ', 0.75], ['จอแคบมาก', 0.4],
  ])('เห็นครบทั้งกล่องพอดีจอ: %s', (_, aspect) => {
    const bounds = new Box3(new Vector3(-0.5, 0, -0.6), new Vector3(0.5, 1.9, 0.9))
    for (const view of ['front', 'side', 'back', 'threeQuarter'] as const) {
      const direction = viewDirection(view)
      const camera = new PerspectiveCamera(30, aspect)
      const center = bounds.getCenter(new Vector3())
      camera.position.copy(center).addScaledVector(direction, fitDistance(bounds, direction, 30, aspect))
      camera.lookAt(center)
      camera.updateMatrixWorld()
      const edge = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const corner = new Vector3(
          i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z)
        corner.project(camera)
        return Math.max(Math.abs(corner.x), Math.abs(corner.y))
      })
      expect(Math.max(...edge), view).toBeCloseTo(1, 5)
    }
  })
})

it('แต่ละมุมมองจากด้านที่ถูกต้องและอยู่เหนือพื้น', () => {
  expect(viewDirection('front').z).toBeGreaterThan(0.9)
  expect(viewDirection('back').z).toBeLessThan(-0.9)
  expect(viewDirection('side').x).toBeGreaterThan(0.9)
  for (const view of ['front', 'side', 'back', 'threeQuarter'] as const) {
    expect(viewDirection(view).y).toBeGreaterThan(0)
    expect(viewDirection(view).length()).toBeCloseTo(1, 6)
  }
})
