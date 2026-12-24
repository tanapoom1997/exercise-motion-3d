// @vitest-environment node
import { build } from 'vite'
import type { Rolldown } from 'vite'
import { beforeAll, expect, it, vi } from 'vitest'

let chunks: Rolldown.OutputChunk[]
const modules = (some: Rolldown.OutputChunk[]) => some.flatMap((c) => c.moduleIds)

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'production')
  const result = await build({ logLevel: 'silent', build: { write: false, minify: false } })
  vi.unstubAllEnvs()
  chunks = [result].flat().flatMap((r) => ('output' in r ? r.output : [])).filter((f) => f.type === 'chunk')
}, 30_000)

it('หน้าสำหรับ dev ไม่ติดไปใน build จริง', () => {
  expect(modules(chunks).some((id) => id.endsWith('/src/App.tsx'))).toBe(true)
  expect(modules(chunks).filter((id) => id.includes('/src/dev/'))).toEqual([])
})

it('ไฟล์ที่โหลดตอนเปิดเว็บมีหน้าคลัง แต่ไม่มีตัววาด 3D ซึ่งตามมาทีหลัง', () => {
  // import แบบ static ต้องโหลดครบก่อนหน้าแรกขึ้น จึงนับรวมทั้งสาย
  const first = new Set(chunks.filter((c) => c.isEntry))
  for (const chunk of first) for (const name of chunk.imports) first.add(chunks.find((c) => c.fileName === name)!)
  const early = modules([...first])
  expect(early.some((id) => id.endsWith('/src/pages/Library.tsx'))).toBe(true)
  // ข้อมูลท่าใช้เวกเตอร์ของ three ได้ แต่ส่วนอื่นของ three ต้องไม่ติดมา
  expect(early.filter((id) => id.includes('/three/') && !id.includes('/three/src/math/') && !id.endsWith('/src/utils.js')
    && !id.endsWith('/src/constants.js'))).toEqual([])
  expect(early.filter((id) => /\/src\/(viewer|figure)\/(Stage|ExerciseViewer|thumbnails|Figure|anatomy)/.test(id))).toEqual([])
  expect(modules(chunks).some((id) => id.endsWith('/WebGLRenderer.js'))).toBe(true)
})
