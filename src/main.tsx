import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

async function page() {
  // Vite ตัดเงื่อนไขนี้ทิ้งตอน build หน้าสำหรับ dev จึงไม่ติดไปในเว็บจริง
  if (import.meta.env.DEV) {
    const sheet = /^#\/dev\/sheet(?:\/(.+))?$/.exec(location.hash)
    if (sheet) {
      const { Sheet } = await import('./dev/Sheet')
      return <Sheet only={sheet[1]} />
    }
  }
  return <App />
}

createRoot(document.getElementById('root')!).render(<StrictMode>{await page()}</StrictMode>)
