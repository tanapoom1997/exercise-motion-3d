import type { PersistStorage } from 'zustand/middleware'
import type { LibraryState } from './library'

/** ชื่อที่ใช้เก็บข้อมูลผู้ใช้ทั้งหมด */
export const KEY = 'exercise-library:v1'

/**
 * ที่เดียวที่แตะ localStorage เมื่อมี Backend ให้เปลี่ยนตัวนี้เป็นตัวที่เรียก API ซึ่งตอบเป็น Promise ได้
 * อ่านหรือเขียนไม่ได้ให้โยน error ออกไป store เป็นผู้จัดการ ส่วนข้อมูลที่ไม่ใช่ JSON นับว่ายังไม่มีข้อมูล
 */
export const libraryStorage: PersistStorage<LibraryState> = {
  getItem: (name) => {
    const text = window.localStorage.getItem(name)
    try {
      return text && JSON.parse(text)
    } catch {
      return null
    }
  },
  setItem: (name, value) => window.localStorage.setItem(name, JSON.stringify(value)),
  removeItem: (name) => window.localStorage.removeItem(name),
}

/** เรียก `follow` เมื่อแท็บอื่นแก้หรือล้างข้อมูลนี้ */
export function onOtherTabChange(follow: () => void) {
  window.addEventListener('storage', ({ key }) => {
    // null คือล้างทั้งหมด
    if (key === KEY || key === null) follow()
  })
  // หน้าที่เบราว์เซอร์พักไว้ตอนกดออกไปเว็บอื่นไม่ได้รับ event ข้างบน กลับมาแล้วจึงต้องอ่านใหม่
  window.addEventListener('pageshow', ({ persisted }) => { if (persisted) follow() })
}
