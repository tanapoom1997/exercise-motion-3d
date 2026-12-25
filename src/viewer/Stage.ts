import {
  AmbientLight, Box3, BufferAttribute, Color, DirectionalLight, Group, HemisphereLight, MathUtils, Mesh,
  MeshStandardMaterial, PerspectiveCamera, RingGeometry, Scene, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { CameraView, Exercise } from '../exercises/types'
import type { Body } from '../figure/anatomy'
import { Figure } from '../figure/Figure'
import { samplePose } from '../rig/solve'
import type { Keyframe } from '../rig/types'
import { fitDistance, frameOrbit, framePose, motionBounds, motionExtents, viewDirection } from './camera'
import type { Extent } from './camera'

const FOV = 28
/** ใกล้พอดูกล้ามเนื้อทีละมัด แต่ไม่ทะลุเข้าในตัว */
const NEAREST = 1.2
/**
 * มุมที่ตัวละครสั้นลงมาก เช่น มองแพลงก์จากด้านหน้า เข้าใกล้กว่าระยะที่ครบทุกทิศ
 * ถ้าต่างกันแค่เล็กน้อยใช้ระยะเดียวกันทุกมุม ลากหมุนแล้วขนาดตัวจึงคงที่
 */
const FORESHORTENED = 0.9
const FLOOR_RADIUS = 1.9
const KEY_TURN = Math.PI / 18
const KEY_ZOOM = 0.9
/** ทิศต่างกันน้อยกว่านี้คือเศษจากการคำนวณ ไม่ใช่การหมุน */
const SAME_DIRECTION = 1e-12

const themeColor = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim()

/** พื้นวงกลมที่จางหายเข้าหาพื้นหลัง */
function createFloor(color: Color) {
  const geometry = new RingGeometry(0, FLOOR_RADIUS, 64, 12).rotateX(-Math.PI / 2)
  const position = geometry.getAttribute('position')
  const fade = new Float32Array(position.count * 4).fill(1)
  for (let i = 0; i < position.count; i++) {
    const out = Math.hypot(position.getX(i), position.getZ(i)) / FLOOR_RADIUS
    fade[i * 4 + 3] = Math.max(0, 1 - out) ** 1.5
  }
  geometry.setAttribute('color', new BufferAttribute(fade, 4))
  const floor = new Mesh(geometry, new MeshStandardMaterial({ color, roughness: 1, vertexColors: true, transparent: true }))
  floor.name = 'floor'
  floor.receiveShadow = true
  return floor
}

const light = (intensity: number, x: number, y: number, z: number) => {
  const lamp = new DirectionalLight(undefined, intensity)
  lamp.position.set(x, y, z)
  return lamp
}

/**
 * ฉาก 3D บน `canvas` หนึ่งอัน วาดใหม่เฉพาะเมื่อมีอะไรเปลี่ยน และไม่วาดขณะแท็บถูกซ่อน
 * สร้างไม่ได้จะ throw หลัง `dispose` แล้วใช้ `canvas` เดิมสร้างใหม่ไม่ได้
 */
export class Stage {
  readonly #canvas: HTMLCanvasElement
  readonly #onContextLost: () => void
  #onDrawn: (() => void) | undefined
  readonly #renderer: WebGLRenderer
  readonly #scene = new Scene()
  readonly #camera = new PerspectiveCamera(FOV, 1, 0.1, 40)
  readonly #controls: OrbitControls
  readonly #figure: Figure
  readonly #floor: Mesh<RingGeometry, MeshStandardMaterial>
  readonly #rims = new Group()
  #keyframes: Keyframe[] = []
  #bounds = new Box3()
  #extents: Extent[] = []
  /** จุดหมุนและระยะที่เห็นครบทั้งรอบจากทุกทิศ ตามขนาดจอปัจจุบัน */
  #orbit = { target: new Vector3(), distance: NEAREST }
  /** มุมที่เลือกไว้ล่าสุด ทิศที่มองอยู่ และระยะที่ผู้ใช้ซูมเทียบกับระยะที่เห็นทั้งตัว */
  readonly #chosen = viewDirection('threeQuarter')
  readonly #facing = this.#chosen.clone()
  #zoom = 1
  /** ตำแหน่งกล้องตอนเริ่มแตะ */
  readonly #touched = new Vector3()
  #time = 0
  #frame = 0
  #disposed = false

  /** `onDrawn` ถูกเรียกครั้งเดียวเมื่อภาพแรกอยู่บน `canvas` แล้ว ก่อนหน้านั้น `canvas` ยังว่าง */
  constructor(canvas: HTMLCanvasElement, body: Body, onContextLost: () => void, onDrawn?: () => void) {
    this.#canvas = canvas
    this.#onContextLost = onContextLost
    this.#onDrawn = onDrawn
    this.#renderer = new WebGLRenderer({ canvas, antialias: true })
    this.#renderer.shadowMap.enabled = true

    const backdrop = new Color(themeColor('--stage'))
    const prop = new Color(themeColor('--figure-prop'))
    this.#scene.background = backdrop
    this.#figure = new Figure({
      muscle: themeColor('--figure-muscle'),
      tendon: themeColor('--figure-tendon'),
      bone: themeColor('--figure-bone'),
      eye: themeColor('--figure-eye'),
      musclePrimary: themeColor('--muscle-primary'),
      muscleSecondary: themeColor('--muscle-secondary'),
      prop,
    }, body)
    this.#figure.object.traverse((o) => { o.castShadow = o.receiveShadow = o instanceof Mesh })
    this.#floor = createFloor(prop)
    this.#scene.add(this.#figure.object, this.#floor)
    this.#addLights(backdrop)

    this.#controls = new OrbitControls(this.#camera, canvas)
    this.#controls.enablePan = false
    // OrbitControls กันการเลื่อนหน้าทุกทิศ คืนแนวตั้งให้หน้าเว็บ มือถือจึงเลื่อนอ่านผ่านภาพได้ ส่วนแนวนอนยังหมุนตัวละคร
    canvas.style.touchAction = 'pan-y'
    this.#controls.minDistance = NEAREST
    // หยุดก่อนถึงระดับพื้น กล้องจึงไม่มองทะลุจากใต้พื้น
    this.#controls.maxPolarAngle = Math.PI / 2 - 0.03
    this.#controls.addEventListener('change', this.#handleMove)

    canvas.addEventListener('webglcontextlost', this.#handleContextLost)
    canvas.addEventListener('keydown', this.#handleKey)
    canvas.addEventListener('pointerdown', this.#handleTouch)
    canvas.addEventListener('pointercancel', this.#handleScroll)
    document.addEventListener('visibilitychange', this.#handleVisibility)
  }

  #addLights(backdrop: Color) {
    const key = light(1.9, 1.8, 3.4, 2.2)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.radius = 4
    key.shadow.bias = -0.0006
    key.shadow.normalBias = 0.012
    Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.6, bottom: -1.4, near: 0.5, far: 8 })
    key.target.position.set(0, 0.8, 0)

    // ไฟขอบหมุนตามกล้อง ตัวละครจึงแยกจากพื้นหลังเข้มทุกมุม
    this.#rims.add(light(2.6, -2.4, 2.2, -2.6), light(2, 2.6, 1.6, -2.4), light(0.7, -1.2, 0.8, 3))
    for (const rim of [...this.#rims.children] as DirectionalLight[]) this.#rims.add(rim.target)
    this.#scene.add(new AmbientLight(undefined, 0.2), new HemisphereLight(undefined, backdrop, 0.9), key, key.target, this.#rims)
  }

  setExercise(exercise: Exercise) {
    this.#keyframes = exercise.keyframes
    this.#bounds = motionBounds(exercise.keyframes, exercise.equipment)
    this.#extents = motionExtents(exercise.keyframes, exercise.equipment)
    this.#frameOrbit()
    this.#dress(exercise)
    this.#place()
    this.setTime(this.#time)
  }

  #dress({ equipment, primary, secondary }: Exercise) {
    this.#figure.setProp(equipment)
    this.#figure.highlight(primary, secondary)
  }

  /**
   * ภาพนิ่งของท่าที่ `thumbT` ขนาด `size` × `size` พิกเซล เป็น data URL
   * วาดทันทีโดยไม่รอเฟรม จึงใช้กับ `canvas` ที่ไม่ได้อยู่บนหน้าได้
   */
  snapshot(exercise: Exercise, size: number): string {
    const pose = samplePose(exercise.keyframes, exercise.thumbT)
    const direction = viewDirection(exercise.view)
    this.#dress(exercise)
    this.#figure.apply(pose)
    this.#renderer.setPixelRatio(1)
    this.#renderer.setSize(size, size, false)
    this.#camera.aspect = 1
    this.#camera.updateProjectionMatrix()
    this.#camera.position.copy(framePose(pose, exercise.equipment, direction, FOV, 1))
    this.#camera.lookAt(this.#camera.position.clone().sub(direction))
    this.#draw(Math.atan2(direction.x, direction.z))
    // context ที่หลุดไปแล้ววาดได้แต่ภาพว่าง
    if (this.#renderer.getContext().isContextLost()) throw new Error('WebGL context หลุดก่อนได้ภาพ')
    return this.#canvas.toDataURL('image/webp', 0.9)
  }

  /** `t` คือเวลาในรอบ 0–1 */
  setTime(t: number) {
    this.#time = t
    if (this.#keyframes.length > 0) this.#figure.apply(samplePose(this.#keyframes, t))
    this.#invalidate()
  }

  /** หันกล้องไปมุมที่กำหนดและเห็นทั้งตัว แม้ผู้ใช้หมุนหรือซูมไว้ */
  setView(view: CameraView) {
    this.#chosen.copy(viewDirection(view))
    this.#facing.copy(this.#chosen)
    this.#zoom = 1
    this.#place()
  }

  /** ปรับตามขนาดปัจจุบันของ `canvas` โดยคงทิศและระดับการซูม */
  resize() {
    const { clientWidth: width, clientHeight: height } = this.#canvas
    if (width === 0 || height === 0) return
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.#renderer.setSize(width, height, false)
    this.#camera.aspect = width / height
    this.#camera.updateProjectionMatrix()
    this.#frameOrbit()
    this.#place()
  }

  /** คืนหน่วยความจำและ WebGL context ทั้งหมด */
  dispose() {
    if (this.#disposed) return
    this.#disposed = true
    cancelAnimationFrame(this.#frame)
    // ถอด listener ก่อน เพราะการคืน context ทำให้เกิด webglcontextlost เหมือนกัน
    this.#canvas.removeEventListener('webglcontextlost', this.#handleContextLost)
    this.#canvas.removeEventListener('keydown', this.#handleKey)
    this.#canvas.removeEventListener('pointerdown', this.#handleTouch)
    this.#canvas.removeEventListener('pointercancel', this.#handleScroll)
    document.removeEventListener('visibilitychange', this.#handleVisibility)
    this.#controls.dispose()
    this.#figure.dispose()
    this.#floor.geometry.dispose()
    this.#floor.material.dispose()
    this.#scene.traverse((o) => { if (o instanceof DirectionalLight) o.dispose() })
    this.#renderer.dispose()
    if (!this.#renderer.getContext().isContextLost()) this.#renderer.forceContextLoss()
  }

  // ---------- กล้อง ----------

  #frameOrbit() {
    if (this.#extents.length === 0) return
    this.#orbit = frameOrbit(this.#extents, this.#bounds.getCenter(new Vector3()), FOV, this.#camera.aspect)
  }

  /** ระยะที่เห็นทั้งตัวจาก `direction` เปลี่ยนต่อเนื่องตามทิศ */
  #whole(direction: Vector3) {
    const { target, distance } = this.#orbit
    if (this.#bounds.isEmpty()) return distance
    return Math.min(distance, fitDistance(this.#bounds, direction, FOV, this.#camera.aspect, target))
  }

  /** ระยะกล้องของทิศที่มองอยู่ เริ่มจากระยะของมุมที่เลือก แล้วถอยเพิ่มเมื่อหมุนไปทิศที่ตัวละครยาวกว่า */
  #distance() {
    const chosen = this.#whole(this.#chosen)
    const start = chosen < this.#orbit.distance * FORESHORTENED ? chosen : this.#orbit.distance
    return Math.max(start, this.#whole(this.#facing))
  }

  #place() {
    this.#controls.maxDistance = Math.max(this.#orbit.distance * 1.5, NEAREST)
    this.#controls.target.copy(this.#orbit.target)
    this.#stand()
    this.#controls.update()
    this.#invalidate()
  }

  #stand() {
    const distance = MathUtils.clamp(this.#distance() * this.#zoom, NEAREST, this.#controls.maxDistance)
    this.#camera.position.copy(this.#controls.target).addScaledVector(this.#facing, distance)
  }

  /** ผู้ใช้หมุนหรือซูม หมุนแล้วปรับระยะให้ยังเห็นเท่าเดิม ส่วนซูมแล้วจำสัดส่วนไว้ */
  readonly #handleMove = () => {
    const away = this.#camera.position.clone().sub(this.#controls.target)
    const distance = away.length()
    away.normalize()
    if (away.distanceToSquared(this.#facing) > SAME_DIRECTION) {
      this.#facing.copy(away)
      this.#stand()
    } else this.#zoom = distance / this.#distance()
    this.#invalidate()
  }

  readonly #handleTouch = () => {
    this.#touched.copy(this.#camera.position)
  }

  /** เบราว์เซอร์รับช่วงการแตะไปเลื่อนหน้า ระยะที่ลากไปก่อนหน้านั้นจึงไม่นับเป็นการหมุน */
  readonly #handleScroll = () => {
    this.#camera.position.copy(this.#touched)
    this.#controls.update()
  }

  readonly #handleKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const actions: Record<string, () => void> = {
      ArrowLeft: () => this.#controls.rotateLeft(KEY_TURN),
      ArrowRight: () => this.#controls.rotateLeft(-KEY_TURN),
      ArrowUp: () => this.#controls.rotateUp(KEY_TURN),
      ArrowDown: () => this.#controls.rotateUp(-KEY_TURN),
      '+': () => this.#controls.dollyIn(KEY_ZOOM),
      '=': () => this.#controls.dollyIn(KEY_ZOOM),
      '-': () => this.#controls.dollyOut(KEY_ZOOM),
    }
    const action = actions[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }

  // ---------- วาด ----------

  readonly #invalidate = () => {
    if (this.#frame !== 0 || this.#disposed || document.hidden) return
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0
      this.#draw(this.#controls.getAzimuthalAngle())
      this.#onDrawn?.()
      this.#onDrawn = undefined
    })
  }

  /** `around` คือมุมที่กล้องอยู่รอบตัวละคร */
  #draw(around: number) {
    this.#rims.rotation.y = around
    this.#renderer.render(this.#scene, this.#camera)
  }

  readonly #handleVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.#frame)
      this.#frame = 0
    } else this.#invalidate()
  }

  readonly #handleContextLost = () => this.#onContextLost()
}
