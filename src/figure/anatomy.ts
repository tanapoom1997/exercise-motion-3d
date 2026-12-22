import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import type { SkinnedMesh } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { SIDES, sideSign } from '../rig/skeleton'
import type { Side } from '../rig/types'
import url from './anatomy.glb?url'
import { BONES, CENTER_BONES, SIDE_BONES } from './parts'
import type { Bone } from './parts'

export type Body = {
  /** ผิวทั้งตัว ใช้ร่วมกันทุกตัวละคร ห้ามแก้ค่าข้างใน */
  geometry: BufferGeometry
  /** กระดูกตามลำดับที่ `skinIndex` อ้างถึง */
  bones: { name: Bone; side?: Side; rest: Vector3 }[]
}

const isCenter = (bone: Bone) => (CENTER_BONES as readonly Bone[]).includes(bone)

/** อ่านไฟล์โมเดลซึ่งเก็บเฉพาะข้างซ้าย แล้วสะท้อนเป็นทั้งตัว */
export async function parseBody(file: ArrayBuffer): Promise<Body> {
  const { scene } = await new GLTFLoader().parseAsync(file, '')
  const half = scene.getObjectByName('body') as SkinnedMesh
  const rest = (name: Bone) => scene.getObjectByName(name)!.position
  const bones: Body['bones'] = [
    ...CENTER_BONES.map((name) => ({ name, rest: rest(name).clone() })),
    ...SIDES.flatMap((side) => SIDE_BONES.map((name) => ({
      name, side, rest: rest(name).clone().multiply(new Vector3(sideSign(side), 1, 1)),
    }))),
  ]

  const { position, normal, skinIndex, skinWeight, _fiber, _paint } = half.geometry.attributes as Record<string, BufferAttribute>
  const count = position.count
  const twice = <T extends Float32Array | Uint8Array | Int8Array | Int16Array>({ array, itemSize, normalized }: BufferAttribute) => {
    const both = new (array.constructor as new (n: number) => T)(array.length * 2)
    both.set(array)
    both.set(array, array.length)
    return new BufferAttribute(both, itemSize, normalized)
  }
  const [p, n, joints] = [twice(position), twice(normal), twice(skinIndex)]
  for (let v = count; v < count * 2; v++) {
    p.array[v * 3] *= -1
    n.array[v * n.itemSize] *= -1
    for (let j = v * 4; j < v * 4 + 4; j++) if (!isCenter(BONES[joints.array[j]])) joints.array[j] += SIDE_BONES.length
  }
  const left = half.geometry.index!.array
  const index = new Uint32Array(left.length * 2)
  index.set(left)
  // การสะท้อนกลับด้านสามเหลี่ยม จึงสลับสองมุมแรก
  for (let k = 0; k < left.length; k++) index[left.length + k] = left[k - (k % 3) + [1, 0, 2][k % 3]] + count

  const geometry = new BufferGeometry()
    .setAttribute('position', p).setAttribute('normal', n)
    .setAttribute('skinIndex', joints).setAttribute('skinWeight', twice(skinWeight))
    .setAttribute('fiber', twice(_fiber)).setAttribute('paint', twice(_paint))
    .setIndex(new BufferAttribute(index, 1))
  return { geometry, bones }
}

let shared: Promise<Body> | undefined

/** โหลดโมเดลครั้งเดียวแล้วใช้ร่วมกัน ถ้าโหลดไม่สำเร็จ เรียกใหม่ได้ */
export function loadBody(): Promise<Body> {
  shared ??= fetch(url).then((response) => {
    if (!response.ok) throw new Error(`โหลดโมเดลไม่สำเร็จ (${response.status})`)
    return response.arrayBuffer()
  }).then(parseBody).catch((error: unknown) => {
    shared = undefined
    throw error
  })
  return shared
}
