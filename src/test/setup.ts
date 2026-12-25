import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

// เทสต์ที่ใช้ environment แบบ node ไม่มีหน้าเว็บให้เตรียม
if (typeof window !== 'undefined') {
  const { cleanup } = await import('@testing-library/react')
  afterEach(cleanup)

  // API ของเบราว์เซอร์ที่ jsdom ไม่มี แต่ router, component ของ Radix และตัวแสดงผลเรียกใช้
  window.scrollTo = () => {}
  Element.prototype.scrollIntoView ??= () => {}
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.matchMedia ??= (query) => Object.assign(new EventTarget(), {
    matches: false, media: query, onchange: null, addListener() {}, removeListener() {},
  }) as MediaQueryList
}
