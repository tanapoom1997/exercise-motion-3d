import { useState } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import type { Stance } from './exercises/types'
import type { StanceChoice } from './pages/stance'

/** โครงที่ทุกหน้าใช้ร่วมกัน */
export function App() {
  // อยู่เหนือทุกหน้า การ์ดที่เลือกจึงอยู่ครบเมื่อเปลี่ยนท่า
  const [stance, setStance] = useState<Stance>('orthodox')
  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-6 px-4 pt-4 pb-6 sm:px-6 sm:pt-6">
      <Outlet context={{ stance, setStance } satisfies StanceChoice} />
      {/* ข้อความเครดิตตามที่เจ้าของข้อมูลกำหนด ห้ามแปลหรือตัด */}
      <footer className="text-xs text-muted-foreground [&_a]:underline [&_a]:underline-offset-2">
        โมเดลกายวิภาคดัดแปลงจาก{' '}
        <span lang="en">
          <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html">BodyParts3D</a>, © The Database Center for Life Science
          licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC Attribution 4.0 International</a>
        </span>
      </footer>
      {/* หน้าที่เปิดจากช่องที่อยู่มี key เป็น default เหมือนกันหมด จึงจำตำแหน่งแยกตามที่อยู่แทน */}
      <ScrollRestoration getKey={({ key, pathname, search }) => (key === 'default' ? pathname + search : key)} />
    </div>
  )
}
