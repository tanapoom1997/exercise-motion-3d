import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRouter } from '../router'
import { createBackup } from '../store/backup'
import { useLibrary } from '../store/library'
import type { LibraryState, SetItem, WorkoutSet } from '../store/library'

// jsdom ไม่มี WebGL
vi.mock('../viewer/Stage', () => ({
  Stage: class { setExercise() {} setTime() {} setView() {} resize() {} dispose() {} },
}))
vi.mock('../figure/anatomy', () => ({ loadBody: async () => ({}) }))
vi.mock('../viewer/thumbnails', () => ({ renderThumbnail: async () => 'data:image/webp,x' }))

const KEY = 'exercise-library:v1'
const item = (key: string, rest: Partial<SetItem> = {}): SetItem => ({ key, exerciseId: 'squat', sets: 3, amount: 12, note: '', ...rest })
const LEGS: WorkoutSet = { id: 'legs', name: 'วันขา', updatedAt: '2026-12-25T10:00:00.000Z', items: [item('a', { note: 'ช้า' })] }
const ARMS: WorkoutSet = { id: 'arms', name: 'วันแขน', updatedAt: '2026-12-20T10:00:00.000Z', items: [] }
const CHEST: WorkoutSet = { id: 'chest', name: 'วันอก', updatedAt: '2026-12-21T10:00:00.000Z', items: [] }
const EMPTY: LibraryState = { profile: { background: 'none', level: 'beginner', stance: 'orthodox' }, favorites: [], workoutSets: [] }
/** ข้อมูลในไฟล์ */
const THEIRS: LibraryState = {
  profile: { background: 'trained', level: 'advanced', stance: 'southpaw' }, favorites: ['squat', 'jab', 'from-the-future'], workoutSets: [LEGS, ARMS],
}
/** ข้อมูลในเครื่อง วันขาเก่ากว่าในไฟล์ */
const MINE: LibraryState = {
  ...EMPTY, favorites: ['plank'], workoutSets: [{ ...LEGS, name: 'ขาเก่า', updatedAt: '2026-12-24T10:00:00.000Z' }, CHEST],
}
const fileOf = (text: string, name = 'exercise-backup-2026-12-25.json') => new File([text], name, { type: 'application/json' })
const backupOf = (state: LibraryState) => fileOf(createBackup(state, new Date('2026-12-25T10:20:00.000Z')).text)

const save = (state: LibraryState) => localStorage.setItem(KEY, JSON.stringify({ state, version: 1 }))
const saved = (): LibraryState => JSON.parse(localStorage.getItem(KEY)!).state
let router: ReturnType<typeof createRouter> | undefined
const openWith = async (state?: LibraryState) => {
  if (state) save(state)
  await useLibrary.persist.rehydrate()
  window.history.replaceState(null, '', '#/sets')
  router = createRouter()
  return render(<RouterProvider router={router} />)
}
const fillStorage = () => vi.spyOn(Storage.prototype, 'setItem')
  .mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })

const user = userEvent.setup({ applyAccept: false })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const section = () => screen.getByRole('region', { name: 'สำรองข้อมูล' })
const result = () => within(section()).getByRole('status')
const picker = () => document.querySelector<HTMLInputElement>('input[type=file]')!
const dialog = () => screen.findByRole('dialog', { name: 'นำเข้าจากไฟล์' })
const confirm = () => screen.findByRole('alertdialog')
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
const choose = (file: File) => user.upload(picker(), file)
const askReplace = async (file = backupOf(THEIRS)) => {
  await choose(file)
  await dialog()
  await user.click(button('แทนที่ทั้งหมด'))
  return confirm()
}

/** ไฟล์ที่หน้าเว็บสั่งให้เบราว์เซอร์ดาวน์โหลด */
let downloads: { name: string; blob: Blob }[]
const revoke = vi.fn()
beforeEach(async () => {
  localStorage.clear()
  await useLibrary.persist.rehydrate()
  downloads = []
  revoke.mockClear()
  const blobs: Blob[] = []
  URL.createObjectURL = (blob: Blob) => `blob:${blobs.push(blob) - 1}`
  URL.revokeObjectURL = revoke
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push({ name: this.download, blob: blobs[Number(this.href.slice('blob:'.length))] })
  })
})
afterEach(() => {
  router?.dispose()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('บันทึกเป็นไฟล์', () => {
  it('ได้ไฟล์ที่นำเข้าในเบราว์เซอร์ใหม่ที่ยังไม่มีชุดฝึก แล้วได้ข้อมูลเดิมครบ', async () => {
    const { unmount } = await openWith(THEIRS)
    await user.click(button('บันทึกเป็นไฟล์'))
    const [{ name, blob }] = downloads
    expect(name).toMatch(/^exercise-backup-\d{4}-\d\d-\d\d\.json$/)
    expect(result()).toHaveTextContent(name)
    unmount()

    localStorage.clear()
    await openWith()
    expect(screen.getByRole('main')).toHaveTextContent('ยังไม่มีชุดฝึก')
    await askReplace(new File([blob], name))
    await user.click(button('แทนที่ทั้งหมด'))
    await closed()
    expect(saved()).toEqual(THEIRS)
    expect(screen.getByRole('link', { name: /^วันขา/ })).toBeInTheDocument()
  })

  it('ที่บอกผลไม่ถูกซ่อนขณะว่าง ไม่อย่างนั้นโปรแกรมอ่านจอจะไม่อ่านข้อความแรก', async () => {
    await openWith(MINE)
    expect(result().className).not.toMatch(/hidden/)
    expect(within(await askReplace()).getByRole('status').className).not.toMatch(/hidden/)
  })

  it('บอกว่าไฟล์มีอะไรบ้าง', async () => {
    await openWith()
    for (const what of ['ท่าโปรด', 'ชุดฝึก', 'โน้ต', 'ระดับ']) expect(section()).toHaveTextContent(what)
  })

  it('คืนหน่วยความจำหลังดาวน์โหลดเริ่มไปนานแล้ว เพราะ Safari บน iPhone ถามก่อนดาวน์โหลด', async () => {
    await openWith(MINE)
    vi.useFakeTimers()
    fireEvent.click(button('บันทึกเป็นไฟล์'))
    vi.advanceTimersByTime(30_000)
    expect(revoke).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:0')
  })

  it('บันทึกซ้ำแล้วข้อความบอกผลขึ้นใหม่ โปรแกรมอ่านจอจึงอ่านอีกครั้ง', async () => {
    await openWith(MINE)
    await user.click(button('บันทึกเป็นไฟล์'))
    const first = result().firstElementChild
    await user.click(button('บันทึกเป็นไฟล์'))
    expect(result()).toHaveTextContent(downloads[1].name)
    expect(result().firstElementChild).not.toBe(first)
  })

  it('บันทึกในเครื่องไม่ได้ก็ยังสำรองจากข้อมูลในหน้านี้ได้', async () => {
    await openWith(MINE)
    fillStorage()
    act(() => useLibrary.getState().toggleFavorite('jab'))
    await user.click(button('บันทึกเป็นไฟล์'))
    expect(JSON.parse(await downloads[0].blob.text()).data.favorites).toEqual(['plank', 'jab'])
  })
})

describe('เลือกไฟล์', () => {
  it('ปุ่มนำเข้าเปิดหน้าต่างเลือกไฟล์ และยกเลิกแล้วไม่มีอะไรเกิดขึ้น', async () => {
    await openWith(MINE)
    const opened = vi.spyOn(picker(), 'click')
    await user.click(button('นำเข้าจากไฟล์'))
    expect(opened).toHaveBeenCalledTimes(1)
    fireEvent.change(picker(), { target: { files: [] } })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(result()).toBeEmptyDOMElement()
    expect(saved()).toEqual(MINE)
  })

  it('เห็นก่อนว่าสำรองเมื่อไรและมีอะไร โดยนับเฉพาะท่าโปรดที่เห็นได้ และยังไม่เปลี่ยนอะไร', async () => {
    await openWith(MINE)
    await choose(backupOf(THEIRS))
    expect(await dialog()).toHaveTextContent(/25 ธันวาคม 2569/)
    expect(await dialog()).toHaveTextContent('ท่าโปรด 2 ท่า')
    expect(await dialog()).toHaveTextContent('ชุดฝึก 2 ชุด')
    expect(saved()).toEqual(MINE)
  })

  it('ไม่รู้เวลาที่สำรองก็ยังนำเข้าได้', async () => {
    await openWith()
    await choose(fileOf(JSON.stringify({ ...JSON.parse(createBackup(THEIRS).text), exportedAt: 'x' })))
    expect(await dialog()).toHaveTextContent('ไม่ทราบเวลาที่สำรอง')
  })

  it('ปิดหน้าต่างแล้วไม่มีอะไรเปลี่ยน โฟกัสกลับที่ปุ่มเดิม และเลือกไฟล์เดิมซ้ำได้', async () => {
    await openWith(MINE)
    const file = backupOf(THEIRS)
    for (let round = 0; round < 2; round++) {
      await choose(file)
      await dialog()
      expect(picker().value).toBe('')
      await user.keyboard('{Escape}')
      await closed()
      expect(button('นำเข้าจากไฟล์')).toHaveFocus()
    }
    expect(saved()).toEqual(MINE)
  })

  const { version, ...unversioned } = JSON.parse(createBackup(THEIRS).text)
  const big = fileOf('{}')
  Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 })
  const locked = fileOf('{}')
  locked.text = () => Promise.reject(new DOMException('', 'NotReadableError'))
  it.each([
    ['ว่าง', fileOf(''), 'ว่าง'], ['ไม่ใช่ JSON', fileOf('GIF89a'), 'อ่านไฟล์นี้ไม่ได้'],
    ['ของเว็บอื่น', fileOf('{"a":1}'), 'ไม่ใช่ไฟล์สำรองของเว็บนี้'],
    ['รุ่นใหม่กว่า', fileOf(JSON.stringify({ ...unversioned, version: version + 1 })), 'รุ่นใหม่กว่า'],
    ['เสียทั้งไฟล์', fileOf(JSON.stringify(unversioned)), 'เสีย'],
    ['ใหญ่ผิดปกติ', big, 'ใหญ่เกิน'], ['เบราว์เซอร์เปิดไม่ได้', locked, 'เปิดไฟล์นี้ไม่ได้'],
  ])('ไฟล์%s: บอกว่าเกิดอะไร ข้อมูลเดิมเท่าเดิมทุกตัวอักษร และเลือกไฟล์ใหม่ได้', async (_, file, message) => {
    await openWith(MINE)
    const before = localStorage.getItem(KEY)
    await choose(file)
    const alert = await within(section()).findByRole('alert')
    expect(alert).toHaveTextContent(message)
    expect(alert).toHaveTextContent('ข้อมูลเดิมไม่เปลี่ยน')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(localStorage.getItem(KEY)).toBe(before)
    await choose(backupOf(THEIRS))
    await dialog()
    expect(screen.queryByRole('alert', { hidden: true })).not.toBeInTheDocument()
  })

  it('ไฟล์เสียบางส่วน บอกว่าข้ามอะไรก่อนนำเข้า', async () => {
    await openWith()
    await choose(backupOf({
      profile: { ...THEIRS.profile, level: 'expert' }, favorites: ['squat', null],
      workoutSets: [{ ...LEGS, items: [item('a', { sets: 99 }), null] }, { id: 1 }, null],
    } as unknown as LibraryState))
    const text = (await dialog()).textContent!
    for (const part of ['ท่าโปรด 1 รายการ', 'ชุดฝึก 2 ชุด', 'ท่าในชุด 1 ท่า', 'เกินช่วง 1 ท่า', 'ระดับหรือการ์ด']) expect(text).toContain(part)
  })
})

describe('เพิ่มเข้ากับของเดิม', () => {
  it('บอกก่อนว่าจะเพิ่มและปรับอะไร แล้วบอกผล โดยระดับของเครื่องนี้คงเดิม', async () => {
    await openWith(MINE)
    await choose(backupOf(THEIRS))
    await dialog()
    const merge = button('เพิ่มเข้ากับของเดิม')
    expect(merge).toHaveAccessibleDescription(expect.stringContaining('เพิ่มชุดฝึก 1 ชุด'))
    expect(merge).toHaveAccessibleDescription(expect.stringContaining('ท่าโปรด 2 ท่า'))
    expect(merge).toHaveAccessibleDescription(expect.stringMatching(/ปรับ 1 ชุด.*ขาเก่า/))
    await user.click(merge)
    await closed()
    expect(saved()).toEqual({ ...EMPTY, favorites: ['plank', 'squat', 'jab', 'from-the-future'], workoutSets: [LEGS, CHEST, ARMS] })
    await waitFor(() => expect(result()).toHaveTextContent('เพิ่มชุดฝึก 1 ชุด, ท่าโปรด 2 ท่า และปรับ 1 ชุดแล้ว'))
    expect(result()).not.toHaveTextContent('บันทึกในเครื่องนี้ไม่ได้')
    expect(button('นำเข้าจากไฟล์')).toHaveFocus()
  })

  it('รายการที่ยาวขึ้นดันข้อความบอกผลหลุดจอ จึงเลื่อนมาให้เห็น', async () => {
    const shown = vi.spyOn(Element.prototype, 'scrollIntoView')
    await openWith()
    await choose(fileOf('x'))
    await screen.findByRole('alert')
    expect(shown.mock.contexts.at(-1)).toHaveTextContent('อ่านไฟล์นี้ไม่ได้')
    await choose(backupOf(THEIRS))
    await dialog()
    await user.click(button('เพิ่มเข้ากับของเดิม'))
    await waitFor(() => expect(shown.mock.contexts.at(-1)).toHaveTextContent('เพิ่มชุดฝึก 2 ชุด'))
  })

  it('ชุดในเครื่องที่ใหม่กว่าไฟล์คงเดิม และบอกให้รู้', async () => {
    const newer = { ...LEGS, name: 'ขาใหม่', updatedAt: '2026-12-26T10:00:00.000Z' }
    await openWith({ ...THEIRS, workoutSets: [newer, ARMS] })
    await choose(backupOf(THEIRS))
    await dialog()
    expect(button('เพิ่มเข้ากับของเดิม')).toHaveAccessibleDescription(expect.stringContaining('ขาใหม่'))
    await user.click(button('เพิ่มเข้ากับของเดิม'))
    await waitFor(() => expect(result()).toHaveTextContent('ไม่มีอะไรเปลี่ยน'))
    expect(saved().workoutSets).toEqual([newer, ARMS])
  })

  it('แท็บอื่นแก้ระหว่างเปิดหน้าต่าง ตัวเลขเปลี่ยนตามและของแท็บอื่นไม่หาย', async () => {
    await openWith(MINE)
    await choose(backupOf(THEIRS))
    await dialog()
    act(() => {
      save({ ...MINE, favorites: ['plank', 'lunge', 'jab'], workoutSets: [...MINE.workoutSets, ARMS] })
      window.dispatchEvent(new StorageEvent('storage', { key: KEY }))
    })
    expect(button('เพิ่มเข้ากับของเดิม')).toHaveAccessibleDescription(expect.not.stringContaining('เพิ่มชุดฝึก'))
    await user.click(button('เพิ่มเข้ากับของเดิม'))
    await closed()
    expect(saved().favorites).toEqual(['plank', 'lunge', 'jab', 'squat', 'from-the-future'])
    expect(saved().workoutSets).toEqual([LEGS, CHEST, ARMS])
  })

  it('บันทึกไม่ได้: เห็นข้อมูลในหน้านี้ แต่ไม่บอกว่าสำเร็จถาวร แม้นำเข้าซ้ำที่ไม่มีอะไรเปลี่ยน', async () => {
    await openWith(MINE)
    fillStorage()
    for (let round = 0; round < 2; round++) {
      await choose(backupOf(THEIRS))
      await dialog()
      await user.click(button('เพิ่มเข้ากับของเดิม'))
      await waitFor(() => expect(result()).toHaveTextContent('แต่บันทึกในเครื่องนี้ไม่ได้'))
    }
    expect(screen.getByRole('link', { name: /^วันแขน/ })).toBeInTheDocument()
    expect(saved()).toEqual(MINE)
  })
})

describe('แทนที่ทั้งหมด', () => {
  it('ต้องยืนยันก่อน โดยบอกว่าอะไรจะหาย แล้วใช้ข้อมูลจากไฟล์ทั้งก้อน', async () => {
    await openWith(MINE)
    const ask = await askReplace()
    expect(ask).toHaveAccessibleDescription(expect.stringMatching(/ชุดฝึก 1 ชุด.*วันอก/))
    expect(ask).toHaveAccessibleDescription(expect.stringContaining('ขาเก่า'))
    expect(ask).toHaveAccessibleDescription(expect.stringContaining('ท่าโปรด 1 ท่า'))
    expect(ask).toHaveAccessibleDescription(expect.stringContaining('ระดับ'))
    expect(saved()).toEqual(MINE)
    await user.click(button('แทนที่ทั้งหมด'))
    await closed()
    expect(saved()).toEqual(THEIRS)
    await waitFor(() => expect(result()).toHaveTextContent('แทนของเดิมแล้ว'))
    expect(button('นำเข้าจากไฟล์')).toHaveFocus()
  })

  it.each([['ปุ่มยกเลิก', () => user.click(button('ยกเลิก'))], ['Escape', () => user.keyboard('{Escape}')]])(
    '%s แล้วไม่มีอะไรเปลี่ยน กลับไปเลือกใหม่ได้', async (_, cancel) => {
      await openWith(MINE)
      const before = localStorage.getItem(KEY)
      await askReplace()
      await cancel()
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
      expect(localStorage.getItem(KEY)).toBe(before)
      await dialog()
      await waitFor(() => expect(button('แทนที่ทั้งหมด')).toHaveFocus())
    })

  it('สำรองของเดิมก่อนแทนที่ได้โดยหน้าต่างยังอยู่', async () => {
    await openWith(MINE)
    const ask = await askReplace()
    await user.click(within(ask).getByRole('button', { name: 'สำรองของเดิมก่อน' }))
    expect(JSON.parse(await downloads[0].blob.text()).data).toEqual(MINE)
    expect(within(ask).getByRole('status')).toHaveTextContent(downloads[0].name)
    expect(saved()).toEqual(MINE)
  })

  it('บันทึกไม่ได้: ไม่บอกว่าสำเร็จถาวร และของเดิมในเครื่องยังอยู่', async () => {
    await openWith(MINE)
    fillStorage()
    await askReplace()
    await user.click(button('แทนที่ทั้งหมด'))
    await waitFor(() => expect(result()).toHaveTextContent('แต่บันทึกในเครื่องนี้ไม่ได้'))
    expect(saved()).toEqual(MINE)
  })
})

it('ใช้คีย์บอร์ดอย่างเดียวได้ตั้งแต่ปุ่มนำเข้าจนแทนที่เสร็จ', async () => {
  await openWith(MINE)
  button('นำเข้าจากไฟล์').focus()
  await choose(backupOf(THEIRS))
  await dialog()
  await waitFor(() => expect(button('เพิ่มเข้ากับของเดิม')).toHaveFocus())
  await user.tab()
  expect(button('แทนที่ทั้งหมด')).toHaveFocus()
  await user.keyboard('{Enter}')
  await confirm()
  // เริ่มที่ปุ่มที่ไม่ทำให้อะไรหาย
  expect(button('แทนที่ทั้งหมด')).not.toHaveFocus()
  while (document.activeElement !== button('แทนที่ทั้งหมด')) await user.tab()
  await user.keyboard('{Enter}')
  await closed()
  expect(saved()).toEqual(THEIRS)
})
