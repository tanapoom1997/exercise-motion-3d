import type { MouseEvent, ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import type { To } from 'react-router'
import { Button } from '@/components/ui/button'

/**
 * ส่งไปกับลิงก์เพื่อบอกหน้าถัดไปว่ามาจากไหน
 * `library` คือตัวกรองของหน้าคลังที่กดมา เช่น `?category=cardio`, `set` คือ id ของชุดฝึก และ `sets` คือหน้ารายการชุดฝึก
 */
export type From = { library: string } | { set: string } | { sets: true }

const useFrom = () => (useLocation().state ?? {}) as { library?: string; set?: string; sets?: true }

/** กลับหน้าคลังโดยคงหมวดและตัวกรองเดิม */
export function BackToLibrary() {
  const { library } = useFrom()
  return <BackLink to={{ pathname: '/', search: library }} cameFrom={library !== undefined}>กลับไปคลังท่า</BackLink>
}

/** หน้าท่าเปิดได้ทั้งจากหน้าคลังและจากชุดฝึก กลับไปที่ที่กดมา */
export function BackFromExercise() {
  const { set } = useFrom()
  return set === undefined ? <BackToLibrary /> : <BackLink to={`/sets/${set}`} cameFrom>กลับไปชุดฝึก</BackLink>
}

export function BackToSets() {
  return <BackLink to="/sets" cameFrom={useFrom().sets === true}>ชุดฝึกทั้งหมด</BackLink>
}

/** `cameFrom` คือหน้าก่อนในประวัติเป็นหน้า `to` อยู่แล้ว */
function BackLink({ to, cameFrom, children }: { to: To; cameFrom: boolean; children: ReactNode }) {
  const navigate = useNavigate()

  // ย้อนประวัติแทนการเปิดหน้าใหม่ ตำแหน่งที่เลื่อนไว้จึงกลับมาด้วย ส่วนการเปิดในแท็บใหม่ใช้ลิงก์ตามปกติ
  const goBack = (event: MouseEvent) => {
    if (!cameFrom || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    navigate(-1)
  }
  return (
    <Button asChild variant="ghost" className="-ml-3 h-11 px-3 text-base text-muted-foreground">
      <Link to={to} onClick={goBack}>
        <ArrowLeft aria-hidden /> {children}
      </Link>
    </Button>
  )
}
