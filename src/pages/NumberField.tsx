import { useRef } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { inRange, LIMITS } from '../store/sets'
import { OtherTabNotice } from './OtherTabNotice'
import { leftField, useDraft } from './useDraft'

/** แป้นพิมพ์ไทยพิมพ์เลขไทยได้ ข้อความที่ไม่ใช่ตัวเลขล้วนได้ `NaN` */
function parse(text: string): number {
  const digits = text.trim().replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50))
  return /^[-+]?\d+(\.\d+)?$/.test(digits) ? Number(digits) : NaN
}

/** จำนวนที่กดบวกลบหรือพิมพ์เองได้ `unit` เป็นชื่อช่อง และ `of` คือชื่อท่าที่ช่องนี้เป็นของ */
export function NumberField({ field, value, unit, of, step = 1, onSave }: {
  field: keyof typeof LIMITS; value: number; unit: string; of: string; step?: number; onSave: (value: number) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const draft = useDraft(
    String(value), (text, start) => String(inRange(field, parse(text), Number(start))), (text) => onSave(Number(text)),
  )
  const current = Number(draft.current)
  // ลงที่ตัวเลขกลมก่อน เช่น 32 วินาทีเป็น 35 หรือ 30
  const nudge = (by: -1 | 1) => {
    const next = by > 0 ? Math.floor(current / step) * step + step : Math.ceil(current / step) * step - step
    draft.settle(String(inRange(field, next, current)))
  }
  const change = (by: -1 | 1, atEnd: boolean) => {
    const Icon = by > 0 ? Plus : Minus
    return (
      // ไม่ใช้ disabled เพราะโฟกัสจะหลุดเมื่อกดจนสุดช่วง
      <Button
        variant="ghost" aria-label={`${by > 0 ? 'เพิ่ม' : 'ลด'}${unit} ${of}`} aria-disabled={atEnd}
        className="size-11 rounded-none focus-visible:ring-inset aria-disabled:opacity-35"
        onClick={() => !atEnd && nudge(by)}
      >
        <Icon aria-hidden className="size-5" />
      </Button>
    )
  }
  return (
    <div>
      <p aria-hidden className="mb-1 text-sm text-muted-foreground">{unit}</p>
      <div className="flex overflow-hidden rounded-lg border border-input bg-input/30 has-[input:focus]:border-ring has-[input:focus]:ring-3 has-[input:focus]:ring-ring/50">
        {change(-1, current <= 1)}
        <Input
          ref={input} role="spinbutton" inputMode="numeric" autoComplete="off" enterKeyHint="done"
          aria-label={`${unit} ${of}`} aria-valuenow={current} aria-valuemin={1} aria-valuemax={LIMITS[field]}
          className="h-11 min-w-0 flex-1 rounded-none border-0 bg-transparent! px-0 text-center text-xl font-semibold tabular-nums focus-visible:ring-0 md:text-xl"
          value={draft.text}
          // แตะแล้วพิมพ์ทับได้เลย
          onFocus={({ target }) => target.select()}
          onChange={({ target }) => draft.change(target.value)}
          onBlur={(event) => leftField(event) && draft.finish()}
          onKeyDown={(event) => {
            const by = { ArrowUp: 1, ArrowDown: -1 }[event.key] as -1 | 1 | undefined
            if (by) {
              event.preventDefault()
              nudge(by)
            } else if (event.key === 'Enter') draft.finish()
          }}
        />
        {change(1, current >= LIMITS[field])}
      </div>
      <OtherTabNotice what={unit} draft={draft} field={input} />
    </div>
  )
}
