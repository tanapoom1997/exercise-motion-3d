# คลังท่าออกกำลังกาย 3D Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เว็บคลังท่าออกกำลังกายส่วนตัว 23 ท่าใน 5 หมวด ที่มีตัวละคร 3D ขยับทำท่าให้ดูรอบตัว พร้อมจำนวนที่แนะนำตามระดับผู้ฝึก ท่าโปรด และชุดฝึก

**Architecture:** ท่าแต่ละท่าเป็นข้อมูล keyframe ล้วน ตัวแก้ท่า (pure function) แปลงเวลาเป็นตำแหน่งข้อต่อโดยใช้ IK เพื่อให้มือและเท้าที่วางพื้นไม่ไถล แล้วตัวละครกายวิภาคที่ผูกกับโครงกระดูกของเราเองนำผลไปแสดง หน้าเว็บ React เรียกตัวแสดงผล 3D ผ่าน component เดียว ข้อมูลผู้ใช้อยู่ใน localStorage

**Tech Stack:** React 19.3, Vite 8.4, TypeScript 7.1, Three.js 0.188, Tailwind CSS 4.3 (`@tailwindcss/vite`), shadcn/ui (CLI 4.24, ฐาน `radix-ui` 1.9), lucide-react 1.95, React Router 8.5, Zustand 5.1, Vitest 5.1, Testing Library 16.3 + jsdom, Anuphan (ฟอนต์ไทย ฝังในเว็บ)

**Spec:** [2026-12-22-exercise-3d-library-design.md](../specs/2026-12-22-exercise-3d-library-design.md)

## Global Constraints

- ข้อความบนหน้าเว็บเป็นภาษาไทยทั้งหมด โดยมีชื่อท่าภาษาอังกฤษกำกับ
- ใช้ได้ทั้งมือถือ (กว้างต่ำสุด 360px) และคอม ไม่มีการสมัครสมาชิก ไม่มีเซิร์ฟเวอร์
- ข้อมูลผู้ใช้เก็บใน localStorage key `exercise-library:v1` เท่านั้น
- เพิ่มท่าใหม่ได้โดยเพิ่มไฟล์ใน `src/exercises/` และลงทะเบียนใน `index.ts` โดยไม่แก้ระบบแสดงผล
- Dark Theme ธีมเดียว: สีทุกสีมาจากตัวแปรธีมใน `src/styles.css` (ชื่อตาม shadcn เช่น `--background`, `--primary` และเพิ่ม `--muscle-primary`, `--muscle-secondary`, `--figure-muscle`, `--figure-tendon`, `--figure-bone`, `--figure-eye`, `--figure-prop`, `--stage` สีที่ใช้ในฉาก 3D ต้องเป็น `#rrggbb` เพราะ three อ่าน `oklch()` ไม่ได้) ห้ามใส่ค่าสีตรงใน component เพื่อให้เพิ่มธีมสว่างภายหลังได้
- เลือกไลบรารีที่ frontend ส่วนใหญ่ใช้ก่อนเขียนเอง (ผู้ใช้ขอ) ยกเว้นตัวละครและท่า 3D
- ใช้ component จาก shadcn/ui ก่อนเขียนเอง และเพิ่มเฉพาะชิ้นที่ใช้จริง
- โมเดลจากภายนอกใช้ได้เฉพาะ `src/figure/anatomy.glb` ซึ่งดัดแปลงจาก BodyParts3D (CC BY 4.0) และต้องแสดงเครดิตบนเว็บเสมอ ไม่ใช้แอนิเมชันจากภายนอก ท่าทุกท่าเขียนเอง
- ไม่ทำ: เครื่องมือจัดท่าเอง บัญชีผู้ใช้ การซิงก์ (โหมดจับเวลาฝึกไม่ทำในรอบแรก ย้ายมาอยู่ในรอบสอง)
- ทำงานบน branch ตาม [CONTRIBUTING.md](../../../CONTRIBUTING.md) ไม่ทำบน `main` โดยตรง แต่ละ task จบด้วยการรันเทสต์ และส่งงานตามตาราง "ลำดับส่งงาน"
- Node 26 LTS ระบุใน `.nvmrc` (`26`) และ `engines.node` เป็น `^22.22.2 || ^24.15.0 || >=26.0.0` ตามที่ jsdom, Vitest และ React Router ต้องการ ใช้ pnpm

## Review Focus

1. localStorage เสีย เต็ม หรือถูกปิด → เว็บยังเปิดดูท่าได้ และบอกเมื่อบันทึกไม่ได้ (Task 6)
2. เบราว์เซอร์ไม่มี WebGL หรือ context หลุด → เห็นข้อความอธิบาย ยังอ่านขั้นตอนและใช้หน้าคลังได้ (Task 3, 5)
3. ค้นหาด้วยช่องว่างเกิน ตัวพิมพ์ใหญ่ หรือชื่ออังกฤษ → เจอท่าเดียวกัน (Task 5)
4. ลิงก์ไปท่าหรือชุดฝึกที่ไม่มีอยู่ → หน้า "ไม่พบ" พร้อมทางกลับ (Task 5, 6)
5. จำนวนเซ็ต/ครั้งว่าง ติดลบ หรือมากผิดปกติ → ปรับเข้าช่วงที่ใช้ได้ (Task 6)

## โครงสร้างไฟล์

| ไฟล์ | หน้าที่ |
|---|---|
| `src/rig/types.ts`, `skeleton.ts` | ชนิดข้อมูลท่า และสัดส่วนร่างกาย |
| `src/rig/ik.ts`, `solve.ts` | แปลงท่าเป็นตำแหน่งข้อต่อ และผสมระหว่าง keyframe |
| `src/figure/anatomy.glb`, `anatomy.ts`, `parts.ts` | โมเดลกายวิภาค การโหลด และรายชื่อกล้ามเนื้อกับกระดูก |
| `src/figure/Figure.ts`, `material.ts`, `props.ts` | ขยับตามท่า ระบายสีกล้ามเนื้อ และอุปกรณ์ |
| `scripts/anatomy/*` | แปลง BodyParts3D เป็น `anatomy.glb` รันเองเมื่อแก้โมเดล เว็บไม่ได้ใช้ |
| `src/viewer/Stage.ts`, `ExerciseViewer.tsx`, `thumbnails.ts` | ฉาก กล้อง ปุ่มควบคุม และภาพการ์ด |
| `src/exercises/<id>.ts`, `index.ts`, `search.ts` | ข้อมูล 23 ท่า และการค้นหา/กรอง |
| `src/store/storage.ts`, `library.ts`, `backup.ts` | ที่เก็บข้อมูลที่สลับเป็น API ได้ ระดับผู้ฝึก ท่าโปรด ชุดฝึก โน้ต และไฟล์สำรอง |
| `src/router.ts`, `src/pages/*.tsx` | เส้นทางและหน้าเว็บ |
| `src/components/ui/*`, `src/lib/utils.ts`, `src/styles.css` | component ของ shadcn/ui และตัวแปรธีม |

เส้นทางใช้ `createHashRouter` ของ React Router: `#/`, `#/e/:id`, `#/sets`, `#/sets/:id` เพื่อให้วางบนโฮสต์ไฟล์นิ่งที่ไหนก็ได้

## ลำดับส่งงาน

ผู้ใช้ขอให้ทำทีละงานและ merge เมื่อจบ จึงซอย Task ด้านล่างเป็นงานเล็ก หนึ่งแถวคือหนึ่ง branch และหนึ่ง pull request ทำทีละแถวตามลำดับ และเริ่มแถวถัดไปหลังแถวก่อนหน้า merge แล้ว

| # | งาน | Branch | ขอบเขต | เสร็จเมื่อ | ให้ผู้ใช้ดูก่อน merge |
|---|---|---|---|---|---|
| 1 | ✅ Pose solver | `feat/pose-solver` | Task 1 (ส่วนตั้งโปรเจกต์เสร็จแล้ว) | ระบบคำนวณท่าผ่านเทสต์ | – |
| 2 | ✅ ตัวละคร | `feat/body-figure` | Task 2 | ร่างกาย กล้ามเนื้อ 14 มัด และอุปกรณ์ผ่านเทสต์ | – |
| 3 | ✅ ตัวแสดงผลกับสควอต | `feat/motion-viewer` | Task 3 เฉพาะสควอต | เปิดเว็บแล้วเห็นตัวละครทำสควอต หมุนและควบคุมได้ | ดูหน้าตาตัวละคร |
| 4 | ✅ วิดพื้นและหมัดตรง | `feat/push-up-and-cross` | Task 3 ส่วนที่เหลือ รวมปุ่มสลับการ์ด | ท่าแนวนอนและการบิดตัวถูกต้อง | ดูท่า |
| 5 | ✅ บอดี้เวทที่เหลือ | `feat/bodyweight-exercises` | Task 4: ลันจ์ แพลงก์ ซิตอัพ กลูตบริดจ์ และแบ่งแถบเลือกท่าตามหมวด | หมวดบอดี้เวทครบ 6 ท่า และแถบเลือกท่าแยกตามหมวด | ดูท่า |
| 6 | ✅ คาร์ดิโอ | `feat/cardio-exercises` | Task 4: จัมปิงแจ็ก เมาน์เทนไคลเมอร์ เบอร์พี | หมวดคาร์ดิโอครบ 3 ท่า | ดูท่า |
| 7 | ✅ ฟรีเวท | `feat/free-weight-exercises` | Task 4: เดดลิฟต์ ไบเซปเคิร์ล โชลเดอร์เพรส | หมวดฟรีเวทครบ 3 ท่า | ดูท่า |
| 8 | ✅ มวย | `feat/boxing-exercises` | Task 4b: 6 ท่าของหมวดมวยที่เหลือ | หมวดมวยครบ 7 ท่า | ดูท่า |
| 9 | ✅ ชกลม | `feat/shadow-boxing` | Task 4b: 4 ท่าของหมวดชกลม | หมวดชกลมครบ 4 ท่า รวมเป็น 23 ท่า | ดูท่า |
| 10 | ✅ หน้าคลัง | `feat/exercise-library` | Task 5: หน้าคลัง หมวด ค้นหา และกรอง | เลือกหมวดและหาท่าได้ | ดูหน้าตา |
| 11 | ✅ หน้าท่า | `feat/exercise-page` | Task 5: หน้าท่าและหน้าไม่พบ | อ่านขั้นตอน การหายใจ และข้อผิดพลาดได้ | ดูหน้าตา |
| 12 | ✅ จำนวนที่แนะนำ | `feat/recommended-amounts` | Task 6: store และส่วน "ควรทำกี่ครั้ง" | เลือกพื้นฐานกับระดับแล้วจำได้ | ดูหน้าตา |
| 13 | ✅ ท่าโปรด | `feat/favorites` | Task 6: ท่าโปรด | บันทึกและกรองท่าโปรดได้ | ดูหน้าตา |
| 14 | ✅ ชุดฝึก | `feat/workout-sets` | Task 6: ชุดฝึกและโน้ต | จัดชุดฝึกได้ครบ | ดูหน้าตา |
| 15 | ✅ ตรวจรวม | `chore/final-check` | Task 7 | ผ่านทั้งมือถือ คอม และคีย์บอร์ด | ลองใช้จริง |

เทสต์ของแต่ละแถวครอบเฉพาะท่าและหน้าที่มีแล้วในแถวนั้น จำนวนรวมต่อหมวดตรวจครบที่แถว 9

### รอบสอง

ผู้ใช้ขอเพิ่ม 2026-12-25 ทำด้วยกติกาเดียวกับรอบแรก

| # | งาน | Branch | ขอบเขต | เสร็จเมื่อ | ให้ผู้ใช้ดูก่อน merge |
|---|---|---|---|---|---|
| 16 | ✅ ท่าหลัง | `feat/back-exercises` | Task 8: ดัมเบลโรว์ บาร์เบลโรว์ | กรอง "ปีกหลัง" แล้วเจอท่า รวมเป็น 25 ท่า | ดูท่าและจำนวน |
| 17 | ✅ หลังล่าง ต้นขาหลัง และน่อง | `feat/posterior-chain-exercises` | Task 8: ซูเปอร์แมน โรมาเนียนเดดลิฟต์ เขย่งปลายเท้า | รวมเป็น 28 ท่า | ดูท่าและจำนวน |
| 18 | ✅ การป้องกันในมวย | `feat/boxing-defense` | Task 8: หลบซ้าย/ขวา มุดหลบ ปิดการ์ด | หมวดมวยครบ 10 ท่า รวมเป็น 31 ท่า | ดูท่าและจำนวน |
| 19 | ✅ สำรองและกู้คืนข้อมูล | `feat/backup-restore` | Task 9 | ย้ายท่าโปรดและชุดฝึกไปอีกเบราว์เซอร์ด้วยไฟล์ได้ | ดูหน้าตา |
| 20 | โหมดฝึกตามชุด | `feat/workout-player` | Task 10 | ฝึกจบทั้งชุดได้ตั้งแต่ท่าแรกถึงท่าสุดท้าย | ลองใช้จริง |
| 21 | เวลาพักและเสียงเตือน | `feat/rest-timer` | Task 11 | พักครบเวลาแล้วมีเสียงและไปต่อเอง | ลองใช้จริง |
| 22 | ตรวจรวมรอบสอง | `chore/final-check-2` | Task 12 | ผ่านทั้งมือถือ คอม และคีย์บอร์ด | ลองใช้จริง |

**รอผู้ใช้สั่ง:** เอาเว็บขึ้นออนไลน์ ผู้ใช้ยังไม่เลือกว่าจะขึ้นที่ไหน ห้ามตั้งค่า deploy จนกว่าผู้ใช้จะบอก งานที่ 16–22 ต้องทำได้โดยไม่มีเว็บออนไลน์

---

### Task 1: ตัวแก้ท่า

**Files:**
- Create: `.nvmrc`, `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/rig/{types,skeleton,ik,solve}.ts`
- Test: `src/rig/ik.test.ts`, `src/rig/solve.test.ts`

**Interfaces (Produces):**

```ts
type Vec3 = [number, number, number]          // เมตร, Y ขึ้น, หน้าตัวละครหัน +Z, ซ้ายตัวละครคือ +X
type Hand = 'follow' | 'flat' | 'gripOver' | 'gripUnder' | 'fist' | 'fistIn'
// follow = ค่าเริ่มต้น, Over = คว่ำมือ, Under = หงายมือ เทียบกับแนวไหล่ (ไม่ใช่แกนโลก), fist = กำหมัดตามแนวปลายแขน
// fistIn = กำหมัดหันฝ่ามือเข้าหาต้นแขน อ้างปลายแขนจึงไม่บิดเกินเมื่อลำตัวหันข้าง
// หมัดตรง แย็บ และฮุกใช้ fist โดยพลิกศอกออกให้ฝ่ามือคว่ำ, อัปเปอร์คัตจบที่ fistIn
type ArmPose =
  | { kind: 'world' | 'chest'; wrist: Vec3; pole: Vec3; hand?: Hand }   // pole = ทิศที่ศอกชี้
  | { kind: 'angles'; out: number; fwd: number; elbow: number; hand?: Hand }   // เทียบกับอก, 0 = แขนห้อยตรง
type LegPose = { ball: Vec3; pitch: number; yaw?: number; knee: Vec3 }  // ball = จมูกเท้า, pitch + คือยกส้น, knee = ทิศที่เข่าชี้
type Pose = { pelvis: { pos: Vec3; pitch: number; yaw?: number }; abdomen: number; chest: number; neck: number
              twist?: number; lean?: number   // บิดและเอียงลำตัวจากสะโพกถึงอก แบ่งครึ่งให้ท้องกับอก, ศีรษะมองตรงเสมอเมื่อบิด
              armL: ArmPose; armR: ArmPose; legL: LegPose; legR: LegPose }   // องศา, + คือก้มไปข้างหน้า
type Keyframe = { t: number; pose: Pose }      // t 0–1
type Joint = 'pelvis'|'abdomen'|'chest'|'neck'|'head'|`${'shoulder'|'elbow'|'wrist'|'hip'|'knee'|'ankle'|'ball'}${'L'|'R'}`
type Segment = 'pelvis'|'abdomen'|'chest'|'neck'|'head'|`${'upperArm'|'forearm'|'hand'|'thigh'|'shin'|'foot'|'toes'}${'L'|'R'}`
type SolvedPose = { joints: Record<Joint, Vector3>; rotations: Record<Segment, Quaternion>
  grip: Record<Side, number>; overreach: number }   // grip: 0 แบมือ ถึง 1 กำสนิท

solveTwoBone(root: Vector3, target: Vector3, pole: Vector3, l1: number, l2: number): { mid: Vector3; end: Vector3; overreach: number }
solvePose(pose: Pose): SolvedPose
samplePose(keyframes: Keyframe[], t: number): SolvedPose
mirrorKeyframes(frames: Keyframe[]): Keyframe[]   // กลับซ้ายขวาทั้งท่า ใช้สลับการ์ด
symmetric(half: { arm: ArmPose; leg: LegPose } & Omit<Pose, 'armL'|'armR'|'legL'|'legR'>): Pose
```

สัดส่วนใน `skeleton.ts` (สูงราว 1.75 ม.): ต้นขา 0.42, แข้ง 0.42, ข้อเท้าสูง 0.08, ต้นแขน 0.29, ปลายแขน 0.26, สะโพกห่างกึ่งกลาง 0.095, ไหล่ห่างกึ่งกลาง 0.19 และสูงจากข้อต่ออก 0.20, สะโพกถึงข้อต่อท้อง 0.10, ท้อง 0.16, อก 0.27, คอ 0.09, ศีรษะ 0.22, จมูกเท้าอยู่หน้าข้อเท้า 0.13 และต่ำกว่า 0.05, ข้อมือถึงกลางฝ่ามือ 0.08

`pole` และ `knee` เป็นเวกเตอร์ทิศทาง ไม่ใช่จุด อยู่ในพิกัดโลก ยกเว้น `kind: 'chest'` ที่ทั้ง `wrist` และ `pole` อยู่ในพิกัดของอก โดยมีจุดเริ่มที่ข้อต่ออก

- [ ] **Step 1:** ตั้งโปรเจกต์ด้วยเวอร์ชันใน Tech Stack และสคริปต์ `dev`, `test`, `build` (`tsc --noEmit && vite build`) ตั้ง Tailwind, alias `@/` และ shadcn/ui พร้อมตัวแปรธีมมืดใน `src/styles.css`; `index.html` มี `class="dark"`, `color-scheme: dark`, `theme-color` และสีพื้นหลังแบบ inline เพื่อไม่ให้จอวาบขาวตอนโหลด
- [ ] **Step 2:** เขียนเทสต์ให้ล้มก่อน
  - `solveTwoBone`: ความยาวกระดูกทั้งสองคงเดิม (±1e-6), ข้อกลางงอไปทาง `pole`, เป้าหมายไกลเกินให้แขนตรงและ `overreach` เท่าระยะที่ขาด, เป้าหมายซ้อน root ไม่เกิด NaN
  - `solvePose`: ท่ายืนตรงมีศีรษะสูงสุดและฝ่าเท้าที่ y≈0; `pelvis.pitch = 90` ให้ศีรษะชี้ +Z และหน้าคว่ำ
  - การบิด: `yaw` และ `twist` บวกหันลำตัวไปทาง +X, ศีรษะยังหันหน้า +Z (±1°), `lean` บวกเอียงไปทาง +X; หมุน `yaw` ของเท้าแล้ว `ball` อยู่ที่เดิม; `mirrorKeyframes` สองครั้งได้ท่าเดิม และครั้งเดียวได้ข้อมือซ้ายขวาสลับกันพอดี
  - `samplePose`: เท้าที่ตำแหน่งเท่ากันสอง keyframe อยู่นิ่งทุกค่า t แม้สะโพกขยับ; ผสม `angles` กับ `world` แล้วต่อเนื่อง; t นอก 0–1 ถูก clamp
  - ความเร็วเมื่อผ่าน keyframe กลางทาง (ค่า 0 → 1 → 2) ไม่เป็นศูนย์; keyframe ติดกันที่ค่าเท่ากันได้ค่าคงที่ ไม่เหวี่ยงเกิน; ความเร็วที่จุดต่อวน t=1 กับ t=0 ตรงกัน
- [ ] **Step 3:** รัน `pnpm test` ต้องเห็น FAIL เพราะยังไม่มีฟังก์ชัน
- [ ] **Step 4:** เขียน `ik.ts` และ `solve.ts` ผสมค่าด้วย monotone cubic (Fritsch–Carlson) แบบวนรอบ ท่าจะได้ไม่กระตุกที่ keyframe และไม่เหวี่ยงเกินค่า ถ้าแขนข้างหนึ่งใช้ `kind` เดียวตลอดท่าให้ผสมพารามิเตอร์ ถ้าปนกันให้แปลงทุก keyframe ของแขนนั้นเป็นตำแหน่งข้อมือในโลกก่อน
- [ ] **Step 5:** รัน `pnpm test` ต้อง PASS

### Task 2: ตัวละครและกล้ามเนื้อ

> **เปลี่ยนแล้ว:** หลังผู้ใช้เห็นหุ่นปั้นใน Task 3 จึงขอหน้าตาแบบกายวิภาค ตัวละครปัจจุบันมาจาก BodyParts3D ตาม[ดีไซน์](../specs/2026-12-22-exercise-3d-library-design.md#แนวทางที่พิจารณา) `sdf.ts` กับ `body.ts` ถูกลบแล้ว รายละเอียดด้านล่างที่พูดถึงการปั้นด้วย SDF เป็นของรุ่นแรก

**Files:**
- Create: `src/figure/{sdf,body,Figure,props}.ts`
- Test: `src/figure/{sdf,body,Figure}.test.ts`

**Interfaces:**
- Consumes: `SolvedPose`, `Segment`
- Produces:

```ts
type Muscle = 'chest'|'shoulders'|'biceps'|'triceps'|'forearms'|'traps'|'lats'|'lowerBack'
            | 'abs'|'obliques'|'glutes'|'quads'|'hamstrings'|'calves'
type PropKind = 'none' | 'dumbbells' | 'barbell'
type FigureColors = { muscle; tendon; bone; eye; musclePrimary; muscleSecondary; prop: ColorRepresentation }
// ค่าของ --figure-muscle, --figure-tendon, --figure-bone, --figure-eye, --muscle-primary, --muscle-secondary, --figure-prop
loadBody(): Promise<Body>   // โหลดครั้งเดียว ใช้ร่วมกันทุก Figure ล้มเหลวแล้วเรียกใหม่ได้
class Figure { constructor(colors: FigureColors, body: Body); readonly object: Group; apply(p: SolvedPose): void
  highlight(primary: Muscle[], secondary: Muscle[]): void; setProp(k: PropKind): void
  lowestY(segment?: Segment): number   // จุดต่ำสุดของผิวจริงหลัง apply
  dispose(): void }
```

แนวทาง: แต่ละท่อนของร่างกายเป็นชิ้นแข็งแบบหุ่นข้อต่อ ปั้นจากทรงรีและแคปซูลที่หลอมผิวเข้าหากัน (SDF + surface nets, ช่องกริดราว 1 ซม.) แต่ละจุดบนผิวจำว่าเป็นกล้ามเนื้อใด การเน้นสีจึงเปลี่ยนแค่สีของจุด ชิ้นด้านขวาสะท้อนจากด้านซ้าย รูปทรงสร้างครั้งเดียวและใช้ร่วมกันทุก `Figure` ทั้งในภาพการ์ดและหน้าท่า

- [ ] **Step 1:** เขียนเทสต์ให้ล้มก่อน: ทรงกลมจาก surface nets เป็นผิวปิดและรัศมีคลาดไม่เกินหนึ่งช่องกริด; กล้ามเนื้อทั้ง 14 มัดมีจุดบนผิวอย่างน้อย 20 จุด; `highlight(['quads'], [])` เปลี่ยนสีเฉพาะจุดของ quads และเรียกซ้ำด้วยค่าว่างแล้วกลับสีเดิม; บาร์เบลอยู่กึ่งกลางระหว่างสองมือ (±5 มม.)
- [ ] **Step 2:** รันให้เห็น FAIL แล้วเขียนโค้ด
- [ ] **Step 3:** รัน `pnpm test` ต้อง PASS และสร้างร่างทั้งตัวเสร็จใน 500 ms บนเครื่องนี้

### Task 3: ตัวแสดงผล 3D กับสควอต วิดพื้น และหมัดตรง (จุดตรวจหน้าตา)

**Files:**
- Create: `src/viewer/{Stage.ts,ExerciseViewer.tsx}`, `src/exercises/{types,squat,push-up,cross,index}.ts`, `.claude/launch.json`
- Test: `src/viewer/ExerciseViewer.test.tsx`, `src/exercises/exercises.test.ts`

**Interfaces (Produces):**

```ts
type Phase = { from: number; label: string; breath: 'in' | 'out' | 'hold' | 'free'; punch?: 1 | 2 | 3 | 4 | 5 | 6 }
type Background = 'none' | 'trained'                      // ไม่มีพื้นฐาน / มีพื้นฐาน
type Level = 'beginner' | 'intermediate' | 'advanced'      // ระดับผู้ฝึก: เริ่มต้น / ปานกลาง / สูง
type Dose = { sets: number; amount: number }
type Category = 'bodyweight' | 'cardio' | 'freeWeight' | 'boxing' | 'shadowBoxing'
// บอดี้เวท / คาร์ดิโอ / ฟรีเวท / มวย / ชกลม เรียงตามนี้เสมอ
type Stance = 'orthodox' | 'southpaw'                     // ถนัดขวา / ถนัดซ้าย ข้อมูลท่าเขียนแบบ orthodox
type Exercise = { id: string; nameTh: string; nameEn: string; category: Category
  primary: Muscle[]; secondary: Muscle[]; equipment: 'none' | 'dumbbells' | 'barbell'
  difficulty: 'easy' | 'medium' | 'hard'; duration: number   // ความยากของท่า, วินาทีต่อรอบ
  unit: 'reps' | 'repsPerSide' | 'seconds' | 'rounds'; recommended: Record<Background, Record<Level, Dose>>
  keyframes: Keyframe[]; phases: Phase[]; contacts: { joint: Joint; segment: Segment; from: number; to: number }[]
  thumbT: number; view: CameraView; steps: string[]; breathing: string; mistakes: { wrong: string; fix: string }[] }
type CameraView = 'front' | 'side' | 'back' | 'threeQuarter'
class Stage { constructor(canvas: HTMLCanvasElement, body: Body, onContextLost: () => void); setExercise(e: Exercise): void
  setTime(t: number): void; setView(v: CameraView): void; resize(): void; dispose(): void }
<ExerciseViewer exercise={Exercise} stance={Stance} onStanceChange={(s: Stance) => void} />   // ปุ่มสลับการ์ดขึ้นเฉพาะหมวดมวยและชกลม
exercises: Exercise[]; getExercise(id: string): Exercise | undefined
```

ปุ่มควบคุม: เล่น/หยุด, ความเร็ว 0.25× 0.5× 1× 1.5×, แถบเลื่อนเวลาที่มีขีดบอกจังหวะ, ก่อนหน้า/ถัดไปทีละจังหวะ (กดแล้วหยุดเล่น), มุมหน้า/ข้าง/หลัง และลากหมุนหรือซูมได้ กล้องลงใต้พื้นไม่ได้ และแสดงชื่อจังหวะกับการหายใจตามเวลาจริง

- [ ] **Step 1:** เขียน `exercises.test.ts` ที่วนทุกท่าใน `exercises` ตรวจ 120 ช่วงเวลาต่อรอบ
  - keyframe เริ่มที่ 0 จบที่ 1 และต่อวนกันสนิท (≤ 1 มม.); `overreach` ≤ 5 มม.
  - `lowestY()` ของผิวจริงทั้งตัว ≥ −1 ซม. (ตรวจผิว ไม่ใช่จุดข้อต่อ)
  - ช่วงใน `contacts` ข้อต่อเคลื่อนไม่เกิน 5 มม. และ `lowestY(segment)` ห่างพื้นไม่เกิน 1 ซม.
  - เข่าและศอกงอ 0–155°; ไม่มีข้อต่อใดกระโดดเกิน 12 ซม. ระหว่างช่วงตรวจ
  - ขั้นตอน ≥ 3 ข้อ, ข้อผิดพลาด ≥ 2 ข้อ, มีจังหวะหายใจ, เฟสเรียงเวลาและเริ่มที่ 0
  - `recommended` ครบ 6 ช่อง; `sets × amount` ไม่ลดลงเมื่อระดับสูงขึ้น; `trained.beginner` ≥ `none.advanced`
- [ ] **Step 2:** เขียนเทสต์ `ExerciseViewer` (จำลอง `Stage`): กดหยุดแล้วเวลาไม่เดิน; ความเร็ว 0.5× เดินครึ่งหนึ่ง; กด "จังหวะถัดไป" จากจังหวะสุดท้ายวนไปจังหวะแรกและหยุด; `prefers-reduced-motion` เริ่มแบบหยุด; `Stage` โยน error แล้วเห็นข้อความ "อุปกรณ์นี้แสดงภาพ 3D ไม่ได้"; สลับการ์ดแล้ว `Stage` ได้ท่าที่กลับด้านโดยเวลาไม่กระโดด และท่าสควอตไม่มีปุ่มนี้; จังหวะที่มี `punch` แสดงเลขหมัด; เรียก `onContextLost` ระหว่างเล่นแล้วเห็นข้อความพร้อมปุ่ม "ลองใหม่"
- [ ] **Step 3:** รันให้เห็น FAIL แล้วเขียน `Stage`, `ExerciseViewer` สควอต วิดพื้น และหมัดตรง หยุดเรนเดอร์เมื่อแท็บถูกซ่อน และจำกัด pixel ratio ที่ 2 ปุ่มใช้ `button`, `slider`, `toggle-group` ของ shadcn/ui ฉากพื้นเข้มมีไฟขอบ (rim light) ให้ตัวละครแยกจากพื้นหลังทุกมุม และ `Stage` อ่านสีจากตัวแปรธีม
- [ ] **Step 4:** รัน `pnpm test` ต้อง PASS
- [ ] **Step 5:** เปิดในเบราว์เซอร์ ถ่ายภาพสควอตและวิดพื้นที่จุดบนและล่าง และหมัดตรงตอนตั้งการ์ดกับตอนแขนสุด จากมุมหน้า/ข้าง/หลัง แก้สัดส่วนและรอยต่อจนดูเป็นคนที่มีกล้ามเนื้ออ่านออก
- [ ] **Step 6:** ส่งภาพให้ผู้ใช้ดูหน้าตาตัวละคร แล้วรอคำตอบก่อนทำท่าที่เหลือ

### Task 4: อีก 10 ท่า

**Files:**
- Create: `src/exercises/{lunge,plank,sit-up,glute-bridge,jumping-jack,mountain-climber,burpee,deadlift,biceps-curl,shoulder-press}.ts`
- Modify: `src/exercises/index.ts`, `src/exercises/exercises.test.ts`

| ท่า | หมวด | กล้ามเนื้อหลัก / รอง | อุปกรณ์ | ความยากของท่า | จุดที่ต้องนิ่ง |
|---|---|---|---|---|---|
| สควอต Squat | บอดี้เวท | quads, glutes / hamstrings, lowerBack, abs | ไม่มี | ง่าย | เท้าสองข้าง |
| ลันจ์ Lunge | บอดี้เวท | quads, glutes / hamstrings, calves | ไม่มี | ง่าย | เท้าหน้า |
| วิดพื้น Push-up | บอดี้เวท | chest, triceps / shoulders, abs | ไม่มี | กลาง | มือ จมูกเท้า |
| แพลงก์ Plank | บอดี้เวท | abs, obliques / shoulders, lowerBack | ไม่มี | ง่าย | ศอก จมูกเท้า |
| ซิตอัพ Sit-up | บอดี้เวท | abs / obliques | ไม่มี | ง่าย | เท้า |
| กลูตบริดจ์ Glute bridge | บอดี้เวท | glutes / hamstrings, lowerBack | ไม่มี | ง่าย | เท้า |
| จัมปิงแจ็ก Jumping jack | คาร์ดิโอ | calves, shoulders / quads, glutes | ไม่มี | ง่าย | – |
| เมาน์เทนไคลเมอร์ Mountain climber | คาร์ดิโอ | abs / shoulders, quads, obliques | ไม่มี | กลาง | มือ |
| เบอร์พี Burpee | คาร์ดิโอ | quads, chest / shoulders, triceps, abs, glutes | ไม่มี | ยาก | มือช่วงวางพื้น |
| เดดลิฟต์ Deadlift | ฟรีเวท | hamstrings, glutes, lowerBack / quads, traps, forearms | บาร์เบล | ยาก | เท้า |
| ไบเซปเคิร์ล Biceps curl | ฟรีเวท | biceps / forearms | ดัมเบล | ง่าย | เท้า |
| โชลเดอร์เพรส Shoulder press | ฟรีเวท | shoulders / triceps, traps | ดัมเบล | กลาง | เท้า |

ค่า `recommended` และ `unit` ของทุกท่าใช้ตามตาราง "จำนวนที่แนะนำ" ในดีไซน์ทุกช่อง (รวมสควอตและวิดพื้นใน Task 3)

**แถบเลือกท่าชั่วคราวใน `src/App.tsx` (ทำในงานที่ 5 ผู้ใช้ขอ 2026-12-22):** เลือกหมวดก่อน แล้วเห็นเฉพาะท่าในหมวดนั้น เรียงหมวดตาม `Category` เปลี่ยนหมวดแล้วเปิดท่าแรกของหมวด และไม่แสดงหมวดที่ยังไม่มีท่า ชื่อหมวดภาษาไทยเก็บที่เดียวเพื่อให้หน้าคลัง (Task 5) ใช้ต่อ เทสต์: หมัดตรงอยู่ในหมวดมวยและไม่ปนกับบอดี้เวท, หมวดว่างไม่ขึ้น, เปลี่ยนหมวดแล้วได้ท่าแรกของหมวด

- [ ] **Step 1:** เพิ่มเทสต์: ค่า `recommended` ตรงกับตารางในดีไซน์; มีครบ 12 ท่าของสามหมวดแรกตามตาราง หมวดตรงกับตาราง และ id ไม่ซ้ำ; เดดลิฟต์มีแกนบาร์ห่างผิวขา 1–12 ซม. ตลอดทาง (ไม่ทะลุหน้าแข้งหรือเข่า และไม่ลอยออกไปไกล); ไบเซปเคิร์ลใช้ `gripUnder` ส่วนเดดลิฟต์และโชลเดอร์เพรสใช้ `gripOver` เทสต์จาก Task 3 ครอบทุกท่าที่ลงทะเบียนอยู่แล้ว
- [ ] **Step 2:** รันให้เห็น FAIL แล้วเขียนทีละท่าจนเทสต์ของท่านั้น PASS
- [ ] **Step 3:** ทำหน้าเฉพาะโหมด dev (`#/dev/sheet`) เรียง 6 ช่วงเวลาของทุกท่า ตรวจด้วยตาจากมุมหน้าและข้าง แล้วแก้ท่าที่ดูผิดธรรมชาติ หน้านี้ไม่ติดไปใน build จริง

### Task 4b: หมวดมวยและชกลม อีก 10 ท่า

**Files:**
- Create: `src/exercises/{boxing-stance,jab,lead-hook,rear-hook,lead-uppercut,rear-uppercut,shadow-jab-footwork,shadow-1-2,shadow-1-2-3,shadow-1-2-slip-2}.ts`, `src/exercises/boxing.ts` (ท่าการ์ดและหมัดที่ใช้ร่วมกัน)
- Modify: `src/exercises/{index,cross}.ts`, `src/exercises/exercises.test.ts`

**Interfaces (Produces):** `guard: Pose` และ `punch(n: 1 | 2 | 3 | 4 | 5 | 6): Pose` ใน `boxing.ts` คอมโบทุกท่าประกอบจากสองตัวนี้ เพื่อให้หมัดเดียวกันเหมือนกันทุกที่

| ท่า | หมวด | กล้ามเนื้อหลัก / รอง | ความยากของท่า | หมัดตามลำดับ |
|---|---|---|---|---|
| ท่ายืนและตั้งการ์ด Boxing stance | มวย | calves, shoulders / abs, quads | ง่าย | – |
| แย็บ Jab | มวย | shoulders, triceps / abs, calves | ง่าย | 1 |
| หมัดตรง Cross | มวย | shoulders, obliques / chest, triceps, glutes, calves | ง่าย | 2 |
| ฮุกหน้า Lead hook | มวย | obliques, shoulders / chest, biceps, glutes | กลาง | 3 |
| ฮุกหลัง Rear hook | มวย | obliques, shoulders / chest, biceps, glutes | กลาง | 4 |
| อัปเปอร์คัตหน้า Lead uppercut | มวย | shoulders, biceps / obliques, glutes, quads | กลาง | 5 |
| อัปเปอร์คัตหลัง Rear uppercut | มวย | shoulders, biceps / obliques, glutes, quads | กลาง | 6 |
| ฟุตเวิร์กกับแย็บ Jab footwork | ชกลม | calves, shoulders / quads, triceps | กลาง | 1 |
| คอมโบ 1-2 Jab–cross | ชกลม | shoulders, obliques / chest, triceps, calves | ง่าย | 1, 2 |
| คอมโบ 1-2-3 Jab–cross–hook | ชกลม | obliques, shoulders / chest, triceps, glutes | กลาง | 1, 2, 3 |
| คอมโบ 1-2-หลบ-2 Jab–cross–slip–cross | ชกลม | obliques, abs / shoulders, quads | ยาก | 1, 2, 2 |

- [ ] **Step 1:** เพิ่มเทสต์ให้ล้มก่อน: มีครบ 23 ท่า และจำนวนต่อหมวดเป็น 6/3/3/7/4; ลำดับ `punch` ใน `phases` ตรงกับตาราง; มือที่ไม่ได้ต่อยอยู่ห่างคางไม่เกิน 20 ซม. ตลอดหมัด; ตอนสุดแขน แย็บและหมัดตรงมีศอกงอไม่เกิน 15° และข้อมือสูงระดับไหล่ถึงคาง, ฮุกศอกงอ 70–110°, อัปเปอร์คัตข้อมือเคลื่อนขึ้น; หมัดมือหลังทุกหมัดบิดสะโพก ≥ 30° และส้นเท้าหลังยก; ทุกท่ากลับมาที่ `guard`; ท่าที่กลับด้านแล้วผ่านเทสต์ชุดเดียวกัน
- [ ] **Step 2:** รันให้เห็น FAIL แล้วเขียน `boxing.ts` และทีละท่าจนผ่าน เทสต์ร่วมจาก Task 3 ครอบทุกท่าที่ลงทะเบียน โดยฟุตเวิร์กระบุ `contacts` เฉพาะช่วงที่เท้าวางนิ่ง
- [ ] **Step 3:** ตรวจด้วยตาจากมุมหน้า ข้าง และเฉียง ทั้งสองการ์ด ในหน้า `#/dev/sheet`

### Task 5: หน้าคลังและหน้าท่า

**Files:**
- Create: `src/router.ts`, `src/exercises/search.ts`, `src/viewer/thumbnails.ts`, `src/pages/{Library,ExercisePage,NotFound}.tsx`
- Modify: `src/main.tsx`, `src/styles.css`
- Test: `src/exercises/search.test.ts`, `src/pages/pages.test.tsx`

**Interfaces (Produces):**

```ts
type Filters = { category: Category | null; query: string; muscle: Muscle | null; equipment: Exercise['equipment'] | null; difficulty: Exercise['difficulty'] | null }
filterExercises(list: Exercise[], f: Filters): Exercise[]
groupByCategory(list: Exercise[]): { category: Category; items: Exercise[] }[]   // ข้ามหมวดที่ว่าง
renderThumbnail(e: Exercise): Promise<string>   // data URL, ใช้ renderer ร่วมตัวเดียวและแคชไว้, reject เมื่อไม่มี WebGL
```

ทิศทางหน้าตา (ข้อเสนอของผู้สร้าง ผู้ใช้แก้ได้): Dark Theme แบบสตูดิโอไฟมืด พื้นเทาเข้มเกือบดำ (ไม่ดำสนิท) ตัวละครสีเทาเซรามิกอ่อนให้เด่นจากฉาก กล้ามเนื้อหลักสีส้มแดง กล้ามเนื้อรองสีเดียวกันแต่หม่นกว่า มีคำอธิบายสีกำกับ ไม่ใช้สีส้มแดงกับปุ่มทั่วไป เพื่อให้สีนี้หมายถึงกล้ามเนื้อเท่านั้น ใช้ skill `frontend-design` ลงรายละเอียดก่อนปรับธีม ไม่ปล่อยหน้าตา shadcn แบบค่าเริ่มต้น

- [ ] **Step 1:** เขียนเทสต์ให้ล้มก่อน: เลือกหมวดคาร์ดิโอเห็นเฉพาะ 3 ท่าของหมวด; ดูทั้งหมดเห็น 5 กลุ่มเรียงบอดี้เวท คาร์ดิโอ ฟรีเวท มวย ชกลม จำนวน 6/3/3/7/4; ค้นหา "jab" เจอทั้งแย็บและคอมโบที่มีแย็บ; เปลี่ยนหมวดแล้วตัวกรองอื่นยังอยู่; เปิดท่าแล้วกดย้อนกลับได้หมวดเดิม; `?category=` ที่ไม่รู้จักแสดงทั้งหมด; `"  SQUAT "`, `"สควอต"` และ `"squat"` เจอสควอต; กรอง `glutes` เจอทั้งท่าที่เป็นกล้ามเนื้อหลักและรอง โดยท่าหลักขึ้นก่อน; ตัวกรองหลายตัวใช้ร่วมกันแบบ AND; ไม่พบผลให้มีปุ่ม "ล้างตัวกรอง"; `#/e/unknown` ขึ้นหน้าไม่พบ; หน้าท่ามีขั้นตอน การหายใจ และข้อผิดพลาดครบ; `renderThumbnail` reject แล้วการ์ดแสดงภาพแทน และยังค้นหากับกดเข้าได้
- [ ] **Step 2:** รันให้เห็น FAIL แล้วเขียนโค้ด หมวดเป็นแถบเลือกหลักบนสุด (ทั้งหมด บอดี้เวท คาร์ดิโอ ฟรีเวท มวย ชกลม พร้อมจำนวนท่า บนมือถือเลื่อนแนวนอนได้) เก็บไว้ใน URL เช่น `#/?category=cardio` ตัวกรองอื่นอยู่รองลงมา การ์ดเป็นลิงก์จริงที่ใช้คีย์บอร์ดได้ หน้าคลังแสดงข้อความการ์ดก่อน แล้วค่อยโหลด Three.js และเติมภาพทีละใบ เพื่อให้หน้าแรกขึ้นไว
- [ ] **Step 3:** บนจอกว้าง ตัวละครอยู่ซ้ายและคำอธิบายอยู่ขวา บนมือถือตัวละครอยู่บนและปุ่มควบคุมอยู่ในระยะนิ้วโป้ง
- [ ] **Step 4:** รัน `pnpm test` ต้อง PASS

### Task 6: จำนวนที่แนะนำ ท่าโปรด ชุดฝึก และโน้ต

**Files:**
- Create: `src/store/{storage,library}.ts`, `src/pages/{Sets,SetPage}.tsx`, `src/pages/{AddToSet,Recommendation}.tsx`
- Modify: `src/pages/{Library,ExercisePage}.tsx`, `src/router.ts`
- Test: `src/store/library.test.ts`, `src/pages/sets.test.tsx`

**Interfaces (Produces):**

```ts
type SetItem = { key: string; exerciseId: string; sets: number; amount: number; note: string }
type WorkoutSet = { id: string; name: string; items: SetItem[]; updatedAt: string }   // id และ key เป็น UUID, updatedAt เป็น ISO 8601
type Profile = { background: Background; level: Level; stance: Stance }   // ค่าเริ่มต้น: none, beginner, orthodox
type LibraryState = { profile: Profile; favorites: string[]; workoutSets: WorkoutSet[] }
libraryStorage: PersistStorage<LibraryState>   // storage.ts: ที่เดียวที่แตะ localStorage; Backend ภายหลังสลับตัวนี้ (รองรับ async)
useLibrary   // Zustand store + persist middleware: LibraryState & { ready: boolean; saveFailed: boolean } และ action ด้านล่าง
setProfile(patch: Partial<Profile>); toggleFavorite(id); createSet(name): string; renameSet(id, name); deleteSet(id)
addItem(setId, exerciseId)   // ใช้ recommended ตาม profile ปัจจุบัน
updateItem(setId, key, patch); moveItem(setId, key, -1 | 1); removeItem(setId, key)
restoreItem(setId, item, index)   // ใส่ท่าที่เพิ่งเอาออกกลับที่เดิม
```

- [ ] **Step 1:** เขียนเทสต์ให้ล้มก่อน: บันทึกแล้วโหลดกลับได้ครบ; JSON เสียได้สถานะว่างโดยไม่พัง; ท่าที่ไม่มีในคลังถูกข้าม; `setItem` โยน error แล้ว `saveFailed` เป็นจริงแต่ข้อมูลยังอยู่ในหน้า; เซ็ตถูกจำกัด 1–20 และจำนวนครั้ง/วินาที 1–999 โดยค่าว่างกลับเป็นค่าเดิม; ชื่อชุดว่างได้ชื่อ "ชุดฝึกใหม่"; สควอตที่ `none/beginner` แสดง "2 เซ็ต × 8 ครั้ง" และเปลี่ยนเป็น `trained/advanced` แสดง "4 เซ็ต × 20 ครั้ง"; ลันจ์ขึ้น "ครั้งต่อข้าง" แพลงก์ขึ้น "วินาที" และคอมโบ 1-2 ขึ้น "2 ยก × 30 วินาที"; การ์ดที่เลือกอยู่ครบหลังรีโหลด; ตัวเลือกอยู่ครบหลังรีโหลด และค่าที่เสียหรือขาดกลับเป็น `none/beginner`; เพิ่มท่าเข้าชุดฝึกได้จำนวนตาม `profile` และเปลี่ยน `profile` ภายหลังไม่แก้จำนวนที่บันทึกแล้ว; แก้ชุดฝึกแล้ว `updatedAt` ใหม่ขึ้น; สร้าง UUID ได้แม้ไม่มี `crypto.randomUUID` (เปิดจากมือถือผ่าน http ในวง LAN); store ทำงานได้กับ `PersistStorage` จำลองแบบ async และก่อน `ready` ไม่บันทึกทับข้อมูลเดิม; เปิดชุดฝึกที่ไม่มีอยู่ขึ้นหน้าไม่พบ เฉพาะหลัง `ready`
- [ ] **Step 2:** รันให้เห็น FAIL แล้วเขียน store ด้วย Zustand + `persist` (`version: 1`) โดย `libraryStorage` ดัก error จาก `setItem` แล้วตั้ง `saveFailed` และให้แท็บอื่นอัปเดตตามโดยเรียก `persist.rehydrate()` เมื่อมี event `storage`
- [ ] **Step 3:** ทำส่วน "ควรทำกี่ครั้ง" ในหน้าท่า: สลับ ไม่มีพื้นฐาน/มีพื้นฐาน แล้วเห็นทั้งสามระดับพร้อมกันโดยระดับที่เลือกเด่นขึ้น มีหมายเหตุให้หยุดเมื่อเจ็บหรือท่าเริ่มเสีย ส่วนหน้าคลังมีตัวเลือกเดียวกันด้านบน และการ์ดแต่ละใบแสดงจำนวนตามที่เลือก
- [ ] **Step 4:** ทำหน้าเว็บ: ปุ่มโปรดบนการ์ดและหน้าท่า, ตัวกรอง "ท่าโปรด", ปุ่ม "เพิ่มเข้าชุดฝึก" ที่สร้างชุดใหม่ได้ทันที, หน้าชุดฝึกที่แก้จำนวน โน้ต และลำดับได้ การลบชุดฝึกต้องยืนยันก่อน
- [ ] **Step 5:** รัน `pnpm test` ต้อง PASS

### Task 7: ตรวจรวม

- [ ] **Step 1:** `pnpm test` และ `pnpm build` ผ่านโดยไม่มี error
- [ ] **Step 2:** ในเบราว์เซอร์ที่ 1280px และ 375px เดินครบเส้นทาง: ค้นหา → เปิดท่า → หมุน/หยุด/เปลี่ยนมุม → เปลี่ยนพื้นฐานและระดับ → กดโปรด → เพิ่มเข้าชุดฝึก → แก้เซ็ตและโน้ต → รีโหลดแล้วข้อมูลยังอยู่
- [ ] **Step 3:** เปิดครบ 23 ท่า ไม่มี error ใน console หน้าไม่ล้นแนวนอน และสลับท่าไปมา 20 ครั้งแล้วจำนวน geometry ใน `renderer.info.memory` ไม่เพิ่มขึ้นเรื่อย ๆ
- [ ] **Step 4:** จำลอง CPU ช้าลง 4 เท่าที่ 375px: ข้อความการ์ดขึ้นภายใน 2 วินาที และหน้าท่าเล่นได้ ≥ 30 fps ถ้าไม่ถึงให้ลดความละเอียดผิว
- [ ] **Step 5:** ใช้คีย์บอร์ดอย่างเดียวได้ครบ เห็นกรอบโฟกัสชัด และตัวหนังสือผ่านคอนทราสต์ 4.5:1 บนพื้นเข้ม รวมข้อความสีจาง และแยกกล้ามเนื้อหลัก/รองได้โดยมีชื่อกำกับ ไม่พึ่งสีอย่างเดียว
- [ ] **Step 6:** อัปเดต `README.md`: ติ๊ก requirement ที่ตรวจแล้ว และเพิ่มวิธีเพิ่มท่าใหม่

### Task 8: ท่าใหม่ 8 ท่า

ทำตามหัวข้อ "เพิ่มท่าใหม่" ใน [README](../../../README.md#เพิ่มท่าใหม่) กล้ามเนื้อและความยากด้านล่างเป็นข้อเสนอ ปรับได้เมื่อเห็นท่าจริง

| งาน | ท่า | หมวด | กล้ามเนื้อหลัก / รอง | อุปกรณ์ | ความยากของท่า | หน่วย | จุดที่ต้องนิ่ง |
|---|---|---|---|---|---|---|---|
| 16 | ดัมเบลโรว์ Dumbbell row | ฟรีเวท | lats, traps / biceps, forearms | ดัมเบล | ง่าย | ครั้ง | เท้าสองข้าง |
| 16 | บาร์เบลโรว์ Barbell row | ฟรีเวท | lats, traps / biceps, lowerBack, hamstrings | บาร์เบล | กลาง | ครั้ง | เท้าสองข้าง |
| 17 | ซูเปอร์แมน Superman | บอดี้เวท | lowerBack / glutes, hamstrings | ไม่มี | ง่าย | ครั้ง | ลำตัวส่วนกลาง |
| 17 | โรมาเนียนเดดลิฟต์ Romanian deadlift | ฟรีเวท | hamstrings, glutes / lowerBack, forearms | บาร์เบล | กลาง | ครั้ง | เท้าสองข้าง |
| 17 | เขย่งปลายเท้า Calf raise | บอดี้เวท | calves / quads | ไม่มี | ง่าย | ครั้ง | จมูกเท้า |
| 18 | หลบซ้าย/ขวา Slip | มวย | obliques, abs / quads, calves | ไม่มี | กลาง | ครั้งต่อข้าง | เท้าสองข้าง |
| 18 | มุดหลบ Bob and weave | มวย | quads, glutes / obliques, abs | ไม่มี | กลาง | ครั้งต่อข้าง | เท้าสองข้าง |
| 18 | ปิดการ์ด High guard | มวย | shoulders, abs / forearms, obliques | ไม่มี | ง่าย | ครั้ง | เท้าสองข้าง |

- ดัมเบลโรว์ทำสองมือพร้อมกันโดยพับสะโพก ไม่ใช้ม้านั่ง เพราะตัวแสดงผลมีแค่ดัมเบลกับบาร์เบล
- ท่าป้องกันไม่มีเลขหมัด แต่สลับการ์ดได้เหมือนท่ามวยอื่น หลบและมุดหลบทำครบสองข้างในหนึ่งรอบ จึงนับเป็นครั้งต่อข้างแบบเดียวกับลันจ์
- แต่ละงานเสนอจำนวนที่แนะนำครบ 6 ช่องต่อท่าในตารางของดีไซน์ ตามหลักเดียวกับท่าเดิม และขอให้ผู้ใช้ดูตัวเลขก่อน merge
- [ ] **Step 1:** เพิ่มจำนวนท่าที่คาดไว้ในเทสต์เดิมให้ล้มก่อน แล้วเพิ่มเทสต์เฉพาะท่า เช่น หลังไม่งอตอนโรว์ บาร์ไม่ทะลุขา และศีรษะพ้นแนวหมัดตอนหลบ
- [ ] **Step 2:** เขียนท่า ดูครบทุกมุมใน `#/dev/sheet/<id>` และหน้าท่าจริง
- [ ] **Step 3:** อัปเดตจำนวนท่าและรายชื่อใน `README.md` กับดีไซน์

### Task 9: สำรองและกู้คืนข้อมูล

**Files:**
- Create: `src/store/{backup,clean}.ts`, `src/pages/Backup.tsx`
- Modify: `src/store/library.ts`, `src/pages/Sets.tsx`
- Test: `src/store/{backup,library}.test.ts`, `src/pages/backup.test.tsx`

**Interfaces (Produces):**

```ts
createBackup(state, now?): { name: string; text: string }   // exercise-backup-2026-12-25.json ตามวันที่ของเครื่อง
readBackup(text): { exportedAt: Date | null; data: LibraryState; skipped: Skipped } | { error: BackupError }
mergeLibrary(current, incoming): { state; favorites; added; updated; kept }   // ไม่มีอะไรเปลี่ยนได้ state ก้อนเดิม
lostBy(current, incoming)   // ของเดิมที่จะหายเมื่อแทนที่ทั้งหมด
importData(data, 'merge' | 'replace')   // action เดียวใน useLibrary บันทึกครั้งเดียว ไม่มีอะไรเปลี่ยนก็ไม่บันทึก
```

- ส่วน "สำรองข้อมูล" อยู่ท้ายหน้า `#/sets` เห็นได้แม้ยังไม่มีชุดฝึก ทุกอย่างทำในเบราว์เซอร์ ไม่ส่งข้อมูลออกนอกเครื่อง
- ไฟล์คือ `{ app: "exercise-motion-3d", version: 1, exportedAt, data: { profile, favorites, workoutSets } }` เลขรุ่นของไฟล์แยกจากรุ่นใน localStorage ไฟล์ใหญ่เกิน 20 MB ไม่อ่าน
- อ่านไฟล์ด้วย `clean` ตัวเดียวกับตอนโหลด แล้วเก็บเฉพาะ field ที่รู้จัก ชุดที่ `id` ซ้ำเหลือตัวที่ใหม่กว่า ชุดที่ `id` ใช้ในที่อยู่หน้าเว็บไม่ได้ถูกข้าม ท่าที่ `key` ซ้ำได้ `key` ใหม่ที่คิดจากของเดิม ทุกอย่างที่ข้ามหรือปรับบอกก่อนนำเข้า
- ท่าที่ไม่มีในคลังยังเก็บไว้ แต่ไม่นับในจำนวนท่าโปรด เพราะผู้ใช้ไม่เห็น
- **เพิ่มเข้ากับของเดิม:** ชุดเดียวกันที่เนื้อหาต่างกันใช้ตัวที่ `updatedAt` ใหม่กว่า เท่ากันใช้ของเครื่องนี้ ระดับและการ์ดคงเดิม
- **แทนที่ทั้งหมด:** ยืนยันก่อน โดยบอกชื่อชุดและจำนวนท่าโปรดที่จะหาย มีปุ่มสำรองของเดิมในหน้าต่างเดียวกัน
- [x] **Step 1:** เทสต์ให้ล้มก่อน: บันทึกแล้วนำเข้าได้ข้อมูลเดิมครบ; ไฟล์เสีย ไฟล์ของเว็บอื่น หรือไฟล์รุ่นที่ใหม่กว่าได้ข้อความบอกโดยข้อมูลเดิมไม่เปลี่ยน; นำไฟล์เดิมเข้าซ้ำแล้วชุดฝึกไม่ซ้ำ; ยกเลิกแล้วไม่มีอะไรเปลี่ยน; พื้นที่เต็มแล้วบอกว่าบันทึกไม่ได้; แท็บอื่นแก้ระหว่างเปิดหน้าต่างแล้วไม่หาย
- [x] **Step 2:** เขียนโค้ด แล้วย้ายข้อมูลระหว่างที่เก็บสองแห่งในเบราว์เซอร์จริง (`localhost` กับ `127.0.0.1`) ยังไม่ได้ลองกับ Safari บน iPhone เครื่องจริง ให้ลองในงานตรวจรวมรอบสอง

### Task 10: โหมดฝึกตามชุด

- ปุ่ม "เริ่มฝึก" ในหน้าชุดฝึก เปิดหน้าใหม่ที่ `#/sets/:id/play` แสดงตัวละครทำท่าปัจจุบัน ชื่อท่า เซ็ตที่เท่าไร จำนวน โน้ต และท่าถัดไป
- ท่าที่นับครั้งกด "ทำครบแล้ว" เอง ท่าที่เป็นวินาทีหรือยกจับเวลาถอยหลัง หยุดชั่วคราว ข้าม และย้อนกลับได้
- ก่อนเริ่มจับเวลามีนับถอยหลังสั้น ๆ ให้ตั้งท่า และฝึกจบแล้วเห็นสรุปว่าทำครบกี่ท่า กี่เซ็ต
- [ ] **Step 1:** เทสต์ให้ล้มก่อน: เดินครบทุกท่าและทุกเซ็ตตามลำดับ; เวลาถูกต้องแม้แท็บถูกพักไว้ เพราะคิดจากเวลาจริงไม่ใช่จำนวนรอบ; หยุดแล้วเวลาไม่เดิน; ชุดว่างหรือท่าที่ไม่มีในคลังไม่ทำให้ค้าง; ออกกลางคันต้องยืนยัน; แก้หรือลบชุดจากแท็บอื่นระหว่างฝึกแล้วไม่พัง
- [ ] **Step 2:** แยกตัวนับจังหวะการฝึกเป็น pure function ออกจากหน้าเว็บ แล้วทำหน้าเว็บให้อ่านออกจากระยะไกลและกดด้วยนิ้วโป้งได้

### Task 11: เวลาพักและเสียงเตือน

- พักระหว่างเซ็ตและระหว่างท่า ตั้งเวลาได้และจำไว้ เพิ่มเวลาหรือข้ามได้ระหว่างพัก ข้อมูลเดิมที่ไม่มีค่านี้ต้องใช้ต่อได้
- เสียงเริ่ม ใกล้หมดเวลา และหมดเวลา สร้างด้วย Web Audio ไม่ใช้ไฟล์เสียงภายนอก ปิดเสียงได้ และทุกเสียงมีสัญญาณบนจอคู่กัน
- ขอไม่ให้จอดับระหว่างฝึกด้วย Screen Wake Lock และเลิกขอเมื่อหยุดหรือออก เบราว์เซอร์ให้ใช้เฉพาะ `https` หรือ `localhost` ถ้าใช้ไม่ได้ต้องฝึกต่อได้ปกติ
- [ ] **Step 1:** เทสต์ให้ล้มก่อน: พักครบแล้วไปต่อเอง; เซ็ตสุดท้ายของชุดไม่มีพัก; ปิดเสียงแล้วไม่มีเสียงและจำไว้; เบราว์เซอร์ไม่มี Web Audio หรือ Wake Lock แล้วยังฝึกได้; ออกจากหน้าแล้วปล่อย Wake Lock
- [ ] **Step 2:** ลองฝึกจริงทั้งชุดบนคอมและมือถือ

### Task 12: ตรวจรวมรอบสอง

- [ ] **Step 1:** ทำ Task 7 ซ้ำกับ 31 ท่า พร้อมเส้นทางใหม่: สำรอง → นำเข้า → เริ่มฝึก → พัก → จบชุด
- [ ] **Step 2:** ตรวจว่าข้อมูลที่บันทึกไว้ก่อนรอบสองเปิดได้ครบ
- [ ] **Step 3:** ให้ผู้ใช้ลองบนมือถือเครื่องจริง เรื่องจอไม่ดับตรวจผ่าน `http` ใน Wi-Fi ไม่ได้ ให้จดว่ายังไม่ได้ตรวจจนกว่าจะมีเว็บออนไลน์
- [ ] **Step 4:** อัปเดต `README.md` และติ๊ก requirement ที่ตรวจแล้ว
