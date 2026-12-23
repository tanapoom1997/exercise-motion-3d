import type { Exercise } from '../exercises/types'
import { loadBody } from '../figure/anatomy'
import { Stage } from './Stage'

/** พิกเซลต่อด้าน พอสำหรับการ์ดกว้างสุดบนจอความละเอียดสองเท่า */
const SIZE = 560
/** ไม่มีงานใหม่นานเท่านี้ (มิลลิวินาที) จึงคืน WebGL context */
const IDLE = 1000

const images = new Map<string, Promise<string>>()
let queue: Promise<unknown> = Promise.resolve()
let stage: Stage | undefined
let idle: ReturnType<typeof setTimeout> | undefined

function release() {
  clearTimeout(idle)
  stage?.dispose()
  stage = undefined
}

/** คืนคิวให้เบราว์เซอร์ตอบสนองผู้ใช้และวาดหน้าจอก่อนทำงานหนักชิ้นถัดไป */
const breathe = () => new Promise((done) => setTimeout(done))

async function draw(exercise: Exercise) {
  clearTimeout(idle)
  try {
    const body = await loadBody()
    await breathe()
    stage ??= new Stage(document.createElement('canvas'), body, release)
    return stage.snapshot(exercise, SIZE)
  } catch (error) {
    release()
    throw error
  } finally {
    idle = setTimeout(release, IDLE)
  }
}

/**
 * ภาพการ์ดของท่าเป็น data URL วาดทีละภาพด้วย renderer ร่วมตัวเดียวและเก็บไว้ใช้ซ้ำ
 * reject เมื่อไม่มี WebGL หรือโหลดโมเดลไม่ได้ เรียกใหม่เพื่อลองอีกครั้งได้
 */
export function renderThumbnail(exercise: Exercise): Promise<string> {
  const { id } = exercise
  const ready = images.get(id)
  if (ready) return ready
  const image = queue.then(() => draw(exercise))
  images.set(id, image)
  queue = image.catch(() => images.delete(id))
  return image
}
