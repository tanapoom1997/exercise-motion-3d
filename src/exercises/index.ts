import { bicepsCurl } from './biceps-curl'
import { burpee } from './burpee'
import { cross } from './cross'
import { deadlift } from './deadlift'
import { gluteBridge } from './glute-bridge'
import { jumpingJack } from './jumping-jack'
import { lunge } from './lunge'
import { mountainClimber } from './mountain-climber'
import { plank } from './plank'
import { pushUp } from './push-up'
import { shoulderPress } from './shoulder-press'
import { sitUp } from './sit-up'
import { squat } from './squat'
import type { Exercise } from './types'

/** ท่าทั้งหมด เรียงตามหมวดและลำดับในดีไซน์ เพิ่มท่าใหม่โดยสร้างไฟล์ของท่านั้นแล้วใส่ในรายการนี้ */
export const exercises: Exercise[] = [
  squat, lunge, pushUp, plank, sitUp, gluteBridge,
  jumpingJack, mountainClimber, burpee,
  deadlift, bicepsCurl, shoulderPress,
  cross,
]

export const getExercise = (id: string): Exercise | undefined => exercises.find((e) => e.id === id)
