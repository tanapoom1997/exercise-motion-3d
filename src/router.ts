import { createHashRouter } from 'react-router'
import type { RouteObject } from 'react-router'
import { App } from './App'
import { ExercisePage } from './pages/ExercisePage'
import { Library } from './pages/Library'
import { NotFound } from './pages/NotFound'
import { PageError } from './pages/PageError'
import { SetPage } from './pages/SetPage'
import { Sets } from './pages/Sets'

const routes: RouteObject[] = [
  {
    Component: App,
    // ดักไว้ใต้ App เครดิตโมเดลจึงยังอยู่แม้หน้าใดหน้าหนึ่งพัง
    children: [{
      ErrorBoundary: PageError,
      children: [
        { index: true, Component: Library },
        { path: 'e/:id', Component: ExercisePage },
        { path: 'sets', Component: Sets },
        { path: 'sets/:id', Component: SetPage },
        { path: '*', Component: NotFound },
      ],
    }],
  },
  // Vite ตัดเงื่อนไขนี้ทิ้งตอน build หน้าสำหรับ dev จึงไม่ติดไปในเว็บจริง
  ...(import.meta.env.DEV
    ? [{ path: 'dev/sheet/:id?', lazy: () => import('./dev/Sheet'), HydrateFallback: () => null }]
    : []),
]

/** ใช้ `#` ในที่อยู่ เว็บจึงวางบนโฮสต์ไฟล์นิ่งที่ไหนก็ได้ */
export const createRouter = () => createHashRouter(routes)
