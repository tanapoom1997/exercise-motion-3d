import { useId, useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { createBackup, lostBy, mergeLibrary, readBackup, visible } from '../store/backup'
import type { Backup as BackupFile, BackupError, Skipped } from '../store/backup'
import { useLibrary } from '../store/library'
import type { LibraryState, WorkoutSet } from '../store/library'

/** ที่เก็บของเบราว์เซอร์จุราว 5 ล้านตัวอักษร ภาษาไทยตัวละ 3 ไบต์ ไฟล์ที่สำรองจากเว็บนี้จึงไม่ถึงขนาดนี้ */
const MAX_BYTES = 20 * 1024 * 1024
/** Safari บน iPhone ถามก่อนแล้วจึงอ่านไฟล์ คืนหน่วยความจำเร็วไปจะได้ไฟล์เสีย */
const KEEP_MS = 60_000

const OTHER_FILE = 'เลือกไฟล์ที่ชื่อขึ้นต้นด้วย exercise-backup'
const BACK_UP_AGAIN = 'สำรองใหม่จากเครื่องเดิม หรือเลือกไฟล์อื่น'
const ERRORS: Record<BackupError | 'tooBig' | 'unopened', [what: string, next: string]> = {
  empty: ['ไฟล์นี้ว่าง', BACK_UP_AGAIN],
  notJson: ['อ่านไฟล์นี้ไม่ได้', `ไฟล์อาจเสียหรือไม่ใช่ไฟล์สำรอง ${OTHER_FILE}`],
  foreign: ['ไฟล์นี้ไม่ใช่ไฟล์สำรองของเว็บนี้', OTHER_FILE],
  newer: ['ไฟล์นี้สำรองจากเว็บรุ่นใหม่กว่า', 'โหลดหน้านี้ใหม่เพื่อใช้รุ่นล่าสุด แล้วนำเข้าอีกครั้ง'],
  broken: ['ข้อมูลในไฟล์นี้เสียจนอ่านไม่ได้', BACK_UP_AGAIN],
  tooBig: ['ไฟล์นี้ใหญ่เกินกว่าจะเป็นไฟล์สำรองของเว็บนี้', OTHER_FILE],
  unopened: ['เบราว์เซอร์เปิดไฟล์นี้ไม่ได้', 'ตรวจว่าไฟล์ยังอยู่ในเครื่อง แล้วเลือกใหม่อีกครั้ง'],
}

/** สั่งดาวน์โหลดข้อมูลที่เห็นในหน้านี้ จึงใช้ได้แม้บันทึกในเครื่องไม่ได้ คืนข้อความบอกผล */
function download(): string {
  const { name, text } = createBackup(useLibrary.getState())
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), KEEP_MS)
  return `สร้างไฟล์ ${name} แล้ว ดูได้ในรายการดาวน์โหลดของเบราว์เซอร์`
}

async function open(file: File): Promise<BackupFile | { error: keyof typeof ERRORS }> {
  if (file.size > MAX_BYTES) return { error: 'tooBig' }
  try {
    return readBackup(await file.text())
  } catch {
    return { error: 'unopened' }
  }
}

/** `at` ทำให้ข้อความเดิมที่ขึ้นซ้ำเป็นข้อความใหม่ โปรแกรมอ่านจอจึงอ่านอีกครั้ง */
type Notice = { error: keyof typeof ERRORS } | { text: string; at: number; imported?: boolean }

/** ชุดที่เพิ่มเข้ามาทำให้หน้ายาวขึ้นจนผลหลุดจอได้ เห็นอยู่แล้วก็ไม่เลื่อน */
const reveal = (message: HTMLElement | null) => message?.scrollIntoView({ block: 'nearest' })

/** สำรองข้อมูลทั้งหมดเป็นไฟล์ และนำกลับเข้ามา ทุกอย่างเกิดในเบราว์เซอร์ ไม่ส่งข้อมูลออกไปไหน */
export function Backup() {
  const saveFailed = useLibrary((s) => s.saveFailed)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [backup, setBackup] = useState<BackupFile | null>(null)
  const [choosing, setChoosing] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const importButton = useRef<HTMLButtonElement>(null)
  const latest = useRef<File>(null)
  const done = useRef<string>(null)
  // เผื่อที่ให้แถบ SaveNotice ที่ลอยอยู่ขอบล่าง
  const clearance = saveFailed ? 'scroll-mb-36' : 'scroll-mb-4'

  const choose = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    if (!file) return
    // ล้างค่าไว้ เลือกไฟล์เดิมอีกครั้งจึงยังเกิด event
    input.value = ''
    latest.current = file
    setNotice(null)
    const result = await open(file)
    if (latest.current !== file) return
    if ('error' in result) return setNotice(result)
    setBackup(result)
    setChoosing(true)
  }
  return (
    <section aria-labelledby="backup" className="mt-12 border-t pt-5">
      <p id="backup" className="font-medium">สำรองข้อมูล</p>
      <p className="mt-1 max-w-xl text-sm text-balance text-muted-foreground">
        ไฟล์มีท่าโปรด ชุดฝึก โน้ต และระดับที่เลือก ใช้ย้ายไปเครื่องอื่น หรือกู้คืนเมื่อข้อมูลในเบราว์เซอร์หาย
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" className="h-11 px-3 text-base" onClick={() => setNotice({ text: download(), at: performance.now() })}>
          <Download aria-hidden /> บันทึกเป็นไฟล์
        </Button>
        <Button ref={importButton} variant="outline" className="h-11 px-3 text-base" onClick={() => picker.current?.click()}>
          <Upload aria-hidden /> นำเข้าจากไฟล์
        </Button>
        <input
          ref={picker} type="file" accept=".json,application/json" aria-label="ไฟล์สำรอง" className="hidden"
          onChange={({ currentTarget }) => void choose(currentTarget)}
        />
      </div>
      {/* อยู่ในหน้าตั้งแต่ก่อนมีข้อความ โปรแกรมอ่านจอจึงอ่านเมื่อมีผล */}
      <div role="status" className="max-w-xl text-sm wrap-anywhere">
        {notice && 'text' in notice && (
          <p key={notice.at} ref={reveal} className={cn('mt-3', clearance)}>
            {notice.text}
            {notice.imported && saveFailed && ' แต่บันทึกในเครื่องนี้ไม่ได้ ข้อมูลที่เห็นจะหายเมื่อปิดเว็บ'}
          </p>
        )}
      </div>
      {notice && 'error' in notice && (
        <Alert ref={reveal} className={cn('mt-3 max-w-xl py-3', clearance)}>
          <AlertTitle className="text-base">{ERRORS[notice.error][0]}</AlertTitle>
          <AlertDescription>{ERRORS[notice.error][1]} ข้อมูลเดิมไม่เปลี่ยน</AlertDescription>
        </Alert>
      )}
      <Dialog open={choosing} onOpenChange={setChoosing}>
        <DialogContent
          className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto p-5 text-base sm:max-w-md"
          onCloseAutoFocus={(event) => {
            // หน้าต่างนี้เปิดจากการเลือกไฟล์ ไม่มีปุ่มที่ Radix รู้จักให้คืนโฟกัส
            event.preventDefault()
            importButton.current?.focus()
            // ระหว่างหน้าต่างเปิด โปรแกรมอ่านจอไม่ได้ยินส่วนนี้ของหน้า จึงบอกผลหลังปิด
            if (done.current) setNotice({ text: done.current, at: performance.now(), imported: true })
            done.current = null
          }}
        >
          {backup && (
            <Choices
              backup={backup}
              onDone={(text) => {
                done.current = text
                setChoosing(false)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}

/** เห็นก่อนว่าในไฟล์มีอะไร แล้วเลือกวิธีนำเข้า ตัวเลขคิดจากข้อมูลตอนนี้เสมอ เพราะแท็บอื่นอาจแก้ระหว่างเปิดค้างไว้ */
function Choices({ backup: { exportedAt, data, skipped }, onDone }: { backup: BackupFile; onDone: (result: string) => void }) {
  const library = useLibrary()
  const { updated, kept, ...adding } = mergeLibrary(library, data)
  const added = describeAdded(adding)
  const notes = describeSkipped(skipped)

  const merge = () => {
    const now = useLibrary.getState()
    const change = mergeLibrary(now, data)
    now.importData(data, 'merge')
    const parts = [describeAdded(change), change.updated.length > 0 && `ปรับ ${change.updated.length} ชุด`].filter(Boolean)
    onDone(parts.length > 0 ? `${parts.join(' และ')}แล้ว` : 'ไม่มีอะไรเปลี่ยน หน้านี้มีข้อมูลล่าสุดอยู่แล้ว')
  }
  const replace = () => {
    useLibrary.getState().importData(data, 'replace')
    onDone('ใช้ข้อมูลจากไฟล์แทนของเดิมแล้ว')
  }
  return (
    <>
      <DialogHeader className="pr-10">
        <DialogTitle className="text-xl leading-snug font-semibold">นำเข้าจากไฟล์</DialogTitle>
        <DialogDescription className="text-base">
          {exportedAt ? `สำรองเมื่อ ${formatTime(exportedAt)}` : 'ไม่ทราบเวลาที่สำรอง'}
          <span className="mt-1 block text-foreground">
            ท่าโปรด {visible(data.favorites)} ท่า, ชุดฝึก {data.workoutSets.length} ชุด
          </span>
        </DialogDescription>
      </DialogHeader>
      {notes.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-lg border px-3 py-2.5 text-sm">
          {notes.map((note) => <li key={note}>{note}</li>)}
        </ul>
      )}
      <div className="flex flex-col gap-2">
        <Option title="เพิ่มเข้ากับของเดิม" onClick={merge}>
          {added && <span>{added}</span>}
          {updated.length > 0 && <span>ปรับ {updated.length} ชุดที่ไฟล์ใหม่กว่า: {namesOf(updated)}</span>}
          {kept.length > 0 && <span>คงเดิม {kept.length} ชุดที่ไฟล์ไม่ได้ใหม่กว่า: {namesOf(kept)}</span>}
          {!added && updated.length + kept.length === 0 && <span>ข้อมูลในไฟล์มีอยู่แล้ว ไม่มีอะไรต้องเพิ่ม</span>}
          <span>ระดับและการ์ดของเครื่องนี้คงเดิม</span>
        </Option>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Option title="แทนที่ทั้งหมด"><span>ใช้ข้อมูลจากไฟล์แทนของเดิม รวมระดับและการ์ด</span></Option>
          </AlertDialogTrigger>
          <ConfirmReplace current={library} data={data} onConfirm={replace} />
        </AlertDialog>
      </div>
    </>
  )
}

function Option({ title, children, ...props }: { title: string } & React.ComponentProps<typeof Button>) {
  const id = useId()
  return (
    <Button
      variant="outline" aria-labelledby={`${id}-title`} aria-describedby={`${id}-detail`}
      className="h-auto min-h-14 w-full flex-col items-start gap-1 px-3 py-2.5 text-left whitespace-normal"
      {...props}
    >
      <span id={`${id}-title`} className="text-lg leading-snug">{title}</span>
      <span id={`${id}-detail`} className="flex flex-col gap-0.5 text-sm font-normal wrap-anywhere text-muted-foreground">{children}</span>
    </Button>
  )
}

function ConfirmReplace({ current, data, onConfirm }: { current: LibraryState; data: LibraryState; onConfirm: () => void }) {
  const [saved, setSaved] = useState('')
  const { favorites, removed, changed, profile } = lostBy(current, data)
  const lost = [
    removed.length > 0 && `ชุดฝึก ${removed.length} ชุด: ${namesOf(removed)}`,
    changed.length > 0 && `ชุดฝึกที่จะเปลี่ยนเป็นแบบในไฟล์ ${changed.length} ชุด: ${namesOf(changed)}`,
    favorites > 0 && `ท่าโปรด ${favorites} ท่า`,
    profile && 'ระดับและการ์ดที่เลือกไว้',
  ].filter((line) => line !== false)
  return (
    <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <AlertDialogHeader className="place-items-start text-left">
        <AlertDialogTitle className="text-xl">แทนที่ทั้งหมดหรือไม่</AlertDialogTitle>
        <AlertDialogDescription asChild className="text-base">
          <div>
            {lost.length > 0
              ? (
                <>
                  <p>ของเดิมในเครื่องนี้จะหายและเอากลับมาไม่ได้</p>
                  <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 wrap-anywhere text-foreground">
                    {lost.map((line) => <li key={line}>{line}</li>)}
                  </ul>
                </>
              )
              : <p>ไม่มีท่าโปรดหรือชุดฝึกในเครื่องนี้ที่จะหาย</p>}
          </div>
        </AlertDialogDescription>
      </AlertDialogHeader>
      {lost.length > 0 && (
        <div>
          <Button variant="secondary" className="h-11 px-3 text-base" onClick={() => setSaved(download())}>
            <Download aria-hidden /> สำรองของเดิมก่อน
          </Button>
          <div role="status" className="text-sm wrap-anywhere text-muted-foreground">{saved && <p className="mt-2">{saved}</p>}</div>
        </div>
      )}
      <AlertDialogFooter>
        <AlertDialogCancel className="h-11 px-4 text-base">ยกเลิก</AlertDialogCancel>
        <AlertDialogAction variant="destructive" className="h-11 px-4 text-base" onClick={onConfirm}>แทนที่ทั้งหมด</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  )
}

/** เวลาไม่แยกบรรทัดจากคำว่า "เวลา" */
const formatTime = (time: Date) =>
  new Intl.DateTimeFormat('th-TH', { dateStyle: 'long', timeStyle: 'short' }).format(time).replace(/ (?=\d+:)/, '\u00a0')

/** ชื่อชุดเท่าที่พอจำได้ว่าเป็นชุดไหน */
function namesOf(sets: WorkoutSet[]): string {
  const names = sets.slice(0, 3).map(({ name }) => name).join(', ')
  return sets.length > 3 ? `${names} และอีก ${sets.length - 3} ชุด` : names
}

function describeAdded({ added, favorites }: { added: WorkoutSet[]; favorites: number }): string {
  const parts = [added.length > 0 && `ชุดฝึก ${added.length} ชุด`, favorites > 0 && `ท่าโปรด ${favorites} ท่า`].filter(Boolean)
  return parts.length > 0 ? `เพิ่ม${parts.join(', ')}` : ''
}

function describeSkipped({ profile, favorites, workoutSets, items, adjusted }: Skipped): string[] {
  const parts = [
    favorites === 'all' ? 'ท่าโปรดทั้งหมด' : favorites > 0 && `ท่าโปรด ${favorites} รายการ`,
    workoutSets === 'all' ? 'ชุดฝึกทั้งหมด' : workoutSets > 0 && `ชุดฝึก ${workoutSets} ชุด`,
    items > 0 && `ท่าในชุด ${items} ท่า`,
  ].filter(Boolean)
  return [
    parts.length > 0 && `ข้ามส่วนที่เสียหรือซ้ำในไฟล์: ${parts.join(', ')}`,
    adjusted > 0 && `ปรับจำนวนที่เกินช่วง ${adjusted} ท่า`,
    profile && 'ระดับหรือการ์ดในไฟล์อ่านไม่ได้ ถ้าแทนที่ทั้งหมดจะใช้ค่าเริ่มต้น',
  ].filter((line) => line !== false)
}
