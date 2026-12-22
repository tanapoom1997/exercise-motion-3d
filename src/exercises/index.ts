import { cross } from './cross'
import { pushUp } from './push-up'
import { squat } from './squat'
import type { Exercise } from './types'

/** ท่าทั้งหมด เพิ่มท่าใหม่โดยสร้างไฟล์ของท่านั้นแล้วใส่ในรายการนี้ */
export const exercises: Exercise[] = [squat, pushUp, cross]

export const getExercise = (id: string): Exercise | undefined => exercises.find((e) => e.id === id)
