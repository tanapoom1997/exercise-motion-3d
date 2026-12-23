import { useEffect, useState } from 'react'
import type { Exercise } from '../exercises/types'

/** ภาพที่ได้แล้ว กลับมาหน้าคลังอีกครั้งจึงขึ้นพร้อมข้อความโดยไม่กะพริบ */
const ready = new Map<string, string>()

/**
 * เติมภาพของ `list` ทีละท่าตามลำดับ Three.js และโมเดลเริ่มโหลดหลังหน้าขึ้นแล้ว
 * `failed` คือเครื่องนี้วาดภาพไม่ได้หรือโหลดไม่สำเร็จ ให้ใช้ภาพแทน
 */
export function useThumbnails(list: Exercise[]) {
  const [images, setImages] = useState<ReadonlyMap<string, string>>(() => new Map(ready))
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (failed) return
    let left = false
    const fill = async () => {
      const missing = list.filter(({ id }) => !ready.has(id))
      if (missing.length === 0) return
      const { renderThumbnail } = await import('./thumbnails')
      for (const exercise of missing) {
        if (left) return
        ready.set(exercise.id, await renderThumbnail(exercise))
        if (!left) setImages(new Map(ready))
      }
    }
    fill().catch((error: unknown) => {
      if (left) return
      console.error(error)
      setFailed(true)
    })
    return () => { left = true }
  }, [list, failed])

  return { images, failed }
}
