// One wind for the whole place: trees, clothes, flags, dust. Shaders share these uniforms.
import * as THREE from 'three';
export const wind = { uWind:{ value:new THREE.Vector4(.8, .6, .5, 0) } };       // x,z direction, strength, time
let t = 0;
export function blow(dt) {
  t += dt; const g = .42 + .22 * Math.sin(t * .31) + .2 * Math.max(0, Math.sin(t * .83 + Math.sin(t * .27) * 2)), a = .6 + Math.sin(t * .07) * .5;
  wind.uWind.value.set(Math.cos(a), Math.sin(a), g, t); return g;
}
/** Leaves and flags: color.a says how freely a point moves (0 fixed, 1 free). */
export const LEAF = `
  { vec3 wp = (modelMatrix * vec4(transformed, 1.)).xyz; float k = vColor.a * uWind.z, ph = dot(wp.xz, vec2(.35, .27)), tt = uWind.w;
    float slow = sin(tt * 1.3 + ph) + .5 * sin(tt * 2.7 + ph * 2.1), fast = sin(tt * 6.5 + wp.x * 2.3 + wp.y * 1.7 + wp.z * 1.9);
    transformed.xz += uWind.xy * k * (.32 + .3 * slow) + vec2(fast, -fast) * .055 * k; transformed.y += k * (.05 * fast - .06 * slow); }`;
