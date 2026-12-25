import { CATEGORIES } from '../exercises/categories'
import { DIFFICULTY_NAMES, EQUIPMENT_NAMES, MUSCLE_NAMES } from '../exercises/labels'
import type { Filters } from '../exercises/search'

const CATEGORY_IDS = Object.fromEntries(CATEGORIES.map(({ id }) => [id, true])) as Record<NonNullable<Filters['category']>, true>

/** อ่านตัวกรองจาก URL ค่าที่ไม่รู้จักนับเป็นไม่กรองข้อนั้น */
export function readFilters(params: URLSearchParams): Filters {
  const known = <K extends string>(name: string, names: Record<K, unknown>) => {
    const value = params.get(name)
    return value !== null && Object.hasOwn(names, value) ? (value as K) : null
  }
  return {
    category: known('category', CATEGORY_IDS),
    query: params.get('q') ?? '',
    favorite: params.get('favorite') === '1',
    muscle: known('muscle', MUSCLE_NAMES),
    equipment: known('equipment', EQUIPMENT_NAMES),
    difficulty: known('difficulty', DIFFICULTY_NAMES),
  }
}

/** เขียนเฉพาะข้อที่กรองอยู่ URL จึงสั้น */
export function writeFilters({ query, ...choices }: Filters): URLSearchParams {
  const params = new URLSearchParams()
  if (choices.category) params.set('category', choices.category)
  if (query.trim()) params.set('q', query)
  if (choices.favorite) params.set('favorite', '1')
  for (const name of ['muscle', 'equipment', 'difficulty'] as const) {
    const value = choices[name]
    if (value) params.set(name, value)
  }
  return params
}
