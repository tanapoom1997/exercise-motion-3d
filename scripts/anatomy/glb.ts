import { FIBER_RANGE } from '../../src/figure/parts.ts'

export type Data = Record<'position' | 'normal' | 'fiber' | 'joints' | 'weights' | 'paint' | 'index', number[]>
const [BYTE, UBYTE, SHORT, USHORT, UINT, FLOAT] = [5120, 5121, 5122, 5123, 5125, 5126]
const [VERTICES, INDICES] = [34962, 34963]

/** ปัดน้ำหนักเป็นไบต์โดยผลรวมยังเท่ากับ 255 */
function weightBytes(weights: number[]) {
  const out = new Uint8Array(weights.length)
  for (let k = 0; k < weights.length; k += 4) {
    let left = 255
    for (let j = 3; j > 0; j--) left -= out[k + j] = Math.round(weights[k + j] * 255)
    out[k] = left
  }
  return out
}

/** สร้าง glTF แบบไบนารีที่มี mesh เดียวกับกระดูกที่ไม่ซ้อนกัน */
export function buildGlb(data: Data, bones: { name: string; at: number[] }[]) {
  const count = data.position.length / 3
  const chunks: Uint8Array[] = []
  const bufferViews: object[] = []
  const accessors: object[] = []
  let length = 0
  const add = (array: ArrayBufferView, componentType: number, type: string, items: number, target?: number, extra = {}) => {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
    const padded = new Uint8Array(Math.ceil(bytes.length / 4) * 4)
    padded.set(bytes)
    bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...(target ? { target } : {}) })
    accessors.push({ bufferView: bufferViews.length - 1, componentType, count: items, type, ...extra })
    chunks.push(padded)
    length += padded.length
    return accessors.length - 1
  }
  const range = [0, 1, 2].map((a) => data.position.filter((_, k) => k % 3 === a).reduce(([lo, hi], x) => [Math.min(lo, x), Math.max(hi, x)], [Infinity, -Infinity]))
  const attributes = {
    POSITION: add(new Float32Array(data.position), FLOAT, 'VEC3', count, VERTICES, { min: range.map((r) => Math.fround(r[0])), max: range.map((r) => Math.fround(r[1])) }),
    NORMAL: add(new Int8Array(data.normal.map((x) => Math.round(x * 127))), BYTE, 'VEC4', count, VERTICES, { normalized: true }),
    JOINTS_0: add(new Uint8Array(data.joints), UBYTE, 'VEC4', count, VERTICES),
    WEIGHTS_0: add(weightBytes(data.weights), UBYTE, 'VEC4', count, VERTICES, { normalized: true }),
    _FIBER: add(new Int16Array(data.fiber.map((x) => Math.round((x / FIBER_RANGE) * 32767))), SHORT, 'VEC4', count, VERTICES, { normalized: true }),
    _PAINT: add(new Uint8Array(data.paint), UBYTE, 'VEC4', count, VERTICES),
  }
  const indices = count > 65535
    ? add(new Uint32Array(data.index), UINT, 'SCALAR', data.index.length, INDICES)
    : add(new Uint16Array(data.index), USHORT, 'SCALAR', data.index.length, INDICES)
  const inverse = add(new Float32Array(bones.flatMap(({ at: [x, y, z] }) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1])), FLOAT, 'MAT4', bones.length)
  const json = JSON.stringify({
    asset: {
      version: '2.0', generator: 'exercise-motion-3d scripts/anatomy',
      copyright: 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. Modified.',
    },
    scene: 0,
    scenes: [{ nodes: [...bones.map((_, k) => k), bones.length] }],
    nodes: [...bones.map(({ name, at }) => ({ name, translation: at })), { name: 'body', mesh: 0, skin: 0 }],
    skins: [{ joints: bones.map((_, k) => k), inverseBindMatrices: inverse }],
    meshes: [{ primitives: [{ attributes, indices }] }],
    accessors, bufferViews, buffers: [{ byteLength: length }],
  })
  const text = new TextEncoder().encode(json + ' '.repeat((4 - (new TextEncoder().encode(json).length % 4)) % 4))
  const total = 12 + 8 + text.length + 8 + length
  const head = new DataView(new ArrayBuffer(20))
  ;[0x46546c67, 2, total, text.length, 0x4e4f534a].forEach((x, k) => head.setUint32(k * 4, x, true))
  const bin = new DataView(new ArrayBuffer(8))
  ;[length, 0x004e4942].forEach((x, k) => bin.setUint32(k * 4, x, true))
  return new Uint8Array(Buffer.concat([new Uint8Array(head.buffer), text, new Uint8Array(bin.buffer), ...chunks]))
}
