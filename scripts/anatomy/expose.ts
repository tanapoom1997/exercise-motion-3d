import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import type { Mesh } from './mesh.ts'
import { bvhOf, merge, mirror, neighborsOf } from './mesh.ts'
import { exposure } from './surface.ts'

type Job = { poses: Float32Array[]; index: Uint32Array; mine: number[] }

if (!isMainThread && parentPort) {
  const { poses, index, mine } = workerData as Job
  const [rest, ...moved] = poses.map((p): Mesh => ({ p, i: index }))
  const light = exposure(rest, bvhOf(merge([rest, mirror(rest)])), { vertices: mine })
  let hidden = mine.filter((k) => light[k] < 0)
  // จุดที่ซ่อนอยู่ในท่าแรกอาจโผล่ออกมาตอนขยับ
  for (const m of moved) {
    const now = exposure(m, bvhOf(merge([m, mirror(m)])), { vertices: hidden, rays: 24 })
    for (const k of hidden) light[k] = now[k]
    hidden = hidden.filter((k) => light[k] < 0)
  }
  parentPort.postMessage(mine.map((k) => light[k]))
}

/** ความสว่างของทุกจุดโดยแบ่งคิดหลาย thread ติดลบคือจุดที่ไม่โผล่ให้เห็นในท่าไหนเลย เงาคิดจากท่าแรก */
export async function exposeAll(poses: Float32Array[], index: Uint32Array): Promise<Float32Array> {
  const count = poses[0].length / 3
  const lanes = Math.max(1, Math.min(6, availableParallelism() - 2))
  const out = new Float32Array(count)
  await Promise.all(Array.from({ length: lanes }, async (_, lane) => {
    const mine = Array.from({ length: Math.ceil((count - lane) / lanes) }, (_, k) => k * lanes + lane)
    const done = await new Promise<number[]>((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { poses, index, mine } satisfies Job })
      worker.once('message', resolve)
      worker.once('error', reject)
    })
    mine.forEach((k, j) => { out[k] = done[j] })
  }))
  // เกลี่ยเงากับจุดข้างเคียงที่มองเห็น ไม่ให้เป็นปื้นตามสามเหลี่ยม
  const near = neighborsOf({ p: poses[0], i: index })
  for (let round = 0; round < 2; round++) {
    const old = out.slice()
    near.forEach((list, k) => {
      const seen = list.filter((j) => old[j] >= 0)
      if (old[k] >= 0 && seen.length > 0) out[k] = old[k] / 2 + seen.reduce((s, j) => s + old[j], 0) / seen.length / 2
    })
  }
  return out
}
