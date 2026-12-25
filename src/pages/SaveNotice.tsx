import { useState } from 'react'
import { X } from 'lucide-react'
import { useMatch } from 'react-router'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useLibrary } from '../store/library'

/** บอกครั้งเดียวจนกว่าจะบันทึกได้อีก ปิดแล้วจึงไม่เด้งซ้ำทุกครั้งที่เลือก */
export function SaveNotice() {
  return useLibrary((s) => s.saveFailed) ? <Notice /> : null
}

function Notice() {
  const [closed, setClosed] = useState(false)
  const besideViewer = useMatch('/e/:id') !== null
  if (closed) return null
  return (
    // Alert ตั้ง position ของตัวเอง จึงให้กรอบนอกเป็นตัวลอยติดขอบจอ
    // หน้าท่าต้องไม่บังปุ่มใต้ตัวละคร จอแคบจึงขึ้นข้างบนถัดจากแถวปุ่มโปรด ส่วนจอกว้างอยู่ในคอลัมน์คำอธิบาย
    <div className={cn('z-30', besideViewer
      ? 'max-lg:fixed max-lg:inset-x-4 max-lg:top-17 lg:sticky lg:bottom-3 lg:ml-auto lg:w-96 xl:w-108'
      : 'sticky bottom-3 mx-auto w-full max-w-xl')}
    >
      <Alert className="py-3 pl-4 shadow-lg">
        <AlertTitle className="text-base">บันทึกในเครื่องนี้ไม่ได้</AlertTitle>
        <AlertDescription>
          ใช้ต่อได้ แต่สิ่งที่เพิ่งแก้จะหายเมื่อปิดเว็บ ลองเพิ่มพื้นที่ว่างในเครื่อง หรืออนุญาตให้เว็บนี้เก็บข้อมูล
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
