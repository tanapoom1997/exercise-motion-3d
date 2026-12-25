import { useState } from 'react'

type Edit = {
  /** ข้อความในช่องตามที่พิมพ์ รวมตอนที่ยังใช้ไม่ได้ เช่น ว่าง */
  text: string
  /** ค่าที่บันทึกไปจากข้อความนั้น */
  mine: string
  /** ค่าก่อนเริ่มพิมพ์ */
  start: string
  /** ค่าที่แท็บอื่นบันทึกทับระหว่างพิมพ์ และผู้ใช้ยังไม่ได้เลือก */
  theirs: string | null
}

/**
 * ช่องพิมพ์ที่บันทึกทุกครั้งที่พิมพ์ ปิดแท็บหรือออกจากหน้าเมื่อไรข้อความก็ไม่หาย
 * ระหว่างพิมพ์ช่องแสดงข้อความตามที่พิมพ์ ออกจากช่องแล้วจึงแสดงค่าที่บันทึกจริง
 * `normalize` เปลี่ยนข้อความเป็นค่าที่บันทึก โดยใช้ `start` แทนข้อความที่ใช้ไม่ได้
 */
export function useDraft(value: string, normalize: (text: string, start: string) => string, save: (value: string) => void) {
  const [edit, setEdit] = useState<Edit | null>(null)
  if (edit && value !== edit.mine && value !== edit.theirs) setEdit({ ...edit, theirs: value })

  const settle = (chosen: string) => {
    save(chosen)
    setEdit(null)
  }
  return {
    text: edit?.text ?? value,
    /** ค่าที่ใช้ได้ของข้อความในช่อง ต่างจาก `value` เมื่อแท็บอื่นบันทึกทับ */
    current: edit?.mine ?? value,
    theirs: edit?.theirs ?? null,
    change: (text: string) => {
      const start = edit?.start ?? value
      const mine = normalize(text, start)
      setEdit({ text, mine, start, theirs: edit?.theirs ?? null })
      save(mine)
    },
    /** พิมพ์เสร็จแล้ว ถ้าแท็บอื่นแก้ไว้ด้วยให้คงข้อความกับคำเตือนไว้จนกว่าจะเลือก */
    finish: () => setEdit((now) => (now?.theirs == null ? null : now)),
    settle,
    useTheirs: () => edit?.theirs != null && settle(edit.theirs),
    useMine: () => edit && settle(edit.mine),
  }
}

export type Draft = ReturnType<typeof useDraft>

/** สลับหน้าต่างก็เกิด blur แต่ช่องยังเป็นตัวที่โฟกัสอยู่ จึงยังไม่นับว่าพิมพ์เสร็จ */
export const leftField = ({ target }: { target: Element }) => document.activeElement !== target
