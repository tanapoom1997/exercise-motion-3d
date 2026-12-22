import { BufferAttribute, MathUtils, Vector3 } from 'three'
import type { Segment, Side, Vec3 } from '../rig/types'
import { belly, ellipsoid, roundCone, smoothMin, surfaceNets } from './sdf'
import type { Box, Field, Shape, Surface } from './sdf'

export const MUSCLES = [
  'chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'traps', 'lats', 'lowerBack',
  'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'calves',
] as const
export type Muscle = (typeof MUSCLES)[number]

type WithoutSide<S> = S extends `${infer Name}${Side}` ? Name : S
/** ชื่อท่อนที่ไม่ระบุข้าง เช่น `thigh` */
export type SegmentName = WithoutSide<Segment>

/**
 * ผิวหนึ่งชิ้นในพิกัดของท่อน (จุดเริ่มอยู่ที่ข้อต่อต้นท่อน หน่วยเมตร)
 * แขนขาเก็บเฉพาะข้างซ้าย ข้างขวาคือภาพสะท้อนตามแกน X
 */
export type BodyPart = {
  name: string
  segment: SegmentName
  position: BufferAttribute
  normal: BufferAttribute
  index: BufferAttribute
  /** ลำดับใน `MUSCLES` ของกล้ามเนื้อที่ใกล้จุดนั้นที่สุด */
  muscle: Uint8Array
  /** มัดที่ใกล้รองลงมา เท่ากับ `muscle` เมื่อชิ้นนั้นมีมัดเดียว */
  beside: Uint8Array
  /** ระยะตามผิวถึงขอบของ `muscle` (เมตร) บวกคืออยู่ในมัด ลบคือเป็นผิวส่วนอื่น */
  edge: Float32Array
  /** ระยะตามผิวถึงแนวแบ่งกับ `beside` (เมตร) */
  gap: Float32Array
  /** ชิ้นที่พับได้รอบ `pivot` ใช้กับนิ้วมือ */
  hinge?: Hinge
  /** ชิ้นที่หมุนครึ่งทางระหว่างท่อนนี้กับท่อนของตัวเองรอบข้อต่อต้นท่อน ใช้เชื่อมก้นกับต้นขา */
  halfwayTo?: Segment
}

/** มุมเป็นองศารอบแกน X, Y, Z ของชิ้นแม่ `fist` กำสนิท ส่วน `hold` เหลือช่องให้ด้ามจับ */
export type Hinge = { parent?: string; pivot: Vec3; fist: Vec3; hold: Vec3 }

/** จุดกลางด้ามจับในพิกัดของมือซ้าย ด้ามทอดตามแกน Z */
export const GRIP: Vec3 = [-0.027, -0.074, 0]
/** รัศมีด้ามที่นิ้วโอบพอดี */
export const HANDLE_RADIUS = 0.0135

type PartSpec = {
  name: string
  segment: SegmentName
  /** ขนาดช่องกริด */
  cell: number
  /** ปั้นครึ่งซ้าย (+X) แล้วสะท้อนเป็นครึ่งขวา ใช้กับลำตัวและศีรษะ */
  symmetric?: boolean
  base: Shape[]
  /** ระยะหลอมของ `base` */
  blend: number
  muscles?: [Muscle, ...Shape[]][]
  /** ระยะหลอมของกล้ามเนื้อ ยิ่งน้อยร่องยิ่งชัด */
  groove?: number
  /** รายละเอียดที่ไม่ใช่กล้ามเนื้อ หลอมด้วย `groove` */
  details?: Shape[]
  /** ตัดผิวใต้ระดับนี้ให้เรียบ ใช้กับฝ่าเท้า */
  floor?: number
  hinge?: Hinge
  halfwayTo?: Segment
}

// ---------- สัดส่วนร่างกาย ----------
//
// ท่อนที่ติดกันมีทรงมนขนาดเดียวกันอยู่ที่ข้อต่อร่วม จึงไม่เห็นช่องว่างไม่ว่าจะงอหรือบิดเท่าไร

const WAIST: Vec3 = [0.122, 0.07, 0.09]
const RIBS: Vec3 = [0.135, 0.075, 0.098]
const NECK = 0.06
const SKULL = 0.056
/** หัวต้นขาเล็กกว่านี้เล็กน้อย เพราะการหลอมกับแท่งขาทำให้พองขึ้น ถ้าพองพ้นสะโพกจะเห็นรอยต่อ */
const HIP = 0.083
const KNEE = 0.053
/**
 * ก้อนก้นเป็นทรงที่หมุนรอบแกน X ของสะโพก (`hipX`) เฉพาะช่วงมุม `from` ถึง `to` แล้วยุบหายที่ปลาย
 * มุมเป็นองศาจากด้านหลัง บวกคือขึ้นด้านบน เมื่องอสะโพก ก้อนบนสะโพก ต้นขา และชิ้นที่หมุนครึ่งทาง
 * จึงซ้อนกันสนิททั้งผิวและขอบสี ไม่ว่าจะงอเท่าไร
 */
function glute(hipX: number, from: number, to: number): Shape {
  const round = ellipsoid([hipX, 0, 0], [0.0815, 0.106, 0.106])
  const middle = MathUtils.degToRad((from + to) / 2)
  const half = MathUtils.degToRad((to - from) / 2)
  return {
    ...round,
    distance: (x, y, z) => {
      const away = Math.abs(Math.atan2(y, -z) - middle)
      const past = Math.max(0, Math.min(away, 2 * Math.PI - away) - half)
      // ใกล้แกนหมุนมุมเปลี่ยนเร็ว จึงลดผลลงตามระยะจากแกน ผิวด้านข้างสะโพกจะได้เรียบ
      const fromAxis = (y * y + z * z) / 0.106 ** 2
      return round.distance(x, y, z) + 0.05 * past * past * fromAxis
    },
  }
}
const ANKLE = 0.036
const SHOULDER = 0.053
const ELBOW = 0.037
const WRIST: Vec3 = [0.023, 0.028, 0.028]
const BALL: Vec3 = [0.045, 0.03, 0.031]

const torso: PartSpec[] = [
  {
    name: 'pelvis', segment: 'pelvis', cell: 0.009, symmetric: true, blend: 0.05, groove: 0.024,
    base: [
      ellipsoid([0, 0.1, 0], WAIST),
      ellipsoid([0, 0.035, 0.002], [0.138, 0.085, 0.094]),
      ellipsoid([0.095, 0, 0], [HIP, HIP, HIP]),
      ellipsoid([0, -0.035, 0.005], [0.06, 0.06, 0.07]),
    ],
    muscles: [
      ['glutes', ellipsoid([0.055, -0.01, -0.04], [0.055, 0.085, 0.064]), glute(0.095, -75, 25)],
      ['abs', belly([0.03, 0.17, 0.082], [0.012, -0.02, 0.09], 0.034, 0.018)],
      ['obliques', belly([0.108, 0.16, 0.02], [0.105, 0.03, 0.045], 0.032, 0.036)],
      ['lowerBack', belly([0.034, 0.2, -0.074], [0.022, 0.055, -0.078], 0.027, 0.02)],
    ],
  },
  {
    name: 'abdomen', segment: 'abdomen', cell: 0.009, symmetric: true, blend: 0.05, groove: 0.014,
    base: [
      ellipsoid([0, 0, 0], WAIST),
      ellipsoid([0, 0.08, 0], [0.12, 0.12, 0.088]),
      ellipsoid([0, 0.16, 0], RIBS),
    ],
    muscles: [
      [
        'abs',
        ellipsoid([0.033, 0.0, 0.082], [0.034, 0.031, 0.017]),
        ellipsoid([0.034, 0.053, 0.082], [0.035, 0.029, 0.019]),
        ellipsoid([0.034, 0.105, 0.085], [0.036, 0.028, 0.019]),
        ellipsoid([0.035, 0.156, 0.09], [0.036, 0.028, 0.018]),
      ],
      ['obliques',
        belly([0.118, 0.17, 0.012], [0.106, -0.05, 0.03], 0.03, 0.055),
        belly([0.092, 0.16, 0.055], [0.088, -0.03, 0.055], 0.024, 0.026)],
      ['lowerBack', belly([0.034, 0.22, -0.082], [0.03, -0.06, -0.078], 0.03, 0.022)],
    ],
  },
  {
    name: 'chest', segment: 'chest', cell: 0.009, symmetric: true, blend: 0.05, groove: 0.018,
    base: [
      ellipsoid([0, 0, 0], RIBS),
      ellipsoid([0, 0.1, -0.004], [0.143, 0.16, 0.106]),
      roundCone([0.04, 0.205, -0.012], [0.17, 0.198, -0.006], 0.055, 0.046),
      ellipsoid([0.19, 0.2, 0], [SHOULDER, SHOULDER, SHOULDER]),
      ellipsoid([0, 0.27, 0], [NECK, 0.05, NECK]),
      ellipsoid([0.085, 0.125, -0.066], [0.06, 0.075, 0.034]),
    ],
    muscles: [
      ['chest',
        belly([-0.004, 0.128, 0.084], [0.18, 0.176, 0.034], 0.056, 0.03),
        ellipsoid([0.07, 0.112, 0.082], [0.07, 0.044, 0.026])],
      ['lats',
        belly([0.05, -0.13, -0.046], [0.165, 0.17, -0.028], 0.052, 0.042),
        belly([0.104, -0.08, -0.018], [0.145, 0.18, -0.03], 0.04, 0.055)],
      ['traps',
        belly([0.012, 0.0, -0.1], [0.03, 0.31, -0.05], 0.04, 0.028),
        roundCone([0.03, 0.2, -0.066], [0.15, 0.218, -0.03], 0.034, 0.026),
        belly([0.012, 0.305, -0.024], [0.18, 0.222, -0.012], 0.038, 0.036)],
      ['abs', ellipsoid([0.035, -0.004, 0.09], [0.036, 0.028, 0.018])],
      ['lowerBack', belly([0.034, 0.07, -0.09], [0.034, -0.1, -0.082], 0.028, 0.02)],
      ['obliques', belly([0.122, 0.055, 0.025], [0.11, -0.09, 0.02], 0.024, 0.045)],
    ],
  },
  {
    name: 'neck', segment: 'neck', cell: 0.01, symmetric: true, blend: 0.03, groove: 0.02,
    base: [
      ellipsoid([0, 0, 0], [NECK, 0.05, NECK]),
      roundCone([0, 0, 0], [0, 0.09, 0.004], 0.057, 0.054),
      ellipsoid([0, 0.09, 0], [SKULL, SKULL, SKULL]),
    ],
    muscles: [['traps', belly([0.03, -0.03, -0.034], [0.018, 0.08, -0.036], 0.026, 0.022)]],
  },
  {
    name: 'head', segment: 'head', cell: 0.009, symmetric: true, blend: 0.05, groove: 0.018,
    base: [
      ellipsoid([0, 0, 0], [SKULL, SKULL, SKULL]),
      ellipsoid([0, 0.128, -0.012], [0.076, 0.086, 0.096]),
      ellipsoid([0, 0.05, -0.03], [0.056, 0.05, 0.05]),
      ellipsoid([0, 0.062, 0.03], [0.055, 0.068, 0.06]),
      ellipsoid([0, 0.012, 0.062], [0.024, 0.018, 0.022]),
    ],
    // ไม่มีหน้า แต่สันจมูกและหูบอกว่าหันทางไหน
    details: [
      belly([0, 0.125, 0.074], [0, 0.05, 0.09], 0.013, 0.014),
      ellipsoid([0.076, 0.085, -0.008], [0.0085, 0.025, 0.016]),
    ],
  },
]

const arm: PartSpec[] = [
  {
    name: 'upperArm', segment: 'upperArm', cell: 0.0075, blend: 0.03, groove: 0.01,
    base: [
      ellipsoid([0, 0, 0], [SHOULDER, SHOULDER, SHOULDER]),
      roundCone([0, 0, 0], [0, -0.29, 0], 0.045, ELBOW),
    ],
    muscles: [
      ['shoulders', ellipsoid([0.012, -0.03, 0], [0.054, 0.095, 0.062])],
      ['biceps', belly([0, -0.075, 0.019], [0, -0.29, 0.014], 0.036, 0.036)],
      ['triceps',
        belly([0.013, -0.05, -0.021], [0.006, -0.27, -0.014], 0.035, 0.037),
        belly([-0.014, -0.07, -0.018], [-0.007, -0.285, -0.012], 0.031, 0.034)],
    ],
  },
  {
    name: 'forearm', segment: 'forearm', cell: 0.0075, blend: 0.03, groove: 0.014,
    base: [
      roundCone([0, 0, 0], [0, -0.25, 0], ELBOW, 0.023),
      ellipsoid([0, -0.26, 0], WRIST),
    ],
    muscles: [
      ['forearms',
        belly([0.012, 0.005, 0.01], [0.004, -0.2, 0.006], 0.032, 0.037),
        belly([-0.012, -0.005, 0.004], [-0.004, -0.19, 0], 0.03, 0.037)],
    ],
  },
]

/** นิ้วชี้ กลาง นาง ก้อย: ตำแหน่งตามแกน Z รัศมี และความยาวจากข้อกลางถึงปลายเทียบกับนิ้วกลาง */
const FINGERS = [[0.0285, 0.0096, 0.9], [0.0095, 0.01, 1], [-0.0095, 0.0097, 0.92], [-0.0275, 0.0088, 0.66]]
const KNUCKLE_Y = -0.092
const FINGER_BASE = 0.047
const FINGER_TIP = 0.036

const hand: PartSpec[] = [
  {
    name: 'palm', segment: 'hand', cell: 0.006, blend: 0.02,
    base: [
      ellipsoid([0, 0, 0], WRIST),
      ...FINGERS.map(([z, r]) => roundCone([0, -0.02, z * 0.55], [0.002, KNUCKLE_Y, z], 0.0145, r + 0.0025)),
      // อุ้งมือฝั่งนิ้วโป้งและฝั่งนิ้วก้อย
      belly([-0.004, -0.012, 0.016], [-0.01, -0.075, 0.03], 0.014, 0.017),
      belly([-0.004, -0.015, -0.016], [-0.007, -0.08, -0.026], 0.013, 0.014),
    ],
  },
  {
    name: 'fingerBase', segment: 'hand', cell: 0.005, blend: 0.004,
    base: FINGERS.map(([z, r]) => roundCone([0, 0, z], [0, -FINGER_BASE, z * 0.96], r + 0.0008, r)),
    hinge: { pivot: [0.002, KNUCKLE_Y, 0], fist: [0, 0, -88], hold: [0, 0, -80] },
  },
  {
    name: 'fingerTip', segment: 'hand', cell: 0.005, blend: 0.004,
    base: FINGERS.map(([z, r, length]) =>
      roundCone([0, 0, z * 0.96], [0, -FINGER_TIP * length, z * 0.9], r, r * 0.86)),
    hinge: { parent: 'fingerBase', pivot: [0, -FINGER_BASE, 0], fist: [0, 0, -128], hold: [0, 0, -105] },
  },
  {
    name: 'thumbBase', segment: 'hand', cell: 0.005, blend: 0.01,
    base: [roundCone([0, 0, 0], [-0.004, -0.034, 0.014], 0.0145, 0.0115)],
    hinge: { pivot: [-0.008, -0.034, 0.03], fist: [-6, -22, -55], hold: [-9, -19, -56] },
  },
  {
    name: 'thumbTip', segment: 'hand', cell: 0.005, blend: 0.01,
    base: [roundCone([0, 0, 0], [-0.001, -0.028, 0.004], 0.0115, 0.0095)],
    hinge: { parent: 'thumbBase', pivot: [-0.004, -0.034, 0.014], fist: [30, 33, 1], hold: [34, 32, -4] },
  },
]

const leg: PartSpec[] = [
  {
    name: 'thigh', segment: 'thigh', cell: 0.01, blend: 0.04, groove: 0.014,
    base: [
      ellipsoid([0, 0, 0], [HIP - 0.012, HIP - 0.012, HIP - 0.012]),
      roundCone([0.004, 0, 0], [0, -0.42, 0], 0.071, 0.047),
      roundCone([-0.022, -0.03, -0.004], [-0.008, -0.27, 0], 0.056, 0.04),
      ellipsoid([0, -0.42, 0], [KNEE, KNEE, KNEE]),
    ],
    muscles: [
      ['quads',
        belly([0.036, 0.03, 0.012], [0.018, -0.4, 0.018], 0.052, 0.062),
        belly([0, -0.03, 0.04], [0, -0.39, 0.03], 0.042, 0.048),
        belly([-0.026, -0.17, 0.022], [-0.02, -0.415, 0.02], 0.034, 0.042)],
      ['hamstrings',
        belly([0.022, -0.05, -0.034], [0.026, -0.41, -0.022], 0.038, 0.045),
        belly([-0.016, -0.05, -0.034], [-0.022, -0.41, -0.022], 0.036, 0.045)],
      ['glutes', glute(0, -25, 85)],
    ],
  },
  {
    // ก้อนก้นช่วงกลาง ปิดร่องระหว่างก้อนบนสะโพกกับบนต้นขาเมื่องอสะโพก
    name: 'glute', segment: 'thigh', cell: 0.009, blend: 0.04, groove: 0.014, halfwayTo: 'pelvis',
    base: [ellipsoid([0, 0, 0], [HIP, HIP, HIP])],
    muscles: [['glutes', glute(0, -60, 60)]],
  },
  {
    name: 'shin', segment: 'shin', cell: 0.009, blend: 0.03, groove: 0.014,
    base: [
      ellipsoid([0, 0, 0], [KNEE, KNEE, KNEE]),
      roundCone([0, 0, 0], [0, -0.42, 0], 0.046, 0.03),
      belly([0.012, -0.03, 0.02], [0.004, -0.36, 0.008], 0.028, 0.026),
      ellipsoid([0, -0.42, 0], [ANKLE, ANKLE, ANKLE]),
      ellipsoid([0, -0.002, 0.042], [0.026, 0.032, 0.02]),
    ],
    muscles: [
      ['calves',
        belly([-0.024, -0.015, -0.026], [-0.016, -0.26, -0.022], 0.037, 0.043),
        belly([0.024, -0.015, -0.024], [0.016, -0.24, -0.02], 0.036, 0.042),
        belly([0, -0.12, -0.016], [0, -0.38, -0.018], 0.034, 0.026)],
    ],
  },
  {
    name: 'foot', segment: 'foot', cell: 0.009, blend: 0.03, floor: -0.08,
    base: [
      ellipsoid([0, 0, 0], [ANKLE, ANKLE, ANKLE]),
      ellipsoid([0, -0.047, -0.03], [0.032, 0.036, 0.04]),
      roundCone([0, -0.03, 0.0], [0, -0.05, 0.12], 0.036, 0.026),
      ellipsoid([0, -0.05, 0.13], BALL),
    ],
  },
  {
    name: 'toes', segment: 'toes', cell: 0.007, blend: 0.012, floor: -0.03,
    base: [
      ellipsoid([0, 0, 0], BALL),
      // นิ้วโป้งอยู่ด้านใน (−X ของเท้าซ้าย)
      roundCone([-0.024, -0.006, 0.01], [-0.022, -0.012, 0.058], 0.02, 0.016),
      roundCone([-0.002, -0.006, 0.01], [0.002, -0.015, 0.056], 0.017, 0.0125),
      roundCone([0.012, -0.006, 0.01], [0.018, -0.016, 0.046], 0.016, 0.0115),
      roundCone([0.026, -0.008, 0.0], [0.032, -0.017, 0.032], 0.016, 0.011),
    ],
  },
]

// ---------- ปั้นเป็นผิว ----------

/** ครึ่งความกว้างของร่องกลางตัว ทำให้แนวกลางมนแทนที่จะเป็นรอยพับ */
const MIDLINE = 0.003

function shapeField({ base, blend, details = [], muscles = [], groove = 0.02, floor, symmetric }: PartSpec): Field {
  const layers = [...details, ...muscles.flatMap(([, ...shapes]) => shapes)]
  return (x, y, z) => {
    const side = symmetric ? Math.sqrt(x * x + MIDLINE * MIDLINE) : x
    let distance = base[0].distance(side, y, z)
    for (let i = 1; i < base.length; i++) distance = smoothMin(distance, base[i].distance(side, y, z), blend)
    for (const layer of layers) distance = smoothMin(distance, layer.distance(side, y, z), groove)
    return floor === undefined ? distance : Math.max(distance, floor - y)
  }
}

function boundsOf({ base, blend, details = [], muscles = [], floor, symmetric }: PartSpec): Box {
  const shapes = [...base, ...details, ...muscles.flatMap(([, ...rest]) => rest)]
  // การหลอมผิวพองออกได้ไม่เกินหนึ่งในสี่ของระยะหลอมต่อหนึ่งทรง
  const min = [0, 1, 2].map((i) => Math.min(...shapes.map((s) => s.box.min[i])) - blend / 2) as Vec3
  const max = [0, 1, 2].map((i) => Math.max(...shapes.map((s) => s.box.max[i])) + blend / 2) as Vec3
  if (symmetric) min[0] = -max[0]
  if (floor !== undefined) min[1] = floor
  return { min, max }
}

/** ครึ่งความกว้างของแถบไล่สีที่ขอบกล้ามเนื้อ (เมตร) สีไล่ต่อพิกเซลจากระยะ `edge` และ `gap` */
export const FADE = 0.005
/** ไกลจากขอบเกินนี้ไม่ต้องรู้ระยะแม่น */
const DEEP = 0.03

/** หาว่าแต่ละจุดบนผิวเป็นของกล้ามเนื้อใด และอยู่ห่างขอบมัดแค่ไหน */
function mapMuscles({ base, muscles = [], symmetric }: PartSpec, { positions, normals }: Surface) {
  const count = positions.length / 3
  const muscle = new Uint8Array(count)
  const beside = new Uint8Array(count)
  const edge = new Float32Array(count).fill(-DEEP)
  const gap = new Float32Array(count).fill(DEEP)
  if (muscles.length === 0) return { muscle, beside, edge, gap }

  const nearest = (shapes: Shape[], p: Vector3) => {
    const x = symmetric ? Math.abs(p.x) : p.x
    let distance = Infinity
    for (const shape of shapes) distance = Math.min(distance, shape.distance(x, p.y, p.z))
    return distance
  }
  const layers = muscles.map(([, ...shapes]) => shapes)
  const point = new Vector3()
  const normal = new Vector3()
  const along = [new Vector3(), new Vector3()]
  const near = [new Vector3(), new Vector3()]
  const step = 0.002

  for (let i = 0; i < count; i++) {
    point.fromArray(positions, i * 3)
    normal.fromArray(normals, i * 3)
    const distances = layers.map((shapes) => nearest(shapes, point))
    const [first, second = first] = distances.map((_, k) => k).sort((a, b) => distances[a] - distances[b])
    muscle[i] = MUSCLES.indexOf(muscles[first][0])
    beside[i] = MUSCLES.indexOf(muscles[second][0])

    // ค่าต่างของระยะไม่ใช่ระยะบนผิว จึงหารด้วยอัตราที่ค่านั้นเปลี่ยนไปตามผิว
    along[0].set(normal.y, normal.z, normal.x).cross(normal).normalize()
    along[1].crossVectors(normal, along[0])
    near.forEach((p, k) => p.copy(point).addScaledVector(along[k], step))
    const own = near.map((p) => nearest(layers[first], p))
    const alongSurface = (other: Shape[]) => {
      const here = nearest(other, point) - distances[first]
      const slope = Math.hypot(...near.map((p, k) => (nearest(other, p) - own[k] - here) / step))
      return MathUtils.clamp(here / Math.max(slope, 0.3), -DEEP, DEEP)
    }
    edge[i] = alongSurface(base)
    if (second !== first) gap[i] = alongSurface(layers[second])
  }
  return { muscle, beside, edge, gap }
}

function buildPart(spec: PartSpec): BodyPart {
  const surface = surfaceNets(shapeField(spec), boundsOf(spec), spec.cell)
  const { positions, normals, index } = surface
  return {
    name: spec.name,
    segment: spec.segment,
    position: new BufferAttribute(positions, 3),
    normal: new BufferAttribute(normals, 3),
    index: new BufferAttribute(index, 1),
    ...mapMuscles(spec, surface),
    hinge: spec.hinge,
    halfwayTo: spec.halfwayTo,
  }
}

let body: BodyPart[] | undefined

/** ผิวทุกชิ้นของร่างกาย สร้างเมื่อเรียกครั้งแรกแล้วใช้ร่วมกันตลอด ห้ามแก้ค่าข้างใน */
export const getBody = (): BodyPart[] => (body ??= [...torso, ...arm, ...hand, ...leg].map(buildPart))
