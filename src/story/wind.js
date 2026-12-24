// One wind for the whole place: trees, clothes, flags, dust. Shaders share these uniforms.
import * as THREE from 'three';
export const wind = { uWind:{ value:new THREE.Vector4(.8, .6, .5, 0) } };       // x,z direction, strength, time
/** How wet the ground is, and how much harder the wind blows: set by the weather. */
export const wet = { value:0 }, gale = { value:0 };
/** 0 day, 1 night: lamps and windows burn. */
export const moon = { value:0 };
let t = 0;
export function blow(dt) {
  t += dt; const g = .42 + .22 * Math.sin(t * .31) + .2 * Math.max(0, Math.sin(t * .83 + Math.sin(t * .27) * 2)), a = .6 + Math.sin(t * .07) * .5;
  const w = g * (1 + gale.value * .9) + gale.value * .45; wind.uWind.value.set(Math.cos(a), Math.sin(a), w, t); return w;
}
/** Leaves and flags: color.a says how freely a point moves (0 fixed, 1 free). */
export const LEAF = `
  { vec3 wp = (modelMatrix * vec4(transformed, 1.)).xyz; float k = vColor.a * uWind.z, ph = dot(wp.xz, vec2(.35, .27)), tt = uWind.w;
    float slow = sin(tt * 1.3 + ph) + .5 * sin(tt * 2.7 + ph * 2.1), fast = sin(tt * 6.5 + wp.x * 2.3 + wp.y * 1.7 + wp.z * 1.9);
    transformed.xz += uWind.xy * k * (.32 + .3 * slow) + vec2(fast, -fast) * .055 * k; transformed.y += k * (.05 * fast - .06 * slow); }`;
/** Random numbers that come out the same every time. */
export function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
