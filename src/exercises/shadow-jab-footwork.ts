import { Vector3 } from 'three'
import { BALL_Y } from '../rig/skeleton'
import type { ArmPose, Pose, Vec3 } from '../rig/types'
import { guard, jabPath, punch } from './boxing'
import { paced } from './combo'
import type { Contact, Exercise } from './types'

const DURATION = 2.8
/** ระยะก้าว (เมตร) */
const STEP = 0.16
/** เท้าที่ก้าวลอยต่ำ ๆ พอพ้นพื้น */
const LIFT = 0.025

/** วินาทีที่เท้าแต่ละข้างยกและวาง */
const LEAD_IN = { up: 0.48, down: 0.8 }
const REAR_IN = { up: 0.88, down: 1.17 }
const REAR_OUT = { up: 1.5, down: 1.76 }
const LEAD_OUT = { up: 1.78, down: 2.04 }

const ahead = ([x, y, z]: Vec3, by: number): Vec3 => new Vector3(x, y, z + by).toArray()

/**
 * ท่าเดิมที่เลื่อนไปข้างหน้า ลำตัวกับแขนเลื่อนด้วยกันจึงยังเป็นหมัดเดิม ส่วนเท้าเลื่อนแยกข้าง
 * `body`, `lead`, `rear` เป็นสัดส่วนของระยะก้าว `up` คือเท้าที่กำลังลอย
 */
function stepped(pose: Pose, { body, lead, rear, up, heel }: { body: number; lead: number; rear: number; up?: 'lead' | 'rear'; heel?: number }): Pose {
  const arm = (a: ArmPose): ArmPose => (a.kind === 'world' ? { ...a, wrist: ahead(a.wrist, body * STEP) } : a)
  const foot = ([x, , z]: Vec3, moved: number, lifted: boolean): Vec3 => [x, BALL_Y + (lifted ? LIFT : 0), z + moved * STEP]
  return {
    ...pose,
    pelvis: { ...pose.pelvis, pos: ahead(pose.pelvis.pos, body * STEP) },
    armL: arm(pose.armL), armR: arm(pose.armR),
    legL: { ...pose.legL, ball: foot(pose.legL.ball, lead, up === 'lead') },
    legR: { ...pose.legR, ball: foot(pose.legR.ball, rear, up === 'rear'), pitch: heel ?? pose.legR.pitch },
  }
}

/** จมูกเท้าและส้นของเท้าหน้า กับจมูกเท้าของเท้าหลัง เฉพาะช่วงที่วางนิ่ง */
const planted = (lead: boolean, spans: [number, number][]): Contact[] =>
  spans.flatMap(([a, b]): Contact[] => {
    const [from, to] = [a / DURATION, b / DURATION]
    return lead
      ? [{ joint: 'ballL', segment: 'toesL', from, to }, { joint: 'ankleL', segment: 'footL', from, to }]
      : [{ joint: 'ballR', segment: 'toesR', from, to }]
  })

export const shadowJabFootwork: Exercise = {
  id: 'shadow-jab-footwork',
  nameTh: 'ฟุตเวิร์กกับแย็บ',
  nameEn: 'Jab footwork',
  category: 'shadowBoxing',
  primary: ['calves', 'shoulders'],
  secondary: ['quads', 'triceps'],
  equipment: 'none',
  difficulty: 'medium',
  duration: DURATION,
  unit: 'rounds',
  recommended: {
    none: { beginner: { sets: 2, amount: 30 }, intermediate: { sets: 2, amount: 45 }, advanced: { sets: 3, amount: 60 } },
    trained: { beginner: { sets: 3, amount: 60 }, intermediate: { sets: 3, amount: 120 }, advanced: { sets: 4, amount: 180 } },
  },
  // เท้าลอยขึ้นก่อนแล้วค่อยเลื่อนไป และเลื่อนเกือบครบก่อนวางลง จึงไม่ลากพื้น
  keyframes: paced(DURATION, [
    [0, guard],
    [LEAD_IN.up, guard],
    [0.57, stepped(guard, { body: 0.12, lead: 0.2, rear: 0, up: 'lead', heel: 19 })],
    [0.69, stepped(jabPath.reaching, { body: 0.5, lead: 0.88, rear: 0, up: 'lead', heel: 26 })],
    [LEAD_IN.down, stepped(punch(1), { body: 0.74, lead: 1, rear: 0, heel: 32 })],
    [REAR_IN.up, stepped(punch(1), { body: 0.8, lead: 1, rear: 0, heel: 34 })],
    [0.97, stepped(jabPath.reaching, { body: 0.92, lead: 1, rear: 0.22, up: 'rear', heel: 28 })],
    [1.1, stepped(guard, { body: 0.99, lead: 1, rear: 0.9, up: 'rear', heel: 18 })],
    [REAR_IN.down, stepped(guard, { body: 1, lead: 1, rear: 1 })],
    [REAR_OUT.up, stepped(guard, { body: 1, lead: 1, rear: 1 })],
    [1.58, stepped(guard, { body: 0.9, lead: 1, rear: 0.8, up: 'rear' })],
    [1.69, stepped(guard, { body: 0.6, lead: 1, rear: 0.1, up: 'rear' })],
    [REAR_OUT.down, stepped(guard, { body: 0.42, lead: 1, rear: 0 })],
    [LEAD_OUT.up, stepped(guard, { body: 0.37, lead: 1, rear: 0 })],
    [1.86, stepped(guard, { body: 0.22, lead: 0.8, rear: 0, up: 'lead' })],
    [1.97, stepped(guard, { body: 0.05, lead: 0.1, rear: 0, up: 'lead' })],
    [LEAD_OUT.down, guard],
    [DURATION, guard],
  ]),
  phases: [
    { from: 0, label: 'ตั้งการ์ด', breath: 'in' },
    { from: LEAD_IN.up / DURATION, label: 'ก้าวแย็บ', breath: 'out', punch: 1 },
    { from: REAR_IN.up / DURATION, label: 'เท้าหลังตาม', breath: 'in' },
    { from: REAR_OUT.up / DURATION, label: 'ก้าวถอย', breath: 'out' },
    { from: LEAD_OUT.down / DURATION, label: 'พักในการ์ด', breath: 'in' },
  ],
  contacts: [
    ...planted(true, [[0, LEAD_IN.up], [LEAD_IN.down, LEAD_OUT.up], [LEAD_OUT.down, DURATION]]),
    ...planted(false, [[0, REAR_IN.up], [REAR_IN.down, REAR_OUT.up], [REAR_OUT.down, DURATION]]),
  ],
  thumbT: (LEAD_IN.down + REAR_IN.up) / 2 / DURATION,
  view: 'side',
  steps: [
    'ตั้งการ์ด: เท้าหน้านำ ย่อเข่า เก็บคาง และยกหมัดทั้งสองป้องคาง',
    'ถีบพื้นด้วยจมูกเท้าหลัง ก้าวเท้าหน้าไปข้างหน้าสั้น ๆ พร้อมออกแย็บให้ถึงเป้าตอนเท้าแตะพื้น',
    'ดึงแย็บกลับมาที่คาง พร้อมก้าวเท้าหลังตามด้วยระยะเท่ากัน จนเท้าห่างเท่าเดิม',
    'ถอยโดยถีบเท้าหน้าและก้าวเท้าหลังก่อน แล้วเท้าหน้าตามกลับมาอยู่ในการ์ด',
  ],
  breathing: 'หายใจออกสั้นตอนก้าวพร้อมแย็บ หายใจเข้าตอนเท้าหลังตาม แล้วหายใจออกเบา ๆ ตอนถอย',
  mistakes: [
    { wrong: 'ก้าวเท้าหลังมาชิดหรือไขว้เท้าหน้า', fix: 'ให้เท้าสองข้างห่างเท่าเดิมทุกครั้งที่ก้าวจบ' },
    { wrong: 'ก้าวยาวจนตัวโถม', fix: 'ให้ก้าวสั้นและน้ำหนักยังอยู่ระหว่างเท้าทั้งสอง' },
    { wrong: 'ก้าวก่อนแล้วค่อยแย็บ', fix: 'ให้หมัดถึงเป้าพร้อมเท้าหน้าแตะพื้น' },
    { wrong: 'กระโดดหรือยืดตัวขึ้นตอนก้าว', fix: 'ให้เข่างอและศีรษะอยู่ระดับเดิม' },
  ],
}
