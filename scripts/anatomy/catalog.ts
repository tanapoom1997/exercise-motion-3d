import type { Tissue } from '../../src/figure/parts.ts'
import type { Anchor } from './rig.ts'

type Vec3 = [number, number, number]
export type Entry = {
  id: string
  tissue: Tissue
  /** กระดูกที่มัดนี้ยึด ผิวใกล้กระดูกไหนก็ขยับตามท่อนนั้น */
  anchors: Anchor[]
  /** ทิศเส้นใย ไม่ระบุคือแนวยาวที่สุดของมัด */
  grain?: Vec3
  /** ความหนาที่เพิ่มกลางมัด (มม.) ต้นแบบเป็นคนรูปร่างทั่วไป */
  bulge?: number
  /** สัดส่วนความยาวที่เป็นเอ็นตรงต้นมัด (ด้านบนหรือด้านใน) และปลายมัด */
  tendon?: [number, number]
}

const FOREARM: Anchor[] = ['upperArm', 'forearm', 'hand', 'fingers']
const SHIN: Anchor[] = ['thigh', 'shin', 'foot', 'toes']
const THIGH: Anchor[] = ['pelvis', 'thigh', 'patella', 'shin']
const SHOULDER: Anchor[] = ['trunk', 'scapula', 'upperArm']
const ARM: Anchor[] = ['scapula', 'upperArm', 'forearm']
const GIRDLE: Anchor[] = ['trunk', 'scapula']

const group = (tissue: Tissue, anchors: Anchor[], entries: Record<string, Omit<Entry, 'id' | 'tissue' | 'anchors'>>): Entry[] =>
  Object.entries(entries).map(([id, rest]) => ({ id: `FJ${id}`, tissue, anchors, ...rest }))

/** มัดที่เห็นจากภายนอก ฝั่งซ้ายเท่านั้น รหัสเป็นชื่อไฟล์ของ BodyParts3D */
export const MUSCLE_PARTS: Entry[] = [
  ...group('chest', SHOULDER, {
    // ส่วนท้อง ส่วนไหปลาร้า และส่วนอก
    '1446M': { grain: [0.75, 0.6, -0.3], bulge: 3 },
    '1447M': { grain: [0.9, -0.4, -0.3], bulge: 6, tendon: [0.04, 0.12] },
    '1464M': { grain: [0.95, 0.28, -0.3], bulge: 8, tendon: [0.04, 0.1] },
  }),
  ...group('shoulders', SHOULDER, {
    // กลาง หน้า หลัง
    '1467M': { bulge: 6, tendon: [0.05, 0.12] },
    '1468M': { bulge: 6, tendon: [0.05, 0.12] },
    '1513M': { bulge: 6, tendon: [0.08, 0.12] },
  }),
  ...group('biceps', ARM, {
    '1478M': { bulge: 6, tendon: [0.3, 0.16] },
    '1512M': { bulge: 6, tendon: [0.18, 0.16] },
    '1486M': { bulge: 3, tendon: [0, 0.12] },
  }),
  ...group('triceps', ARM, {
    '1477M': { bulge: 6, tendon: [0.05, 0.3] },
    '1479M': { bulge: 6, tendon: [0.1, 0.28] },
    '1480M': { bulge: 3, tendon: [0, 0.2] },
    '1485M': {},
  }),
  ...group('forearms', FOREARM, {
    '1487M': { bulge: 4, tendon: [0, 0.45] },
    '1489M': { bulge: 3, tendon: [0.03, 0.5] },
    '1490M': { bulge: 3, tendon: [0.03, 0.55] },
    '1472M': { bulge: 2, tendon: [0.05, 0.3] },
    '1517M': { bulge: 2, tendon: [0.05, 0.3] },
    '1491M': { tendon: [0.05, 0.5] },
    '1492M': { bulge: 2, tendon: [0.04, 0.55] },
    '1484M': { tendon: [0, 0.35] },
    '1493M': { tendon: [0, 0.5] },
    '1494M': { tendon: [0, 0.45] },
    '1495M': { tendon: [0, 0.5] },
    '1496M': { bulge: 3, tendon: [0.04, 0.5] },
    '1475M': { bulge: 2, tendon: [0.04, 0.5] },
    '1499M': { bulge: 2, tendon: [0.04, 0.5] },
    '1473M': { bulge: 3, tendon: [0.04, 0.3] },
    '1518M': { bulge: 2, tendon: [0.04, 0.3] },
    '1474M': { bulge: 2 },
    '1497M': { tendon: [0, 0.55] },
    '1498M': { tendon: [0, 0.5] },
  }),
  ...group('traps', GIRDLE, {
    // ล่าง บน กลาง
    '1520M': { grain: [0.55, 0.83, 0], bulge: 2, tendon: [0.04, 0.1] },
    '1521M': { grain: [0.65, -0.75, 0], bulge: 4, tendon: [0.02, 0.06] },
    '1554M': { grain: [1, 0.05, 0], bulge: 3, tendon: [0.14, 0.1] },
  }),
  ...group('lowerBack', ['trunk'], {
    '1527M': { bulge: 4, tendon: [0.05, 0.22] },
    '1528M': { bulge: 2 },
    '1535M': { bulge: 5, tendon: [0.05, 0.22] },
    '1544M': { bulge: 1 },
  }),
  ...group('obliques', ['trunk'], { '1452M': { grain: [-0.6, -0.8, 0], bulge: 1 } }),
  ...group('glutes', THIGH, {
    '1418M': { grain: [0.75, -0.62, 0.2], bulge: 5, tendon: [0.05, 0.06] },
    '1419M': { bulge: 4, tendon: [0.05, 0.15] },
  }),
  ...group('quads', THIGH, {
    '1433M': { bulge: 7, tendon: [0.08, 0.16] },
    '1441M': { tendon: [0, 0.12] },
    '1442M': { bulge: 6, tendon: [0.05, 0.12] },
    '1443M': { bulge: 6, tendon: [0.03, 0.08] },
  }),
  ...group('hamstrings', THIGH, {
    '1395M': { bulge: 5, tendon: [0.1, 0.16] },
    '1444M': { bulge: 3, tendon: [0, 0.12] },
    '1436M': { bulge: 5, tendon: [0.06, 0.34] },
    '1435M': { bulge: 5, tendon: [0.22, 0.12] },
  }),
  ...group('calves', SHIN, {
    '1394M': { bulge: 6, tendon: [0.05, 0.14] },
    '1397M': { bulge: 7, tendon: [0.05, 0.14] },
    '1437M': { bulge: 3, tendon: [0.03, 0.22] },
  }),
  ...group('tendon', SHIN, { '1405M': {} }),
  ...group('tendon', ['pelvis', 'thigh', 'shin'], { '1423M': {} }),
  ...group('other', SHOULDER, { '1500M': { bulge: 3 }, '1508M': { bulge: 1 }, '1507M': { bulge: 4 }, '1488M': {} }),
  ...group('other', GIRDLE, {
    '1506M': {}, '1532M': {}, '1536M': { bulge: 1 }, '1537M': {},
    '1459M': { grain: [0.2, -0.45, 0.85], bulge: 3 },
  }),
  ...group('other', THIGH, {
    '1438M': { bulge: 3, tendon: [0.05, 0.12] },
    '1434M': { bulge: 2, tendon: [0.03, 0.14] },
    '1421M': { bulge: 2, tendon: [0.05, 0.3] },
    // สะโพกด้านหน้า ปิดช่องระหว่างหน้าท้องกับต้นขา
    '1422M': {}, '1431M': { bulge: 2 }, '1425M': {},
    // ชั้นลึกหลังข้อสะโพก กันไม่ให้มองทะลุไปเห็นด้านในของก้น
    '1420M': {}, '1426M': {}, '1428M': {}, '1416M': {}, '1417M': {}, '1432M': {},
    '1401M': {}, '1402M': { bulge: 3 }, '1403M': { bulge: 3 },
  }),
  ...group('other', SHIN, {
    '1439M': { bulge: 5, tendon: [0, 0.42] },
    '1406M': { bulge: 2, tendon: [0, 0.6] },
    '1408M': { tendon: [0, 0.55] },
    '1409M': { tendon: [0, 0.4] },
    '1410M': { bulge: 3, tendon: [0, 0.55] },
    '1411M': { tendon: [0, 0.5] },
    '1414M': { tendon: [0, 0.5] },
    '1415M': { tendon: [0, 0.4] },
  }),
  ...group('other', ['foot', 'toes'], {
    '1390M': { bulge: 1, tendon: [0.05, 0.25] }, '1393M': {}, '1396M': {}, '1400M': { bulge: 1, tendon: [0.05, 0.3] },
    '1407M': { tendon: [0, 0.5] }, '1413M': { bulge: 1, tendon: [0.1, 0.4] },
  }),
  ...group('other', ['hand', 'fingers'], {
    '1466M': { bulge: 1 }, '1470M': {}, '1481M': {}, '1482M': {}, '1483M': { bulge: 1.5 }, '1501M': {},
    '1509M': { bulge: 1.5 }, '1510M': {}, '1514M': { bulge: 1 }, '1515M': { bulge: 1 },
  }),
  ...group('tendon', ['forearm', 'hand'], { '1471M': {} }),
  ...group('other', ['trunk'], {
    '1533M': {}, '1538M': {}, '1545M': { bulge: 1 },
    '1562': {}, '1565': {}, '1570': {}, '1571': {}, '1572': {}, '1573': { bulge: 2, tendon: [0.05, 0.12] }, '1574': {}, '1577': {},
  }),
]

/** กระดูกแยกตามท่อน `middle` คือชิ้นกลางตัวที่ใช้ครึ่งซ้ายแล้วสะท้อน */
export const BONE_PARTS: Record<Anchor, string[]> = {
  pelvis: ['3288', '3393'],
  trunk: [
    // กระดูกสันหลังจากเอวถึงคอ
    '3168', '3165', '3162', '3159', '3157', '3156', '3155', '3154', '3175', '3174', '3173', '3171', '3169', '3166', '3163',
    '3160', '3158', '3172', '3170', '3167', '3164', '3161', '3177', '3176',
    // ซี่โครง กระดูกอ่อน และกระดูกอก
    '3228', '3229', '3230', '3231', '3232', '3233', '3234', '3235', '3236', '3225', '3226', '3227',
    '3239', '3242', '3245', '3248', '3251', '3254', '3255', '3178', '3290', '3153', '3237',
  ],
  scapula: ['3279'],
  upperArm: ['3262'],
  forearm: ['3277', '3286'],
  hand: ['3257', '3261', '3268', '3276', '3278', '3283', '3284', '3285', '3243', '3246', '3249', '3252'],
  // โคนนิ้วโป้งอยู่ในกลุ่มนิ้วเพราะขยับได้
  fingers: ['3240', '3318', '3188', '3313', '3296', '3183', '3316', '3299', '3186', '3317', '3291', '3187', '3314', '3297', '3184'],
  thigh: ['3259'],
  patella: ['3275'],
  shin: ['3282', '3260'],
  foot: ['3280', '3256', '3258', '3264', '3267', '3271', '3307', '3241', '3244', '3247', '3250', '3253'],
  toes: ['3329', '3328', '3311', '3312', '3315', '3293', '3294', '3295', '3298', '3182', '3179', '3180', '3181', '3185'],
}
export const MIDDLE = new Set([
  ...BONE_PARTS.trunk.slice(0, 24), '3178', '3290', '3153', '3393',
])
/** นิ้วละสามท่อนจากโคนถึงปลาย นิ้วโป้งเริ่มที่กระดูกฝ่ามือ */
export const FINGER_BONES: Record<'thumb' | 'index' | 'middle' | 'ring' | 'little', [string, string, string]> = {
  thumb: ['3240', '3318', '3188'],
  index: ['3313', '3296', '3183'],
  middle: ['3316', '3299', '3186'],
  ring: ['3317', '3291', '3187'],
  little: ['3314', '3297', '3184'],
}
export const SKIN = 'FJ2810'
export const EYE = { white: 'FJ1317', iris: 'FJ1297' }
