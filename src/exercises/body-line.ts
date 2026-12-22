import { MathUtils } from 'three'
import { BALL_Y, BODY } from '../rig/skeleton'
import { symmetric } from '../rig/solve'
import type { ArmPose, Pose } from '../rig/types'

/** จมูกเท้าวางนิ่ง ตัวยาวตามแกน Z โดยมีกลางลำตัวอยู่ราวกลางฉาก */
const TOES = -0.8
/** ระยะจากข้อเท้าถึงสะโพก สั้นกว่าขาเหยียดสุดเล็กน้อยเพื่อไม่ให้เข่าล็อก */
const LEG = BODY.thigh + BODY.shin - 0.0005

/** คว่ำหน้ายันพื้น ทั้งตัวเป็นแผ่นตรงที่หมุนรอบจมูกเท้า `tilt` คือองศาจากท่ายืน 90 คือขนานพื้น */
export function bodyLine(tilt: number, arm: ArmPose): Pose {
  const angle = MathUtils.degToRad(tilt)
  const up = BODY.ballDown + LEG
  return symmetric({
    pelvis: {
      pos: [
        0,
        BALL_Y + up * Math.cos(angle) + BODY.ballForward * Math.sin(angle),
        TOES + up * Math.sin(angle) - BODY.ballForward * Math.cos(angle),
      ],
      pitch: tilt,
    },
    abdomen: 0, chest: 0, neck: 0,
    arm,
    leg: { ball: [BODY.hipHalf, BALL_Y, TOES], pitch: tilt, knee: [0, -1, 0] },
  })
}
