// @vitest-environment node
import { build } from 'vite'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllEnvs())

it('หน้าสำหรับ dev ไม่ติดไปใน build จริง', async () => {
  vi.stubEnv('NODE_ENV', 'production')
  const result = await build({ logLevel: 'silent', build: { write: false, minify: false } })
  const files = [result].flat().flatMap((r) => ('output' in r ? r.output : []))
  const modules = files.flatMap((f) => (f.type === 'chunk' ? f.moduleIds : []))
  expect(modules.some((id) => id.endsWith('/src/App.tsx'))).toBe(true)
  expect(modules.filter((id) => id.includes('/src/dev/'))).toEqual([])
}, 30_000)
