import { Color, Mesh, PerspectiveCamera, Scene, SkinnedMesh, Vector3 } from 'three'
import type { MeshStandardMaterial } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { exercises, getExercise } from '../exercises'
import { TISSUES } from '../figure/parts'
import { posedPoints, propPoints, propsIn, testBody } from '../test/body'
import { samplePose } from '../rig/solve'
import { Stage } from './Stage'

/** jsdom ไม่มี WebGL จึงแทนเฉพาะ renderer ส่วนฉาก กล้อง และตัวละครเป็นของจริง */
const gl = vi.hoisted(() => ({
  render: vi.fn(), dispose: vi.fn(), forceContextLoss: vi.fn(), setPixelRatio: vi.fn(), setSize: vi.fn(),
  isContextLost: vi.fn(() => false),
}))
vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    shadowMap = {}
    render = gl.render
    dispose = gl.dispose
    forceContextLoss = gl.forceContextLoss
    setPixelRatio = gl.setPixelRatio
    setSize = gl.setSize
    getContext = () => ({ isContextLost: gl.isContextLost })
  },
}))

const THEME = {
  '--stage': '#101820', '--figure-muscle': '#906058', '--figure-tendon': '#d8d0c0', '--figure-bone': '#d8c8b0',
  '--figure-eye': '#282018', '--figure-prop': '#506070',
  '--muscle-primary': '#ff0000', '--muscle-secondary': '#800000',
}
const body = await testBody()
const squat = getExercise('squat')!
const nextFrame = () => vi.advanceTimersByTime(20)
const lastRender = () => gl.render.mock.lastCall as [Scene, PerspectiveCamera]
const hideTab = (hidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
  document.dispatchEvent(new Event('visibilitychange'))
}

let canvas: HTMLCanvasElement
let stage: Stage
let lost: ReturnType<typeof vi.fn<() => void>>

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
  vi.stubGlobal('devicePixelRatio', 3)
  for (const [name, value] of Object.entries(THEME)) document.documentElement.style.setProperty(name, value)
  canvas = document.createElement('canvas')
  vi.spyOn(canvas, 'clientWidth', 'get').mockReturnValue(360)
  vi.spyOn(canvas, 'clientHeight', 'get').mockReturnValue(480)
  document.body.append(canvas)
  lost = vi.fn<() => void>()
  stage = new Stage(canvas, body, lost)
  stage.setExercise(squat)
  stage.resize()
  nextFrame()
})
afterEach(() => {
  stage.dispose()
  canvas.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Object.values(gl).forEach((mock) => mock.mockClear())
})

it('จำกัด pixel ratio ที่ 2 และวาดเต็มพื้นที่ canvas', () => {
  expect(Math.max(...gl.setPixelRatio.mock.calls.map(([ratio]) => ratio))).toBe(2)
  expect(gl.setSize).toHaveBeenLastCalledWith(360, 480, false)
  expect(lastRender()[1].aspect).toBeCloseTo(0.75)
})

it('canvas ที่ยังไม่มีขนาดไม่ทำให้กล้องพัง', () => {
  vi.spyOn(canvas, 'clientHeight', 'get').mockReturnValue(0)
  stage.resize()
  nextFrame()
  expect(lastRender()[1].position.toArray().every(Number.isFinite)).toBe(true)
})

it('วาดหนึ่งครั้งต่อเฟรม และไม่วาดเมื่อไม่มีอะไรเปลี่ยน', () => {
  gl.render.mockClear()
  stage.setTime(0.2)
  stage.setTime(0.3)
  nextFrame()
  expect(gl.render).toHaveBeenCalledTimes(1)
  nextFrame()
  expect(gl.render).toHaveBeenCalledTimes(1)
})

it('ตัวละครขยับตามเวลา', () => {
  const pelvis = () => lastRender()[0].getObjectByName('pelvis')!.position.y
  stage.setTime(0)
  nextFrame()
  const standing = pelvis()
  stage.setTime(0.5)
  nextFrame()
  expect(standing - pelvis()).toBeGreaterThan(0.3)
})

it('หยุดวาดเมื่อแท็บถูกซ่อน และวาดต่อเมื่อกลับมา', () => {
  hideTab(true)
  gl.render.mockClear()
  stage.setTime(0.4)
  nextFrame()
  expect(gl.render).not.toHaveBeenCalled()
  hideTab(false)
  nextFrame()
  expect(gl.render).toHaveBeenCalledTimes(1)
})

it('แจ้งครั้งเดียวเมื่อวาดภาพแรกเสร็จ แท็บที่ซ่อนอยู่ยังไม่แจ้งจนกว่าจะเปิดดู', () => {
  hideTab(true)
  gl.render.mockClear()
  const drawn = vi.fn(() => expect(gl.render).toHaveBeenCalledTimes(1))
  const waiting = new Stage(canvas, body, () => {}, drawn)
  waiting.setExercise(squat)
  waiting.resize()
  nextFrame()
  expect(drawn).not.toHaveBeenCalled()
  // ฉากของเทสต์อื่นอยู่บน document เดียวกัน คืนก่อนจึงนับการวาดของฉากนี้ฉากเดียว
  stage.dispose()
  hideTab(false)
  nextFrame()
  expect(drawn).toHaveBeenCalledTimes(1)
  waiting.setTime(0.3)
  nextFrame()
  expect(drawn).toHaveBeenCalledTimes(1)
  waiting.dispose()
})

it('ใช้สีจากตัวแปรธีมทั้งพื้นหลังและกล้ามเนื้อที่เน้น', () => {
  const [scene] = lastRender()
  expect(scene.background).toEqual(new Color(THEME['--stage']))
  const skin = scene.getObjectByName('body') as SkinnedMesh
  const shader = { vertexShader: '', fragmentShader: '', uniforms: {} as Record<string, { value: unknown }> }
  ;(skin.material as MeshStandardMaterial).onBeforeCompile(shader as never, undefined as never)
  const tint = (name: (typeof TISSUES)[number]) => (shader.uniforms.tints.value as Color[])[TISSUES.indexOf(name)]
  expect(tint('quads')).toEqual(new Color(THEME['--muscle-primary']))
  expect(tint('hamstrings')).toEqual(new Color(THEME['--muscle-secondary']))
  expect(tint('biceps')).toEqual(new Color(THEME['--figure-muscle']))
  expect(tint('bone')).toEqual(new Color(THEME['--figure-bone']))
  expect(tint('iris')).toEqual(new Color(THEME['--figure-eye']))
  expect(shader.uniforms.tendonTint.value).toEqual(new Color(THEME['--figure-tendon']))
})

it('อุปกรณ์เปลี่ยนตามท่า ใช้สีจากธีม และหายไปเมื่อเปลี่ยนไปท่าที่ไม่ใช้อุปกรณ์', () => {
  const shown = (id: string) => {
    stage.setExercise(getExercise(id)!)
    nextFrame()
    const props = propsIn({ object: lastRender()[0] } as never)
    for (const prop of props) expect((prop.material as MeshStandardMaterial).color).toEqual(new Color(THEME['--figure-prop']))
    return props.map((o) => o.name).sort()
  }
  expect(shown('squat')).toEqual([])
  expect(shown('deadlift')).toEqual(['barbell'])
  expect(shown('shoulder-press')).toEqual(['dumbbellL', 'dumbbellR'])
  expect(shown('biceps-curl')).toEqual(['dumbbellL', 'dumbbellR'])
  expect(shown('cross')).toEqual([])
})

it.each([['จอคอม', 900, 560], ['มือถือ', 328, 320]])('เห็นบาร์เบลครบทุกมุมตลอดรอบ โดยตัวละครไม่เล็กเกินไป: %s', (_, width, height) => {
  vi.spyOn(canvas, 'clientWidth', 'get').mockReturnValue(width)
  vi.spyOn(canvas, 'clientHeight', 'get').mockReturnValue(height)
  stage.setExercise(getExercise('deadlift')!)
  stage.resize()
  for (const view of ['front', 'side', 'back', 'threeQuarter'] as const) {
    stage.setView(view)
    let tall = 0
    for (let i = 0; i < 12; i++) {
      stage.setTime(i / 12)
      nextFrame()
      const [scene, camera] = lastRender()
      camera.updateMatrixWorld()
      const [bar] = propsIn({ object: scene } as never)
      for (const p of propPoints(bar)) {
        p.project(camera)
        expect(Math.max(Math.abs(p.x), Math.abs(p.y)), view).toBeLessThan(1)
      }
      const head = scene.getObjectByName('head')!.getWorldPosition(new Vector3()).project(camera)
      const foot = scene.getObjectByName('toesL')!.getWorldPosition(new Vector3()).project(camera)
      tall = Math.max(tall, (head.y - foot.y) / 2)
    }
    expect(tall, view).toBeGreaterThan(0.5)
  }
})

describe('กรอบภาพตลอดรอบของท่า', () => {
  // ผิวมีจุดถี่มาก ดูทุก 11 จุดก็ยังถึงปลายมือเท้า และจัดท่าครั้งเดียวต่อช่วงเวลาแล้วมองจากทุกมุม เทสต์จึงไม่ช้า
  const vertices = Array.from({ length: Math.ceil(body.geometry.attributes.position.count / 11) }, (_, k) => k * 11)
  const sizes = [['จอคอม', 800, 640], ['มือถือ', 328, 290]] as const
  const resizeTo = (width: number, height: number) => {
    vi.spyOn(canvas, 'clientWidth', 'get').mockReturnValue(width)
    vi.spyOn(canvas, 'clientHeight', 'get').mockReturnValue(height)
    stage.resize()
  }

  it('เบอร์พีไม่ดูตัวเล็กบนมือถือ แม้กรอบต้องครอบทั้งนอนราบและกระโดด', () => {
    stage.setExercise(getExercise('burpee')!)
    resizeTo(328, 290)
    stage.setView('threeQuarter')
    const tall = Array.from({ length: 24 }, (_, i) => {
      stage.setTime(i / 24)
      nextFrame()
      const [scene, camera] = lastRender()
      camera.updateMatrixWorld()
      const y = (name: string) => scene.getObjectByName(name)!.getWorldPosition(new Vector3()).project(camera).y
      return (y('head') - y('toesL')) / 2
    })
    expect(Math.max(...tall)).toBeGreaterThan(0.55)
  })

  it.each(exercises.map((e) => [e.nameEn, e] as const))('เห็นครบทั้งตัวจากทุกมุมและไม่ถูกตัดเมื่อหมุนต่อไปรอบตัว: %s', (_, exercise) => {
    stage.setExercise(exercise)
    const points: Vector3[] = []
    for (let i = 0; i < 12; i++) {
      stage.setTime((i + 0.5) / 12)
      nextFrame()
      const figure = { object: lastRender()[0] } as never
      points.push(...posedPoints(figure, vertices), ...propsIn(figure).flatMap(propPoints))
    }
    /** ขอบไกลสุดจากกลางภาพ 1 คือชนขอบภาพ */
    const edge = () => {
      const camera = lastRender()[1]
      camera.updateMatrixWorld()
      const p = new Vector3()
      return points.reduce((most, at) => {
        p.copy(at).project(camera)
        return Math.max(most, Math.abs(p.x), Math.abs(p.y))
      }, 0)
    }
    for (const [size, width, height] of sizes) {
      resizeTo(width, height)
      for (const view of ['front', 'side', 'back', 'threeQuarter'] as const) {
        stage.setView(view)
        expect(edge(), `${size} ${view}`).toBeLessThan(1)
      }
      // เลือกมุมแล้วลากหมุนไปรอบตัว โดยไม่ซูม
      for (const view of new Set([exercise.view, 'front', 'back'] as const)) {
        stage.setView(view)
        for (let turned = 0; turned < 36; turned += 3) {
          for (let i = 0; i < 3; i++) canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
          expect(edge(), `${size} ${view} หมุนไป ${(turned + 3) * 10}°`).toBeLessThan(1)
        }
      }
    }
  })
})

describe('แตะที่ภาพบนมือถือ', () => {
  const touch = (type: string, clientX: number, clientY: number) =>
    canvas.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX, clientY, bubbles: true }))
  beforeEach(() => {
    // jsdom ไม่มี API จับนิ้วไว้กับภาพ
    Object.assign(canvas, { setPointerCapture() {}, releasePointerCapture() {} })
  })

  it('เลื่อนหน้าขึ้นลงผ่านภาพได้', () => {
    expect(canvas.style.touchAction).toBe('pan-y')
  })

  it('ลากแล้วหมุนตัวละคร และอยู่มุมนั้นเมื่อยกนิ้ว', () => {
    const { position } = lastRender()[1]
    const before = position.clone()
    touch('pointerdown', 200, 200)
    touch('pointermove', 120, 200)
    touch('pointerup', 120, 200)
    expect(position.distanceTo(before)).toBeGreaterThan(0.5)
  })

  it('เมื่อเบราว์เซอร์รับช่วงไปเลื่อนหน้า มุมกล้องกลับไปเท่าก่อนแตะ', () => {
    const { position } = lastRender()[1]
    const before = position.clone()
    touch('pointerdown', 200, 200)
    touch('pointermove', 198, 185)
    expect(position.distanceTo(before)).toBeGreaterThan(0.01)
    touch('pointercancel', 198, 185)
    expect(position.distanceTo(before)).toBeLessThan(1e-6)
  })
})

it('พื้นจางหายสนิทที่ขอบโดยไม่มีค่าสีเสีย', () => {
  const floor = lastRender()[0].getObjectByName('floor') as Mesh
  const alpha = Array.from({ length: floor.geometry.getAttribute('color').count }, (_, i) =>
    floor.geometry.getAttribute('color').getW(i))
  expect(alpha.every((a) => a >= 0 && a <= 1)).toBe(true)
  expect(Math.min(...alpha)).toBeCloseTo(0, 5)
})

it('เลือกมุมแล้วกล้องย้ายไปด้านนั้น และกลับมาได้แม้ผู้ใช้หมุนไปแล้ว', () => {
  const camera = lastRender()[1]
  stage.setView('front')
  expect(camera.position.z).toBeGreaterThan(1)
  expect(Math.abs(camera.position.x)).toBeLessThan(0.1)
  canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
  expect(Math.abs(camera.position.x)).toBeGreaterThan(0.1)
  stage.setView('front')
  expect(Math.abs(camera.position.x)).toBeLessThan(0.1)
  stage.setView('back')
  expect(camera.position.z).toBeLessThan(-1)
  stage.setView('side')
  expect(camera.position.x).toBeGreaterThan(1)
})

describe('หมุนแพลงก์จากด้านหน้า ซึ่งตัวสั้นกว่าด้านข้างมาก', () => {
  const press = (key: string) => canvas.dispatchEvent(new KeyboardEvent('keydown', { key }))
  const at = () => lastRender()[1].position.clone()
  beforeEach(() => {
    stage.setExercise(getExercise('plank')!)
    stage.setView('front')
  })

  it('ลากช้า ๆ กล้องค่อย ๆ ถอยโดยไม่กระโดด และลากกลับแล้วอยู่ที่เดิม', () => {
    Object.assign(canvas, { setPointerCapture() {}, releasePointerCapture() {} })
    const drag = (type: string, clientX: number) =>
      canvas.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX, clientY: 200, bubbles: true }))
    const start = at()
    // ภาพสูง 480 จุด ลาก 2 จุดหมุน 1.5° รวม 90°
    const xs = Array.from({ length: 61 }, (_, i) => 200 + i * 2)
    drag('pointerdown', 200)
    const away = xs.map((x) => { drag('pointermove', x); return Math.hypot(at().x, at().z) })
    expect(away.at(-1)! / away[0]).toBeGreaterThan(1.5)
    for (let i = 1; i < away.length; i++) expect(away[i] / away[i - 1], `จุดที่ ${i}`).toBeLessThan(1.06)
    for (const x of xs.toReversed()) drag('pointermove', x)
    expect(at().distanceTo(start)).toBeLessThan(0.01)
    drag('pointerup', 200)
  })

  it('ซูมไว้แค่ไหนก็คงสัดส่วนเดิมเมื่อหมุน', () => {
    const turned = () => { for (let i = 0; i < 9; i++) press('ArrowRight'); return at() }
    const whole = turned()
    stage.setView('front')
    press('+')
    press('+')
    const close = turned()
    // จุดหมุนอยู่ที่ระดับลำตัว เทียบเฉพาะระยะแนวราบ
    expect(Math.hypot(close.x, close.z) / Math.hypot(whole.x, whole.z)).toBeCloseTo(0.81, 1)
  })
})

it('ใช้คีย์บอร์ดหมุนและซูมได้ โดยกล้องไม่ลงใต้พื้นและไม่ซูมชิดเกิน', () => {
  const press = (key: string, times: number) => {
    for (let i = 0; i < times; i++) canvas.dispatchEvent(new KeyboardEvent('keydown', { key }))
  }
  const camera = lastRender()[1]
  press('ArrowDown', 60)
  expect(camera.position.y).toBeGreaterThan(0)
  const far = camera.position.length()
  press('+', 60)
  expect(camera.position.length()).toBeLessThan(far)
  expect(Math.hypot(camera.position.x, camera.position.z)).toBeGreaterThan(0.8)
})

it('ปรับขนาดจอแล้วยังมองจากทิศเดิม', () => {
  const camera = lastRender()[1]
  stage.setView('side')
  vi.spyOn(canvas, 'clientWidth', 'get').mockReturnValue(900)
  stage.resize()
  expect(camera.position.x).toBeGreaterThan(1)
  expect(Math.abs(camera.position.z)).toBeLessThan(0.3)
})

it('แจ้งเมื่อ context หลุด แต่ไม่แจ้งหลัง dispose', () => {
  canvas.dispatchEvent(new Event('webglcontextlost'))
  expect(lost).toHaveBeenCalledTimes(1)
  stage.dispose()
  canvas.dispatchEvent(new Event('webglcontextlost'))
  expect(lost).toHaveBeenCalledTimes(1)
})

it('dispose คืน WebGL context และไม่วาดเฟรมที่ค้างอยู่', () => {
  stage.setTime(0.7)
  gl.render.mockClear()
  stage.dispose()
  hideTab(false)
  nextFrame()
  expect(gl.render).not.toHaveBeenCalled()
  expect(gl.dispose).toHaveBeenCalled()
  expect(gl.forceContextLoss).toHaveBeenCalled()
})

it('dispose หลัง context หลุดเองไม่สั่งคืน context ซ้ำ', () => {
  gl.isContextLost.mockReturnValueOnce(true)
  stage.dispose()
  expect(gl.dispose).toHaveBeenCalled()
  expect(gl.forceContextLoss).not.toHaveBeenCalled()
})

describe('ภาพนิ่งสำหรับการ์ด', () => {
  const encode = () => vi.spyOn(canvas, 'toDataURL').mockReturnValue('data:image/webp;base64,AA')

  it('วาดเสร็จในคำสั่งเดียวแม้ canvas ยังไม่อยู่บนหน้า ขนาดเท่าที่ขอไม่ว่าจอละเอียดแค่ไหน', () => {
    vi.spyOn(canvas, 'clientWidth', 'get').mockReturnValue(0)
    encode()
    gl.render.mockClear()
    expect(stage.snapshot(getExercise('plank')!, 512)).toBe('data:image/webp;base64,AA')
    expect(gl.render).toHaveBeenCalledTimes(1)
    expect(gl.setPixelRatio).toHaveBeenLastCalledWith(1)
    expect(gl.setSize).toHaveBeenLastCalledWith(512, 512, false)
    expect(lastRender()[1].aspect).toBe(1)
    // ไม่มีเฟรมค้างมาวาดซ้ำหลังเก็บภาพแล้ว
    nextFrame()
    expect(gl.render).toHaveBeenCalledTimes(1)
  })

  it.each(exercises.map((e) => [e.nameEn, e] as const))('เห็นครบทั้งตัวและเต็มกรอบ: %s', (_, exercise) => {
    encode()
    stage.snapshot(exercise, 512)
    const [scene, camera] = lastRender()
    camera.updateMatrixWorld()
    const figure = { object: scene } as never
    let [left, right, low, high] = [1, -1, 1, -1]
    for (const p of [...posedPoints(figure), ...propsIn(figure).flatMap(propPoints)]) {
      p.project(camera)
      ;[left, right, low, high] = [Math.min(left, p.x), Math.max(right, p.x), Math.min(low, p.y), Math.max(high, p.y)]
    }
    // เหลือที่ว่างรอบตัว มือเท้าจึงไม่ชนขอบการ์ด
    expect(Math.min(left, low)).toBeGreaterThan(-0.95)
    expect(Math.max(right, high)).toBeLessThan(0.95)
    expect(Math.max(right - left, high - low) / 2).toBeGreaterThan(0.75)
    // กลางตัวเยื้องจากกลางภาพได้ไม่เกิน 5% ของความกว้างภาพ
    expect(Math.abs(left + right) / 2).toBeLessThan(0.1)
    expect(Math.abs(low + high) / 2).toBeLessThan(0.1)
  })

  it('ใช้เวลาและมุมกล้องของแต่ละท่า', () => {
    encode()
    stage.snapshot(squat, 512)
    const pelvis = lastRender()[0].getObjectByName('pelvis')!.position.y
    expect(pelvis).toBeCloseTo(samplePose(squat.keyframes, squat.thumbT).joints.pelvis.y, 5)
    stage.snapshot(getExercise('jumping-jack')!, 512)
    expect(Math.abs(lastRender()[1].position.x)).toBeLessThan(0.2)
    stage.snapshot(getExercise('mountain-climber')!, 512)
    expect(lastRender()[1].position.x).toBeGreaterThan(1)
  })

  it('context หลุดแล้วแจ้งว่าวาดไม่ได้ ไม่คืนภาพว่าง', () => {
    encode()
    gl.isContextLost.mockReturnValueOnce(true)
    expect(() => stage.snapshot(squat, 512)).toThrow()
  })
})
