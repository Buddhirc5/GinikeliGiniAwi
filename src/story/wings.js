// Birds that cross the sky and butterflies round the flowers. All of them are one mesh; the graphics chip flies them.
import * as THREE from 'three';
import { WINGS } from './goodsmap.js';
import { seeded, wind } from './wind.js';

const EAGLE = 0, CROW = 1, EGRET = 2, PARROT = 3, KING = 4, MYNA = 5, DOVE = 6, KITE = 7, BEE = 8;
/** kind: size in metres, metres a second, beats a second, how much it glides 0..1 */
const HOW = { [EAGLE]:[1.7, 9, 1.6, .9], [CROW]:[.62, 7, 3.4, .25], [EGRET]:[1, 7, 2.3, .15], [PARROT]:[.46, 11, 6, .05], [KING]:[.36, 9, 8, .1], [MYNA]:[.36, 8, 7, .2], [DOVE]:[.42, 9, 6, .15], [KITE]:[1.35, 8, 1.7, .85], [BEE]:[.32, 9, 7, .35] };
/** kind, x, z, how many, circle, height over the ground */
const HOME = [[CROW, -20, 0, 6, 26, 13], [MYNA, 40, 30, 3, 20, 11], [CROW, 0, 48, 4, 30, 15], [DOVE, 75, 24, 5, 17, 10], [PARROT, -10, 110, 6, 38, 17], [EGRET, -85, 122, 6, 40, 8], [KING, -60, 120, 2, 24, 3], [EAGLE, 112, 118, 2, 34, 46], [PARROT, 20, -110, 5, 26, 21], [BEE, 60, 104, 3, 14, 5], [KITE, -385, 60, 3, 32, 20], [EGRET, -396, 160, 5, 34, 6], [EAGLE, 226, 116, 2, 30, 30], [KING, 226, 100, 2, 12, 15], [EGRET, -330, -130, 4, 38, 14], [PARROT, 312, 70, 4, 30, 16], [EAGLE, 300, 150, 1, 44, 38],
  [CROW, 6009, -1515, 9, 34, 21], [CROW, 5669, -1097, 6, 34, 24], [KITE, 4960, -300, 4, 50, 26], [EGRET, 6060, 640, 6, 44, 8], [DOVE, 7002, 1409, 6, 30, 16], [CROW, 6055, 480, 5, 36, 26], [EAGLE, 6465, -390, 2, 60, 60], [PARROT, 6821, 1049, 6, 30, 16], [CROW, 7061, 851, 5, 30, 22]];

export function createWings({ T, group, height, flowers = [] }) {
  const r = seeded(515), at = [], how = [], cell = [], more = [];
  const put = (k, x, y, z, R, phase, size, speed, beat, glide, type) => { at.push(x, y, z, R); how.push(phase, size, speed, beat); cell.push(...WINGS[k].slice(0, 4)); more.push(type, glide, WINGS[k][4]); };
  for (const [k, x, z, n, R, up] of HOME) { const [s, v, b, g] = HOW[k], flock = r() * 6.28; for (let i = 0; i < n; i++) { let y = height(x, z); for (const a of [0, 1.6, 3.1, 4.7]) y = Math.max(y, height(x + Math.cos(a) * R, z + Math.sin(a) * R)); put(k, x + (r() - .5) * 5, y + up * (.86 + r() * .3), z + (r() - .5) * 5, R * (.75 + r() * .5), k === EGRET || k === PARROT ? flock + i * .09 : r() * 6.28, s * (.9 + r() * .2), v, b * (.9 + r() * .2), g, k === KING || k === BEE ? 1 : 0); } }
  for (const [x, y, z] of flowers) { const k = 9 + (r() * 9 | 0); put(k, x, y, z, .8 + r() * 1.4, r() * 60, .085 + r() * .05, 1, 7 + r() * 4, .3, 2); }
  const g = new THREE.InstancedBufferGeometry(), p = [], ix = [], N = 6; for (const f of [1, -1]) { const o = p.length / 3; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) p.push(i / N, j / N, f); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = o + j * (N + 1) + i, b = a + N + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); for (const [n, a, k] of [['aAt', at, 4], ['aHow', how, 4], ['aCell', cell, 4], ['aMore', more, 3]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), k)); g.instanceCount = at.length / 4;
  const u = { uOut:{ value:1 }, uEye:{ value:new THREE.Vector3() }, tW:{ value:T.wings } }, m = new THREE.MeshLambertMaterial({ side:THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.uniforms.uWind = wind.uWind;
    s.vertexShader = `attribute vec4 aAt, aHow, aCell; attribute vec3 aMore; uniform vec4 uWind; uniform float uOut; uniform vec3 uEye; varying vec2 vQ;
      vec3 way(float a, float t) { if (aMore.x > 1.5) return aAt.xyz + vec3(sin(a * .71) * aAt.w + sin(a * 1.9) * .3, .25 + .35 * sin(a * .93) + .14 * sin(a * 2.7), cos(a * .53) * aAt.w + cos(a * 1.7) * .3); float w = 1. + .28 * sin(a * 2. + aHow.x * 5.) + .12 * sin(a * 3. + aHow.x); return aAt.xyz + vec3(cos(a) * aAt.w * w, sin(a * 1.7 + aHow.x * 3.) * aAt.w * .07, sin(a) * aAt.w * w); }\n` + s.vertexShader.replace('#include <begin_vertex>', `
      float t = uWind.w, sp = aMore.x > 1.5 ? 1. : aHow.z / aAt.w, a = aHow.x + t * sp; vec3 c = way(a, t), n = way(a + .06, t), dir = normalize(n - c), sd = normalize(cross(vec3(0., 1., 0.), dir)), up = cross(dir, sd); float S = aHow.y, d = length(c - uEye); S *= step(d, aMore.x > 1.5 ? 32. : 420.) * uOut;
      float beat = sin(t * aHow.w * 6.283 + aHow.x * 9.), go = mix(1., smoothstep(.1, .5, sin(t * .6 + aHow.x * 7.)), aMore.y), fl = beat * go * .9 + .18; vec2 q = position.xy - .5; vec3 L; vQ = vec2(mix(aCell.x, aCell.z, position.x), mix(aCell.y, aCell.w, position.y));
      if (aMore.x < .5) { float h = max(0., q.y + .08), w = smoothstep(0., .16, h); L = vec3(q.x * aMore.z, 0., 0.); float an = 1.571 - (fl * 1.05) - .25 * (1. - go); L.y = min(q.y, -.08) + h * cos(an) * 1.15 ; L.z = position.z * (.012 + h * abs(sin(an)) * 1.15 * w); }
      else if (aMore.x < 1.5) { float h = abs(q.y); L = vec3(q.x * aMore.z, h * sin(fl * 1.1), q.y * cos(fl * 1.1)); }
      else { float h = abs(q.x) * aMore.z; float an = .75 + beat * .75; L = vec3(q.y, h * sin(an), q.x * aMore.z * cos(an)); }
      if (aMore.x > .5 && position.z < 0.) S = 0.;
      vec3 transformed = c + (dir * L.x + up * L.y + sd * L.z) * S;`);
    s.fragmentShader = 'uniform sampler2D tW; varying vec2 vQ;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 tx = texture2D(tW, vQ); if (tx.a < .45) discard; diffuseColor.rgb *= tx.rgb * 1.15;').replace('#include <lights_fragment_begin>', 'normal *= faceDirection;\n#include <lights_fragment_begin>'); }; m.customProgramCacheKey = () => 'wings';
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; group.add(mesh);
  return { mesh, /** out: 1 fair weather, 0 rain or night. */ update(eye, out) { u.uEye.value.copy(eye); u.uOut.value += (out - u.uOut.value) * .02; mesh.visible = u.uOut.value > .02; } };
}
