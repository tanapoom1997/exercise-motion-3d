import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { CATEGORIES } from '../exercises/categories'
import { useTitle } from './title'

export function NotFound({ what = 'หน้านี้' }: { what?: string }) {
  useTitle(`ไม่พบ${what}`)
  return (
    <main className="m-auto grid justify-items-center gap-3 py-10 text-center">
      <h1 className="text-3xl font-semibold">ไม่พบ{what}</h1>
      <p className="max-w-sm text-balance text-muted-foreground">ลิงก์อาจพิมพ์ผิดหรือไม่มีแล้ว ดูท่าทั้งหมดได้ที่หน้าคลัง หรือเลือกจากหมวดด้านล่าง</p>
      <Button asChild className="mt-3 h-11 px-5 text-base">
        <Link to="/">กลับไปคลังท่า</Link>
      </Button>
      <nav aria-label="หมวดท่า" className="mt-3">
        <ul className="flex flex-wrap justify-center sm:gap-x-3">
          {CATEGORIES.map(({ id, nameTh }) => (
            <li key={id}>
              <Button asChild variant="ghost" className="h-11 px-2 text-base text-muted-foreground">
                <Link to={`/?category=${id}`}>{nameTh}</Link>
              </Button>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  )
}
