import { barbellRow } from './barbell-row'
import { bicepsCurl } from './biceps-curl'
import { bobAndWeave } from './bob-and-weave'
import { boxingStance } from './boxing-stance'
import { burpee } from './burpee'
import { calfRaise } from './calf-raise'
import { cross } from './cross'
import { deadlift } from './deadlift'
import { dumbbellRow } from './dumbbell-row'
import { gluteBridge } from './glute-bridge'
import { highGuard } from './high-guard'
import { jab } from './jab'
import { jumpingJack } from './jumping-jack'
import { leadHook } from './lead-hook'
import { leadUppercut } from './lead-uppercut'
import { lunge } from './lunge'
import { mountainClimber } from './mountain-climber'
import { plank } from './plank'
import { pushUp } from './push-up'
import { rearHook } from './rear-hook'
import { rearUppercut } from './rear-uppercut'
import { romanianDeadlift } from './romanian-deadlift'
import { shadowJabFootwork } from './shadow-jab-footwork'
import { shadowOneTwo } from './shadow-1-2'
import { shadowOneTwoSlipTwo } from './shadow-1-2-slip-2'
import { shadowOneTwoThree } from './shadow-1-2-3'
import { shoulderPress } from './shoulder-press'
import { sitUp } from './sit-up'
import { slip } from './slip'
import { squat } from './squat'
import { superman } from './superman'
import type { Exercise } from './types'

/** ท่าทั้งหมด เรียงตามหมวดและลำดับในดีไซน์ เพิ่มท่าใหม่โดยสร้างไฟล์ของท่านั้นแล้วใส่ในรายการนี้ */
export const exercises: Exercise[] = [
  squat, lunge, pushUp, plank, sitUp, gluteBridge, superman, calfRaise,
  jumpingJack, mountainClimber, burpee,
  deadlift, bicepsCurl, shoulderPress, dumbbellRow, barbellRow, romanianDeadlift,
  boxingStance, jab, cross, leadHook, rearHook, leadUppercut, rearUppercut,
  slip, bobAndWeave, highGuard,
  shadowJabFootwork, shadowOneTwo, shadowOneTwoThree, shadowOneTwoSlipTwo,
]

export const getExercise = (id: string): Exercise | undefined => exercises.find((e) => e.id === id)
