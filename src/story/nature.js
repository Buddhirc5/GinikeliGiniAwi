// Nature: trees, long grass, rocks and mountains, made from real scans. Trees near you are full models, far ones are pictures of the same tree.
import { wideShade, POST } from '../post.js';
import * as THREE from 'three';
import { wind, seeded } from './wind.js';
import { FLORA, PLANTS, BEDS, grown, farFlora, bush, COCONUT, KITHUL, BAMBOO } from './flora.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const NEAR = ['w_banyan', 'w_fig', 'w_mara', 'w_pineA'], ROCKS = ['w_rockA', 'w_rockB', 'w_rockC', 'w_cliff', 'w_log'], R0 = 33, R1 = 40;
/** For each kind of tree: how wide its picture is for a height of 1, and how far the foot is from the middle, from two sides. */
const WIDE = [[.958, -.003, -.02], [1.235, -.011, .226], [1.254, .031, 0], [.598, 0, 0], [.548, 0, 0]];
/** The eye, the sun and how much light comes through leaves: shared by all plants. */
const eye = { value:V() }, through = { value:.5 }, sunDir = { value:V(0, 1, 0) }, sunCol = { value:new THREE.Color(1, 1, 1) };
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const value = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); };

const HEAD = 'uniform vec4 uWind; uniform vec3 uEye; varying float vNear; varying vec3 vAway;\n#define EYE (uEye - modelMatrix[3].xyz)\n', FHEAD = 'uniform vec3 uSunD; uniform vec3 uSunC; uniform float uThru; varying float vNear; varying vec3 vAway;\nfloat grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }\n';
const uni = s => Object.assign(s.uniforms, { uWind:wind.uWind, uEye:eye, uSunD:sunDir, uSunC:sunCol, uThru:through });
/** Sun behind a leaf makes it glow. */
const GLOW = 'float gB = pow(clamp(dot(normalize(vAway), uSunD), 0., 1.), 3.); outgoingLight += diffuseColor.rgb * uSunC * uThru * (.02 + gB * .5);\n#include <opaque_fragment>';

/** Copies of one model round you, filled again as you move. */
class Copies {
  constructor(parts, max, parent, shade = true) { this.max = max; this.m = parts.map(([g, m]) => { const im = new THREE.InstancedMesh(g, m, max); im.count = 0; im.frustumCulled = false; im.castShadow = shade; im.receiveShadow = true; im.matrixAutoUpdate = false; parent.add(im); return im; }); this.n = 0; }
  start() { this.n = 0; }
  put(x, y, z, yaw, sx, sy = sx, tilt = 0) { if (this.n >= this.max) return; const c = Math.cos(yaw), s = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), o = this.n++ * 16; for (const im of this.m) { const e = im.instanceMatrix.array; e[o] = c * sx; e[o + 1] = 0; e[o + 2] = -s * sx; e[o + 4] = s * st * sy; e[o + 5] = ct * sy; e[o + 6] = c * st * sy; e[o + 8] = s * ct * sx; e[o + 9] = -st * sx; e[o + 10] = c * ct * sx; e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1; } }
  end() { for (const im of this.m) { im.count = this.n; im.visible = this.n > 0; im.instanceMatrix.needsUpdate = true; } }
}

/** Materials for the real trees. solo: no change to a picture far away. */
export function treeSkins(T) {
  const fade = m => { const old = m.onBeforeCompile; m.onBeforeCompile = s => { old?.(s); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n if (grain(gl_FragCoord.xy) < vNear) discard;'); }; return m; };
  const leaf = (solo, map = T.crowns, tone = 0xeef4de, a = R0, b = R1) => { const m = new THREE.MeshLambertMaterial({ map, color:tone, vertexColors:true, alphaTest:.36, side:THREE.DoubleSide }); m.onBeforeCompile = s => {
    uni(s); s.vertexShader = HEAD + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n float free = color.a; vColor.a = 1.;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat3 im = mat3(instanceMatrix); float sc = length(im[1]); vec3 wp = (instanceMatrix * vec4(position, 1.)).xyz; float k = free * uWind.z, ph = dot(instanceMatrix[3].xz, vec2(.35, .27)), t = uWind.w; float slow = sin(t * 1.3 + ph) + .5 * sin(t * 2.7 + ph * 2.1), fast = sin(t * 6.5 + wp.x * 2.3 + wp.y * 1.7 + wp.z * 1.9);
        vec3 d = vec3(uWind.x * k * (.3 + .28 * slow) + fast * .05 * k, k * (.05 * fast - .06 * slow), uWind.y * k * (.3 + .28 * slow) - fast * .05 * k); transformed += (d * im) / (sc * sc); vAway = wp - EYE; vNear = ${solo ? '0.' : `smoothstep(${a.toFixed(1)}, ${b.toFixed(1)}, distance(instanceMatrix[3].xz, EYE.xz))`}; }`);
    s.fragmentShader = FHEAD + s.fragmentShader.replace('#include <lights_fragment_begin>', 'normal *= faceDirection;\n#include <lights_fragment_begin>').replace('#include <opaque_fragment>', GLOW); }; m.customProgramCacheKey = () => 'crown' + solo + a; return solo ? m : fade(m); };
  const wood = (map, solo, tone = 0xf2dcc0) => { const m = new THREE.MeshLambertMaterial({ map, color:tone }); if (solo) return m; m.onBeforeCompile = s => { uni(s); s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vAway = vec3(0.); vNear = smoothstep(${R0}., ${R1}., distance(instanceMatrix[3].xz, EYE.xz));`); s.fragmentShader = FHEAD + s.fragmentShader; }; m.customProgramCacheKey = () => 'wood'; return fade(m); };
  /** Pictures of whole trees: two crossed ones, and the crown from above for when you fly. */
  const far = (near, map = T.groves, tone = 0x9da38e) => { const m = new THREE.MeshLambertMaterial({ map, color:tone, alphaTest:.4, side:THREE.DoubleSide }); m.onBeforeCompile = s => {
    uni(s); s.vertexShader = 'attribute float aUp;\n' + HEAD + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 at = instanceMatrix[3].xyz, to = EYE - at; float d = length(to.xz), up = to.y / max(1., length(to)); if (aUp > .5) transformed.xz *= smoothstep(.12, .42, up); vAway = (instanceMatrix * vec4(position, 1.)).xyz - EYE; vNear = ${near ? `1. - smoothstep(${near[0]}., ${near[1]}., d)` : '0.'}; if (aUp < .5) { vec3 r = mat3(instanceMatrix) * vec3(aUp < -.5 ? 1. : 0., 0., aUp < -.5 ? 0. : 1.); vNear = max(vNear, 1. - smoothstep(.08, .3, abs(dot(normalize(r.xz), to.xz / max(d, .1))))); } }`);
    s.fragmentShader = FHEAD + s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n if (vNear > 0. && 1. - grain(gl_FragCoord.xy) <= vNear) discard;').replace('#include <lights_fragment_begin>', 'normal *= faceDirection;\n#include <lights_fragment_begin>').replace('#include <opaque_fragment>', GLOW); }; m.customProgramCacheKey = () => 'grove' + near; return m; };
  return { leaf, wood, far };
}
/** Close shapes with their skins for the trees made from photographs. */
export const floraParts = (kind, S, T, solo) => { const [w, l] = grown(kind), palm = kind === COCONUT || kind === KITHUL; return [[w, S.wood(palm ? T.palmbark : kind === BAMBOO ? null : T.bark3, solo, palm ? 0xe6ddcc : kind === BAMBOO ? 0x93a04c : 0xd8cfc0)], [l, S.leaf(solo, T.boughs, 0xe4ead6)]]; };
export const floraFar = (kind, S, T, near) => [farFlora(kind), S.far(near, T.flora, 0xb9bfa8)];
/** Card shape for a kind of tree seen from far, 1 m high. */
export function farShape(kind) {
  const [w, o0, o1] = WIDE[kind], p = [], n = [], u = [], a = [], ix = [], uv = i => { const c = i % 4, r = i >> 2, e = .004; return [c / 4 + e, 1 - (r + 1) / 3 + e, (c + 1) / 4 - e, 1 - r / 3 - e]; };
  const quad = (P, N, r, up) => { const b = p.length / 3; P.forEach((q, i) => { p.push(...q); n.push(...N[i]); a.push(up); }); u.push(r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const v of [0, 1]) { const o = v ? o1 : o0, l = (-.5 - o) * w, r = (.5 - o) * w, P = (x, y) => v ? [0, y, -x] : [x, y, 0], N = (x, y) => { const q = v ? [0, y, -x] : [x, y, 0], k = Math.hypot(...q); return q.map(t => t / k); }; quad([P(l, -.012), P(r, -.012), P(r, .99), P(l, .99)], [N(-.4, 1), N(.4, 1), N(.35, 1), N(-.35, 1)], uv(kind * 2 + v), -v); }
  const h = w / 2, y = kind > 2 ? .3 : .62; if (kind < 3) quad([[-h, y, h], [h, y, h], [h, y, -h], [-h, y, -h]], [0, 1, 2, 3].map(() => [0, 1, 0]), uv(kind === 2 ? 11 : 10), 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aUp', new THREE.Float32BufferAttribute(a, 1)); g.setIndex(ix); return g;
}
/** The near model of a tree, its places brought into the points. */
export const treeParts = (root, S, solo) => { const o = {}; root.traverse(m => { if (m.isMesh) o[/leaf/.test(m.material.name) ? 'leaf' : 'wood'] = m; }); return [[plain(o.wood), S.wood(o.wood.material.map, solo)], [plain(o.leaf), S.leaf(solo)]]; };
function plain(m) { // meshopt files keep small numbers and a matrix: make real metres of them
  const g = m.geometry.clone(), P = g.attributes.position, N = g.attributes.normal, p = new Float32Array(P.count * 3), n = N && new Float32Array(P.count * 3), v = V(), k = new THREE.Matrix3().getNormalMatrix(m.matrixWorld); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray(p, i * 3); if (n) v.fromBufferAttribute(N, i).applyMatrix3(k).normalize().toArray(n, i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); if (n) g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); else g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

/* ---------- mountains: a real shape of land all round, with the sea open in the west ---------- */
const ridge = (x, z) => { let a = 1, f = 1, s = 0, w = 1; for (let i = 0; i < 5; i++) { let r = 1 - Math.abs(value(x * f + i * 17.3, z * f - i * 9.1) * 2 - 1); r *= r * w; w = clamp(r * 1.8, 0, 1); s += r * a; a *= .5; f *= 2.07; } return s / 1.6; };
export function peak(x, z) {
  const dx = x, dz = z - 60, d = Math.hypot(dx, dz), up = smooth(650, 1150, d) * .42 + smooth(1150, 1900, d) * .75, coast = smooth(-430, 260, x), wide = value(x * .0016 + 9, z * .0016) * .7 + .5; let h = up * wide * (60 + 360 * ridge(x * .00135 + 3, z * .00135) + 95 * ridge(x * .0052, z * .0052) + 22 * ridge(x * .019, z * .019)) * coast;
  const e = Math.hypot(x - 1500, z + 420); h = Math.max(h, 640 * Math.pow(Math.max(0, 1 - e / 760), 1.35) * (.86 + .2 * ridge(x * .004, z * .004)));   // the holy mountain: a clean point above all others
  const q = Math.hypot((x - 640) / 1.5, z + 830), t = Math.atan2(z + 830, x - 640); h = Math.max(h, 190 * smooth(104 + 8 * Math.sin(t * 5), 76 + 8 * Math.sin(t * 5 + .4), q) + 6 * value(x * .05, z * .05));                      // a lone rock with steep walls
  return h - 26 * (1 - smooth(640, 760, d));
}
function mountains(T, fog) {
  const A = 300, B = 44, p = [], ix = []; for (let j = 0; j <= B; j++) { const r = 620 + 1750 * Math.pow(j / B, 1.35); for (let i = 0; i <= A; i++) { const a = i / A * 6.28319 + (j % 2) * .0136, x = Math.cos(a) * r, z = 60 + Math.sin(a) * r; p.push(x, x < -430 ? -30 : peak(x, z), z); if (i < A && j < B) { const o = j * (A + 1) + i, q = o + A + 1; if (p[o * 3] > -460) ix.push(o, o + 1, q, o + 1, q + 1, q); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  const u = { tR:{ value:T.rockface }, tG:{ value:T.grass }, uFar:{ value:fog.color }, uEye:eye, uSunD:sunDir, uSunC:sunCol, uSky:{ value:new THREE.Color(.5, .6, .72) }, uHaze:{ value:900 }, uLow:{ value:0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms:u, side:THREE.DoubleSide, vertexShader:'varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader:`uniform sampler2D tR; uniform sampler2D tG; uniform vec3 uFar; uniform vec3 uEye; uniform vec3 uSunD; uniform vec3 uSunC; uniform vec3 uSky; uniform float uHaze; uniform float uLow; varying vec3 vP; varying vec3 vN;
      void main() { vec3 n = normalize(vN); vec2 q = abs(n.x) > abs(n.z) ? vP.zy : vP.xy; vec3 r1 = texture2D(tR, q * .0105).rgb, r2 = texture2D(tR, q.yx * .0031 + .3).rgb; float g1 = texture2D(tG, vP.xz * .021).g, g2 = texture2D(tG, vP.xz * .0053).g, big = texture2D(tG, vP.xz * .0011).g;
        float steep = 1. - n.y + (r2.g - .25) * .55 + (g2 - .24) * .5; float rock = smoothstep(.27, .43, steep + smoothstep(260., 520., vP.y) * .2);
        n = normalize(n + (vec3(r1.r, r1.g, r1.b) - .3) * .9 * rock + vec3(g1 - .24, 0., g2 - .24) * 1.6 * (1. - rock));
        vec3 wood = mix(vec3(.022, .05, .016), vec3(.10, .135, .04), smoothstep(.12, .42, g1 * .6 + g2 * .55 + big * .3 - .08)); vec3 col = mix(wood, (r1 * .62 + r2 * .5) * vec3(.62, .6, .58), rock);
        float l = clamp(dot(n, uSunD), 0., 1.); vec3 lit = col * (uSky * (.8 + .5 * n.y) + uSunC * l * .6);
        gl_FragColor = vec4(lit, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float d = distance(vP, uEye), k = 1. - exp(-d / uHaze), low = exp(-max(0., vP.y + 8.) / 46.) * (.4 + uLow) * smoothstep(250., 900., d); k = clamp(k + low * (1. - k), 0., .97); float s = pow(clamp(dot(normalize(vP - uEye), uSunD), 0., 1.), 5.);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFar * (1. + s * .22), k); }` }));
  m.frustumCulled = false; m.renderOrder = 1; m.matrixAutoUpdate = false; m.userData.u = u; return m;
}

/* ---------- long grass that is always round you ---------- */
const LONG = 0, BLOOM = 1, SHORT = 2, GOLD = 3, SUN = 4, WEED = 5, CELL = [[0, .5, .5, 1], [.5, .5, 1, 1], [0, 0, .25, .5], [.25, 0, .5, .5], [.5, 0, .75, .5], [.75, 0, 1, .5]];
/** N x N places, S metres apart; inner: nothing closer than this. */
export { SHORT, LONG, BLOOM, GOLD, SUN, WEED, value };
export function meadow(T, kind, N, S, inner = 0) {
  const n = N * N, reach = N * S / 2 - .6, g = new THREE.InstancedBufferGeometry(), p = [], u = [], nn = [], ix = [];
  for (let i = 0; i < 2; i++) { const a = i * 1.5708, c = Math.cos(a), s = Math.sin(a), b = p.length / 3; for (const [x, y] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { p.push(x * c - s * y * .12, y, x * s + c * y * .12); u.push(x + .5, y); nn.push(x * c * .5, 1, x * s * .5); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const at = new Float32Array(n * 4), look = new Float32Array(n * 4), uvr = new Float32Array(n * 4), A = new THREE.InstancedBufferAttribute(at, 4), L = new THREE.InstancedBufferAttribute(look, 4), R = new THREE.InstancedBufferAttribute(uvr, 4), ids = new Int32Array(n).fill(0x7fffffff); for (const q of [A, L, R]) q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', A); g.setAttribute('aLook', L); g.setAttribute('aCell', R); g.instanceCount = n;
  const m = new THREE.MeshLambertMaterial({ map:T.meadow, alphaTest:.3, side:THREE.DoubleSide }); m.onBeforeCompile = s => {
    uni(s); s.uniforms.uReach = { value:reach }; s.uniforms.uInner = { value:inner }; s.vertexShader = 'attribute vec4 aAt; attribute vec4 aLook; attribute vec4 aCell; uniform float uReach; uniform float uInner; varying float vH; varying vec3 vTint;\n' + HEAD + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = mix(aCell.xy, aCell.zw, uv);').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal.x * cos(aLook.x) + normal.z * sin(aLook.x), normal.y, normal.z * cos(aLook.x) - normal.x * sin(aLook.x));').replace('#include <begin_vertex>', `
      float d0 = distance(aAt.xz, EYE.xz), sz = aAt.w * (1. - smoothstep(uReach * .72, uReach, d0)) * (uInner > 0. ? smoothstep(uInner * .7, uInner, d0) : 1.); vec3 q = position * vec3(sz * aLook.y, sz, sz * aLook.y); float cy = cos(aLook.x), sy = sin(aLook.x); vec3 transformed = aAt.xyz + vec3(q.x * cy + q.z * sy, q.y, q.z * cy - q.x * sy);
      { float k = position.y * position.y * sz * (.25 + uWind.z), ph = dot(aAt.xz, vec2(.42, .31)), t = uWind.w, w = sin(t * 1.7 - ph * 1.6) + .5 * sin(t * 3.9 + ph * 2.3); transformed.xz += uWind.xy * k * (.24 + .2 * w); vec2 off = aAt.xz - EYE.xz; float near = 1. - smoothstep(.3, 1.3, d0); transformed.xz += off / max(.05, d0) * near * position.y * .55 * sz; transformed.y -= near * position.y * .4 * sz; }
      vH = position.y; vTint = vec3(aLook.z * mix(.72, .92, aLook.w), aLook.z, aLook.z * .9); vAway = transformed - EYE; vNear = 0.;`);
    s.fragmentShader = 'varying float vH; varying vec3 vTint;\n' + FHEAD + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vTint * mix(.52, 1.08, smoothstep(0., .55, vH));').replace('#include <lights_fragment_begin>', 'normal *= faceDirection;\n#include <lights_fragment_begin>').replace('#include <opaque_fragment>', GLOW); }; m.customProgramCacheKey = () => 'meadow';
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; let li = 1e9, lj = 1e9; const out = [0, 0, 0, 0];
  return { mesh, reach, update(x, z) {
    const ci = Math.round(x / S), cj = Math.round(z / S); if (ci === li && cj === lj) return; li = ci; lj = cj; let any = false; const h = N >> 1;
    for (let j = cj - h; j < cj + h; j++) for (let i = ci - h; i < ci + h; i++) { const k = ((j % N + N) % N) * N + (i % N + N) % N, id = Math.imul(i, 7919) + j | 0; if (ids[k] === id) continue; ids[k] = id; any = true; const r = hash(i, j), r2 = hash(i + 91, j - 37), X = (i + (r - .5) * .95) * S, Z = (j + (r2 - .5) * .95) * S, o = k * 4; if (!kind(X, Z, r, r2, out)) { at[o + 3] = 0; at[o] = X; at[o + 2] = Z; continue; }
      const [c, y, size, tint] = out; at[o] = X; at[o + 1] = y; at[o + 2] = Z; at[o + 3] = size; look[o] = r * 43; look[o + 1] = c < 2 ? 2 : c === SHORT ? 2.9 : 1.05; look[o + 2] = tint * (c < 2 ? .66 : .54); look[o + 3] = r2 * r2; const q = CELL[c === SHORT && r2 < .8 ? r2 < .12 ? BLOOM : LONG : c], e = .003, f = (r * 991 % 1) < .5; uvr[o] = f ? q[0] + e : q[2] - e; uvr[o + 1] = q[1] + .004; uvr[o + 2] = f ? q[2] - e : q[0] + e; uvr[o + 3] = q[3] - .004; }
    if (any) A.needsUpdate = L.needsUpdate = R.needsUpdate = true;
  } };
}

/**
 * kit: T pictures, load(name), group, fog, toSun, trees [x, y, z, height, kind, yaw], height, water, solid, colour(x, z, out) of the painted ground,
 * wild(x, z): 0 nothing grows, 1 open country, 2 forest, 3 short grass only. shore: list of [x, z] by the water.
 */
export async function createNature({ T, load, group, fog, trees, height, net = height, water, solid, colour, wild, shore, plants = [], few = false }) {
  const root = new THREE.Group(), S = treeSkins(T), files = await Promise.all([...NEAR, ...ROCKS].map(load)), r = seeded(20261), rocks = [], c3 = [0, 0, 0]; group.add(root);
  /* trees */
  const near = NEAR.map((_, i) => new Copies(treeParts(files[i], S, false), few ? 30 : 44, root)), farM = S.far([R0, R1]), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V(0, 1, 0), farT = [], kinds = [...new Set(trees.map(t => t[4]))], farF = S.far([R0, R1], T.flora, 0xb9bfa8); for (const k of kinds) if (k > 4) near[k] = new Copies(floraParts(k, S, T, false), few ? 26 : 40, root);
  for (let k = 0; k < FLORA.length; k++) { const l = trees.filter(t => t[4] === k); if (!l.length) continue; const im = new THREE.InstancedMesh(k > 4 ? farFlora(k) : farShape(k), k > 4 ? farF : farM, l.length); l.forEach((t, i) => im.setMatrixAt(i, m4.compose(V(t[0], t[1], t[2]), q.setFromAxisAngle(UP, t[5]), V(t[3], t[3], t[3])))); im.frustumCulled = false; im.receiveShadow = false; im.matrixAutoUpdate = false; if (POST.on) wideShade(im); root.add(im); farT.push(im); }
  /* bushes, ferns, reeds, flowers: only those near you */
  const GR = few ? 46 : 68, G2 = (GR + 3) ** 2, green = PLANTS.map(n => new Copies([[bush(n, n === 'vines' ? 2 : 3), S.leaf(false, T.flora, 0xd6dcc6, GR - 9, GR)]], few ? 60 : 130, root, !few)); { const bed = S.leaf(false, T.garden, 0xd2d2c8, GR - 9, GR); for (const n of BEDS) green.push(new Copies([[bush(n, 3), bed]], few ? 30 : 60, root, !few)); }
  /* rocks: on the shores, in the forest, over the country */
  const stone = (x, z, k, s, sink = .16) => { const y = height(x, z); if (solid.at(x, y + .4, z, s * .3)) return; rocks.push([x, y - sink * s, z, k, s, r() * 6.28, (r() - .5) * .24]); if (s > 1.1 && k < 4) solid.add(x - s * .32, x + s * .32, z - s * .32, z + s * .32, y + s * (k === 2 ? .12 : .24), y - 1); };
  for (const [x, z, big = 1] of shore) { const n = 1 + (r() * 3 | 0); for (let i = 0; i < n; i++) stone(x + (r() - .5) * 3, z + (r() - .5) * 3, r() * 3 | 0, (i ? .35 + r() * .6 : .8 + r() * 1.5) * big, .22); }
  for (let i = 0, t = 0; i < 330 && t < 6000; t++) { const a = r() * 6.283, R = Math.sqrt(r()) * 440, x = Math.cos(a) * R, z = 60 + Math.sin(a) * R, w = wild(x, z); if (!w || w === 3 || water(x, z) > height(x, z) - .1) continue; const g = value(x * .02, z * .02); if (r() > g * g * 1.6) continue; i++; const big = r() < .16 && w === 1; stone(x, z, big ? 3 : r() < .1 ? 4 : r() * 3 | 0, big ? 5 + r() * 6 : .5 + r() * r() * 2.6); if (big) for (let j = 0; j < 4; j++) stone(x + (r() - .5) * 9, z + (r() - .5) * 9, r() * 3 | 0, .5 + r() * 1.6); }
  const rock = ROCKS.map((_, i) => { const p = []; files[4 + i].traverse(m => { if (m.isMesh) { const s = new THREE.MeshLambertMaterial({ map:m.material.map, color:i === 3 ? 0xb9b2a6 : i === 4 ? 0xffffff : 0xd2cec4 }); s.onBeforeCompile = h => { h.vertexShader = 'varying float vTop;\n' + h.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vTop = normalize(mat3(instanceMatrix) * objectNormal).y;'); h.fragmentShader = 'varying float vTop;\n' + h.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float g = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(g), .35); diffuseColor.rgb = mix(diffuseColor.rgb, g * vec3(.78, 1.05, .34), smoothstep(.45, .95, vTop + (g - .2) * 1.2) * .62); }'); }; s.customProgramCacheKey = () => 'mossy'; p.push([plain(m), s]); } }); return new Copies(p, i === 3 ? 24 : 70, root); });
  /* mountains */
  const hills = mountains(T, fog); group.add(hills);
  /* grass */
  const grow = (x, z, a, b, out) => {
    const w = wild(x, z); if (!w) return false; const y = net(x, z); if (water(x, z) > y - .06) return false; let green = 1, tint = 1;
    if (w !== 2) { colour(x, z, c3); const m = Math.max(c3[0], c3[2]); green = smooth(-.03, .09, (c3[1] - m) / (c3[1] + 1)); if (x > 199 && x < 253 && z > 63 && z < 171 && y > -10.5) green = .9; if (a > green + .02) return false; tint = .72 + (c3[0] + c3[1]) / 460 * .5; } else if (a > .34 + .5 * value(x * .13, z * .13)) return false;
    if (solid.at(x, y + .3, z, .25)) return false; const n = value(x * .06 + 4, z * .06), f = value(x * .085 - 30, z * .085 + 11); let k = SHORT, s = .26 + b * .3;
    if (w === 3) s = .16 + b * .14; else if (w === 2) { k = b < .16 ? WEED : b < .24 ? SUN : SHORT; s = k === WEED ? .5 + a : k === SUN ? .4 : .34 + b * .3; tint = .8; }
    else if (n > .5) { k = f > .56 ? BLOOM : LONG; s = (.45 + (n - .5) * 1.7) * (.75 + b * .5); if (b < .05) k = WEED; } else if (f > .6) { k = b < .3 ? GOLD : b < .62 ? SUN : SHORT; if (k !== SHORT) s = .32 + a * .2; } else if (b < .07) { k = WEED; s = .5 + a * .35; }
    out[0] = k; out[1] = y - .04; out[2] = s; out[3] = tint; return true;
  };
  const g1 = few ? meadow(T, grow, 50, .82) : meadow(T, grow, 62, .74), clump = (x, z, a, b, out) => { if (!grow(x, z, a, b, out)) return false; if (out[0] === SHORT || out[0] > WEED - 1) out[0] = LONG; else if (out[0] > SHORT) return false; out[2] = Math.min(1.1, out[2] * 1.35 + .12); return true; }, g2 = meadow(T, clump, few ? 44 : 58, few ? 2.1 : 1.9, g1.reach); for (const g of [g1, g2]) root.add(g.mesh);
  let lx = 1e9, lz = 1e9;
  return {
    root, hills, rocks, trees, models:files.slice(0, 4), skins:S,
    /** Light of the hour. sun: its direction. thru: light through leaves. */
    light(sun, col, power, thru, sky, low, haze) { sunDir.value.copy(sun); sunCol.value.copy(col).multiplyScalar(power); through.value = thru; const u = hills.userData.u; u.uSky.value.copy(sky); u.uLow.value = low; u.uHaze.value = haze; },
    update(p, cam, city, inside) {
      eye.value.copy(cam); root.visible = hills.visible = !city; if (city) return; for (const g of [g1, g2]) if (g.mesh.visible = p.y < 30 && !inside) g.update(p.x, p.z);
      if ((p.x - lx) ** 2 + (p.z - lz) ** 2 < 9) return; lx = p.x; lz = p.z; const D = (R1 + 3) ** 2;
      for (const c of near) c?.start(); for (const t of trees) { if (!near[t[4]]) continue; const d = (t[0] - p.x) ** 2 + (t[2] - p.z) ** 2; if (d < D) near[t[4]].put(t[0], t[1], t[2], t[5], t[3]); } for (const c of near) c?.end();
      for (const c of green) c.start(); for (const b of plants) { const d = (b[1] - p.x) ** 2 + (b[3] - p.z) ** 2; if (d < G2) green[b[0]].put(b[1], b[2], b[3], b[5], b[4]); } for (const c of green) c.end();
      for (const c of rock) c.start(); for (const s of rocks) { const d = (s[0] - p.x) ** 2 + (s[2] - p.z) ** 2, m = 40 + s[4] * 45; if (d < m * m) rock[s[3]].put(s[0], s[1], s[2], s[5], s[4], s[4], s[6]); } for (const c of rock) c.end();
    },
  };
}
