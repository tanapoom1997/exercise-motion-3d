import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTitle } from './title'

/** ขึ้นแทนหน้าที่พังระหว่างแสดง ส่วนที่รู้ว่าเสียได้ เช่น ตัวแสดงผล ดักไว้ในหน้านั้นเองแล้ว */
export function PageError() {
  useTitle('เปิดหน้านี้ไม่สำเร็จ')
  return (
    <main className="m-auto grid justify-items-center gap-3 text-center">
      <h1 className="text-2xl font-semibold">เปิดหน้านี้ไม่สำเร็จ</h1>
      <p className="text-muted-foreground">ตรวจการเชื่อมต่ออินเทอร์เน็ต แล้วโหลดหน้าใหม่</p>
      <Button className="mt-2 h-11 px-5" onClick={() => window.location.reload()}>
        <RotateCcw aria-hidden /> โหลดหน้าใหม่
      </Button>
    </main>
  )
}
