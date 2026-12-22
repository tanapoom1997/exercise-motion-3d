import { mirrorKeyframes } from '../rig/solve'
import type { Exercise, Stance } from './types'

/** ท่าที่เท้านำข้างหนึ่ง จึงสลับการ์ดถนัดขวากับถนัดซ้ายได้ */
export const hasStance = ({ category }: Exercise) => category === 'boxing' || category === 'shadowBoxing'

/** ชื่อข้อต่อหรือท่อนเดียวกันของอีกข้าง ส่วนกลางลำตัวคงชื่อเดิม */
const otherSide = <T extends string>(name: T) =>
  name.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L')) as T

/** ท่าตามการ์ดที่เลือก ข้อมูลท่าเขียนแบบถนัดขวา ถนัดซ้ายจึงกลับซ้ายขวาทั้งท่าและจุดที่วางพื้น */
export function inStance(exercise: Exercise, stance: Stance): Exercise {
  if (stance === 'orthodox' || !hasStance(exercise)) return exercise
  return {
    ...exercise,
    keyframes: mirrorKeyframes(exercise.keyframes),
    contacts: exercise.contacts.map((contact) => ({
      ...contact, joint: otherSide(contact.joint), segment: otherSide(contact.segment),
    })),
  }
}
