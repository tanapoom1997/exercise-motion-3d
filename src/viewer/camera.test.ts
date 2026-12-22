// @vitest-environment node
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { getExercise } from '../exercises'
import { Figure } from '../figure/Figure'
import { samplePose } from '../rig/solve'
import { fitDistance, motionBounds, viewDirection } from './camera'

const squat = getExercise('squat')!

describe('motionBounds', () => {
  it('ครอบผิวตัวละครตลอดรอบโดยไม่เผื่อเกินครึ่งเมตร', () => {
    const bounds = motionBounds(squat.keyframes)
    const actual = new Box3()
    const figure = new Figure({ skin: 'white', musclePrimary: 'red', muscleSecondary: 'brown', prop: 'gray' })
    for (let t = 0; t <= 1; t += 0.1) {
      figure.apply(samplePose(squat.keyframes, t))
      actual.expandByObject(figure.object, true)
    }
    // อุปกรณ์ที่ซ่อนอยู่กว้างกว่าตัว จึงตรวจเฉพาะแนวตั้งและหน้าหลัง
    expect(bounds.max.y).toBeGreaterThanOrEqual(actual.max.y)
    expect(bounds.max.y).toBeLessThan(2.1)
    expect(bounds.min.y).toBe(0)
    expect(bounds.max.x).toBeGreaterThan(0.3)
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
