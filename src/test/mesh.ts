/** ตัวช่วยตรวจผิวสามเหลี่ยม ใช้เฉพาะในเทสต์ */
import { MathUtils } from 'three'
import { FADE } from '../figure/body'
import type { BodyPart } from '../figure/body'

/** จุดนั้นมีสีของมัดตัวเองแค่ไหนเมื่อเน้นเฉพาะมัดนั้น 1 คือเต็ม 0 คือสีผิว */
export const muscleWeight = (part: BodyPart, i: number) =>
  MathUtils.smoothstep(Math.min(part.edge[i], part.gap[i] - 2 * FADE), -FADE, FADE)

/** ปัญหาที่ทำให้ผิวไม่ปิด: ขอบที่ไม่มีสามเหลี่ยมอีกด้านมาประกบ และค่าที่ไม่ใช่ตัวเลข */
export function meshProblems(positions: ArrayLike<number>, index: ArrayLike<number>): string[] {
  const problems: string[] = []
  if (index.length === 0) problems.push('ไม่มีสามเหลี่ยม')
  if (!Array.from(positions).every(Number.isFinite)) problems.push('มีตำแหน่งที่ไม่ใช่ตัวเลข')

  const balance = new Map<string, number>()
  for (let t = 0; t < index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = index[t + e]
      const b = index[t + ((e + 1) % 3)]
      const key = a < b ? `${a}-${b}` : `${b}-${a}`
      balance.set(key, (balance.get(key) ?? 0) + (a < b ? 1 : -1))
    }
  }
  const open = [...balance.values()].filter((n) => n !== 0).length
  if (open > 0) problems.push(`ขอบเปิด ${open} เส้น`)
  return problems
}

/** ปริมาตร เป็นบวกเมื่อสามเหลี่ยมหันออกด้านนอก */
export function signedVolume(p: ArrayLike<number>, index: ArrayLike<number>): number {
  let volume = 0
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3]
    volume += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1])
      + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2])
      + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])
  }
  return volume / 6
}
