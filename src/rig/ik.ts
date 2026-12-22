import { Vector3 } from 'three'

const EPS = 1e-9
const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)

/** เวกเตอร์หน่วยที่ตั้งฉากกับ `v` เลือกให้ใกล้ `preferred` ที่สุด ถ้าขนานกันใช้ `backup` */
const perpendicular = (v: Vector3, preferred: Vector3, backup: Vector3) => {
  const p = preferred.clone().projectOnPlane(v)
  return (p.lengthSq() > EPS ? p : backup.clone().projectOnPlane(v)).normalize()
}

/**
 * ระนาบที่แขนหรือขางอ: `axis` คือแนวจากโคนถึงปลาย และ `normal` คือแกนพับ (axis × pole)
 * คิดจากแนวโคนถึงปลาย ไม่ใช่จากกระดูกท่อนบน เพราะต้นขาในท่าสควอตเกือบขนานกับ `pole`
 */
export function bendPlane(root: Vector3, target: Vector3, pole: Vector3) {
  const axis = target.clone().sub(root)
  if (axis.length() > EPS) axis.normalize()
  else if (pole.lengthSq() > EPS) axis.copy(perpendicular(pole, Y, Z)).negate()
  else axis.copy(Y).negate()

  const normal = axis.clone().cross(pole.clone().normalize())
  if (normal.lengthSq() > EPS) normal.normalize()
  else normal.copy(perpendicular(axis, X, Z))
  return { axis, normal }
}

/**
 * หาตำแหน่งข้อกลางและปลายของแขนหรือขาสองท่อน `pole` คือทิศที่ข้อกลางชี้
 * ถ้าไปไม่ถึงเป้าหมาย ปลายจะหยุดที่จุดใกล้สุดในแนวเดิม และ `overreach` คือระยะที่ขาด
 */
export function solveTwoBone(root: Vector3, target: Vector3, pole: Vector3, l1: number, l2: number) {
  const { axis, normal } = bendPlane(root, target, pole)
  const wanted = root.distanceTo(target)
  const reach = Math.min(Math.max(wanted, Math.abs(l1 - l2)), l1 + l2)

  const along = reach > EPS ? (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach) : 0
  const aside = Math.sqrt(Math.max(0, l1 * l1 - along * along))
  const bend = normal.clone().cross(axis)

  return {
    mid: root.clone().addScaledVector(axis, along).addScaledVector(bend, aside),
    end: root.clone().addScaledVector(axis, reach),
    overreach: Math.abs(wanted - reach),
  }
}
