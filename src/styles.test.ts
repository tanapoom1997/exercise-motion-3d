// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buttonVariants } from '@/components/ui/button'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const theme = read('./styles.css').match(/\.dark \{([^}]*)\}/)![1]
const variable = (name: string) => theme.match(new RegExp(`--${name}: ([^;]+);`))![1]

type Rgb = [number, number, number]
const gamma = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
const linear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)

/** สี `#rrggbb` หรือ `oklch(L C H)` เป็น sRGB 0–1 */
function rgb(color: string): Rgb {
  if (color.startsWith('#')) return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255) as Rgb
  const [l, c, h] = color.match(/[\d.]+/g)!.map(Number)
  const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]
  const [L, M, S] = [
    l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b,
  ].map((x) => x ** 3)
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ].map((x) => gamma(Math.min(1, Math.max(0, x)))) as Rgb
}
const over = (top: Rgb, alpha: number, under: Rgb) => top.map((x, i) => x * alpha + under[i] * (1 - alpha)) as Rgb
const luminance = (color: Rgb) => color.map(linear).reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0)
/** อัตราส่วนคอนทราสต์ตาม WCAG */
function contrast(a: Rgb, b: Rgb) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

const SURFACES = ['background', 'popover', 'stage']

describe('คอนทราสต์ของธีม', () => {
  it.each(SURFACES)('ข้อความปกติและสีจางอ่านออกบน %s', (surface) => {
    for (const text of ['foreground', 'muted-foreground']) {
      expect(contrast(rgb(variable(text)), rgb(variable(surface))), text).toBeGreaterThanOrEqual(4.5)
    }
  })

  // ปุ่มและช่องของ shadcn วาดกรอบโฟกัสด้วยสีนี้ที่ความทึบครึ่งเดียว
  it.each(SURFACES)('กรอบโฟกัสเห็นชัดบน %s', (surface) => {
    const under = rgb(variable(surface))
    expect(contrast(over(rgb(variable('ring')), 0.5, under), under)).toBeGreaterThanOrEqual(3)
  })

  it('ปุ่มลบอ่านออกทั้งตอนปกติและตอนชี้ และเห็นกรอบโฟกัส', () => {
    const alpha = (part: string) => Number(buttonVariants({ variant: 'destructive' }).split(' ')
      .find((name) => name.startsWith(`dark:${part}-destructive/`))!.split('/')[1]) / 100
    const [red, popover] = [rgb(variable('destructive')), rgb(variable('popover'))]
    for (const part of ['bg', 'hover:bg']) {
      expect(contrast(red, over(red, alpha(part), popover)), part).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast(over(red, alpha('focus-visible:ring'), popover), popover)).toBeGreaterThanOrEqual(3)
  })
})

describe('ไอคอนบนแท็บ', () => {
  const icon = () => read('../public/favicon.svg')

  it('หน้าเว็บชี้ไปที่ไฟล์ที่มีจริง เบราว์เซอร์จึงไม่ขอ favicon.ico', () => {
    const [, href] = read('../index.html').match(/<link rel="icon"[^>]*href="\/([^"]+)"/)!
    expect(href).toBe('favicon.svg')
    expect(icon()).toContain('<svg')
  })

  it('ใช้เฉพาะสีจากธีม และไม่ใช้สีของกล้ามเนื้อ', () => {
    const colors = icon().match(/#[0-9a-f]{3,8}\b/gi)!
    // ไฟล์ svg อ่านตัวแปรของหน้าเว็บไม่ได้ จึงเขียนค่าซ้ำและตรวจให้ตรงกัน
    const allowed = ['background', 'figure-bone'].map(variable)
    expect(colors.filter((color) => !allowed.includes(color))).toEqual([])
  })
})
