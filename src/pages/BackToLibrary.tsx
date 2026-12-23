import type { MouseEvent } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'

/** ส่งไปกับลิงก์ของการ์ด: ตัวกรองของหน้าคลังที่กดมา เช่น `?category=cardio` */
export type FromLibrary = { library: string }

/** กลับหน้าคลังโดยคงหมวดและตัวกรองเดิม */
export function BackToLibrary() {
  const { state } = useLocation() as { state: FromLibrary | null }
  const navigate = useNavigate()

  // มาจากหน้าคลังให้ย้อนประวัติ ตำแหน่งที่เลื่อนไว้จึงกลับมาด้วย ส่วนการเปิดในแท็บใหม่ใช้ลิงก์ตามปกติ
  const goBack = (event: MouseEvent) => {
    if (!state || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    navigate(-1)
  }
  return (
    <Button asChild variant="ghost" className="-ml-3 h-11 px-3 text-base text-muted-foreground">
      <Link to={{ pathname: '/', search: state?.library }} onClick={goBack}>
        <ArrowLeft aria-hidden /> กลับไปคลังท่า
      </Link>
    </Button>
  )
}
