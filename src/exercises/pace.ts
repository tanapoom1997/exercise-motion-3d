/**
 * สัดส่วนเวลาที่ไปถึง `distance` (0–1) ของทาง เมื่อออกตัวและหยุดอย่างนุ่มนวล กลับด้านของ u²(3 − 2u)
 * ใช้วาง keyframe หลายจุดตามทางเดียวโดยไม่ให้ความเร็วสะดุด
 */
export const easedTime = (distance: number): number =>
  distance <= 0 ? 0 : distance >= 1 ? 1 : 0.5 - Math.sin(Math.asin(1 - 2 * distance) / 3)
