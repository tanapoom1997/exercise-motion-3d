// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { Hand } from '../rig/types'
import { COLORS, gapToProp, ownersOf, posedPoints, propPoints, propsIn, testBody } from '../test/body'
import { getExercise } from './index'

const body = await testBody()
const HAND = /^(hand|thumb|index|middle|ring|little)/
const owners = ownersOf(body)
/** จุดบนผิวทุกจุดยกเว้นมือ หาไว้ครั้งเดียวเพราะมีแสนกว่าจุด */
const BODY_SKIN = owners.flatMap((name, k) => (HAND.test(name) ? [] : [k]))
const STEPS = 32
const TIMES = Array.from({ length: STEPS }, (_, i) => i / STEPS)

/** ทิศที่ฝ่ามือหันเมื่อแขนห้อยหรือชู: คว่ำมือตอนแขนห้อยหันไปข้างหลัง ส่วนตอนชูแขนหันไปข้างหน้า */
const CASES: [string, Hand, number][] = [
  ['deadlift', 'gripOver', -1],
  ['biceps-curl', 'gripUnder', 1],
  ['shoulder-press', 'gripOver', 1],
]

describe.each(CASES)('อุปกรณ์ในท่า %s', (id, hand, palmZ) => {
  const { keyframes, equipment, contacts } = getExercise(id)!
  const figure = new Figure(COLORS, body)
  figure.setProp(equipment)

  it('ไม่ทะลุตัวละคร ไม่จมพื้น และไม่ชนกันเอง', () => {
    for (const t of TIMES) {
      figure.apply(samplePose(keyframes, t))
      const props = propsIn(figure)
      const skin = posedPoints(figure, BODY_SKIN)
      for (const prop of props) {
        expect(gapToProp(prop, skin), `${prop.name} ห่างผิว t=${t}`).toBeGreaterThan(0.002)
        expect(Math.min(...propPoints(prop).map((p) => p.y)), `${prop.name} เหนือพื้น t=${t}`).toBeGreaterThan(-0.002)
      }
      if (props.length === 2) expect(gapToProp(props[0], propPoints(props[1])), `ชนกัน t=${t}`).toBeGreaterThan(0.03)
    }
  })

  it('นิ้วโอบด้ามอยู่ทุกช่วง ไม่จมเข้าไปในด้ามและไม่ลอยห่าง', () => {
    for (const t of [0, 0.25, 0.42]) {
      figure.apply(samplePose(keyframes, t))
      const points = posedPoints(figure)
      const [prop] = propsIn(figure)
      for (const finger of ['thumb', 'index', 'middle', 'ring', 'little']) {
        const gap = gapToProp(prop, points.filter((_, k) => owners[k].startsWith(finger) && owners[k].endsWith('L')))
        expect(gap, `${finger} t=${t}`).toBeGreaterThan(-0.002)
        expect(gap, `${finger} t=${t}`).toBeLessThan(0.003)
      }
    }
  })

  it('จับด้วยแบบมือที่ถูกต้องตลอดรอบ และฝ่ามือหันถูกทาง', () => {
    for (const { pose } of keyframes) expect([pose.armL.hand, pose.armR.hand]).toEqual([hand, hand])
    const pose = samplePose(keyframes, 0)
    for (const [side, inward] of [['L', -1], ['R', 1]] as const) {
      expect(new Vector3(inward, 0, 0).applyQuaternion(pose.rotations[`hand${side}`]).z * palmZ).toBeGreaterThan(0.8)
    }
  })

  it('ปลายแขนบิดไม่เกินที่คนทำได้และไม่สะบัด', () => {
    const turns = Array.from({ length: 121 }, (_, i) => {
      const { rotations } = samplePose(keyframes, i / 120)
      return SIDES.map((s) => rotations[`forearm${s}`].clone().invert().multiply(rotations[`hand${s}`]))
    })
    turns.forEach((now, i) => now.forEach((q, side) => {
      expect(MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(q.w)))), `บิด ${i}`).toBeLessThan(100)
      if (i > 0) expect(MathUtils.radToDeg(q.angleTo(turns[i - 1][side])), `สะบัด ${i}`).toBeLessThan(8)
    }))
  })

  it('เท้าทั้งสองวางเต็มฝ่าเท้าตลอดรอบ', () => {
    expect(contacts.map((c) => [c.joint, c.from, c.to].join()).sort())
      .toEqual(['ankleL,0,1', 'ankleR,0,1', 'ballL,0,1', 'ballR,0,1'])
  })
})
