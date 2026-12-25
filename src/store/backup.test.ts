import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBackup, lostBy, mergeLibrary, readBackup } from './backup'
import type { Backup } from './backup'
import type { LibraryState, SetItem, WorkoutSet } from './library'

const item = (key: string, rest: Partial<SetItem> = {}): SetItem =>
  ({ key, exerciseId: 'squat', sets: 3, amount: 12, note: '', ...rest })
const LEGS: WorkoutSet = {
  id: '6f1c', name: 'วันขา', updatedAt: '2026-12-25T10:00:00.000Z',
  items: [item('a1', { note: 'ช้า ๆ\nพัก 60 วินาที' }), item('a2', { exerciseId: 'from-the-future' })],
}
const ARMS: WorkoutSet = { id: 'b2', name: 'วันแขน', updatedAt: '2026-12-20T10:00:00.000Z', items: [] }
const FULL: LibraryState = {
  profile: { background: 'trained', level: 'advanced', stance: 'southpaw' },
  favorites: ['squat', 'jab', 'from-the-future'], workoutSets: [LEGS, ARMS],
}
const EMPTY: LibraryState = { profile: { background: 'none', level: 'beginner', stance: 'orthodox' }, favorites: [], workoutSets: [] }
const NOTHING_SKIPPED = { profile: false, favorites: 0, workoutSets: 0, items: 0, adjusted: 0 }

const file = (data: unknown, rest: object = {}) =>
  JSON.stringify({ app: 'exercise-motion-3d', version: 1, exportedAt: '2026-12-25T10:20:00.000Z', data, ...rest })
const read = (text: string): Backup => {
  const result = readBackup(text)
  if ('error' in result) throw new Error(result.error)
  return result
}
const readSets = (...workoutSets: unknown[]) => read(file({ ...FULL, workoutSets }))

afterEach(() => { vi.unstubAllEnvs() })

describe('สร้างไฟล์สำรอง', () => {
  it('บอกว่าเป็นของเว็บนี้ เลขรุ่น เวลา และมีข้อมูลผู้ใช้ครบ', () => {
    const { text } = createBackup(FULL, new Date('2026-12-25T10:20:00.000Z'))
    expect(JSON.parse(text)).toEqual({
      app: 'exercise-motion-3d', version: 1, exportedAt: '2026-12-25T10:20:00.000Z', data: FULL,
    })
  })

  it('เก็บเฉพาะข้อมูลผู้ใช้ ไม่มีสถานะของหน้าเว็บติดไป', () => {
    const { text } = createBackup({ ...FULL, saveFailed: true, ready: true } as LibraryState)
    expect(JSON.parse(text).data).toEqual(FULL)
  })

  it('วันที่ในชื่อไฟล์เป็นวันของเครื่อง แม้เวลาสากลยังเป็นเมื่อวาน', () => {
    vi.stubEnv('TZ', 'Asia/Bangkok')
    expect(createBackup(FULL, new Date('2026-12-31T18:00:00.000Z')).name).toBe('exercise-backup-2027-01-01.json')
    expect(createBackup(FULL, new Date('2026-03-04T05:00:00.000Z')).name).toBe('exercise-backup-2026-03-04.json')
  })
})

describe('อ่านไฟล์สำรอง', () => {
  it('ได้ข้อมูลเดิมครบทุก field รวมท่าที่ไม่มีในคลัง', () => {
    const now = new Date('2026-12-25T10:20:00.000Z')
    expect(read(createBackup(FULL, now).text)).toEqual({ exportedAt: now, data: FULL, skipped: NOTHING_SKIPPED })
    expect(read(createBackup(EMPTY, now).text).data).toEqual(EMPTY)
  })

  it.each([
    ['ไฟล์ว่าง', '', 'empty'], ['มีแต่ช่องว่าง', ' \n', 'empty'],
    ['ไม่ใช่ JSON', 'สวัสดี', 'notJson'], ['ขาดกลางทาง', createBackup(FULL).text.slice(0, -9), 'notJson'],
    ['JSON ของเว็บอื่น', '{"app":"other","version":1,"data":{}}', 'foreign'], ['ไม่มีตัวบอก', JSON.stringify({ state: FULL, version: 1 }), 'foreign'],
    ['null', 'null', 'foreign'], ['ตัวเลข', '5', 'foreign'], ['รายการ', '[]', 'foreign'],
    ['รุ่นใหม่กว่า', file(FULL, { version: 2 }), 'newer'],
    ['ไม่มีเลขรุ่น', file(FULL, { version: undefined }), 'broken'], ['เลขรุ่นผิดชนิด', file(FULL, { version: '1' }), 'broken'],
    ['เลขรุ่นเป็นศูนย์', file(FULL, { version: 0 }), 'broken'],
    ['ไม่มีข้อมูล', file(undefined), 'broken'], ['ทุกส่วนเสีย', file({ profile: 1, favorites: 'x', workoutSets: {} }), 'broken'],
  ])('%s บอกว่าผิดแบบไหน', (_, text, error) => {
    expect(readBackup(text)).toEqual({ error })
  })

  it.each([undefined, 'เมื่อวาน', 7, null])('เวลาที่สำรองเป็น %j ยังอ่านข้อมูลได้', (exportedAt) => {
    expect(read(file(FULL, { exportedAt }))).toMatchObject({ exportedAt: null, data: FULL })
  })

  it('เสียบางส่วน เก็บส่วนที่อ่านได้และนับสิ่งที่ข้าม', () => {
    const { data, skipped } = read(file({
      profile: { ...FULL.profile, level: 'expert' },
      favorites: ['squat', null, 'jab', 3],
      workoutSets: [null, { id: 'x' }, { ...LEGS, items: [item('a'), { ...item('b'), sets: '3' }, null] }],
    }))
    expect(data).toEqual({
      profile: { ...FULL.profile, level: 'beginner' }, favorites: ['squat', 'jab'], workoutSets: [{ ...LEGS, items: [item('a')] }],
    })
    expect(skipped).toEqual({ profile: true, favorites: 2, workoutSets: 2, items: 2, adjusted: 0 })
  })

  it('หายหรือผิดชนิดทั้งส่วน บอกว่าทั้งส่วนนั้นอ่านไม่ได้', () => {
    expect(read(file({ workoutSets: [ARMS] }))).toMatchObject({
      data: { ...EMPTY, workoutSets: [ARMS] }, skipped: { profile: true, favorites: 'all', workoutSets: 0 },
    })
    expect(read(file({ ...FULL, workoutSets: 'x' }))).toMatchObject({
      data: { ...FULL, workoutSets: [] }, skipped: { ...NOTHING_SKIPPED, workoutSets: 'all' },
    })
  })

  it('จำนวนเกินช่วงถูกปรับและนับไว้ ชื่อชุดว่างได้ชื่อเริ่มต้น', () => {
    const { data, skipped } = readSets({ ...LEGS, name: '  ', items: [item('a', { sets: 99, amount: -4 }), item('b')] })
    expect(data.workoutSets).toEqual([{ ...LEGS, name: 'ชุดฝึกใหม่', items: [item('a', { sets: 20, amount: 1 }), item('b')] }])
    expect(skipped).toEqual({ ...NOTHING_SKIPPED, adjusted: 1 })
  })

  it('field แปลกปลอมไม่หลุดเข้ามา', () => {
    const { data } = read(file({
      ...FULL, admin: true, profile: { ...FULL.profile, x: 1 },
      workoutSets: [{ ...LEGS, x: 1, items: LEGS.items.map((i) => ({ ...i, x: 1 })) }, ARMS],
    }))
    expect(data).toEqual(FULL)
  })

  it('ท่าโปรดซ้ำเหลือตัวเดียว', () => {
    expect(read(file({ ...FULL, favorites: ['squat', 'jab', 'squat'] })).data.favorites).toEqual(['squat', 'jab'])
  })

  it('ชุดที่ id ซ้ำในไฟล์เหลือตัวที่ใหม่กว่า อยู่ที่เดิม และนับตัวที่ข้าม', () => {
    const newer = { ...LEGS, name: 'วันขาใหม่', updatedAt: '2026-12-26T10:00:00.000Z' }
    for (const pair of [[LEGS, newer], [newer, LEGS]]) {
      const { data, skipped } = readSets(...pair, ARMS)
      expect(data.workoutSets).toEqual([newer, ARMS])
      expect(skipped.workoutSets).toBe(1)
    }
  })

  it('ท่าที่ key ซ้ำในชุดยังอยู่ครบด้วย key ที่ไม่ซ้ำ และอ่านกี่ครั้งก็ได้ key เดิม', () => {
    const twice = { ...LEGS, items: [item('a'), item('a', { note: 'สอง' }), item('a-2'), item('a')] }
    const [{ items }] = readSets(twice).data.workoutSets
    expect(items.map((i) => i.note)).toEqual(['', 'สอง', '', ''])
    expect(new Set(items.map((i) => i.key)).size).toBe(4)
    expect(items[2].key).toBe('a-2')
    expect(readSets(twice).data.workoutSets[0].items).toEqual(items)
  })

  it.each(['', 'a/b', '../x', 'a?b', '100%', 'a b'])('ชุดที่ id เป็น %j เปิดหรือลบจากหน้าเว็บไม่ได้ จึงข้ามและนับไว้', (id) => {
    const { data, skipped } = readSets({ ...LEGS, id }, ARMS)
    expect(data.workoutSets).toEqual([ARMS])
    expect(skipped.workoutSets).toBe(1)
  })

  it.each(['เมื่อวาน', '+275760-09-13T00:00:00.000Z'])('updatedAt เป็น %j ใช้เทียบไม่ได้ จึงนับว่าเก่าที่สุด', (updatedAt) => {
    expect(readSets({ ...LEGS, updatedAt }).data.workoutSets[0].updatedAt).toBe('1970-01-01T00:00:00.000Z')
  })
})

describe('เพิ่มเข้ากับของเดิม', () => {
  const mine: LibraryState = { ...EMPTY, favorites: ['jab', 'lunge'], workoutSets: [ARMS] }

  it('รวมท่าโปรดไม่ซ้ำ ต่อท้ายด้วยชุดที่ยังไม่มี ระดับและการ์ดคงเดิม', () => {
    expect(mergeLibrary(mine, FULL)).toEqual({
      state: { ...mine, favorites: ['jab', 'lunge', 'squat', 'from-the-future'], workoutSets: [ARMS, LEGS] },
      // ท่าที่ไม่มีในคลังเก็บไว้ แต่ไม่นับ เพราะผู้ใช้ไม่เห็น
      favorites: 1, added: [LEGS], updated: [], kept: [],
    })
  })

  it('ชุดเดียวกันที่ต่างกัน ตัวที่แก้ทีหลังชนะทั้งสองทิศ และอยู่ลำดับเดิม', () => {
    const older = { ...LEGS, name: 'เก่า', updatedAt: '2026-12-24T10:00:00.000Z' }
    const has = (...workoutSets: WorkoutSet[]) => ({ ...EMPTY, workoutSets })
    expect(mergeLibrary(has(older, ARMS), has(LEGS))).toMatchObject({
      state: has(LEGS, ARMS), added: [], updated: [older], kept: [],
    })
    expect(mergeLibrary(has(LEGS, ARMS), has(older))).toMatchObject({
      state: has(LEGS, ARMS), added: [], updated: [], kept: [LEGS],
    })
  })

  it('เทียบเวลาจริง ไม่ใช่ตัวอักษร และเวลาเท่ากันใช้ของเครื่องนี้', () => {
    const at = (name: string, updatedAt: string) => ({ ...EMPTY, workoutSets: [{ ...LEGS, name, updatedAt }] })
    // 10:00 ที่ +07:00 คือ 03:00 สากล
    expect(mergeLibrary(at('นี้', '2026-12-25T10:00:00+07:00'), at('ไฟล์', '2026-12-25T04:00:00.000Z')).updated).toHaveLength(1)
    expect(mergeLibrary(at('นี้', 'เมื่อวาน'), at('ไฟล์', '2026-12-25T04:00:00.000Z')).updated).toHaveLength(1)
    expect(mergeLibrary(at('นี้', LEGS.updatedAt), at('ไฟล์', LEGS.updatedAt)).kept).toHaveLength(1)
  })

  it('รวมซ้ำแล้วไม่มีอะไรเปลี่ยน และได้ก้อนเดิมกลับมา', () => {
    const { state } = mergeLibrary(mine, FULL)
    const again = mergeLibrary(state, FULL)
    expect(again).toEqual({ state, favorites: 0, added: [], updated: [], kept: [] })
    expect(again.state).toBe(state)
  })

  it('เนื้อหาเหมือนกันแต่เวลาแก้ต่างกัน ไม่นับว่าต้องปรับ', () => {
    const { updated, kept } = mergeLibrary(FULL, { ...FULL, workoutSets: [{ ...LEGS, updatedAt: '2027-01-01T00:00:00.000Z' }] })
    expect([updated, kept]).toEqual([[], []])
  })
})

describe('สิ่งที่หายเมื่อแทนที่ทั้งหมด', () => {
  it('นับเฉพาะของเดิมที่ไม่มีในไฟล์ และชุดที่เนื้อหาจะเปลี่ยน', () => {
    const changed = { ...LEGS, name: 'วันขาแบบเก่า' }
    expect(lostBy({ ...FULL, favorites: ['squat', 'plank', 'gone'] }, { ...EMPTY, favorites: ['squat'], workoutSets: [changed] }))
      .toEqual({ favorites: 1, removed: [ARMS], changed: [LEGS], profile: true })
  })

  it('ข้อมูลเดียวกันไม่มีอะไรหาย', () => {
    expect(lostBy(FULL, FULL)).toEqual({ favorites: 0, removed: [], changed: [], profile: false })
  })
})
