import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PersistStorage, StorageValue } from 'zustand/middleware'
import { BACKGROUND_NAMES, LEVEL_NAMES, STANCE_NAMES } from '../exercises/labels'
import type { Background, Level, Stance } from '../exercises/types'
import { changeItem, editSet, inRange, newItem, newSet, setName, swapped } from './sets'
import { KEY, libraryStorage, onOtherTabChange } from './storage'

/** `key` แยกท่าเดียวกันที่อยู่ในชุดเดียวกันมากกว่าหนึ่งครั้ง */
export type SetItem = { key: string; exerciseId: string; sets: number; amount: number; note: string }
/** `id` และ `key` เป็น UUID ส่วน `updatedAt` เป็น ISO 8601 */
export type WorkoutSet = { id: string; name: string; items: SetItem[]; updatedAt: string }
export type Profile = { background: Background; level: Level; stance: Stance }

/** ข้อมูลที่บันทึก */
export type LibraryState = { profile: Profile; favorites: string[]; workoutSets: WorkoutSet[] }

type Library = LibraryState & {
  /** อ่านข้อมูลเดิมเสร็จแล้ว ก่อนหน้านี้ค่าที่เห็นเป็นแค่ค่าเริ่มต้น ห้ามแสดงและแก้ไม่ได้ */
  ready: boolean
  /** ตัวเลือกล่าสุดใช้ได้เฉพาะจนกว่าจะปิดเว็บ */
  saveFailed: boolean
  setProfile: (patch: Partial<Profile>) => void
  /** เพิ่มเข้าหรือเอาออกจากท่าโปรด */
  toggleFavorite: (id: string) => void
  /** ได้ id ของชุดใหม่ ก่อน `ready` ไม่สร้างและได้ข้อความว่าง */
  createSet: (name: string) => string
  renameSet: (id: string, name: string) => void
  deleteSet: (id: string) => void
  /** ต่อท้ายชุดด้วยจำนวนที่แนะนำตาม `profile` ตอนนี้ */
  addItem: (setId: string, exerciseId: string) => void
  updateItem: (setId: string, key: string, patch: Partial<Pick<SetItem, 'sets' | 'amount' | 'note'>>) => void
  moveItem: (setId: string, key: string, by: -1 | 1) => void
  removeItem: (setId: string, key: string) => void
  /** ใส่ท่าที่เพิ่งเอาออกกลับที่ตำแหน่ง `index` */
  restoreItem: (setId: string, item: SetItem, index: number) => void
}

const VERSION = 1
const DEFAULT_PROFILE: Profile = { background: 'none', level: 'beginner', stance: 'orthodox' }

export function createLibrary(storage: PersistStorage<LibraryState>) {
  const useStore = create<Library>()(persist(
    (set, get) => {
      const edit = (id: string, change: (set: WorkoutSet) => WorkoutSet) => {
        const { ready, workoutSets } = get()
        const next = editSet(workoutSets, id, change)
        if (ready && next !== workoutSets) set({ workoutSets: next })
      }
      const editItems = (id: string, change: (items: SetItem[]) => SetItem[]) => edit(id, (workout) => {
        const items = change(workout.items)
        const same = items.length === workout.items.length && items.every((item, i) => item === workout.items[i])
        return same ? workout : { ...workout, items }
      })
      return {
        profile: DEFAULT_PROFILE, favorites: [], workoutSets: [], ready: false, saveFailed: false,
        setProfile: (patch) => {
          if (get().ready) set({ profile: { ...get().profile, ...patch } })
        },
        toggleFavorite: (id) => {
          const { ready, favorites } = get()
          if (ready) set({ favorites: favorites.includes(id) ? favorites.filter((other) => other !== id) : [...favorites, id] })
        },
        createSet: (name) => {
          const { ready, workoutSets } = get()
          if (!ready) return ''
          const created = newSet(name)
          set({ workoutSets: [...workoutSets, created] })
          return created.id
        },
        renameSet: (id, name) => edit(id, (workout) => {
          const next = setName(name)
          return next === workout.name ? workout : { ...workout, name: next }
        }),
        deleteSet: (id) => {
          const { ready, workoutSets } = get()
          if (ready && workoutSets.some((s) => s.id === id)) set({ workoutSets: workoutSets.filter((s) => s.id !== id) })
        },
        addItem: (id, exerciseId) => {
          const item = newItem(exerciseId, get().profile)
          if (item) editItems(id, (items) => [...items, item])
        },
        updateItem: (id, key, patch) => editItems(id, (items) => items.map((i) => (i.key === key ? changeItem(i, patch) : i))),
        moveItem: (id, key, by) => editItems(id, (items) => swapped(items, key, by)),
        removeItem: (id, key) => editItems(id, (items) => items.filter((i) => i.key !== key)),
        restoreItem: (id, item, index) => editItems(id, (items) =>
          (items.some((i) => i.key === item.key) ? items : items.toSpliced(index, 0, item))),
      }
    },
    {
      name: KEY,
      version: VERSION,
      storage: guard(storage, (saveFailed) => {
        if (saveFailed !== useStore.getState().saveFailed) useStore.setState({ saveFailed })
      }),
      partialize: ({ profile, favorites, workoutSets }) => ({ profile, favorites, workoutSets }),
      // ตั้ง ready พร้อมข้อมูลในครั้งเดียว หน้าจึงไม่มีจังหวะที่เห็นค่าเริ่มต้นก่อน และขั้นนี้ไม่ทำให้เกิดการเขียน
      merge: (saved, current) => ({ ...current, ...clean(saved), ready: true, saveFailed: false }),
    },
  ))
  onOtherTabChange(() => void useStore.persist.rehydrate())
  // หน้าที่เบราว์เซอร์พักไว้ตอนกดออกไปเว็บอื่นไม่รู้ว่าแท็บอื่นแก้อะไร กลับมาแล้วจึงอ่านใหม่
  // เว้นแต่ยังบันทึกไม่ได้ เพราะงานล่าสุดมีอยู่ในหน้านี้ที่เดียว
  window.addEventListener('pageshow', ({ persisted }) => {
    if (persisted && !useStore.getState().saveFailed) void useStore.persist.rehydrate()
  })
  return useStore
}

/**
 * ครอบที่เก็บข้อมูลแบบใดก็ได้ ให้ความล้มเหลวกลายเป็น `saveFailed` แทนการทำให้เว็บพัง
 * และไม่เขียนทับข้อมูลเดิมที่ยังอ่านไม่เสร็จหรืออ่านไม่ได้
 */
function guard(storage: PersistStorage<LibraryState>, onResult: (failed: boolean) => void): PersistStorage<LibraryState> {
  let source: 'loading' | 'read' | 'unreadable' = 'loading'
  // การแจ้งผลเปลี่ยน store ซึ่งทำให้ persist สั่งเขียนอีกครั้ง
  let reporting = false
  const report = (failed: boolean) => {
    reporting = true
    onResult(failed)
    reporting = false
  }
  return {
    getItem: (name) => settle(
      () => storage.getItem(name),
      (item) => {
        source = 'read'
        // เลขรุ่นที่ไม่ตรงทำให้ persist ทิ้งข้อมูลทั้งก้อน ตอนนี้มีรุ่นเดียว จึงให้ clean เลือกส่วนที่อ่านได้แทน
        return item && ({ ...item, version: VERSION } satisfies StorageValue<LibraryState>)
      },
      () => {
        source = 'unreadable'
        return null
      },
    ),
    setItem: (name, value) => {
      if (source === 'loading' || reporting) return
      if (source === 'unreadable') return report(true)
      return settle(() => storage.setItem(name, value), () => report(false), () => report(true))
    },
    removeItem: (name) => storage.removeItem(name),
  }
}

/** ทำต่อทันทีเมื่อ `run` ตอบทันที เพื่อให้ localStorage พร้อมตั้งแต่ภาพแรกของหน้า */
function settle<T, R>(run: () => T | PromiseLike<T>, done: (value: T) => R, fail: () => R): R | Promise<R> {
  let value: T | PromiseLike<T>
  try {
    value = run()
  } catch {
    return fail()
  }
  return isPromise(value) ? Promise.resolve(value).then(done, fail) : done(value)
}

const isPromise = <T>(value: T | PromiseLike<T>): value is PromiseLike<T> => typeof fields(value).then === 'function'

/** เก็บทุกส่วนที่อ่านได้ ส่วนที่เสียหรือขาดกลับเป็นค่าเริ่มต้นเฉพาะส่วนนั้น */
function clean(saved: unknown): LibraryState {
  const { profile, favorites, workoutSets } = fields(saved)
  const { background, level, stance } = fields(profile)
  return {
    profile: {
      background: known(BACKGROUND_NAMES, background) ? background : DEFAULT_PROFILE.background,
      level: known(LEVEL_NAMES, level) ? level : DEFAULT_PROFILE.level,
      stance: known(STANCE_NAMES, stance) ? stance : DEFAULT_PROFILE.stance,
    },
    favorites: list(favorites).filter((id) => typeof id === 'string'),
    workoutSets: list(workoutSets).filter(isWorkoutSet).map((set) => ({
      ...set,
      items: set.items.filter(isSetItem).map((item) => ({
        ...item, sets: inRange('sets', item.sets, 1), amount: inRange('amount', item.amount, 1),
      })),
    })),
  }
}

const fields = (value: unknown) => (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const known = <K extends string>(names: Record<K, string>, value: unknown): value is K =>
  typeof value === 'string' && Object.hasOwn(names, value)
const allOf = (type: 'string' | 'number', values: unknown[]) => values.every((value) => typeof value === type)

function isWorkoutSet(value: unknown): value is WorkoutSet {
  const { id, name, updatedAt, items } = fields(value)
  return allOf('string', [id, name, updatedAt]) && Array.isArray(items)
}

function isSetItem(value: unknown): value is SetItem {
  const { key, exerciseId, note, sets, amount } = fields(value)
  return allOf('string', [key, exerciseId, note]) && allOf('number', [sets, amount])
}

/** ข้อมูลของผู้ใช้ที่ทุกหน้าใช้ร่วมกัน */
export const useLibrary = createLibrary(libraryStorage)
