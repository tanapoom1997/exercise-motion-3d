import { useOutletContext } from 'react-router'
import type { Stance } from '../exercises/types'

export type StanceChoice = { stance: Stance; setStance: (stance: Stance) => void }

/** การ์ดที่เลือกไว้ ใช้ร่วมกันทุกท่าจนกว่าจะปิดเว็บ */
export const useStance = () => useOutletContext<StanceChoice>()
