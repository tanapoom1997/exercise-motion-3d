import type { ReactNode } from 'react'
import { Heart } from 'lucide-react'
import { Toggle } from '@/components/ui/toggle'
import { cn } from '@/lib/utils'
import type { Exercise } from '../exercises/types'
import { useLibrary } from '../store/library'

/** หัวใจทึบคือท่าโปรด หัวใจโปร่งคือยังไม่ใช่ รูปต่างกันจึงไม่ต้องพึ่งสี */
export function FavoriteButton({ exercise, className, children }: { exercise: Exercise; className?: string; children?: ReactNode }) {
  const favorite = useLibrary((s) => s.favorites.includes(exercise.id))
  const ready = useLibrary((s) => s.ready)
  const toggleFavorite = useLibrary((s) => s.toggleFavorite)
  return (
    <Toggle
      aria-label={`ท่าโปรด ${exercise.nameTh}`}
      // ก่อนข้อมูลที่บันทึกไว้มาถึงยังไม่รู้สถานะ จึงจองที่ไว้โดยไม่แสดงหัวใจ
      // และยังรับการกดไว้เอง ไม่ให้ทะลุไปโดนลิงก์ของการ์ดข้างใต้
      disabled={!ready} pressed={favorite} aria-pressed={ready ? favorite : undefined}
      onPressedChange={() => toggleFavorite(exercise.id)}
      className={cn(
        'h-11 min-w-11 bg-transparent text-base aria-pressed:bg-transparent data-[state=on]:bg-transparent disabled:pointer-events-auto disabled:opacity-0',
        className,
      )}
    >
      <Heart aria-hidden className="size-6 group-aria-pressed/toggle:fill-current" />
      {children}
    </Toggle>
  )
}
