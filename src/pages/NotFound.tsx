import { BackToLibrary } from './BackToLibrary'
import { useTitle } from './title'

export function NotFound({ what = 'หน้านี้' }: { what?: string }) {
  useTitle(`ไม่พบ${what}`)
  return (
    <main className="flex flex-1 flex-col items-start gap-3">
      <BackToLibrary />
      <h1 className="text-2xl font-semibold">ไม่พบ{what}</h1>
      <p className="text-muted-foreground">ลิงก์อาจพิมพ์ผิดหรือไม่มีแล้ว เลือกท่าจากหน้าคลังได้เลย</p>
    </main>
  )
}
