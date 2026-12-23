import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // เทสต์ที่วัดผิวตัวละครจริงใช้ 1–2 วินาทีในเครื่อง แต่เครื่อง CI ช้ากว่าหลายเท่าและความเร็วไม่คงที่
    testTimeout: 20_000,
    // worktree ของ Claude Code อยู่ใต้ checkout หลัก เทสต์ในนั้นเป็นของ branch อื่น
    exclude: [...configDefaults.exclude, '.claude/worktrees/**'],
  },
})
