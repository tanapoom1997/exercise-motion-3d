import { useState } from 'react'
import { X } from 'lucide-react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useLibrary } from '../store/library'

/** บอกครั้งเดียวจนกว่าจะบันทึกได้อีก ปิดแล้วจึงไม่เด้งซ้ำทุกครั้งที่เลือก */
export function SaveNotice() {
  return useLibrary((s) => s.saveFailed) ? <Notice /> : null
}

function Notice() {
  const [closed, setClosed] = useState(false)
  if (closed) return null
  return (
    // Alert ตั้ง position ของตัวเอง จึงให้กรอบนอกเป็นตัวลอยติดขอบล่างของจอ
    <div className="sticky bottom-3 z-30 mx-auto w-full max-w-xl">
      <Alert className="py-3 pl-4 shadow-lg">
        <AlertTitle className="text-base">บันทึกตัวเลือกในเครื่องนี้ไม่ได้</AlertTitle>
        <AlertDescription>
          ใช้ต่อได้ แต่ปิดเว็บแล้วต้องเลือกใหม่ ลองเพิ่มพื้นที่ว่างในเครื่อง หรืออนุญาตให้เว็บนี้เก็บข้อมูล
        </AlertDescription>
        <AlertAction className="top-1 right-1">
          <Button variant="ghost" className="size-11" aria-label="ปิดข้อความ" onClick={() => setClosed(true)}>
            <X aria-hidden className="size-5" />
          </Button>
        </AlertAction>
      </Alert>
    </div>
  )
}
