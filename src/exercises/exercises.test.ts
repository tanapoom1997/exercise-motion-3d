// @vitest-environment node
import { MathUtils, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { Figure } from '../figure/Figure'
import { JOINTS, SIDES } from '../rig/skeleton'
import { samplePose } from '../rig/solve'
import type { SolvedPose } from '../rig/types'
import { COLORS, testBody } from '../test/body'
import { CATEGORIES } from './categories'
import { exercises, getExercise } from './index'
import { hasStance, inStance } from './stance'
import type { Category, Dose } from './types'

const body = await testBody()
/** จำนวนช่วงเวลาที่ตรวจต่อรอบ */
const STEPS = 120
const TIMES = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS)

const bendDegrees = (from: Vector3, middle: Vector3, to: Vector3) =>
  MathUtils.radToDeg(middle.clone().sub(from).angleTo(to.clone().sub(middle)))

it('หาท่าจาก id ได้ และ id ไม่ซ้ำกัน', () => {
  expect(exercises.length).toBeGreaterThan(0)
  expect(new Set(exercises.map((e) => e.id)).size).toBe(exercises.length)
  for (const exercise of exercises) expect(getExercise(exercise.id)).toBe(exercise)
  expect(getExercise('no-such-exercise')).toBeUndefined()
})

it('มีครบ 31 ท่า แบ่ง 5 หมวดเป็น 8/3/6/10/4 ตามลำดับในดีไซน์', () => {
  expect(exercises).toHaveLength(31)
  expect(CATEGORIES.map(({ id }) => exercises.filter((e) => e.category === id).length)).toEqual([8, 3, 6, 10, 4])
  const idsIn = (category: Category) => exercises.filter((e) => e.category === category).map((e) => e.id)
  expect(idsIn('bodyweight')).toEqual(['squat', 'lunge', 'push-up', 'plank', 'sit-up', 'glute-bridge', 'superman', 'calf-raise'])
  expect(idsIn('cardio')).toEqual(['jumping-jack', 'mountain-climber', 'burpee'])
  expect(idsIn('freeWeight')).toEqual([
    'deadlift', 'biceps-curl', 'shoulder-press', 'dumbbell-row', 'barbell-row', 'romanian-deadlift',
  ])
  expect(idsIn('boxing')).toEqual([
    'boxing-stance', 'jab', 'cross', 'lead-hook', 'rear-hook', 'lead-uppercut', 'rear-uppercut',
    'slip', 'bob-and-weave', 'high-guard',
  ])
  expect(idsIn('shadowBoxing')).toEqual(['shadow-jab-footwork', 'shadow-1-2', 'shadow-1-2-3', 'shadow-1-2-slip-2'])
})

it('ข้อมูลท่าตรงกับตารางในแผน', () => {
  const facts = [
    'lunge', 'plank', 'sit-up', 'glute-bridge', 'superman', 'calf-raise',
    'jumping-jack', 'mountain-climber', 'burpee',
    'deadlift', 'biceps-curl', 'shoulder-press', 'dumbbell-row', 'barbell-row', 'romanian-deadlift',
    'boxing-stance', 'jab', 'cross', 'lead-hook', 'rear-hook', 'lead-uppercut', 'rear-uppercut',
    'slip', 'bob-and-weave', 'high-guard',
    'shadow-jab-footwork', 'shadow-1-2', 'shadow-1-2-3', 'shadow-1-2-slip-2',
  ].map((id) => {
    const e = getExercise(id)
    return e && [e.nameTh, e.nameEn, e.unit, e.difficulty, e.equipment, e.primary.join(), e.secondary.join()].join(' | ')
  })
  expect(facts).toEqual([
    'ลันจ์ | Lunge | repsPerSide | easy | none | quads,glutes | hamstrings,calves',
    'แพลงก์ | Plank | seconds | easy | none | abs,obliques | shoulders,lowerBack',
    'ซิตอัพ | Sit-up | reps | easy | none | abs | obliques',
    'กลูตบริดจ์ | Glute bridge | reps | easy | none | glutes | hamstrings,lowerBack',
    'ซูเปอร์แมน | Superman | reps | easy | none | lowerBack | glutes,hamstrings',
    'เขย่งปลายเท้า | Calf raise | reps | easy | none | calves | quads',
    'จัมปิงแจ็ก | Jumping jack | seconds | easy | none | calves,shoulders | quads,glutes',
    'เมาน์เทนไคลเมอร์ | Mountain climber | seconds | medium | none | abs | shoulders,quads,obliques',
    'เบอร์พี | Burpee | reps | hard | none | quads,chest | shoulders,triceps,abs,glutes',
    'เดดลิฟต์ | Deadlift | reps | hard | barbell | hamstrings,glutes,lowerBack | quads,traps,forearms',
    'ไบเซปเคิร์ล | Biceps curl | reps | easy | dumbbells | biceps | forearms',
    'โชลเดอร์เพรส | Shoulder press | reps | medium | dumbbells | shoulders | triceps,traps',
    'ดัมเบลโรว์ | Dumbbell row | reps | easy | dumbbells | lats,traps | biceps,forearms',
    'บาร์เบลโรว์ | Barbell row | reps | medium | barbell | lats,traps | biceps,lowerBack,hamstrings',
    'โรมาเนียนเดดลิฟต์ | Romanian deadlift | reps | medium | barbell | hamstrings,glutes | lowerBack,forearms',
    'ท่ายืนและตั้งการ์ด | Boxing stance | seconds | easy | none | calves,shoulders | abs,quads',
    'แย็บ | Jab | reps | easy | none | shoulders,triceps | abs,calves',
    'หมัดตรง | Cross | reps | easy | none | shoulders,obliques | chest,triceps,glutes,calves',
    'ฮุกหน้า | Lead hook | reps | medium | none | obliques,shoulders | chest,biceps,glutes',
    'ฮุกหลัง | Rear hook | reps | medium | none | obliques,shoulders | chest,biceps,glutes',
    'อัปเปอร์คัตหน้า | Lead uppercut | reps | medium | none | shoulders,biceps | obliques,glutes,quads',
    'อัปเปอร์คัตหลัง | Rear uppercut | reps | medium | none | shoulders,biceps | obliques,glutes,quads',
    'หลบซ้าย/ขวา | Slip | repsPerSide | medium | none | obliques,abs | quads,calves',
    'มุดหลบ | Bob and weave | repsPerSide | medium | none | quads,glutes | obliques,abs',
    'ปิดการ์ด | High guard | reps | easy | none | shoulders,abs | forearms,obliques',
    'ฟุตเวิร์กกับแย็บ | Jab footwork | rounds | medium | none | calves,shoulders | quads,triceps',
    'คอมโบ 1-2 | Jab–cross | rounds | easy | none | shoulders,obliques | chest,triceps,calves',
    'คอมโบ 1-2-3 | Jab–cross–hook | rounds | medium | none | obliques,shoulders | chest,triceps,glutes',
    'คอมโบ 1-2-หลบ-2 | Jab–cross–slip–cross | rounds | hard | none | obliques,abs | shoulders,quads',
  ])
})

/** ตาราง "จำนวนที่แนะนำ" ในดีไซน์ เรียงไม่มีพื้นฐานแล้วมีพื้นฐาน จากเริ่มต้นถึงสูง */
const DOSES: Record<string, string> = {
  squat: '2×8 2×12 3×12 3×12 3×15 4×20',
  lunge: '2×5 2×8 3×8 3×8 3×12 4×12',
  'push-up': '2×4 2×6 3×8 3×8 3×12 4×15',
  plank: '2×10 2×20 3×20 3×30 3×45 3×60',
  'sit-up': '2×6 2×10 3×10 3×12 3×15 4×20',
  'glute-bridge': '2×8 2×12 3×12 3×12 3×15 4×20',
  superman: '2×6 2×10 3×10 3×10 3×12 4×15',
  'calf-raise': '2×10 2×15 3×15 3×15 3×20 4×25',
  'jumping-jack': '2×15 2×20 3×20 3×30 3×45 4×45',
  'mountain-climber': '2×10 2×15 3×20 3×20 3×30 4×40',
  burpee: '2×3 2×5 3×5 3×6 3×10 4×12',
  deadlift: '2×6 2×8 3×8 3×8 4×6 4×8',
  'biceps-curl': '2×8 2×10 3×10 3×10 3×12 4×12',
  'shoulder-press': '2×8 2×10 3×8 3×8 3×10 4×10',
  'dumbbell-row': '2×8 2×10 3×10 3×10 3×12 4×12',
  'barbell-row': '2×6 2×8 3×8 3×8 3×10 4×10',
  'romanian-deadlift': '2×8 2×10 3×8 3×8 3×10 4×10',
  'boxing-stance': '2×20 2×30 3×30 3×30 3×45 3×60',
  jab: '2×10 2×15 3×15 3×15 3×20 4×25',
  cross: '2×8 2×12 3×12 3×12 3×20 4×20',
  'lead-hook': '2×6 2×10 3×10 3×10 3×15 4×20',
  'rear-hook': '2×6 2×10 3×10 3×10 3×15 4×20',
  'lead-uppercut': '2×6 2×10 3×10 3×10 3×15 4×20',
  'rear-uppercut': '2×6 2×10 3×10 3×10 3×15 4×20',
  slip: '2×5 2×8 3×8 3×8 3×10 4×12',
  'bob-and-weave': '2×3 2×5 3×5 3×6 3×8 4×10',
  'high-guard': '2×8 2×12 3×12 3×12 3×15 4×20',
  'shadow-jab-footwork': '2×30 2×45 3×60 3×60 3×120 4×180',
  'shadow-1-2': '2×30 2×45 3×60 3×60 3×120 4×180',
  'shadow-1-2-3': '2×30 2×45 3×60 3×60 3×120 4×180',
  'shadow-1-2-slip-2': '2×20 2×30 3×45 3×60 3×90 4×120',
}

it('จำนวนที่แนะนำตรงกับตารางในดีไซน์', () => {
  const written = ({ beginner, intermediate, advanced }: Record<'beginner' | 'intermediate' | 'advanced', Dose>) =>
    [beginner, intermediate, advanced].map(({ sets, amount }) => `${sets}×${amount}`)
  expect(Object.fromEntries(exercises.map(({ id, recommended }) =>
    [id, [...written(recommended.none), ...written(recommended.trained)].join(' ')]))).toEqual(DOSES)
})

it('ชื่อจังหวะของทุกท่าสั้นพอจะอยู่บรรทัดเดียวบนจอกว้าง 360px ภาพจึงไม่ขยับระหว่างรอบ', () => {
  // นับเฉพาะตัวที่กินที่แนวนอน ไม่นับสระบนล่างและวรรณยุกต์ วัดจากเบราว์เซอร์แล้วได้ไม่เกิน 10 ตัว
  const width = (label: string) => label.replace(/\p{M}/gu, '').length
  const labels = exercises.flatMap((e) => e.phases.map((p) => p.label))
  expect(labels.filter((label) => width(label) > 10)).toEqual([])
})

it('คำอธิบายของท่าที่สลับการ์ดได้ไม่ระบุซ้ายขวา จึงถูกทั้งสองการ์ด', () => {
  const texts = exercises.filter(hasStance).flatMap(({ steps, breathing, mistakes, phases }) =>
    [...steps, breathing, ...mistakes.flatMap(({ wrong, fix }) => [wrong, fix]), ...phases.map((p) => p.label)])
  expect(texts.filter((text) => /ซ้าย|ขวา|undefined/.test(text))).toEqual([])
})

// ท่าที่สลับการ์ดได้ต้องถูกต้องทั้งสองการ์ด
const cases = exercises.flatMap((e) => [
  [e.nameEn, e] as const,
  ...(hasStance(e) ? [[`${e.nameEn} (southpaw)`, inStance(e, 'southpaw')] as const] : []),
])

describe.each(cases)('%s', (_, exercise) => {
  const solved = TIMES.map((t) => samplePose(exercise.keyframes, t))
  const figure = new Figure(COLORS, body)
  figure.setProp(exercise.equipment)

  it('keyframe เริ่มที่ 0 จบที่ 1 เรียงเวลา และวนรอบสนิท', () => {
    const times = exercise.keyframes.map((k) => k.t)
    expect(times[0]).toBe(0)
    expect(times.at(-1)).toBe(1)
    for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1])
    for (const joint of JOINTS) {
      expect(solved[0].joints[joint].distanceTo(solved[STEPS].joints[joint]), joint).toBeLessThanOrEqual(0.001)
    }
  })

  it('แขนขาไปถึงเป้าหมายตลอดรอบ', () => {
    expect(Math.max(...solved.map((p) => p.overreach))).toBeLessThanOrEqual(0.005)
  })

  it('ผิวไม่จมพื้น', () => {
    const lowest = solved.map((pose) => (figure.apply(pose), figure.lowestY()))
    expect(Math.min(...lowest)).toBeGreaterThanOrEqual(-0.01)
  })

  it('จุดที่วางพื้นไม่ไถลและแตะพื้นจริง', () => {
    expect(exercise.contacts.length).toBeGreaterThan(0)
    for (const { joint, segment, from, to } of exercise.contacts) {
      const planted = solved.filter((_, i) => TIMES[i] >= from && TIMES[i] <= to)
      expect(planted.length, `${joint} ไม่มีช่วงให้ตรวจ`).toBeGreaterThan(1)
      for (const pose of planted) {
        expect(pose.joints[joint].distanceTo(planted[0].joints[joint]), joint).toBeLessThanOrEqual(0.005)
        figure.apply(pose)
        expect(Math.abs(figure.lowestY(segment)), segment).toBeLessThanOrEqual(0.01)
      }
    }
  })

  it('เข่าและศอกงอไม่เกินที่คนทำได้', () => {
    const bends = (pose: SolvedPose) => SIDES.flatMap((s) => [
      bendDegrees(pose.joints[`hip${s}`], pose.joints[`knee${s}`], pose.joints[`ankle${s}`]),
      bendDegrees(pose.joints[`shoulder${s}`], pose.joints[`elbow${s}`], pose.joints[`wrist${s}`]),
    ])
    expect(Math.max(...solved.flatMap(bends))).toBeLessThanOrEqual(155)
  })

  it('ไม่มีข้อต่อใดกระโดดระหว่างช่วงเวลา', () => {
    for (let i = 1; i <= STEPS; i++) {
      for (const joint of JOINTS) {
        const moved = solved[i].joints[joint].distanceTo(solved[i - 1].joints[joint])
        expect(moved, `${joint} ที่ t=${TIMES[i]}`).toBeLessThanOrEqual(0.12)
      }
    }
  })

  it('คำอธิบายครบ', () => {
    expect(exercise.steps.length).toBeGreaterThanOrEqual(3)
    expect(exercise.mistakes.length).toBeGreaterThanOrEqual(2)
    for (const { wrong, fix } of exercise.mistakes) {
      expect(wrong.trim()).not.toBe('')
      expect(fix, wrong).toMatch(/^ให้\S/)
    }
    expect(exercise.breathing.trim()).not.toBe('')
    expect(exercise.primary.length).toBeGreaterThan(0)
    expect(exercise.primary.filter((m) => exercise.secondary.includes(m))).toEqual([])
  })

  it('จังหวะเรียงเวลา เริ่มที่ 0 และมีชื่อทุกจังหวะ', () => {
    const starts = exercise.phases.map((p) => p.from)
    expect(starts[0]).toBe(0)
    for (let i = 1; i < starts.length; i++) expect(starts[i]).toBeGreaterThan(starts[i - 1])
    expect(starts.at(-1)).toBeLessThan(1)
    for (const phase of exercise.phases) expect(phase.label.trim()).not.toBe('')
  })

  it('จำนวนที่แนะนำเพิ่มขึ้นตามระดับและไต่ต่อกันได้', () => {
    const { none, trained } = exercise.recommended
    const ladder = [
      none.beginner, none.intermediate, none.advanced, trained.beginner, trained.intermediate, trained.advanced,
    ]
    const volumes = ladder.map(({ sets, amount }) => sets * amount)
    expect(volumes.every((v) => v > 0)).toBe(true)
    for (let i = 1; i < volumes.length; i++) expect(volumes[i]).toBeGreaterThanOrEqual(volumes[i - 1])
  })
})
