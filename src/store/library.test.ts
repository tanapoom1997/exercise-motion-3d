import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PersistStorage, StorageValue } from 'zustand/middleware'
import { getExercise } from '../exercises'
import { createBackup, readBackup } from './backup'
import { createLibrary } from './library'
import type { LibraryState, SetItem } from './library'
import { libraryStorage } from './storage'

const KEY = 'exercise-library:v1'
const START = { background: 'none', level: 'beginner', stance: 'orthodox' }
const LEGS = {
  id: '6f1c', name: 'วันขา', updatedAt: '2026-12-25T10:00:00.000Z',
  items: [{ key: 'a1', exerciseId: 'squat', sets: 3, amount: 12, note: 'ช้า ๆ' }],
}
const FULL = {
  profile: { background: 'trained', level: 'advanced', stance: 'southpaw' }, favorites: ['squat', 'jab'], workoutSets: [LEGS],
} as LibraryState

/** เปิดเว็บใหม่: store ใหม่ที่อ่านจาก localStorage ของเบราว์เซอร์เดิม */
const openSite = () => createLibrary(libraryStorage)
const stored = () => JSON.parse(localStorage.getItem(KEY)!)
const store = (state: unknown) => localStorage.setItem(KEY, JSON.stringify({ state, version: 1 }))
const data = ({ profile, favorites, workoutSets }: LibraryState) => ({ profile, favorites, workoutSets })

beforeEach(() => localStorage.clear())
afterEach(() => { vi.restoreAllMocks() })

describe('บันทึกและโหลดกลับ', () => {
  it('เปิดครั้งแรกได้ค่าเริ่มต้นทันที และยังไม่เขียนอะไรลงเครื่อง', () => {
    const state = openSite().getState()
    expect(data(state)).toEqual({ profile: START, favorites: [], workoutSets: [] })
    expect(state).toMatchObject({ ready: true, saveFailed: false })
    expect(localStorage).toHaveLength(0)
  })

  it('เลือกแล้วเปิดเว็บใหม่ได้ค่าเดิมครบ โดยแก้เฉพาะข้อที่เลือก', () => {
    const { setProfile } = openSite().getState()
    setProfile({ background: 'trained' })
    setProfile({ level: 'advanced' })
    setProfile({ stance: 'southpaw' })
    expect(openSite().getState().profile).toEqual(FULL.profile)
  })

  it('บันทึกเฉพาะข้อมูลผู้ใช้ ภายใต้ key เดียวพร้อมเลขรุ่น', () => {
    openSite().getState().setProfile({ level: 'intermediate' })
    expect(Object.keys(localStorage)).toEqual([KEY])
    expect(stored()).toEqual({
      state: { profile: { ...START, level: 'intermediate' }, favorites: [], workoutSets: [] }, version: 1,
    })
  })

  it('ท่าโปรดและชุดฝึกที่บันทึกไว้อยู่ครบหลังเปลี่ยนระดับ', () => {
    store(FULL)
    const site = openSite()
    expect(data(site.getState())).toEqual(FULL)
    site.getState().setProfile({ level: 'beginner' })
    expect(stored().state).toEqual({ ...FULL, profile: { ...FULL.profile, level: 'beginner' } })
  })
})

describe('ท่าโปรด', () => {
  it('กดเพิ่มแล้วกดเอาออก เปิดเว็บใหม่ได้ผลเดิมทุกครั้ง โดยระดับกับชุดฝึกไม่เปลี่ยน', () => {
    store({ ...FULL, favorites: [] })
    openSite().getState().toggleFavorite('squat')
    openSite().getState().toggleFavorite('jab')
    expect(data(openSite().getState())).toEqual(FULL)
    openSite().getState().toggleFavorite('squat')
    expect(data(openSite().getState())).toEqual({ ...FULL, favorites: ['jab'] })
    expect(stored().state).toEqual({ ...FULL, favorites: ['jab'] })
  })

  it('id ที่ซ้ำเอาออกหมดในครั้งเดียว ส่วน id ที่ไม่มีในคลังยังอยู่ เพราะอาจเป็นท่าของเว็บรุ่นใหม่กว่า', () => {
    store({ ...FULL, favorites: ['squat', 'from-the-future', 'squat'] })
    const site = openSite()
    site.getState().toggleFavorite('squat')
    expect(site.getState().favorites).toEqual(['from-the-future'])
  })

  it('บันทึกไม่ได้: ท่าโปรดยังใช้ได้ในหน้านี้และบอกว่าบันทึกไม่ได้', () => {
    const site = openSite()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    site.getState().toggleFavorite('squat')
    expect(site.getState()).toMatchObject({ favorites: ['squat'], saveFailed: true })
  })
})

describe('ชุดฝึก', () => {
  const NOW = '2027-01-01T08:00:00.000Z'
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
  const ARMS = { id: 'b2', name: 'วันแขน', updatedAt: '2026-12-20T10:00:00.000Z', items: [] }
  const item = (key: string, exerciseId = 'squat'): SetItem => ({ key, exerciseId, sets: 2, amount: 8, note: '' })
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) }) })
  afterEach(() => { vi.useRealTimers() })

  /** เว็บที่มีชุดวันขากับวันแขนอยู่แล้ว โดยวันขามีท่าตามที่ระบุ */
  const withItems = (...items: SetItem[]) => {
    store({ ...FULL, workoutSets: [{ ...LEGS, items }, ARMS] })
    return openSite()
  }
  const legs = (site: ReturnType<typeof openSite>) => site.getState().workoutSets.find((s) => s.id === LEGS.id)!
  const keys = (site: ReturnType<typeof openSite>) => legs(site).items.map((i) => i.key)

  it('สร้างชุดใหม่ต่อท้าย ได้ id กลับมา และเปิดเว็บใหม่ยังอยู่', () => {
    const site = withItems()
    const id = site.getState().createSet('  วันอก ')
    expect(id).toMatch(UUID)
    expect(openSite().getState().workoutSets).toEqual([
      { ...LEGS, items: [] }, ARMS, { id, name: 'วันอก', items: [], updatedAt: NOW },
    ])
    expect(stored().version).toBe(1)
  })

  it('ชื่อว่างได้ชื่อ "ชุดฝึกใหม่" ทั้งตอนสร้างและเปลี่ยนชื่อ', () => {
    const site = withItems()
    const id = site.getState().createSet('   ')
    site.getState().renameSet(LEGS.id, '')
    expect(site.getState().workoutSets.map((s) => s.name)).toEqual(['ชุดฝึกใหม่', 'วันแขน', 'ชุดฝึกใหม่'])
    site.getState().renameSet(id, ' ขาหนัก ')
    expect(openSite().getState().workoutSets[2].name).toBe('ขาหนัก')
  })

  it('สร้าง UUID ที่ไม่ซ้ำได้แม้ไม่มี crypto.randomUUID เช่นเปิดผ่าน http ในวง LAN', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    const site = openSite()
    const ids = Array.from({ length: 20 }, () => site.getState().createSet('x'))
    vi.unstubAllGlobals()
    for (const id of ids) expect(id).toMatch(UUID)
    expect(new Set(ids).size).toBe(20)
  })

  it.each(['squat', 'lunge', 'plank', 'shadow-1-2'])('เพิ่ม %s ได้จำนวนที่แนะนำตาม profile ตอนนั้น เปลี่ยน profile ภายหลังไม่แก้ของเดิม', (exerciseId) => {
    const { recommended } = getExercise(exerciseId)!
    const site = openSite()
    const id = site.getState().createSet('รวม')
    for (const background of ['none', 'trained'] as const) {
      for (const level of ['beginner', 'intermediate', 'advanced'] as const) {
        site.getState().setProfile({ background, level })
        site.getState().addItem(id, exerciseId)
      }
    }
    site.getState().setProfile({ background: 'none', level: 'beginner' })
    const { items } = openSite().getState().workoutSets[0]
    expect(items.map(({ sets, amount }) => ({ sets, amount }))).toEqual([
      ...Object.values(recommended.none), ...Object.values(recommended.trained),
    ])
    expect(new Set(items.map((i) => i.key)).size).toBe(6)
    for (const i of items) expect(i).toMatchObject({ key: expect.stringMatching(UUID), exerciseId, note: '' })
  })

  it('แก้ท่าเดียวกันที่ซ้ำในชุด เปลี่ยนเฉพาะรายการนั้น', () => {
    const site = withItems(item('a'), item('b'))
    site.getState().updateItem(LEGS.id, 'b', { sets: 4, note: 'หนัก' })
    expect(legs(openSite()).items).toEqual([item('a'), { ...item('b'), sets: 4, note: 'หนัก' }])
  })

  it.each([
    [{ sets: 0 }, { sets: 1 }], [{ sets: -3 }, { sets: 1 }], [{ sets: 21 }, { sets: 20 }], [{ sets: 20 }, { sets: 20 }],
    [{ amount: 0 }, { amount: 1 }], [{ amount: 1000 }, { amount: 999 }], [{ amount: Infinity }, { amount: 999 }],
    [{ amount: 12.4 }, { amount: 12 }], [{ sets: NaN }, { sets: 2 }], [{ amount: NaN }, { amount: 8 }],
    [{ sets: undefined }, { sets: 2 }],
  ])('แก้เป็น %j ได้ %j', (patch, expected) => {
    const site = withItems(item('a'))
    site.getState().updateItem(LEGS.id, 'a', patch)
    expect(legs(site).items).toEqual([{ ...item('a'), ...expected }])
  })

  it('ค่าผิดช่วงในข้อมูลเดิมถูกปรับเข้าช่วงโดยท่ากับโน้ตยังอยู่', () => {
    const site = withItems({ ...item('a'), sets: 0, amount: 5000, note: 'x' }, { ...item('b'), sets: 99, amount: -1 }, { ...item('c'), sets: 2.6 })
    expect(legs(site).items).toEqual([
      { ...item('a'), sets: 1, amount: 999, note: 'x' }, { ...item('b'), sets: 20, amount: 1 }, { ...item('c'), sets: 3 },
    ])
  })

  it('เลื่อนขึ้นและลงได้ทีละตำแหน่ง ท่าแรกขึ้นหรือท่าสุดท้ายลงไม่มีผล', () => {
    const site = withItems(item('a'), item('b'), item('c'))
    const { moveItem } = site.getState()
    moveItem(LEGS.id, 'c', -1)
    expect(keys(site)).toEqual(['a', 'c', 'b'])
    moveItem(LEGS.id, 'a', 1)
    expect(keys(openSite())).toEqual(['c', 'a', 'b'])
    const before = localStorage.getItem(KEY)
    moveItem(LEGS.id, 'c', -1)
    moveItem(LEGS.id, 'b', 1)
    expect(localStorage.getItem(KEY)).toBe(before)
  })

  it('เอาออกแล้วเอากลับมาได้ที่เดิมพร้อมจำนวนกับโน้ต และกลับมาซ้ำไม่ได้', () => {
    const middle = { ...item('b', 'lunge'), sets: 5, note: 'ช้า' }
    const site = withItems(item('a'), middle, item('c'))
    site.getState().removeItem(LEGS.id, 'b')
    expect(keys(openSite())).toEqual(['a', 'c'])
    site.getState().restoreItem(LEGS.id, middle, 1)
    site.getState().restoreItem(LEGS.id, middle, 0)
    expect(legs(openSite()).items).toEqual([item('a'), middle, item('c')])
  })

  it('ลบเฉพาะชุดที่เลือก', () => {
    const site = withItems(item('a'))
    site.getState().deleteSet(LEGS.id)
    expect(openSite().getState().workoutSets).toEqual([ARMS])
  })

  it('แก้ชุดหนึ่งไม่กระทบอีกชุด ท่าโปรด หรือ profile', () => {
    const site = withItems(item('a'), item('b'))
    const { renameSet, addItem, updateItem, moveItem, removeItem } = site.getState()
    renameSet(LEGS.id, 'ขา')
    addItem(LEGS.id, 'plank')
    updateItem(LEGS.id, 'a', { sets: 9 })
    moveItem(LEGS.id, 'a', 1)
    removeItem(LEGS.id, 'b')
    const { profile, favorites, workoutSets } = openSite().getState()
    expect({ profile, favorites }).toEqual({ profile: FULL.profile, favorites: FULL.favorites })
    expect(workoutSets[1]).toEqual(ARMS)
    expect(workoutSets[0].items.map((i) => i.exerciseId)).toEqual(['squat', 'plank'])
  })

  it.each<[string, (s: ReturnType<ReturnType<typeof openSite>['getState']>) => void]>([
    ['เปลี่ยนชื่อ', (s) => s.renameSet(LEGS.id, 'ขา')], ['เพิ่มท่า', (s) => s.addItem(LEGS.id, 'plank')],
    ['แก้โน้ต', (s) => s.updateItem(LEGS.id, 'a', { note: 'x' })], ['เลื่อน', (s) => s.moveItem(LEGS.id, 'a', 1)],
    ['เอาออก', (s) => s.removeItem(LEGS.id, 'a')], ['เอากลับ', (s) => s.restoreItem(LEGS.id, item('z'), 0)],
  ])('%sแล้ว updatedAt ใหม่ขึ้นเสมอ แม้นาฬิกาเครื่องเดินถอยหลัง', (_, edit) => {
    const site = withItems(item('a'), item('b'))
    edit(site.getState())
    expect(legs(site).updatedAt).toBe(NOW)
    vi.setSystemTime('2020-01-01')
    site.getState().renameSet(LEGS.id, 'อีกครั้ง')
    expect(legs(site).updatedAt > NOW).toBe(true)
  })

  it('updatedAt เดิมไม่ใช่วันที่ก็ยังแก้ชุดได้', () => {
    store({ ...FULL, workoutSets: [{ ...LEGS, updatedAt: 'เมื่อวาน' }] })
    const site = openSite()
    site.getState().renameSet(LEGS.id, 'ขา')
    expect(legs(site)).toMatchObject({ name: 'ขา', updatedAt: NOW })
  })

  it('ค่าเดิม ชุดหรือรายการที่ไม่มี และท่าที่ไม่มีในคลัง ไม่ทำให้พังและไม่เขียนอะไร', () => {
    const site = withItems(item('a'))
    const before = localStorage.getItem(KEY)
    const s = site.getState()
    s.renameSet(LEGS.id, LEGS.name)
    s.updateItem(LEGS.id, 'a', { sets: 2, amount: 8, note: '' })
    s.renameSet('ไม่มี', 'x')
    s.deleteSet('ไม่มี')
    s.addItem('ไม่มี', 'squat')
    s.addItem(LEGS.id, 'unknown')
    s.updateItem(LEGS.id, 'ไม่มี', { sets: 3 })
    s.moveItem(LEGS.id, 'ไม่มี', 1)
    s.removeItem(LEGS.id, 'ไม่มี')
    expect(localStorage.getItem(KEY)).toBe(before)
  })

  it('ท่าที่ไม่มีในคลังยังอยู่ครบ และแก้ เลื่อน หรือเอาออกได้', () => {
    const site = withItems(item('a'), item('b', 'from-the-future'))
    site.getState().updateItem(LEGS.id, 'b', { note: 'เก็บไว้' })
    site.getState().moveItem(LEGS.id, 'b', -1)
    expect(legs(openSite()).items).toEqual([{ ...item('b', 'from-the-future'), note: 'เก็บไว้' }, item('a')])
    site.getState().removeItem(LEGS.id, 'b')
    expect(keys(openSite())).toEqual(['a'])
  })

  it('บันทึกไม่ได้: ชุดยังใช้ได้ในหน้านี้และบอกว่าบันทึกไม่ได้', () => {
    const site = withItems()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    site.getState().addItem(LEGS.id, 'squat')
    expect(legs(site).items).toHaveLength(1)
    expect(site.getState().saveFailed).toBe(true)
  })
})

describe('นำเข้าข้อมูล', () => {
  const ARMS = { id: 'b2', name: 'วันแขน', updatedAt: '2026-12-20T10:00:00.000Z', items: [] }
  const MINE = { profile: START, favorites: ['plank'], workoutSets: [ARMS] } as LibraryState
  const EMPTY = { profile: START, favorites: [], workoutSets: [] }

  it('สำรองแล้วนำเข้าในเบราว์เซอร์ที่ว่าง เปิดเว็บใหม่ได้ข้อมูลเดิมครบทุก field', () => {
    store(FULL)
    const file = readBackup(createBackup(openSite().getState()).text)
    if ('error' in file) throw new Error(file.error)
    localStorage.clear()
    openSite().getState().importData(file.data, 'replace')
    expect(data(openSite().getState())).toEqual(FULL)
    expect(stored()).toEqual({ state: FULL, version: 1 })
  })

  it('เพิ่มเข้ากับของเดิมหรือแทนที่ทั้งหมด บันทึกครั้งเดียว', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem')
    for (const [mode, expected] of [
      ['merge', { profile: START, favorites: ['plank', 'squat', 'jab'], workoutSets: [ARMS, LEGS] }], ['replace', FULL],
    ] as const) {
      store(MINE)
      const site = openSite()
      write.mockClear()
      site.getState().importData(FULL, mode)
      expect(write).toHaveBeenCalledTimes(1)
      expect(data(openSite().getState())).toEqual(expected)
    }
  })

  it('นำไฟล์เดิมเข้าซ้ำแล้วไม่ซ้ำและไม่เขียนเพิ่ม', () => {
    store(MINE)
    const site = openSite()
    const write = vi.spyOn(Storage.prototype, 'setItem')
    for (const mode of ['merge', 'replace'] as const) {
      site.getState().importData(FULL, mode)
      write.mockClear()
      const before = localStorage.getItem(KEY)
      site.getState().importData(structuredClone(FULL), mode)
      expect(write).not.toHaveBeenCalled()
      expect(localStorage.getItem(KEY)).toBe(before)
    }
  })

  it('แทนที่ด้วยข้อมูลที่ต่างแค่ลำดับหรือเวลาแก้ ก็ได้ตามไฟล์', () => {
    store({ ...FULL, workoutSets: [LEGS, ARMS] })
    const file = { ...FULL, workoutSets: [ARMS, { ...LEGS, updatedAt: '2020-01-01T00:00:00.000Z' }] }
    openSite().getState().importData(file, 'replace')
    expect(data(openSite().getState())).toEqual(file)
  })

  it('รวมกับข้อมูลล่าสุดที่แท็บอื่นเพิ่งบันทึก', () => {
    store(MINE)
    const site = openSite()
    store({ ...MINE, favorites: ['plank', 'lunge'] })
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }))
    site.getState().importData(FULL, 'merge')
    expect(stored().state.favorites).toEqual(['plank', 'lunge', 'squat', 'jab'])
  })

  it.each(['merge', 'replace'] as const)('บันทึกไม่ได้ (%s): เห็นข้อมูลในหน้านี้ บอกว่าบันทึกไม่ได้ และของเดิมในเครื่องไม่เสีย', (mode) => {
    store(MINE)
    const site = openSite()
    const before = localStorage.getItem(KEY)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    site.getState().importData(FULL, mode)
    expect(site.getState().saveFailed).toBe(true)
    expect(site.getState().workoutSets).toContainEqual(LEGS)
    expect(localStorage.getItem(KEY)).toBe(before)
  })

  it('ชุดที่เวลาแก้ในไฟล์ผิดปกติยังแก้ต่อได้', () => {
    const file = readBackup(createBackup({ ...FULL, workoutSets: [{ ...LEGS, updatedAt: '+275760-09-13T00:00:00.000Z' }] }).text)
    if ('error' in file) throw new Error(file.error)
    const site = openSite()
    site.getState().importData(file.data, 'merge')
    site.getState().renameSet(LEGS.id, 'ขา')
    expect(site.getState().workoutSets[0].name).toBe('ขา')
  })

  it('ก่อนอ่านข้อมูลเดิมเสร็จ ไม่ทำอะไร', () => {
    const setItem = vi.fn()
    const site = createLibrary({ getItem: () => new Promise(() => {}), setItem, removeItem: () => {} })
    site.getState().importData(FULL, 'replace')
    expect(data(site.getState())).toEqual(EMPTY)
    expect(setItem).not.toHaveBeenCalled()
  })
})

describe('ข้อมูลที่เสีย', () => {
  it.each([
    'ไม่ใช่ JSON', '{"state":', '', 'null', '5', '[]', '{}', '{"state":null,"version":1}', '{"state":"x","version":1}',
  ])('%j ได้ค่าเริ่มต้นและยังบันทึกใหม่ได้', (text) => {
    localStorage.setItem(KEY, text)
    const site = openSite()
    expect(data(site.getState())).toEqual({ profile: START, favorites: [], workoutSets: [] })
    expect(site.getState().ready).toBe(true)
    site.getState().setProfile({ level: 'advanced' })
    expect(openSite().getState().profile.level).toBe('advanced')
  })

  it.each([
    ['ระดับที่ไม่รู้จัก', { ...FULL.profile, level: 'expert' }, { ...FULL.profile, level: 'beginner' }],
    ['ชื่อที่ติดมากับ object', { ...FULL.profile, level: 'toString' }, { ...FULL.profile, level: 'beginner' }],
    ['พื้นฐานผิดชนิด', { ...FULL.profile, background: 1 }, { ...FULL.profile, background: 'none' }],
    ['การ์ดหายไป', { background: 'trained', level: 'advanced' }, { ...FULL.profile, stance: 'orthodox' }],
    ['หายทั้งส่วน', undefined, START],
    ['ผิดชนิดทั้งส่วน', 'x', START],
  ])('%s กลับเป็นค่าเริ่มต้นเฉพาะข้อนั้น ท่าโปรดกับชุดฝึกยังอยู่', (_, profile, expected) => {
    store({ ...FULL, profile })
    expect(data(openSite().getState())).toEqual({ ...FULL, profile: expected })
  })

  it('ท่าโปรดเสียบางตัว เหลือเฉพาะตัวที่อ่านได้', () => {
    store({ ...FULL, favorites: ['squat', null, 3, 'jab'] })
    expect(data(openSite().getState())).toEqual(FULL)
    store({ ...FULL, favorites: 'squat' })
    expect(data(openSite().getState())).toEqual({ ...FULL, favorites: [] })
  })

  it('ชุดฝึกเสียบางชุดหรือบางท่า ส่วนที่ดียังอยู่', () => {
    const [item] = LEGS.items
    store({
      ...FULL,
      workoutSets: [
        null, { id: 'x' }, { ...LEGS, name: 7 }, { ...LEGS, items: 'x' },
        { ...LEGS, items: [null, { ...item, sets: '3' }, { ...item, note: undefined }, item] },
      ],
    })
    expect(data(openSite().getState())).toEqual(FULL)
    store({ ...FULL, workoutSets: {} })
    expect(data(openSite().getState())).toEqual({ ...FULL, workoutSets: [] })
  })

  it.each([undefined, 0, 2, 'x'])('เลขรุ่นเป็น %j ก็ไม่ทิ้งข้อมูลที่ยังอ่านได้ และไม่เขียนทับเอง', (version) => {
    const text = JSON.stringify({ state: FULL, version })
    localStorage.setItem(KEY, text)
    expect(data(openSite().getState())).toEqual(FULL)
    expect(localStorage.getItem(KEY)).toBe(text)
  })
})

describe('บันทึกไม่ได้', () => {
  it('พื้นที่เต็ม: ตัวเลือกยังใช้ได้และบอกว่าบันทึกไม่ได้ พอบันทึกได้แล้วก็เลิกบอก', () => {
    const site = openSite()
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    site.getState().setProfile({ level: 'advanced' })
    expect(site.getState()).toMatchObject({ profile: { ...START, level: 'advanced' }, saveFailed: true })
    expect(full).toHaveBeenCalledTimes(1)
    full.mockRestore()
    site.getState().setProfile({ background: 'trained' })
    expect(site.getState().saveFailed).toBe(false)
    expect(openSite().getState().profile).toEqual({ ...START, background: 'trained', level: 'advanced' })
  })

  it('localStorage ถูกปิด: ยังเปิดได้ และบอกเมื่อเลือกแล้วบันทึกไม่ได้', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
    const site = openSite()
    expect(site.getState()).toMatchObject({ profile: START, ready: true, saveFailed: false })
    site.getState().setProfile({ level: 'advanced' })
    expect(site.getState()).toMatchObject({ profile: { level: 'advanced' }, saveFailed: true })
  })
})

describe('ที่เก็บแบบ async เช่น Backend', () => {
  /** ที่เก็บจำลองที่ตอบเมื่อเทสต์สั่ง */
  function remote() {
    const reads: { resolve: (v: StorageValue<LibraryState> | null) => void; reject: (e: Error) => void }[] = []
    const setItem = vi.fn<(name: string, value: StorageValue<LibraryState>) => Promise<void>>(async () => {})
    const storage: PersistStorage<LibraryState> = {
      getItem: () => new Promise((resolve, reject) => reads.push({ resolve, reject })), setItem, removeItem: async () => {},
    }
    return { site: createLibrary(storage), reads, setItem }
  }
  const settled = () => new Promise((done) => setTimeout(done))

  it('ก่อน ready ไม่เขียนทับข้อมูลเดิม โหลดเสร็จแล้วจึงบันทึกได้', async () => {
    const { site, reads, setItem } = remote()
    expect(site.getState().ready).toBe(false)
    site.getState().setProfile({ level: 'intermediate' })
    site.getState().toggleFavorite('squat')
    expect(site.getState().createSet('x')).toBe('')
    site.getState().deleteSet(LEGS.id)
    expect(site.getState().workoutSets).toEqual([])
    expect(setItem).not.toHaveBeenCalled()
    reads[0].resolve({ state: FULL, version: 1 })
    await settled()
    expect(site.getState().ready).toBe(true)
    expect(data(site.getState())).toEqual(FULL)
    expect(setItem).not.toHaveBeenCalled()
    site.getState().setProfile({ level: 'beginner' })
    expect(setItem).toHaveBeenCalledExactlyOnceWith(KEY, {
      state: { ...FULL, profile: { ...FULL.profile, level: 'beginner' } }, version: 1,
    })
  })

  it('สร้างชุดและเพิ่มท่าหลังโหลดเสร็จ ส่งข้อมูลครบไปที่เก็บ', async () => {
    const { site, reads, setItem } = remote()
    reads[0].resolve({ state: FULL, version: 1 })
    await settled()
    const id = site.getState().createSet('วันอก')
    site.getState().addItem(id, 'push-up')
    await settled()
    const { state } = setItem.mock.lastCall![1]
    expect(state).toEqual(data(site.getState()))
    expect(state.workoutSets).toEqual([LEGS, expect.objectContaining({
      id, name: 'วันอก', items: [expect.objectContaining({ exerciseId: 'push-up', ...getExercise('push-up')!.recommended.trained.advanced })],
    })])
  })

  it('บันทึกแล้วล้มทีหลังก็ตั้ง saveFailed และตัวเลือกยังอยู่', async () => {
    const { site, reads, setItem } = remote()
    reads[0].resolve(null)
    await settled()
    setItem.mockRejectedValueOnce(new Error('offline'))
    site.getState().setProfile({ level: 'advanced' })
    await settled()
    expect(site.getState()).toMatchObject({ profile: { level: 'advanced' }, saveFailed: true })
    site.getState().setProfile({ background: 'trained' })
    await settled()
    expect(site.getState().saveFailed).toBe(false)
  })

  it('อ่านข้อมูลเดิมไม่ได้: เว็บใช้ต่อได้ แต่ไม่เขียนค่าเริ่มต้นทับของเดิมที่ยังไม่เห็น', async () => {
    const { site, reads, setItem } = remote()
    reads[0].reject(new Error('offline'))
    await settled()
    expect(site.getState()).toMatchObject({ profile: START, ready: true, saveFailed: false })
    site.getState().setProfile({ level: 'advanced' })
    await settled()
    expect(setItem).not.toHaveBeenCalled()
    expect(site.getState()).toMatchObject({ profile: { level: 'advanced' }, saveFailed: true })
  })
})

describe('แท็บอื่น', () => {
  /** jsdom ส่ง event นี้ให้เฉพาะหน้าต่างอื่น จึงส่งเอง */
  const changedElsewhere = (key: string | null) => window.dispatchEvent(new StorageEvent('storage', { key }))

  it.each([['เปลี่ยนตัวเลือก', KEY, FULL], ['ล้างข้อมูลทั้งหมด', null, { profile: START, favorites: [], workoutSets: [] }]])(
    '%s แล้วแท็บนี้ตาม', (_, key, expected) => {
      const site = openSite()
      site.getState().setProfile({ level: 'intermediate' })
      if (key) store(FULL)
      else localStorage.clear()
      changedElsewhere(key)
      expect(data(site.getState())).toEqual(expected)
      expect(site.getState().ready).toBe(true)
    })

  it('กลับมาที่หน้าที่เบราว์เซอร์พักไว้ ได้ข้อมูลที่แท็บอื่นแก้ระหว่างนั้น จึงไม่เขียนทับด้วยของเก่า', () => {
    const site = openSite()
    store(FULL)
    // หน้าที่ถูกพักไม่ได้รับ event storage
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    expect(data(site.getState())).toEqual(FULL)
  })

  it('กลับมาที่หน้าที่ถูกพักไว้ขณะบันทึกไม่ได้ งานที่อยู่ในหน้านี้ที่เดียวไม่หาย', () => {
    const site = openSite()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    site.getState().createSet('วันขา')
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    expect(site.getState()).toMatchObject({ workoutSets: [{ name: 'วันขา' }], saveFailed: true })
  })

  it('key ของเว็บอื่นในโดเมนเดียวกันไม่เกี่ยว', () => {
    const site = openSite()
    store(FULL)
    changedElsewhere('something-else')
    expect(site.getState().profile).toEqual(START)
  })
})
