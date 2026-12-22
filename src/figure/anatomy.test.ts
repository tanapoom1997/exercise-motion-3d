// @vitest-environment node
import { Vector3 } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { solvePose, symmetric } from '../rig/solve'
import { BALL_Y, STANDING_HIP } from '../rig/skeleton'
import { readModel, testBody, tissuesOf } from '../test/body'
import { MUSCLES } from './parts'

const body = await testBody()
const { position, normal, skinIndex, skinWeight, paint } = body.geometry.attributes
const index = body.geometry.index!.array

describe('ไฟล์โมเดล', () => {
  it('มีกล้ามเนื้อครบ 14 มัดทั้งสองข้าง', () => {
    const count = new Map<string, number>()
    tissuesOf(body).forEach((t, k) => {
      const key = t + (position.getX(k) > 0 ? 'L' : 'R')
      count.set(key, (count.get(key) ?? 0) + 1)
    })
    expect(MUSCLES).toHaveLength(14)
    for (const muscle of MUSCLES) for (const side of 'LR') expect(count.get(muscle + side) ?? 0, muscle + side).toBeGreaterThan(200)
  })

  it('ทุกจุดผูกกับกระดูกที่มีอยู่ น้ำหนักรวมเป็น 1 และค่าผิวใช้ได้', () => {
    let bad = 0
    for (let k = 0; k < position.count; k++) {
      const weights = [0, 1, 2, 3].map((j) => skinWeight.getComponent(k, j))
      const joints = [0, 1, 2, 3].map((j) => skinIndex.getComponent(k, j))
      if (Math.abs(weights.reduce((s, w) => s + w, 0) - 1) > 1e-6) bad++
      if (joints.some((j) => j >= body.bones.length)) bad++
      if (paint.getZ(k) < 0 || paint.getX(k) > 18) bad++
      if (![position.getX(k), position.getY(k), position.getZ(k)].every(Number.isFinite)) bad++
    }
    expect(bad).toBe(0)
  })

  it('ผิวหันออกด้านนอกทั้งข้างซ้ายและข้างที่สะท้อน', () => {
    const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
    const agree = [0, 0]
    for (let t = 0; t < index.length; t += 3) {
      a.fromBufferAttribute(position, index[t])
      b.fromBufferAttribute(position, index[t + 1]).sub(a)
      c.fromBufferAttribute(position, index[t + 2]).sub(a)
      n.fromBufferAttribute(normal, index[t])
      if (b.cross(c).dot(n) > 0) agree[t < index.length / 2 ? 0 : 1]++
    }
    for (const side of agree) expect(side / (index.length / 6)).toBeGreaterThan(0.97)
  })

  it('จุดหมุนของกระดูกตรงกับข้อต่อของท่า', () => {
    const { joints } = solvePose(symmetric({
      pelvis: { pos: [0, STANDING_HIP, 0], pitch: 0 }, abdomen: 0, chest: 0, neck: 0,
      arm: { kind: 'angles', out: 0, fwd: 0, elbow: 0 }, leg: { ball: [0.095, BALL_Y, 0.13], pitch: 0, knee: [0, 0, 1] },
    }))
    const pairs = { pelvis: 'pelvis', chest: 'chest', head: 'head', upperArmL: 'shoulderL', forearmR: 'elbowR', handL: 'wristL', thighR: 'hipR', shinL: 'kneeL', footR: 'ankleR', toesL: 'ballL' } as const
    for (const [bone, joint] of Object.entries(pairs) as [keyof typeof pairs, (typeof pairs)[keyof typeof pairs]][]) {
      const { rest } = body.bones.find(({ name, side = '' }) => name + side === bone)!
      expect(rest.distanceTo(joints[joint]), bone).toBeLessThan(0.002)
    }
  })

  it('เล็กพอสำหรับมือถือ และระบุที่มาในไฟล์', () => {
    expect(readModel().byteLength).toBeLessThan(3_200_000)
    expect(position.count).toBeLessThan(135_000)
    expect(new TextDecoder().decode(readModel().slice(0, 2000))).toContain(
      'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International')
  })
})

describe('loadBody', () => {
  const fetched = vi.fn<typeof fetch>()
  beforeEach(() => {
    vi.resetModules()
    vi.stubGlobal('fetch', fetched)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    fetched.mockReset()
  })

  it('โหลดครั้งเดียวแล้วใช้ร่วมกัน', async () => {
    fetched.mockImplementation(async () => new Response(readModel()))
    const { loadBody } = await import('./anatomy')
    const [a, b] = await Promise.all([loadBody(), loadBody()])
    expect(a).toBe(b)
    expect(a.geometry.attributes.position.count).toBe(position.count)
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['เครือข่ายล่ม', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['ไม่พบไฟล์', async () => new Response('', { status: 404 })],
    ['ไฟล์เสีย', async () => new Response('not a model')],
  ])('%sแล้วแจ้งข้อผิดพลาด และเรียกใหม่ได้', async (_name, broken) => {
    fetched.mockImplementationOnce(broken)
    fetched.mockImplementation(async () => new Response(readModel()))
    const { loadBody } = await import('./anatomy')
    await expect(loadBody()).rejects.toThrow()
    await expect(loadBody()).resolves.toHaveProperty('geometry')
  })
})
