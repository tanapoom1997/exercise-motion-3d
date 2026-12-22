// @vitest-environment node
import { expect, it } from 'vitest'
import { weigh } from './rig.ts'

it('จุดที่ซ้อนกันบนรอยต่อสีได้น้ำหนักเท่ากัน ผิวจึงไม่แยกเมื่อขยับ', () => {
  // สองสามเหลี่ยมใช้ขอบ 1–2 ร่วมกัน แต่เก็บจุดแยกกัน (3 ซ้อน 1 และ 4 ซ้อน 2)
  const mesh = {
    p: new Float32Array([0, 0, 0, 0.05, 0, 0, 0.05, 0.05, 0, 0.05, 0, 0, 0.05, 0.05, 0, 0.1, 0, 0]),
    i: new Uint32Array([0, 1, 2, 3, 5, 4]),
  }
  const weights = weigh(mesh, [
    { bone: 'pelvis', samples: new Float32Array([-0.01, 0, 0]) },
    { bone: 'thigh', samples: new Float32Array([0.11, 0, 0]) },
  ])
  expect(weights[3].pelvis).toBeCloseTo(weights[1].pelvis!, 6)
  expect(weights[4].pelvis).toBeCloseTo(weights[2].pelvis!, 6)
  // จุดปลายยังตามกระดูกที่อยู่ใกล้
  expect(weights[0].pelvis).toBeGreaterThan(weights[1].pelvis!)
  expect(weights[5].thigh).toBeGreaterThan(weights[1].thigh!)
})
