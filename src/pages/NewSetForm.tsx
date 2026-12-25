import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useLibrary } from '../store/library'

/** ตั้งชื่อแล้วสร้างชุดฝึก ไม่ตั้งก็ได้ `onCreate` ได้ id ของชุดใหม่ */
export function NewSetForm({ action, onCreate }: { action: string; onCreate: (id: string) => void }) {
  const ready = useLibrary((s) => s.ready)
  const createSet = useLibrary((s) => s.createSet)
  const [name, setName] = useState('')
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) onCreate(createSet(name))
      }}
    >
      <Input
        aria-label="ชื่อชุดใหม่" placeholder="ชื่อชุดใหม่ เช่น วันขา" autoComplete="off" enterKeyHint="done"
        className="h-11 flex-1 px-3 md:text-base"
        value={name} onChange={({ target }) => setName(target.value)}
      />
      <Button type="submit" disabled={!ready} className="h-11 px-4 text-base">{action}</Button>
    </form>
  )
}
