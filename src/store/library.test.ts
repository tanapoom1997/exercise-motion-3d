import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PersistStorage, StorageValue } from 'zustand/middleware'
import { createLibrary } from './library'
import type { LibraryState } from './library'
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

  it('key ของเว็บอื่นในโดเมนเดียวกันไม่เกี่ยว', () => {
    const site = openSite()
    store(FULL)
    changedElsewhere('something-else')
    expect(site.getState().profile).toEqual(START)
  })
})
