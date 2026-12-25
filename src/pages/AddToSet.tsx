import { useState } from 'react'
import { Check, ListPlus, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { formatDose } from '../exercises/dose'
import { nameBefore } from '../exercises/labels'
import type { Exercise } from '../exercises/types'
import { useLibrary } from '../store/library'
import { NewSetForm } from './NewSetForm'

/** เพิ่มท่านี้เข้าชุดที่เลือกหรือชุดใหม่ ด้วยจำนวนที่แนะนำของผู้ฝึกตอนนี้ */
export function AddToSet({ exercise }: { exercise: Exercise }) {
  const ready = useLibrary((s) => s.ready)
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" disabled={!ready} className="h-11 px-3 text-base">
          <ListPlus aria-hidden className="size-5" /> เพิ่มเข้าชุดฝึก
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-5 p-5 text-base sm:max-w-md">
        <Choices exercise={exercise} />
      </DialogContent>
    </Dialog>
  )
}

/** ปุ่มที่เพิ่งกดหายไปเมื่อเปลี่ยนเป็นหน้าบอกผล โฟกัสจึงมาที่ทางไปต่อ */
const focus = (link: HTMLElement | null) => link?.focus()

/** อยู่ใน Dialog จึงเริ่มใหม่ทุกครั้งที่เปิด */
function Choices({ exercise }: { exercise: Exercise }) {
  const { id, nameTh, unit, recommended } = exercise
  const { background, level } = useLibrary((s) => s.profile)
  const workoutSets = useLibrary((s) => s.workoutSets)
  const addItem = useLibrary((s) => s.addItem)
  const [addedTo, setAddedTo] = useState<string | null>(null)
  const added = workoutSets.find((s) => s.id === addedTo)
  const add = (setId: string) => {
    addItem(setId, id)
    setAddedTo(setId)
  }
  // ชุดที่เพิ่งแก้คือชุดที่กำลังจัดอยู่
  const latest = workoutSets.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const dose = formatDose(unit, recommended[background][level])
  return (
    <>
      <DialogHeader className="pr-10">
        <DialogTitle className="text-xl leading-snug font-semibold wrap-anywhere">
          {added ? `เพิ่ม${nameBefore(nameTh)}เข้า “${added.name}” แล้ว` : 'เพิ่มเข้าชุดฝึก'}
        </DialogTitle>
        <DialogDescription className="text-base">
          {added ? `${dose} แก้จำนวนและจดโน้ตได้ในหน้าชุดฝึก` : `${nameTh} ${dose}`}
        </DialogDescription>
      </DialogHeader>
      {added
        ? (
          <div className="flex flex-wrap gap-2">
            <Button asChild className="h-11 px-4 text-base">
              <Link ref={focus} to={`/sets/${added.id}`}>ดูชุดฝึก</Link>
            </Button>
            <DialogClose asChild><Button variant="ghost" className="h-11 px-4 text-base">ดูท่านี้ต่อ</Button></DialogClose>
          </div>
        )
        : (
          <div className="flex min-h-0 flex-col gap-5">
            {latest.length > 0 && (
              <ul className="-m-1 flex min-h-16 flex-col gap-2 overflow-y-auto p-1">
                {latest.map(({ id: setId, name, items }) => (
                  <li key={setId}>
                    <Button
                      variant="outline" onClick={() => add(setId)}
                      className="h-auto min-h-14 w-full justify-between gap-3 px-3 py-2 text-left whitespace-normal"
                    >
                      <span className="min-w-0">
                        <span className="block text-lg leading-snug wrap-anywhere">{name}</span>{' '}
                        <span className="flex items-center gap-x-3 text-sm font-normal text-muted-foreground">
                          {items.length} ท่า
                          {items.some((item) => item.exerciseId === id) && (
                            <span className="flex items-center gap-1"><Check aria-hidden className="size-4" /> มีท่านี้แล้ว</span>
                          )}
                        </span>
                      </span>
                      <Plus aria-hidden className="size-5 text-muted-foreground" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <NewSetForm action="สร้างและเพิ่ม" onCreate={add} />
          </div>
        )}
    </>
  )
}
