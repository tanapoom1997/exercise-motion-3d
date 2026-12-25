import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Heart, ListChecks, Search } from 'lucide-react'
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Toggle } from '@/components/ui/toggle'
import { exercises } from '../exercises'
import { CATEGORIES } from '../exercises/categories'
import { DIFFICULTY_NAMES, EQUIPMENT_NAMES, MUSCLE_NAMES } from '../exercises/labels'
import { filterExercises, groupByCategory, NO_FILTERS } from '../exercises/search'
import type { Filters } from '../exercises/search'
import type { Exercise } from '../exercises/types'
import { MUSCLES } from '../figure/parts'
import { useLibrary } from '../store/library'
import { useThumbnails } from '../viewer/useThumbnails'
import type { From } from './BackLink'
import { ExerciseCard } from './ExerciseCard'
import { readFilters, writeFilters } from './filters'
import { SITE, useTitle } from './title'
import { TraineeBar } from './TraineeBar'

const TRAINED = MUSCLES.filter((m) => exercises.some((e) => e.primary.includes(m) || e.secondary.includes(m)))

export function Library() {
  const { search } = useLocation()
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => readFilters(params), [params])
  const favorites = useLibrary((s) => s.favorites)
  const ready = useLibrary((s) => s.ready)

  // ท่าโปรดทุกท่าที่เคยเห็นตั้งแต่เปิดตัวกรองชุดนี้ รวมที่แท็บอื่นเพิ่งเพิ่ม ท่าที่เอาออกระหว่างดูจึงค้างที่เดิมให้กดคืนได้
  // โฟกัสไม่หลุด และการ์ดใบอื่นไม่เลื่อนมาอยู่ใต้นิ้ว เปลี่ยนตัวกรองแล้วจึงหายไป
  const [seen, setSeen] = useState({ search, ready, favorites })
  if (seen.search !== search || seen.ready !== ready) setSeen({ search, ready, favorites })
  else if (filters.favorite && favorites.some((id) => !seen.favorites.includes(id))) {
    setSeen({ ...seen, favorites: [...seen.favorites, ...favorites] })
  }

  // ไม่ได้กรองท่าโปรดต้องได้รายการเดิมเสมอ กดหัวใจแล้วจึงไม่ต้องคิดผลกรองใหม่ทั้งหน้า
  const { favorite: onlyFavorites } = filters
  const pool = useMemo(() => (onlyFavorites ? pick(favorites) : exercises), [onlyFavorites, favorites])
  const listed = useMemo(() => (onlyFavorites ? pick(seen.favorites) : exercises), [onlyFavorites, seen])
  const groups = useMemo(() => groupByCategory(filterExercises(listed, filters)), [listed, filters])
  const shown = useMemo(() => groups.flatMap((g) => g.items), [groups])
  const waiting = onlyFavorites && !ready
  const { images, failed } = useThumbnails(shown)
  useTitle()

  // ตัวกรองรองลงมาแทนที่ประวัติเดิม กดย้อนกลับจึงไม่ต้องไล่ทีละตัวอักษรที่พิมพ์
  const change = (patch: Partial<Filters>) =>
    setParams(writeFilters({ ...filters, ...patch }), { replace: true, preventScrollReset: true })
  const from: From = { library: search }

  return (
    <main className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-start justify-between gap-x-8 pb-2">
        <div className="flex w-full items-center justify-between sm:w-auto sm:gap-6">
          <h1 className="text-muted-foreground">{SITE}</h1>
          <Button asChild variant="outline" className="h-11 px-3 text-base">
            <Link to="/sets" state={from}><ListChecks aria-hidden className="size-5" /> ชุดฝึก</Link>
          </Button>
        </div>
        <TraineeBar />
      </div>
      <CategoryBar pool={waiting ? null : pool} filters={filters} />
      <FilterBar
        filters={filters} onChange={change}
        result={waiting ? 'กำลังโหลดท่าโปรด' : describe(pool, filters, shown.length === 0)}
      />
      {shown.length === 0 && <ElsewhereLink pool={pool} filters={filters} />}
      {groups.map(({ category, items }) => {
        const { nameTh, goal } = CATEGORIES.find((c) => c.id === category)!
        return (
          <section
            key={category} aria-labelledby={category}
            className="grid gap-x-8 gap-y-5 pb-14 lg:grid-cols-[11rem_1fr]"
          >
            <header className="self-start lg:sticky lg:top-24">
              <h2 id={category} className="text-2xl font-semibold">{nameTh}</h2>
              <p className="mt-1 text-balance text-muted-foreground">{goal}</p>
            </header>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 xl:grid-cols-4">
              {items.map((exercise) => (
                <li key={exercise.id}>
                  <ExerciseCard
                    exercise={exercise} image={images.get(exercise.id)} failed={failed}
                    muscle={filters.muscle} removed={onlyFavorites && !favorites.includes(exercise.id)} from={from}
                  />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </main>
  )
}

/** ท่าในคลังที่อยู่ใน `ids` ซึ่งอาจซ้ำกันหรือมี id ที่ไม่มีในคลัง */
const pick = (ids: string[]) => exercises.filter(({ id }) => ids.includes(id))

/** ผลของตัวกรองเป็นข้อความ `pool` คือท่าที่กรองต่อได้ `empty` คือไม่มีการ์ดบนหน้าเลย */
function describe(pool: Exercise[], filters: Filters, empty: boolean) {
  if (!empty) return `พบ ${filterExercises(pool, filters).length} ท่า`
  if (pool.length === 0) return 'ยังไม่มีท่าโปรด กดหัวใจบนการ์ดเพื่อเพิ่ม'
  const { category, favorite } = filters
  const place = category ? `ในหมวด${CATEGORIES.find((c) => c.id === category)!.nameTh}` : ''
  return `ไม่พบท่า${favorite ? 'โปรด' : ''}ที่ตรงกับที่เลือก${place}`
}

/**
 * หมวดเป็นตัวเลือกหลัก แต่ละหมวดเป็นลิงก์ที่คงตัวกรองอื่นไว้ จำนวนท่านับตามตัวกรองนั้น
 * `pool` เป็น `null` คือยังไม่รู้ว่ามีท่าใดบ้าง จึงยังไม่บอกจำนวน
 */
function CategoryBar({ pool, filters }: { pool: Exercise[] | null; filters: Filters }) {
  const bar = useRef<HTMLUListElement>(null)
  const matching = filterExercises(pool ?? [], { ...filters, category: null })
  const choices = [{ id: null, nameTh: 'ทั้งหมด' }, ...CATEGORIES].map(({ id, nameTh }) => ({
    id, nameTh, count: id ? matching.filter((e) => e.category === id).length : matching.length,
  }))

  // จอแคบเห็นไม่ครบทุกหมวด จึงเลื่อนหมวดที่เลือกมากลางแถบ
  useLayoutEffect(() => {
    const [row, chosen] = [bar.current!, bar.current!.querySelector<HTMLElement>('[aria-current]')!]
    row.scrollLeft = chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2
  }, [filters.category])

  return (
    <nav aria-label="หมวด" className="sticky top-0 z-20 -mx-4 bg-background pt-1 sm:-mx-6">
      <ul
        ref={bar}
        className="relative flex gap-5 overflow-x-auto border-b px-4 [scrollbar-width:none] sm:gap-9 sm:px-6"
      >
        {choices.map(({ id, nameTh, count }) => (
          <li key={nameTh} className="shrink-0">
            <Link
              to={{ search: writeFilters({ ...filters, category: id }).toString() }}
              aria-current={id === filters.category ? 'page' : undefined}
              className="flex h-14 items-center gap-1.5 border-b-3 border-transparent text-xl font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground focus-visible:underline focus-visible:underline-offset-8 aria-[current]:border-primary aria-[current]:font-semibold aria-[current]:text-foreground sm:h-18 sm:text-3xl"
            >
              {nameTh}
              {pool && (
                <>
                  {' '}
                  <span className="self-start pt-3 text-sm font-normal tabular-nums sm:pt-4">
                    {count}<span className="sr-only"> ท่า</span>
                  </span>
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** ไม่พบในหมวดที่เลือก แต่หมวดอื่นมีท่าที่ตรง */
function ElsewhereLink({ pool, filters }: { pool: Exercise[]; filters: Filters }) {
  const everywhere = { ...filters, category: null }
  const found = filterExercises(pool, everywhere).length
  if (found === 0) return null
  return (
    <Button asChild className="h-11 self-start px-4 text-base">
      <Link to={{ search: writeFilters(everywhere).toString() }}>ดู {found} ท่าในหมวดอื่น</Link>
    </Button>
  )
}

/** `result` ขึ้นเฉพาะเมื่อกรองข้ออื่นนอกจากหมวดอยู่ */
function FilterBar({ filters, result, onChange }: {
  filters: Filters; result: string; onChange: (patch: Partial<Filters>) => void
}) {
  // ช่องพิมพ์จำข้อความเอง เพราะ URL ตามมาช้ากว่าการพิมพ์ ถ้าผูกตรงเคอร์เซอร์จะกระโดด
  const [text, setText] = useState(filters.query)
  const location = useLocation()
  const moved = useNavigationType()
  const [seen, setSeen] = useState(location)
  if (seen !== location) {
    setSeen(location)
    // POP คือย้อนหรือเดินหน้าในประวัติ และแก้ที่อยู่เอง ไม่ใช่การพิมพ์ในช่องนี้
    if (moved === 'POP') setText(filters.query)
  }

  const { category } = filters
  const active = writeFilters({ ...filters, category: null }).size > 0
  const clear = () => {
    setText('')
    onChange({ ...NO_FILTERS, category })
  }

  return (
    <div role="search" className="flex flex-wrap items-center gap-1.5 py-5 sm:gap-3 sm:py-7">
      {/* ท่าโปรดอยู่แถวเดียวกับช่องค้นหา จอแคบจึงไม่เสียแถวเพิ่มและการ์ดไม่ถูกดันลง */}
      <div className="flex w-full gap-1.5 sm:gap-3 lg:w-auto">
        <div className="relative flex-1 lg:w-56 lg:flex-none xl:w-80">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search" aria-label="ค้นหาท่า" placeholder="ชื่อท่า ไทยหรืออังกฤษ" enterKeyHint="search"
            className="h-11 pl-10 md:text-base"
            value={text}
            onChange={({ target }) => {
              setText(target.value)
              onChange({ query: target.value })
            }}
          />
        </div>
        <Toggle
          variant="outline" aria-label="เฉพาะท่าโปรด" pressed={filters.favorite} onPressedChange={(favorite) => onChange({ favorite })}
          className="h-11 gap-1.5 px-3 text-base font-normal data-[state=off]:bg-input/30 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
        >
          <Heart aria-hidden className="size-5 group-aria-pressed/toggle:fill-current" /> ท่าโปรด
        </Toggle>
      </div>
      <Choice
        label="กล้ามเนื้อ" all="ทุกส่วน" value={filters.muscle}
        options={TRAINED.map((m) => [m, MUSCLE_NAMES[m]])} onChange={(muscle) => onChange({ muscle })}
      />
      <Choice
        label="อุปกรณ์" all="ทุกอุปกรณ์" value={filters.equipment}
        options={entries(EQUIPMENT_NAMES)} onChange={(equipment) => onChange({ equipment })}
      />
      <Choice
        label="ความยาก" all="ทุกความยาก" value={filters.difficulty}
        options={entries(DIFFICULTY_NAMES)} onChange={(difficulty) => onChange({ difficulty })}
      />
      <div className={active ? 'flex w-full flex-wrap items-center gap-x-4 lg:w-auto' : 'contents'}>
        <p role="status" className="text-muted-foreground empty:hidden">
          {active && result}
        </p>
        {active && (
          <Button variant="ghost" className="h-11 px-0 text-base underline underline-offset-4 hover:bg-transparent dark:hover:bg-transparent" onClick={clear}>
            ล้างตัวกรอง
          </Button>
        )}
      </div>
    </div>
  )
}

const entries = <K extends string>(names: Record<K, string>) => Object.entries(names) as [K, string][]

function Choice<T extends string>({ label, all, value, options, onChange }: {
  label: string; all: string; value: T | null; options: [T, string][]; onChange: (value: T | null) => void
}) {
  return (
    <NativeSelect
      aria-label={label} value={value ?? ''} data-active={value !== null}
      // จอแคบให้กว้างตามคำที่เลือก ข้อความจึงไม่ถูกตัด และขึ้นแถวใหม่เองเมื่อยาวเกิน
      className="flex-auto lg:flex-none [&>select]:h-11 [&>select]:field-sizing-content [&>select]:pr-6 [&>select]:pl-2 [&>select]:text-base [&>select[data-active=true]]:border-foreground sm:[&>select]:pl-3 lg:[&>select]:field-sizing-fixed sm:[&>select]:pr-9 [&>svg]:right-1.5 sm:[&>svg]:right-2.5"
      onChange={({ target }) => onChange((target.value || null) as T | null)}
    >
      <NativeSelectOption value="">{all}</NativeSelectOption>
      {options.map(([id, name]) => <NativeSelectOption key={id} value={id}>{name}</NativeSelectOption>)}
    </NativeSelect>
  )
}
