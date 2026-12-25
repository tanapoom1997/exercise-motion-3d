import { useMemo, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2, Undo2 } from 'lucide-react'
import { flushSync } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getExercise } from '../exercises'
import { UNITS } from '../exercises/dose'
import { nameBefore } from '../exercises/labels'
import { useLibrary } from '../store/library'
import type { SetItem, WorkoutSet } from '../store/library'
import { setName } from '../store/sets'
import { useThumbnails } from '../viewer/useThumbnails'
import { BackToSets } from './BackLink'
import type { From } from './BackLink'
import { NotFound } from './NotFound'
import { NumberField } from './NumberField'
import { OtherTabNotice } from './OtherTabNotice'
import { Thumbnail } from './Sets'
import { useTitle } from './title'
import { leftField, useDraft } from './useDraft'

export function SetPage() {
  const { id = '' } = useParams()
  const set = useLibrary((s) => s.workoutSets.find((other) => other.id === id))
  const ready = useLibrary((s) => s.ready)
  const [deleted, setDeleted] = useState('')
  if (!ready) return <Loading />
  // เปลี่ยน key แล้วทุกช่องเริ่มใหม่ ข้อความที่พิมพ์ค้างจึงไม่ไปอยู่ในอีกชุด
  if (set) return <Editor key={id} set={set} onDelete={() => setDeleted(id)} />
  // เพิ่งลบจากหน้านี้ กำลังไปหน้ารายการ
  if (deleted === id) return <main className="flex-1" />
  return (
    <NotFound what="ชุดฝึกนี้" hint="ลิงก์อาจผิด หรือชุดนี้ถูกลบไปแล้ว ชุดฝึกเก็บไว้ในเบราว์เซอร์ที่สร้างเท่านั้น" to="/sets" action="ดูชุดฝึกทั้งหมด" />
  )
}

function Loading() {
  useTitle('ชุดฝึก')
  return <main className="flex-1"><p role="status" className="text-muted-foreground">กำลังโหลดชุดฝึก</p></main>
}

/** ท่าที่เอาออกระหว่างเปิดหน้านี้ยังมีแถวอยู่ที่เดิมให้เอากลับมาได้ */
type Row = { item: SetItem; gone: boolean }

/** รายการใหม่ที่ท่าซึ่งหายไปยังอยู่ต่อจากท่าเดิมที่มาก่อนมัน */
function follow(rows: Row[], items: SetItem[]): Row[] {
  const present = new Set(items.map(({ key }) => key))
  const gone = new Map<string | null, Row[]>([[null, []]])
  let previous: string | null = null
  for (const { item } of rows) {
    if (present.has(item.key)) gone.set(previous = item.key, [])
    else gone.get(previous)!.push({ item, gone: true })
  }
  return [...gone.get(null)!, ...items.flatMap((item) => [{ item, gone: false }, ...gone.get(item.key) ?? []])]
}

function Editor({ set, onDelete }: { set: WorkoutSet; onDelete: () => void }) {
  const { id, name, items } = set
  const moveItem = useLibrary((s) => s.moveItem)
  const restoreItem = useLibrary((s) => s.restoreItem)
  const [seen, setSeen] = useState(() => ({ items, rows: follow([], items) }))
  if (seen.items !== items) setSeen({ items, rows: follow(seen.rows, items) })
  const { rows } = seen
  const [moved, setMoved] = useState('')

  // เทียบด้วยชื่อท่า พิมพ์โน้ตแล้วจึงไม่เริ่มขอภาพใหม่ทุกตัวอักษร
  const ids = [...new Set(rows.map(({ item }) => item.exerciseId))].join()
  const { images, failed } = useThumbnails(useMemo(() => ids.split(',').flatMap((e) => getExercise(e) ?? []), [ids]))
  useTitle(name)

  const move = (item: SetItem, by: -1 | 1) => {
    moveItem(id, item.key, by)
    setMoved(`${nameBefore(nameOf(item))}อยู่ลำดับที่ ${items.indexOf(item) + 1 + by} จาก ${items.length}`)
  }
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col">
      <div><BackToSets /></div>
      <h1 className="sr-only">{name}</h1>
      <NameField set={set} />
      <p role="status" className="sr-only">{moved}</p>
      {rows.length === 0
        ? (
          <div className="mt-8 max-w-lg">
            <p className="text-xl font-medium">ชุดนี้ยังไม่มีท่า</p>
            <p className="mt-1 text-balance text-muted-foreground">
              เปิดท่าที่ชอบจากคลัง แล้วกด “เพิ่มเข้าชุดฝึก” จำนวนที่แนะนำจะตามมาให้ แล้วค่อยแก้ที่หน้านี้
            </p>
          </div>
        )
        : (
          <ol aria-label="ท่าในชุด" className="mt-6 flex flex-col">
            {rows.map(({ item, gone }, i) => (
              <ItemRow
                key={item.key} setId={id} item={item} gone={gone} first={item === items[0]} last={item === items.at(-1)}
                thumbnail={<Thumbnail exercise={getExercise(item.exerciseId)} images={images} failed={failed} className={gone ? 'size-11 opacity-40' : 'size-18 sm:size-24'} />}
                onMove={(by) => move(item, by)}
                onRestore={() => restoreItem(id, item, rows.slice(0, i).filter((row) => !row.gone).length)}
              />
            ))}
          </ol>
        )}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant={items.length === 0 ? 'default' : 'secondary'} className="h-11 px-4 text-base">
          <Link to="/"><Plus aria-hidden className="size-5" /> เลือกท่าจากคลัง</Link>
        </Button>
        <DeleteButton set={set} onDelete={onDelete} />
      </div>
    </main>
  )
}

const nameOf = ({ exerciseId }: SetItem) => getExercise(exerciseId)?.nameTh ?? 'ท่าที่ไม่มีในคลังแล้ว'

function NameField({ set }: { set: WorkoutSet }) {
  const renameSet = useLibrary((s) => s.renameSet)
  const input = useRef<HTMLInputElement>(null)
  const draft = useDraft(set.name, setName, (name) => renameSet(set.id, name))
  return (
    <div className="mt-2">
      <Input
        ref={input} aria-label="ชื่อชุด" autoComplete="off" enterKeyHint="done"
        className="h-13 px-3 text-2xl font-semibold sm:h-15 sm:text-3xl md:text-3xl"
        value={draft.text}
        onChange={({ target }) => draft.change(target.value)}
        onBlur={(event) => leftField(event) && draft.finish()}
        onKeyDown={({ key }) => key === 'Enter' && draft.finish()}
      />
      <OtherTabNotice what="ชื่อชุด" draft={draft} field={input} />
    </div>
  )
}

function ItemRow({ setId, item, gone, first, last, thumbnail, onMove, onRestore }: {
  setId: string; item: SetItem; gone: boolean; first: boolean; last: boolean; thumbnail: React.ReactNode
  onMove: (by: -1 | 1) => void; onRestore: () => void
}) {
  const updateItem = useLibrary((s) => s.updateItem)
  const removeItem = useLibrary((s) => s.removeItem)
  const toggle = useRef<HTMLButtonElement>(null)
  const { key, exerciseId, sets, amount } = item
  const exercise = getExercise(exerciseId)
  const name = nameOf(item)
  const [round, count] = exercise ? UNITS[exercise.unit] : ['เซ็ต', 'จำนวน']

  // ปุ่มเอาออกกับเอากลับมาสลับที่กัน โฟกัสจึงอยู่ในแถวเดิมเสมอ
  const swap = (change: () => void) => () => {
    flushSync(change)
    toggle.current?.focus()
  }
  // แถวย้ายที่แต่ปุ่มที่กดอยู่ใต้นิ้วเหมือนเดิม กดซ้ำจึงเลื่อนท่าเดิมต่อ และโฟกัสที่หลุดเพราะย้าย DOM กลับมาที่ปุ่ม
  const move = (by: -1 | 1, atEnd: boolean) => ({ currentTarget: button }: MouseEvent<HTMLButtonElement>) => {
    if (atEnd) return
    const { top } = button.getBoundingClientRect()
    flushSync(() => onMove(by))
    button.focus({ preventScroll: true })
    document.documentElement.scrollTop += button.getBoundingClientRect().top - top
  }

  if (gone) {
    return (
      <li className="flex min-h-15 items-center gap-3 border-t py-2">
        {thumbnail}
        <div className="min-w-0 flex-1 text-muted-foreground">
          <h2 className="truncate line-through">{name}</h2>
          <p className="text-sm">เอาออกแล้ว</p>
        </div>
        <Button ref={toggle} variant="outline" aria-label={`เอา${nameBefore(name)}กลับมา`} className="h-11 px-3 text-base" onClick={swap(onRestore)}>
          <Undo2 aria-hidden /> เอากลับมา
        </Button>
      </li>
    )
  }
  const from: From = { set: setId }
  const heading = (
    <>
      {thumbnail}
      <span className="min-w-0">
        <h2 className="text-lg leading-snug font-medium group-hover:underline group-hover:underline-offset-4 sm:text-xl">{name}</h2>
        {exercise && <span lang="en" className="text-sm text-muted-foreground sm:text-base">{exercise.nameEn}</span>}
      </span>
    </>
  )
  return (
    <li className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-3 border-t py-5 sm:grid-cols-[1fr_auto_auto] sm:gap-x-6">
      {exercise
        ? (
          <Link
            to={`/e/${exerciseId}`} state={from} aria-label={name}
            className="group flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring sm:gap-4"
          >
            {heading}
          </Link>
        )
        : <div className="flex min-w-0 items-center gap-3 sm:gap-4">{heading}</div>}
      <div className="flex self-center">
        <MoveButton label={`เลื่อน${nameBefore(name)}ขึ้น`} atEnd={first} onClick={move(-1, first)}><ArrowUp aria-hidden className="size-5" /></MoveButton>
        <MoveButton label={`เลื่อน${nameBefore(name)}ลง`} atEnd={last} onClick={move(1, last)}><ArrowDown aria-hidden className="size-5" /></MoveButton>
      </div>
      <div className="col-span-full grid grid-cols-2 gap-3 sm:col-span-1 sm:w-76 sm:self-center">
        <NumberField field="sets" value={sets} unit={round} of={name} onSave={(value) => updateItem(setId, key, { sets: value })} />
        <NumberField
          field="amount" value={amount} unit={count} of={name} step={count === 'วินาที' ? 5 : 1}
          onSave={(value) => updateItem(setId, key, { amount: value })}
        />
      </div>
      <div className="col-span-full flex items-start gap-2">
        <NoteField setId={setId} item={item} name={name} />
        <Button
          ref={toggle} variant="ghost" aria-label={`เอา${nameBefore(name)}ออก`} className="-mr-3 h-11 px-3 text-base text-muted-foreground sm:mr-0"
          onClick={swap(() => removeItem(setId, key))}
        >
          เอาออก
        </Button>
      </div>
    </li>
  )
}

function MoveButton({ label, atEnd, onClick, children }: {
  label: string; atEnd: boolean; onClick: (event: MouseEvent<HTMLButtonElement>) => void; children: React.ReactNode
}) {
  return (
    // ไม่ใช้ disabled เพราะโฟกัสจะหลุดเมื่อเลื่อนจนสุด
    <Button variant="ghost" aria-label={label} aria-disabled={atEnd} className="size-11 aria-disabled:opacity-35" onClick={onClick}>
      {children}
    </Button>
  )
}

function NoteField({ setId, item, name }: { setId: string; item: SetItem; name: string }) {
  const updateItem = useLibrary((s) => s.updateItem)
  const input = useRef<HTMLTextAreaElement>(null)
  const draft = useDraft(item.note, (text) => text, (note) => updateItem(setId, item.key, { note }))
  return (
    <div className="min-w-0 flex-1">
      <Textarea
        ref={input} rows={1} aria-label={`โน้ต ${name}`} placeholder="โน้ต เช่น พัก 60 วินาที"
        className="min-h-11 resize-none px-3 md:text-base"
        value={draft.text}
        onChange={({ target }) => draft.change(target.value)}
        onBlur={(event) => leftField(event) && draft.finish()}
      />
      <OtherTabNotice what="โน้ตนี้" draft={draft} field={input} />
    </div>
  )
}

function DeleteButton({ set: { id, name, items }, onDelete }: { set: WorkoutSet; onDelete: () => void }) {
  const deleteSet = useLibrary((s) => s.deleteSet)
  const navigate = useNavigate()
  const remove = () => {
    onDelete()
    deleteSet(id)
    // แทนที่ประวัติ กดย้อนกลับจึงไม่เจอหน้าของชุดที่ลบไปแล้ว
    navigate('/sets', { replace: true })
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" className="-mr-3 h-11 px-3 text-base text-muted-foreground">
          <Trash2 aria-hidden /> ลบชุดฝึก
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl wrap-anywhere">ลบ “{name}” หรือไม่</AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            {items.length > 0 ? `ทั้ง ${items.length} ท่า พร้อมจำนวนและโน้ต จะหายไปและเอากลับมาไม่ได้` : 'ชุดนี้จะหายไปและเอากลับมาไม่ได้'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 px-4 text-base">ยกเลิก</AlertDialogCancel>
          <AlertDialogAction variant="destructive" className="h-11 px-4 text-base" onClick={remove}>ลบชุดฝึก</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
