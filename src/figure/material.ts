import { Color, MeshStandardMaterial } from 'three'
import { FIBER_RANGE, TISSUES } from './parts'

const COMMON = /* glsl */ `
varying vec3 vFiber;
varying vec4 vPaint;
`
const NOISE = /* glsl */ `
uniform vec3 tints[${TISSUES.length}];
uniform vec3 tendonTint;

float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
/** เส้นใยขนาด \`rate\` เส้นต่อเมตร จางหายเมื่อเล็กกว่าพิกเซล */
float strands(float rate, float seed) {
  float blur = length(fwidth(vFiber.xy)) * rate;
  return mix(noise(vec3(vFiber.xy * rate, vFiber.z * 14.0 + seed)), 0.5, smoothstep(0.45, 1.3, blur));
}
`
/** สีและความสูงของผิว ใช้ต่อในขั้นคำนวณแสง */
const SURFACE = /* glsl */ `
int tissue = int(vPaint.x + 0.5);
bool isMuscle = tissue <= ${TISSUES.indexOf('other')};
float coarse = isMuscle ? strands(320.0, 0.0) : 0.5;
float fine = isMuscle ? strands(900.0, 7.0) : 0.5;
float grain = coarse * 0.6 + fine * 0.4;
float tendon = isMuscle ? smoothstep(0.3, 0.7, vPaint.y / 255.0 + (coarse - 0.5) * 0.55) : 0.0;
vec3 flesh = tints[tissue] * (isMuscle ? 0.62 + 0.76 * grain : 1.0);
diffuseColor.rgb = mix(flesh, tendonTint * (0.86 + 0.28 * grain), tendon * 0.88);
float crevice = vPaint.z / 255.0;
diffuseColor.rgb *= mix(0.16, 1.0, smoothstep(0.02, 0.62, crevice));
float relief = isMuscle ? grain * mix(0.0011, 0.0004, tendon) : 0.0;
`
/** เอียง normal ตามความสูงของเส้นใย แบบเดียวกับ bump map ของ three */
const BUMP = /* glsl */ `
{
  vec3 sx = dFdx(vViewPosition);
  vec3 sy = dFdy(vViewPosition);
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1) * faceDirection;
  vec3 slope = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2);
  normal = normalize(abs(det) * normal + slope);
}
`

/** วัสดุผิวของตัวละครหนึ่งตัว เปลี่ยนสีแต่ละส่วนผ่าน `tints` ตามลำดับใน `TISSUES` */
export function createFlesh(tendon: Color) {
  const tints = TISSUES.map(() => new Color())
  const material = new MeshStandardMaterial({ roughness: 0.5 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tints = { value: tints }
    shader.uniforms.tendonTint = { value: tendon }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 fiber;\nattribute vec4 paint;${COMMON}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFiber = fiber * ${FIBER_RANGE.toFixed(1)};\nvPaint = paint;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${COMMON}${NOISE}`)
      .replace('#include <color_fragment>', SURFACE)
      .replace('#include <normal_fragment_maps>', BUMP)
  }
  return { material, tints }
}
