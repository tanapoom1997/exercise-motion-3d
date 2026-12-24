import { useEffect } from 'react'

export const SITE = 'คลังท่าออกกำลังกาย 3D'

/** ชื่อบนแท็บและในประวัติของเบราว์เซอร์ ไม่ใส่คือชื่อเว็บอย่างเดียว */
export function useTitle(page?: string) {
  useEffect(() => { document.title = page ? `${page} | ${SITE}` : SITE }, [page])
}
