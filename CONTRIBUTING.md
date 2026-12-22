# วิธีทำงานร่วมกัน

ใช้ [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow): `main` ต้องใช้งานได้เสมอ งานทุกชิ้นทำบน branch ของตัวเอง แล้วรวมกลับผ่าน pull request

## ทำทีละงาน

- หนึ่งงานคือหนึ่ง branch และหนึ่ง pull request ซอยให้เล็กพอที่จะตรวจจบได้ในรอบเดียว
- Merge งานปัจจุบันให้เสร็จก่อนเริ่มงานถัดไป
- ทุกงานที่ merge แล้ว `main` ต้องยังใช้งานได้ แม้ฟีเจอร์ใหญ่ยังไม่ครบ
- ลำดับงานอยู่ใน[แผนการสร้าง](docs/superpowers/plans/2026-12-22-exercise-3d-library.md#ลำดับส่งงาน)

## ขั้นตอน

1. อัปเดต `main` แล้วแตก branch ใหม่

   ```bash
   git switch main
   git pull
   git switch -c feat/pose-solver
   ```

2. ทำงานและ commit เป็นชิ้นเล็กที่อธิบายได้ในประโยคเดียว
3. ตรวจให้ผ่านก่อน push

   ```bash
   pnpm test
   pnpm build
   ```

4. Push แล้วเปิด pull request เข้า `main`
5. รอ check **Test and build** บน GitHub ผ่าน ถ้าไม่ผ่านจะ merge ไม่ได้
6. รวมแบบ **Squash and merge** แล้วลบ branch

ห้าม commit หรือ push เข้า `main` โดยตรง GitHub บังคับกติกานี้ด้วย ruleset ของ `main` ส่วนสิ่งที่ check รันอยู่ใน [ci.yml](.github/workflows/ci.yml)

## เทสต์

ทุกงานที่เพิ่มหรือเปลี่ยนการทำงานของโค้ดต้องมีเทสต์ใน pull request เดียวกัน ไม่แยกไว้ทำทีหลัง

- **`feat/`**: เทสต์สิ่งที่ผู้ใช้หรือโค้ดส่วนอื่นได้รับ รวมกรณีผิดปกติที่เกิดได้จริง เช่น ข้อมูลเสียหรือไม่มีผลค้นหา
- **`fix/`**: เขียนเทสต์ที่ทำให้บั๊กเกิดซ้ำก่อน ดูให้ล้ม แล้วจึงแก้จนผ่าน
- **`refactor/` และ `perf/`**: เทสต์เดิมต้องผ่าน ถ้าส่วนที่แก้ยังไม่มีเทสต์ให้เพิ่มก่อนแก้
- **`docs/` และ `chore/`**: ไม่ต้องเพิ่มเทสต์ เว้นแต่กระทบการทำงานของเว็บ
- **งาน 3D และหน้าเว็บ**: นอกจากเทสต์ ให้เปิดดูในเบราว์เซอร์และแนบภาพ เพราะเทสต์บอกไม่ได้ว่าท่าดูเป็นธรรมชาติ

เขียนเทสต์ก่อนโค้ดและดูให้ล้มก่อนเสมอ วางไฟล์ `*.test.ts` หรือ `*.test.tsx` ไว้ข้างโค้ดที่ทดสอบ ห้ามลบหรือข้ามเทสต์เพื่อให้ check ผ่าน

## ชื่อ branch

รูปแบบ `<ประเภท>/<สิ่งที่ทำ>` ใช้ภาษาอังกฤษตัวพิมพ์เล็ก คั่นคำด้วย `-` และหนึ่ง branch ทำเรื่องเดียว

| ประเภท | ใช้เมื่อ | ตัวอย่าง |
|---|---|---|
| `feat/` | เพิ่มความสามารถใหม่ | `feat/exercise-library` |
| `fix/` | แก้บั๊ก | `fix/squat-foot-sliding` |
| `docs/` | แก้เฉพาะเอกสาร | `docs/tech-stack` |
| `refactor/` | ปรับโค้ดโดยผลลัพธ์เหมือนเดิม | `refactor/storage` |
| `perf/` | ทำให้เร็วขึ้น | `perf/thumbnail-rendering` |
| `test/` | เพิ่มหรือแก้เฉพาะเทสต์ | `test/pose-solver` |
| `chore/` | งานดูแลโปรเจกต์ เช่น อัปเดตไลบรารี | `chore/update-dependencies` |

## ข้อความ commit และชื่อ pull request

ใช้ [Conventional Commits](https://www.conventionalcommits.org/) โดยประเภทตรงกับชื่อ branch เขียนเป็นภาษาอังกฤษแบบคำสั่ง ไม่มีจุดท้ายประโยค

```text
feat: add exercise search
fix: keep feet planted during squat
docs: describe branch workflow
```

ถ้าเปลี่ยนจนข้อมูลหรือการใช้งานเดิมใช้ต่อไม่ได้ ให้ใส่ `!` เช่น `feat!: change saved workout format` และอธิบายผลกระทบในเนื้อหา

## Pull request

- บอกว่าเปลี่ยนอะไร ทำไม ตรวจอย่างไร และเทสต์ครอบอะไรบ้าง
- แนบภาพหน้าจอเมื่อหน้าตาหรือท่า 3D เปลี่ยน
- ติ๊ก requirement ใน [README.md](README.md) เฉพาะข้อที่ทำเสร็จและตรวจแล้ว
