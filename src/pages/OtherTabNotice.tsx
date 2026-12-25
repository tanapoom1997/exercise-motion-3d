import type { RefObject } from 'react'
import { Button } from '@/components/ui/button'
import type { Draft } from './useDraft'

/** แท็บอื่นบันทึกช่องที่กำลังพิมพ์อยู่ ให้ผู้ใช้เลือกเองว่าจะเก็บข้อความไหน */
export function OtherTabNotice({ what, draft, field }: {
  what: string; draft: Draft; field: RefObject<HTMLElement | null>
}) {
  const { theirs, useTheirs, useMine } = draft
  if (theirs === null) return null
  const choose = (choice: () => void) => () => {
    choice()
    // ปุ่มที่กดหายไปพร้อมข้อความ โฟกัสจึงกลับไปที่ช่องเดิม
    field.current?.focus()
  }
  return (
    <div role="alert" className="mt-2 rounded-lg border border-foreground/40 px-3 pt-2.5 pb-1 text-sm">
      <p className="line-clamp-4 wrap-anywhere whitespace-pre-line">
        {theirs ? `แท็บอื่นแก้${what}เป็น “${theirs}”` : `แท็บอื่นลบ${what}`}
      </p>
      <div className="flex flex-wrap gap-x-5">
        <Button variant="link" className="h-11 px-0 text-base underline" onClick={choose(useMine)}>ใช้ที่พิมพ์ไว้</Button>
        <Button variant="link" className="h-11 px-0 text-base underline" onClick={choose(useTheirs)}>ใช้ของแท็บอื่น</Button>
      </div>
    </div>
  )
}
