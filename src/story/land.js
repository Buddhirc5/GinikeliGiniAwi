// The place: a Sri Lankan town of 60 shops, a tin-shed market yard, a white dagoba, a canal and a forest with a camp and old ruins.
// Everything that never moves is baked into a few big meshes, so a phone draws it in one go.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { wind, wet, LEAF, seeded } from './wind.js';
import { createNature, treeSkins, treeParts, farShape } from './nature.js';
import { far as away, FAR } from './far.js';
import { vehicles } from './cars.js';
import { shop } from './shop.js';
import { roofed, kept, inEstate } from './ground.js';
import { railFree } from './rail.js';
import { buildSouth, fieldY, countryY, pondY, bathY, water, water as waterAt, BATH, SEA, END, LAKE, POND, STRIP, ROCK, nearRoad } from './south.js';
export { water, END };

const BASE = import.meta.env?.BASE_URL ?? '/', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), pics = new THREE.TextureLoader();
export const loadStory = n => loader.loadAsync(`${BASE}story/${n}.glb`).then(g => { g.scene.updateMatrixWorld(true); g.scene.clips = g.animations; return g.scene; });
const pic = (n, rep = true, colour = true, dir = 'story') => pics.loadAsync(`${BASE}${dir}/${n}.webp`).then(t => { if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
export { seeded };

/* ---------- where things are ---------- */
export const BX = [[-96, -54], [-46, -4], [4, 46], [54, 96]], BZ = [[-26, -5], [5, 43.5], [52.5, 74]], KERB = .12;
export const PATH = [[0, -34], [0, -50], [3, -62], [-8, -80], [-26, -98], [-28, -107], [-14, -120], [6, -132], [18, -148], [24, -166]];
export const CAMP = [-28, -107, 17], RUINS = [24, -166, 19], YARD = [-75, 24];
const segD = (x, z, a, b) => { const u = b[0] - a[0], w = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * w) / (u * u + w * w))); return Math.hypot(x - a[0] - u * t, z - a[1] - w * t); };
/** How far from any place where people walk in the forest. */
export function offPath(x, z) { let d = 1e9; for (let i = 1; i < PATH.length; i++) d = Math.min(d, segD(x, z, PATH[i - 1], PATH[i])); return Math.min(d - 2.2, Math.hypot(x - CAMP[0], z - CAMP[1]) - CAMP[2], Math.hypot(x - RUINS[0], z - RUINS[1]) - RUINS[2]); }
export function height(x, z) {
  if (x > FAR) return away.city ? away.city.height(x, z) : 0;
  if (z > 74) return x > -180 && x < 180 && z < 330 ? fieldY(x, z) : countryY(x, z);
  if (x < -97 || x > 97 || z < -203 || (z < -48 && (x < -70.5 || x > 70.5))) return countryY(x, z);
  if (x > BATH[0] && x < BATH[1] && z > BATH[2] && z < BATH[3]) return bathY(x, z);
  if (z > -36) { for (const [a, b] of BX) if (x > a && x < b) for (const [c, d] of BZ) if (z > c && z < d) return KERB; return 0; }
  if (z > -48) return Math.abs(x) < 3.2 ? .1 : -1.6;
  const k = smooth(0, 9, offPath(x, z)) * smooth(-49, -58, z) * smooth(70.5, 60, Math.abs(x)) * smooth(-203, -192, z); const h = k * (.55 + .5 * Math.sin(x * .13 + 1) * Math.sin(z * .11) + .22 * Math.sin(x * .31 + z * .27)); return x > -4 && x < 32 && z > -107 && z < -71 ? pondY(x, z, h) : h;
}

/* ---------- baking ---------- */
class Bake {
  constructor() { this.m = new Map(); }
  get(k) { let g = this.m.get(k); if (!g) this.m.set(k, g = { p:[], n:[], u:[], c:[], i:[] }); return g; }
  /** Four corners: bottom left, bottom right, top right, top left, seen from the front. */
  quad(k, a, b, c, d, uv = [0, 0, 1, 1], col = [1, 1, 1], n = null, alpha = [0, 0, 0, 0], low = 1) {
    const g = this.get(k), o = g.p.length / 3; if (!n) { const x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); }
    g.p.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) g.n.push(...n); g.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    g.c.push(col[0] * low, col[1] * low, col[2] * low, alpha[0], col[0] * low, col[1] * low, col[2] * low, alpha[1], ...col, alpha[2], ...col, alpha[3]); g.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** A box standing on y0. s: metres per picture. */
  box(k, x, y0, z, w, h, d, { yaw = 0, s = 3, col, low = .8, top = true, sides = true } = {}) {
    const C = Math.cos(yaw), S = Math.sin(yaw), P = (lx, y, lz) => [x + lx * C + lz * S, y, z - lx * S + lz * C], a = w / 2, b = d / 2, y1 = y0 + h;
    if (sides) for (const [p, q, r, t, L] of [[-a, b, a, b, w], [a, b, a, -b, d], [a, -b, -a, -b, w], [-a, -b, -a, b, d]]) this.quad(k, P(p, y0, q), P(r, y0, t), P(r, y1, t), P(p, y1, q), [0, 0, L / s, h / s], col, null, undefined, low);
    if (top) this.quad(k, P(-a, y1, b), P(a, y1, b), P(a, y1, -b), P(-a, y1, -b), [0, 0, w / s, d / s], col);
  }
  /** A round post from a to b. */
  tube(k, a, b, r0, r1, { n = 7, s = 1.2, col = [1, 1, 1], low = .7 } = {}) {
    const A = V(...a), D = V(...b).sub(A), L = D.length(); D.normalize(); const X = Math.abs(D.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), U = V().crossVectors(D, X).normalize(), W = V().crossVectors(D, U), g = this.get(k), o = g.p.length / 3;
    for (let j = 0; j < 2; j++) for (let i = 0; i <= n; i++) { const t = i / n * 6.2832, c = Math.cos(t), q = Math.sin(t), r = j ? r1 : r0, nx = U.x * c + W.x * q, ny = U.y * c + W.y * q, nz = U.z * c + W.z * q, e = j ? b : a, f = j ? 1 : low; g.p.push(e[0] + nx * r, e[1] + ny * r, e[2] + nz * r); g.n.push(nx, ny, nz); g.u.push(i / n * 2, (j ? L : 0) / s); g.c.push(col[0] * f, col[1] * f, col[2] * f, 0); }
    for (let i = 0; i < n; i++) { const p = o + i, q = p + n + 1; g.i.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  mesh(k, mat) {
    const g = this.m.get(k), b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(g.n.map(v => v * 127)), 3, true)); b.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2));
    b.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(g.c.map(v => Math.max(0, Math.min(255, v * 200)))), 4, true)); b.setIndex(g.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(g.i, 1) : new THREE.Uint16BufferAttribute(g.i, 1)); const m = new THREE.Mesh(b, mat); m.matrixAutoUpdate = false; return m;
  }
}
const GAIN = 255 / 200;                                              // vertex colours are stored a little dark, so tints above 1 fit

/* ---------- green things ---------- */
const AT = { bush1:[0, .5, .25, 1], bush2:[.25, .5, .5, 1], bough:[.5, .5, .75, 1], pach:[.75, .5, 1, 1], fern1:[0, .25, .25, .5], fern2:[0, 0, .25, .25], frond:[.25, 0, .375, .5], banana:[.375, 0, .5, .5], nettle:[.5, 0, .625, .5], money:[.625, 0, .75, .5], grass:[.75, .25, 1, .5], twig:[.75, 0, 1, .25] };
const inset = r => [r[0] + .0015, r[1] + .003, r[2] - .0015, r[3] - .003];
/** Leaf picture bent over its length. up: how it starts, then gravity pulls the tip down. */
function leaf(B, k, x, y, z, yaw, pitch, len, wide, droop, uv, col, parts = 3, fold = .25, sway = .5) {
  uv = inset(uv); const s = Math.sin(yaw), c = Math.cos(yaw); let px = x, py = y, pz = z, a = pitch; const step = len / parts, W = i => (uv === 0 ? 1 : 1) * wide / 2;
  for (let i = 0; i < parts; i++) {
    const nx = px + s * Math.cos(a) * step, ny = py + Math.sin(a) * step, nz = pz + c * Math.cos(a) * step, v0 = uv[1] + (uv[3] - uv[1]) * i / parts, v1 = uv[1] + (uv[3] - uv[1]) * (i + 1) / parts, um = (uv[0] + uv[2]) / 2, w = W(i), f = -fold * w, s0 = sway * i / parts, s1 = sway * (i + 1) / parts, n = [s * -Math.sin(a) * .5, Math.max(.35, Math.cos(a)), c * -Math.sin(a) * .5];
    for (const e of [-1, 1]) { const A = [px + c * w * e, py + f, pz - s * w * e], D = [nx + c * w * e, ny + f, nz - s * w * e], ue = e < 0 ? uv[0] : uv[2]; if (e < 0) B.quad(k, A, [px, py, pz], [nx, ny, nz], D, [ue, v0, um, v1], col, n, [s0, s0, s1, s1]); else B.quad(k, [px, py, pz], A, D, [nx, ny, nz], [um, v0, ue, v1], col, n, [s0, s0, s1, s1]); }
    px = nx; py = ny; pz = nz; a -= droop / parts;
  }
}
const card = (B, k, x, y, z, yaw, tilt, w, h, uv, col, n, s0, s1) => { uv = inset(uv); const c = Math.cos(yaw) * w / 2, s = Math.sin(yaw) * w / 2, tx = Math.sin(yaw) * Math.sin(tilt) * h, tz = Math.cos(yaw) * Math.sin(tilt) * h, ty = Math.cos(tilt) * h; B.quad(k, [x - c, y, z + s], [x + c, y, z - s], [x + c + tx, y + ty, z - s + tz], [x - c + tx, y + ty, z + s + tz], uv, col, n, [s0, s0, s1, s1]); };
function palm(B, k, rnd, x, y, z, h) {
  const a = rnd() * 6.28, b = .8 + rnd() * 1.7; let p = [x, y - .2, z]; const n = 6, at = t => [x + Math.sin(a) * b * t * t, y + h * t, z + Math.cos(a) * b * t * t];
  for (let i = 1; i <= n; i++) { const q = at(i / n); B.tube('bark', p, q, (i === 1 ? .24 : .16) - i * .006, .155 - i * .006, { n:7, s:1.6, low:i === 1 ? .6 : 1, col:[.95, .9, .82] }); p = q; }
  for (let i = 0; i < 17; i++) { const y0 = i % 3, g = .8 + rnd() * .35; leaf(B, 'leaf' + k, p[0], p[1] + .05, p[2], i * 2.4 + rnd() * .3, [1.15, .55, -.1][y0] + rnd() * .2, 3.1 + rnd() * .7, 1.15, [1.5, 1.5, 1.15][y0], AT.frond, [g, g, g * .9], 4, .45, .95); }
  for (let i = 0; i < 6; i++) { const t = i * 1.05, c = rnd() < .4 ? [.75, .55, .2] : [.42, .55, .2]; B.tube('leafless', [p[0] + Math.sin(t) * .24, p[1] - .36, p[2] + Math.cos(t) * .24], [p[0] + Math.sin(t) * .26, p[1] - .12, p[2] + Math.cos(t) * .26], .1, .09, { n:6, col:c }); }
}
function banana(B, k, rnd, x, y, z, s = 1) {
  B.tube('leafless', [x, y - .1, z], [x, y + 1.7 * s, z], .13 * s, .08 * s, { n:7, col:[.5, .55, .3], low:.6 });
  for (let i = 0; i < 8; i++) { const g = .75 + rnd() * .4; leaf(B, 'leaf' + k, x, y + 1.6 * s, z, i * 2.4 + rnd() * .5, 1.25 - i * .1 + rnd() * .15, (1.9 + rnd() * .6) * s, .62 * s, 1.5 + rnd() * .5, AT.banana, [g, g, g * .85], 4, .3, .7); }
}
function tree(B, k, rnd, x, y, z, h, kind) {
  const r = h * .032 + .08, lean = (rnd() - .5) * h * .1, lz = (rnd() - .5) * h * .1, fork = h * .5, T = [x + lean, y + fork, z + lz], tint = [.62, .52, .42];
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + rnd(); B.tube('bark', [x + Math.sin(a) * r * 2.1, y - .25, z + Math.cos(a) * r * 2.1], [x + lean * .15, y + r * 4, z + lz * .15], r * .55, r * .4, { n:5, col:tint, low:.45 }); }
  B.tube('bark', [x, y - .2, z], T, r * 1.05, r * .72, { n:8, col:tint, low:.55, s:2 }); const tips = [];
  const n = 5; for (let i = 0; i < n; i++) { const a = i * 6.283 / n + rnd() * .8, R = h * (.2 + rnd() * .14), E = [T[0] + Math.sin(a) * R, y + h * (.7 + rnd() * .16), T[2] + Math.cos(a) * R]; B.tube('bark', [x + lean * .85, y + fork * (.8 + rnd() * .18), z + lz * .85], E, r * .5, r * .16, { n:5, col:tint, low:1 }); tips.push(E); } tips.push([T[0], y + h * .92, T[2]]);
  const C = [T[0], y + h * .72, T[2]], uvs = kind ? [AT.bough, AT.bough, AT.bush2] : [AT.bush1, AT.bush2, AT.bush1], s = h * .36;
  for (const t of tips) for (let i = 0; i < 5; i++) {
    const p = [t[0] + (rnd() - .5) * s * 1.1, t[1] + (rnd() - .35) * s * .7, t[2] + (rnd() - .5) * s * 1.1], N = V(p[0] - C[0], (p[1] - C[1]) * 1.2 + s * .35, p[2] - C[2]).normalize(), dark = .55 + .5 * smooth(-.2, .9, N.y), g = dark * (.85 + rnd() * .3), w = s * (.95 + rnd() * .5);
    card(B, 'leaf' + k, p[0], p[1] - w / 2, p[2], rnd() * 6.28, (rnd() - .5) * 1.1, w, w, uvs[i % 3], [g * (kind ? 1.02 : .98), g, g * .8], [N.x, N.y, N.z], .5, .8);
  }
}

/* ---------- solid things ---------- */
class Solid {
  constructor() { this.b = []; this.g = new Map(); }
  add(x0, x1, z0, z1, h, low = -3) { const o = { x0, x1, z0, z1, h, low, on:true }; this.b.push(o); for (let i = Math.floor((x0 - 1) / 8); i <= Math.floor((x1 + 1) / 8); i++) for (let j = Math.floor((z0 - 1) / 8); j <= Math.floor((z1 + 1) / 8); j++) { const k = i * 1000 + j; if (!this.g.has(k)) this.g.set(k, []); this.g.get(k).push(o); } return o; }
  /** Keeps a round body out of walls. True when it touched one. */
  push(p, r, feet = p.y, step = 0) {
    if (p.x > FAR) return away.city ? away.city.hard.push(p, r, feet, step) : false;
    const l = this.g.get(Math.floor(p.x / 8) * 1000 + Math.floor(p.z / 8)); let hit = false; if (l) for (const o of l) {
      if (!o.on || o.ray || feet + step >= o.h - .02 || feet < o.low - 2) continue; const x = Math.max(o.x0, Math.min(o.x1, p.x)), z = Math.max(o.z0, Math.min(o.z1, p.z)), dx = p.x - x, dz = p.z - z, d = dx * dx + dz * dz; if (d >= r * r) continue; hit = true;
      if (d > 1e-8) { const k = r / Math.sqrt(d); p.x = x + dx * k; p.z = z + dz * k; } else { const a = p.x - o.x0, b = o.x1 - p.x, c = p.z - o.z0, e = o.z1 - p.z, m = Math.min(a, b, c, e); if (m === a) p.x = o.x0 - r; else if (m === b) p.x = o.x1 + r; else if (m === c) p.z = o.z0 - r; else p.z = o.z1 + r; }
    } return hit;
  }
  top(x, z, y) { if (x > FAR) return away.city ? away.city.hard.top(x, z, y) : -9; const l = this.g.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)); let t = -9; if (l) for (const o of l) if (o.on && !o.ray && o.h <= y + .54 && o.h > t && x > o.x0 - .15 && x < o.x1 + .15 && z > o.z0 - .15 && z < o.z1 + .15) t = o.h; return t; }
  /** The hard thing at this point in the air, if any. */
  at(x, y, z, r = 0) { if (x > FAR) return away.city ? away.city.hard.at(x, y, z, r) : null; const l = this.g.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)); if (l) for (const o of l) if (o.on && !o.ray && y - r < o.h && y + r > o.low && x > o.x0 - r && x < o.x1 + r && z > o.z0 - r && z < o.z1 + r) return o; return null; }
  ray(o, d, max = 200) {
    if (o.x > FAR) return away.city ? away.city.hard.ray(o, d, max) : max;
    let best = max; for (const b of this.b) { if (!b.on || b.soft) continue; let lo = 0, hi = best, a, c; const ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9);
      a = (b.x0 - o.x) * ix; c = (b.x1 - o.x) * ix; if (a > c) { const t = a; a = c; c = t; } if (a > lo) lo = a; if (c < hi) hi = c; if (lo > hi) continue; a = (b.z0 - o.z) * iz; c = (b.z1 - o.z) * iz; if (a > c) { const t = a; a = c; c = t; } if (a > lo) lo = a; if (c < hi) hi = c; if (lo > hi) continue;
      a = (b.low - o.y) * iy; c = (b.h - o.y) * iy; if (a > c) { const t = a; a = c; c = t; } if (a > lo) lo = a; if (c < hi) hi = c; if (lo <= hi && lo < best) best = lo; }
    if (d.y < 0) { let t = (0 - o.y) / d.y; if (t < best && (o.z + d.z * t < -48 || o.z + d.z * t > 74 || Math.abs(o.x + d.x * t) > 97)) for (let k = 0; k < 2; k++) t = Math.max(0, (height(o.x + d.x * t, o.z + d.z * t) - o.y) / d.y); if (t < best) best = Math.max(.1, t); } return best;
  }
}

/* ---------- finding the way: distances spread out from the player over a 1.5 m grid ---------- */
const NX = 392, NZ = 354, S = 1.5, OX = -181.5, OZ = -200;
const NEAR = [1, -1, NX, -NX], TRY = [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3];
class Way {
  constructor(solid) {
    this.wall = new Uint8Array(NX * NZ); this.dist = new Uint16Array(NX * NZ).fill(65535); this.q = new Int32Array(NX * NZ);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = OX + (i + .5) * S, z = OZ + (j + .5) * S; if (x > 184 && (z < 66 || z > 250)) continue; if (z < -36 && z > -49 && Math.abs(x) > 2.6 || (z < 74.5 && Math.abs(x) > 96) || water(x, z) - height(x, z) > .7 || i < 1 || j < 1 || i > NX - 2 || j > NZ - 2 || (z < -49 && Math.abs(x) > 66)) this.wall[j * NX + i] = 1; }
    for (const o of solid.b) { if (o.h < .6 || o.low > 1.4 || o.ray) continue; for (let j = Math.floor((o.z0 - .45 - OZ) / S); j <= Math.floor((o.z1 + .45 - OZ) / S); j++) for (let i = Math.floor((o.x0 - .45 - OX) / S); i <= Math.floor((o.x1 + .45 - OX) / S); i++) { if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const x = OX + (i + .5) * S, z = OZ + (j + .5) * S; if (x > o.x0 - .5 && x < o.x1 + .5 && z > o.z0 - .5 && z < o.z1 + .5) this.wall[j * NX + i] = 1; } }
  }
  free(x, z) { if (x > FAR) return !!away.city?.free(x, z); const i = Math.floor((x - OX) / S), j = Math.floor((z - OZ) / S); return i > 0 && j > 0 && i < NX && j < NZ && !this.wall[j * NX + i]; }
  from(x, z, reach = 60) {
    this.x = x; this.z = z; if (x > FAR) return;
    const d = this.dist, q = this.q; d.fill(65535); let i = Math.floor((x - OX) / S), j = Math.floor((z - OZ) / S), h = 0, t = 0; const c = j * NX + i; if (c < 0 || c >= d.length) return; d[c] = 0; q[t++] = c;
    while (h < t) { const n = q[h++], v = d[n] + 1; if (v > reach) break; for (const o of NEAR) { const m = n + o; if (m >= 0 && m < d.length && !this.wall[m] && d[m] > v) { d[m] = v; q[t++] = m; } } }
  }
  at(x, z) { const i = Math.floor((x - OX) / S), j = Math.floor((z - OZ) / S); return i < 0 || j < 0 || i >= NX || j >= NZ ? 65535 : this.dist[j * NX + i]; }
  /** Direction towards the player (or away with sign -1). */
  step(x, z, out, sign = 1) {
    if (x > FAR) { const a = Math.atan2((this.x - x) * sign, (this.z - z) * sign); if (Math.hypot(this.x - x, this.z - z) < 1) return false; for (const t of TRY) { const s = Math.sin(a + t), c = Math.cos(a + t); if (this.free(x + s * 1.3, z + c * 1.3) && this.free(x + s * 2.8, z + c * 2.8)) { out.set(s, 0, c); return true; } } return false; }
    const i = Math.floor((x - OX) / S), j = Math.floor((z - OZ) / S); let best = sign > 0 ? 65535 : -1, bx = 0, bz = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const n = (j + b) * NX + i + a; if (n < 0 || n >= this.dist.length || this.wall[n]) continue; if (a && b && (this.wall[j * NX + i + a] || this.wall[(j + b) * NX + i])) continue; const v = this.dist[n]; if (v === 65535) continue; if (sign > 0 ? v < best : v > best) { best = v; bx = OX + (i + a + .5) * S - x; bz = OZ + (j + b + .5) * S - z; } }
    const l = Math.hypot(bx, bz); if (!l) return false; out.set(bx / l, 0, bz / l); return true;
  }
}

/* ---------- the whole place ---------- */
export async function createLand(stage, report = () => {}) {
  const { scene, renderer } = stage, group = new THREE.Group(), town = new THREE.Group(), woods = new THREE.Group(); group.add(town, woods); scene.add(group);
  const T = {}, names = ['asphalt', 'pave', 'plaster', 'oldwall', 'tiles', 'iron', 'leaves', 'mud', 'dirt', 'bark', 'stone', 'plants', 'signs', 'shops2', 'posters', 'vehicles', 'train1', 'elephants', 'boards', 'shed', 'market', 'mural', 'sky', 'grass', 'rockface', 'stucco', 'sand', 'sky2', 'sky3', 'crowns', 'groves', 'meadow']; let got = 0;
  await Promise.all([...names.map(n => pic(n, !['plants', 'signs', 'shops2', 'posters', 'vehicles', 'train1', 'sky', 'sky2', 'sky3', 'crowns', 'groves', 'meadow'].includes(n)).then(t => { T[n] = t; report(++got / 44); })), ...['asphalt', 'pave', 'tiles', 'dirt', 'stone', 'rockface', 'stucco', 'facades', 'shops2', 'sand'].map(n => pic(n + '_n', true, false).then(t => { T[n + 'N'] = t; report(++got / 44); })), pic('facades', false, true, 'tex').then(t => { T.shop = t; })]);
  T.shop.anisotropy = T.shops2.anisotropy = T.asphalt.anisotropy = 8;
  const rnd = seeded(77), B = new Bake(), solid = new Solid(), put = [], box = (a, b, c, d, h, low) => solid.add(a, b, c, d, h, low), _ = box.roofs = [], prop = (n, x, z, yaw = 0, s = 1, y = null) => put.push([n, x, y ?? height(x, z), z, yaw, s]);

  // sky, light
  const skyGeo = new THREE.SphereGeometry(320, 40, 20, 0, 6.2832, 0, 560 / 1024 * Math.PI), sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map:T.sky, color:new THREE.Color(1.5, 1.45, 1.38), side:THREE.BackSide, fog:false, depthWrite:false, toneMapped:false })); sky.renderOrder = -10; const mu = { uSky2:{ value:T.sky2 }, uSky3:{ value:T.sky3 }, uGold:{ value:0 }, uMist:{ value:0 }, uCloud:{ value:0 }, uLit:{ value:1 }, uFar:{ value:new THREE.Color() }, uHaze:{ value:0 } }; sky.material.onBeforeCompile = s => { Object.assign(s.uniforms, mu); s.fragmentShader = 'uniform sampler2D uSky2; uniform sampler2D uSky3; uniform float uGold; uniform float uMist; uniform float uCloud; uniform float uLit; uniform vec3 uFar; uniform float uHaze;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 s1 = texture2D(map, vMapUv), s2 = texture2D(uSky2, vMapUv); diffuseColor.rgb *= mix(mix(s1.rgb, texture2D(uSky3, vMapUv).rgb * vec3(1.02, .9, .8), uGold), s2.rgb * .72, uCloud) * uLit; diffuseColor.rgb = mix(diffuseColor.rgb, uFar, max(uHaze * (1. - smoothstep(.08, .19, vMapUv.y)), uMist * (1. - .75 * smoothstep(.1, .75, vMapUv.y))));'); }; sky.frustumCulled = false;
  const spin = Math.atan2(.72, .69) - Math.atan2(.828, -.56); sky.rotation.y = spin; group.add(sky); const toSun = V(.72 * .68, .74, .69 * .68).normalize(), noon = toSun.clone(), dusk = V(.72, .36, .69).normalize();
  const es = new THREE.Scene(), eg = new THREE.Mesh(skyGeo, sky.material); eg.rotation.y = spin; eg.scale.setScalar(.1); const dirt = new THREE.Mesh(new THREE.CircleGeometry(40, 20).rotateX(-1.5708), new THREE.MeshBasicMaterial({ color:0x6a5f50 })); dirt.position.y = -4; es.add(eg, dirt); const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(es, .02, .1, 60); mu.uCloud.value = 1; mu.uLit.value = .8; const env2 = pm.fromScene(es, .02, .1, 60); mu.uCloud.value = 0; mu.uLit.value = 1; mu.uGold.value = 1; const env3 = pm.fromScene(es, .02, .1, 60); mu.uGold.value = 0; mu.uHaze.value = .82; pm.dispose(); dirt.geometry.dispose(); dirt.material.dispose();
  const fog = new THREE.Fog(0xc6d2d8, 45, 210), sun = new THREE.DirectionalLight(0xffe6bd, 4.6), fill = new THREE.HemisphereLight(0xc4daf5, 0x9a8468, 2.1); sun.castShadow = true; const sc = sun.shadow; sc.mapSize.set(1024, 1024); Object.assign(sc.camera, { left:-23, right:23, top:23, bottom:-23, near:1, far:90 }); sc.bias = -.0008; sc.normalBias = .045; sc.radius = 2; group.add(sun, sun.target, fill);

  // materials
  const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, vertexColors:true, roughness:.92, metalness:0, envMapIntensity:.75, ...o, color:new THREE.Color(o.color ?? 0xffffff).multiplyScalar(GAIN) }), lam = (map, o = {}) => new THREE.MeshLambertMaterial({ map, vertexColors:true, ...o, color:new THREE.Color(o.color ?? 0xffffff).multiplyScalar(GAIN) });
  const fixAlpha = m => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.a = 1.;'); }; m.customProgramCacheKey = () => 'noalpha'; return m; };
  const M = { road:std(T.asphalt, { normalMap:T.asphaltN, roughness:.86 }), pave:std(T.pave, { normalMap:T.paveN }), shop:std(T.shop, { roughness:.78, normalMap:T.facadesN }), shopb:std(T.shops2, { roughness:.84, normalMap:T.shops2N }), stucco:std(T.stucco, { normalMap:T.stuccoN, roughness:.9 }), eleph:lam(T.elephants), mural:lam(T.mural), board:lam(T.boards), shed:std(T.shed, { roughness:.65, metalness:.2 }), market:lam(T.market), poster:lam(T.posters, { polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }), wall:lam(T.plaster), old:lam(T.oldwall), tiles:std(T.tiles, { normalMap:T.tilesN }), iron:std(T.iron, { roughness:.6, metalness:.25 }), stone:std(T.stone, { normalMap:T.stoneN, color:0xcfc8bb }), dirt:std(T.dirt, { normalMap:T.dirtN }), mud:lam(T.mud), bark:lam(T.bark), leafless:lam(null), metal:std(null, { color:0x4c5054, roughness:.55, metalness:.5 }), paint:lam(null), white:std(T.plaster, { color:0xffffff, roughness:.6 }), rock:std(T.rockface, { normalMap:T.rockfaceN, normalScale:new THREE.Vector2(1.3, 1.3), color:0xd8cdbd }), rockstep:std(T.rockface, { normalMap:T.rockfaceN, color:0xe6dccb }), text:new THREE.MeshLambertMaterial({ map:T.signs, transparent:true, depthWrite:false }) };
  Object.assign(M.paint, { polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }); for (const k in M) if (k !== 'text') fixAlpha(M[k]);
  // up close the photos get fine grain, so a wall is never a smooth blur
  for (const m of [M.shop, M.shopb]) { const old = m.onBeforeCompile; m.onBeforeCompile = s => { old(s); s.uniforms.uGrain = { value:T.stucco }; s.fragmentShader = 'uniform sampler2D uGrain;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float gN = 1. - smoothstep(3., 14., vViewPosition.z); if (gN > .01) { float gr = texture2D(uGrain, vMapUv * vec2(26., 11.5)).g * .6 + texture2D(uGrain, vMapUv * vec2(71., 31.)).g * .4; diffuseColor.rgb *= mix(1., .42 + gr * .8, gN); }'); }; m.customProgramCacheKey = () => 'grain'; }
  for (const m of [M.road, M.pave]) { const old = m.onBeforeCompile; m.onBeforeCompile = s => { old(s); s.uniforms.uWet = wet; s.fragmentShader = 'uniform float uWet;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float pud = smoothstep(.1, .8, sin(vMapUv.x * 2.1 + sin(vMapUv.y * 1.3) * 1.4) * sin(vMapUv.y * 2.7 + sin(vMapUv.x * .9) * 1.7) + .12); diffuseColor.rgb *= mix(1., mix(.6, .4, pud), uWet);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, mix(.4, .05, pud), uWet);').replace('#include <normal_fragment_maps>', 'vec3 nFlat = normal;\n#include <normal_fragment_maps>\n normal = normalize(mix(normal, nFlat, uWet * mix(.35, .96, pud)));'); }; m.customProgramCacheKey = () => 'wetroad'; }
  M.glass = new THREE.MeshStandardMaterial({ color:0x0c1418, roughness:.04, metalness:.6, transparent:true, opacity:.26, depthWrite:false, envMapIntensity:2.2 });
  const leafMat = (key, twoSides = true) => { const m = lam(key === 'flag' ? null : T.plants, { color:key === 'flag' ? 0xffffff : 0xb4aea2, alphaTest:key === 'flag' ? 0 : .42, side:twoSides ? THREE.DoubleSide : THREE.FrontSide }); m.onBeforeCompile = s => { s.uniforms.uWind = wind.uWind; s.vertexShader = 'uniform vec4 uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${LEAF} vColor.a = 1.;`); if (key !== 'flag') s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', 'normal *= faceDirection; \n#include <lights_fragment_begin>').replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * .1;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'leaf' + key; return m; };
  M.leaf = leafMat('leaf'); M.flag = leafMat('flag');

  // real trees: only their places are kept here, nature.js draws them
  const grove = [], NONE = { tube() {}, quad() {} }, oak = (B, k, rnd, x, y, z, h, kind) => { tree(NONE, k, rnd, x, y, z, h, kind); const q = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758) % 1; grove.push([x, y - .1, z, h * (kind ? 1.12 : 1.22), kind ? 2 : q < .55 ? 0 : 1, q * 40]); };
  // roads and pavements
  const flat = (k, x0, x1, z0, z1, y, s, col) => { for (let x = x0; x < x1 - .01; x += 24) for (let z = z0; z < z1 - .01; z += 24) { const a = Math.min(x + 24, x1), b = Math.min(z + 24, z1); B.quad(k, [x, y, b], [a, y, b], [a, y, z], [x, y, z], [x / s, -b / s, a / s, -z / s], col); } };
  flat('road', -96, 96, -5, 5, 0, 5); flat('road', -96, 96, 43.5, 52.5, 0, 5);
  for (const x of [-50, 0, 50]) { flat('road', x - 4, x + 4, 5, 43.5, 0, 5); flat('road', x - 4, x + 4, 52.5, 74, 0, 5); flat('road', x - 4, x + 4, x ? -26 : -36, -5, 0, 5); }
  for (const s of [[-96, -4], [4, 96]]) flat('mud', s[0], s[1], -36, -26, 0, 4); for (const x of [-50, 50]) flat('mud', x - 4, x + 4, -26.01, -26, 0, 4);
  BX.forEach(([a, b], i) => BZ.forEach(([c, d], j) => {
    const yard = j === 1 && i === 0; if (j === 1 && i === 3) for (const [p, q, r, s] of [[a, BATH[0], c, d], [BATH[1], b, c, d], [BATH[0], BATH[1], c, BATH[2]], [BATH[0], BATH[1], BATH[3], d]]) flat('pave', p, q, r, s, KERB, 2.4, [1.05, 1, .92]); else flat(yard ? 'market' : 'pave', a, b, c, d, KERB, yard ? 5 : 2.4);
    for (const [p, q, r, s] of [[a, d, b, d], [b, d, b, c], [b, c, a, c], [a, c, a, d]]) B.quad('wall', [p, 0, q], [r, 0, s], [r, KERB, s], [p, KERB, q], undefined, (Math.floor((p + q) / 3) % 2) ? [.8, .8, .78] : [.8, .8, .78]);
  }));
  const white = [.86, .86, .82], yellow = [.88, .66, .16], line = (x0, x1, z0, z1, c = white) => B.quad('paint', [x0, .006, z1], [x1, .006, z1], [x1, .006, z0], [x0, .006, z0], undefined, c);
  for (let x = -94; x < 94; x += 6) if ([-50, 0, 50].every(c => Math.abs(x + 1.5 - c) > 7)) { line(x, x + 3, -.07, .07); line(x, x + 3, 47.93, 48.07); }
  for (const [a, b] of BX) for (const z of [-4.75, 4.6]) line(a + 3, b - 3, z, z + .12, yellow);
  for (const x of [-50, 0, 50]) { for (let z = 8; z < 40; z += 6) line(x - .07, x + .07, z, z + 3); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { line(x + s * 5.4 - 1.1, x + s * 5.4 + 1.1, -4.5 + i * 1.2, -3.9 + i * 1.2); } }

  // shops
  const row = (i, z, oz, cells, gap, names = []) => { const [a, b] = BX[i], n = cells.length, w = (b - a - 1 - (gap >= 0 ? 4.4 : 0)) / n; let x = a + .5; cells.forEach((c, k) => { if (k === gap) x += 4.4; shop(B, box, rnd, c, x + w / 2, z, 0, oz, w - .02, 8.6, names[k], (k === 0 ? -1 : k === n - 1 ? 1 : 0) * oz, '', (k === gap - 1 ? 1 : k === gap ? -1 : 0) * oz); x += w; }); };
  row(0, -8, 1, [0, 12, 6, 14, 3], 3); row(1, -8, 1, [2, 13, 8, 1, 4], 2, [undefined, 0]); row(2, -8, 1, [9, 6, 11, 0, 1], 3); row(3, -8, 1, [15, 2, 13, 6, 7], 2);
  row(1, 8, -1, [6, 14, 1, 15, 9], 3); row(2, 8, -1, [10, 2, 5, 12, 3], 2); row(1, 40.5, 1, [0, 3, 10, 5, 11], 2); row(2, 40.5, 1, [4, 7, 8, 13, 1], 3);
  row(0, 55.5, -1, [7, 9, 3, 1, 12], 2); row(1, 55.5, -1, [5, 11, 4, 8, 15], 3); row(2, 55.5, -1, [2, 6, 14, 5, 10], 2); row(3, 55.5, -1, [1, 3, 7, 4, 13], 2);

  // helper walls
  const wall = (k, x, z, w, h, d = .2, yaw = 0, o = {}) => { const y = height(x, z); B.box(k, x, y, z, w, h, d, { yaw, s:o.s || 3, col:o.col, low:.7 }); const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)); box(x - (w * c + d * s) / 2, x + (w * c + d * s) / 2, z - (w * s + d * c) / 2, z + (w * s + d * c) / 2, y + h); };
  /** Paper on a wall: 0 film, 1 music, 2 lottery. yaw 0 looks along +z. */
  const poster = (i, x, y, z, yaw, h = 1.35) => { const w = h * .333, c = Math.cos(yaw) * w, q = Math.sin(yaw) * w, u = i / 3 + .001; B.quad('poster', [x - c, y, z + q], [x + c, y, z - q], [x + c, y + h, z - q], [x - c, y + h, z + q], [u, .004, u + .331, .996], [.82, .8, .76]); };
  const shed = (x, z, w, d, h, yaw = 0, open = 0) => {      // tin roof on posts, tin or board walls
    const y = height(x, z), C = Math.cos(yaw), Q = Math.sin(yaw), P = (l, u, o) => [x + l * C + o * Q, y + u, z - l * Q + o * C];
    for (const l of [-1, 1]) for (const o of [-1, 1]) { const p = P(l * w / 2, 0, o * d / 2); B.tube('bark', p, P(l * w / 2, o > 0 ? h : h + .7, o * d / 2), .07, .06, { n:6, col:[.7, .6, .45] }); box(p[0] - .08, p[0] + .08, p[2] - .08, p[2] + .08, y + h); }
    for (const e of [0, 1]) { const q = [P(-w / 2 - .4, h, d / 2 + .5), P(w / 2 + .4, h, d / 2 + .5), P(w / 2 + .4, h + .75, -d / 2 - .5), P(-w / 2 - .4, h + .75, -d / 2 - .5)]; B.quad('iron', ...(e ? [q[1], q[0], q[3], q[2]] : q), [0, 0, w / 2.4, d / 2.4], e ? [.42, .4, .38] : [1.1, 1.02, .95]); }
    const k = rnd() < .5 ? 'iron' : 'crateboard'; const bk = P(0, 0, -d / 2); if (!open) wall('iron', bk[0], bk[2], w, h, .08, yaw, { s:2.4 });
  };
  // market yard: tin sheds, boards, crates (this is where the gang keeps its loot)
  const [YX, YZ] = YARD; for (const [x, z, w, d, y, o] of [[-88, 12, 7, 4, 0], [-78, 11.5, 6, 4, 0, 1], [-89, 25, 6, 4.5, 1.571], [-88.5, 36, 7, 4.5, 1.571], [-74, 38, 8, 4, Math.PI], [-61, 37.5, 6, 4, Math.PI, 1], [-60, 13, 5, 4, 0, 1]]) shed(x, z, w, d, 2.5, y, o);
  for (const [x, z, w, y] of [[-70, 18, 6, 0], [-82, 20, 5, 1.571], [-66, 27, 5, 1.571], [-76, 29, 6, 0], [-58.5, 22, 4.5, 1.571]]) { const wood = rnd() < .5; wall(wood ? 'board' : 'shed', x, z, w, 2.1, .1, y, { s:wood ? 1.8 : 2.6 }); }
  for (const [a, b, c, d] of [[-95.8, 5.4, -95.8, 43], [-95.8, 43, -54.4, 43]]) { const L = Math.hypot(c - a, d - b); wall('shed', (a + c) / 2, (b + d) / 2, a === c ? .1 : L, 2.6, a === c ? L : .1, 0, { s:2.6 }); }
  for (const [x, z, w] of [[-90, 5.4, 11], [-73, 5.4, 11], [-59, 5.4, 9]]) { wall('shed', x, z, w, 2.3, .1, 0, { s:2.6 }); [0, 2, 1, 0].forEach((n, i) => { if (Math.abs(i - 1.5) * 1.15 < w / 2 - 1) poster((n + (x < -80 ? 1 : 0)) % 3, x - 1.7 + i * 1.02, .75 + (i % 2) * .06, z - .06, Math.PI, 1.25); }); }
  // courts behind the shops
  for (const [x, z] of [[-34, 24], [-16, 27], [16, 23], [34, 27]]) { shed(x, z, 5.5, 3.6, 2.4, rnd() < .5 ? 0 : 1.571, 1); wall('mural', x + 6, z - 3, 4, 1.5, .22, rnd() < .5 ? 0 : 1.571, { s:1.5 }); }
  // temple: white wall with an open gate, dagoba inside
  let lathe, domeMat;
  { const [a, b] = BX[3], c = 5.6, d = 43; for (const [x, z, w, l] of [[(a + .6 + 72.6) / 2, c, 72.6 - a - .6, .4], [(77.4 + b - .6) / 2, c, b - .6 - 77.4, .4], [(a + b) / 2, d, b - a - 1, .4], [a + .6, (c + d) / 2, .4, d - c], [b - .6, (c + d) / 2, .4, d - c]]) { B.box('eleph', x, KERB, z, w, 2.1, l, { s:2.1, low:.82, top:false, col:[1.08, 1.06, 1.02] }); B.box('white', x, KERB + 2.1, z, w + .2, .16, l + .25, { s:4 }); box(x - w / 2, x + w / 2, z - l / 2, z + l / 2, 4); }
    for (const s of [-1, 1]) { B.box('white', 75 + s * 2.6, KERB, c - .1, .9, 3.6, .9, { s:4 }); B.box('white', 75 + s * 2.6, KERB + 3.6, c - .1, 1.2, .2, 1.2, { s:4 }); } B.box('mural', 75, KERB + 3.9, c - .1, 7, .8, .7, { s:1.6 }); B.box('white', 75, KERB + 4.7, c - .1, 7.4, .14, 1, { s:4 }); for (const s of [-1, 1]) { B.box('bark', 75 + s * 2.1, KERB, c + 1.05, .12, 3, 2.05, { s:2, col:[.55, .33, .18] }); box(75 + s * 2.1 - .08, 75 + s * 2.1 + .08, c, c + 2.1, 3); }
    const prof = [[11, 0], [11, .8], [10.2, .8], [10.2, 1.5], [9.4, 1.5], [9.4, 2.2], [8.6, 2.2]]; for (let i = 0; i <= 14; i++) { const t = i / 14 * 1.45; prof.push([8.3 * Math.cos(t) ** .82, 2.2 + 8.6 * Math.sin(t)]); } prof.push([1.9, 10.8], [1.9, 12.4], [2.1, 12.4], [2.1, 12.7], [.95, 12.7], [.85, 13.2], [.12, 17.4], [0, 18.2]);
    lathe = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), 40); const g = new THREE.Mesh(lathe, new THREE.MeshStandardMaterial({ color:0xf4f1e8, roughness:.55, map:T.plaster, envMapIntensity:.8 })); domeMat = g.material; T.plaster.repeat.set(1, 1); g.position.set(75, KERB, 25); g.updateMatrix(); g.matrixAutoUpdate = false; town.add(g); oak(B, '|t', rnd, 60, KERB, 34, 11, 0); }
  // ends of the roads
  for (const s of [-1, 1]) for (const z of [0, 48]) { wall('iron', s * 95.6, z, .15, 3, 10, 0, { s:2.4, col:[.95, .85, .55] }); for (let i = -1; i < 2; i++) { prop('barrier', s * 93.6, z + i * 2.6, 1.571); box(s * 93.6 - .35, s * 93.6 + .35, z + i * 2.6 - .8, z + i * 2.6 + .8, .85); } }
  for (const s of [-1, 1]) box(s > 0 ? 95.8 : -96.6, s > 0 ? 96.6 : -95.8, -49, -26, 1.2); for (const s of [[-96, -3.4], [3.4, 96]]) { box(s[0], s[1], -37, -35.6, 1.0); box(s[0], s[1], -48.6, -47.4, 1.2); }
  for (const x of [-50, 50]) { wall('old', x, -25.8, 8, 2, .3); for (const i of [0, 1, 2]) poster(i, x - 1.4 + i * 1.3, .4, -25.64, 0); } for (const x of [-50, 50]) { wall('old', x, 73.8, 8, 2.4, .3); for (const i of [0, 1, 2]) poster(2 - i, x - 1.5 + i * 1.4, .5, 73.64, Math.PI, 1.5); }

  // poles, wires, lamps
  const wires = [], wire = (a, b, sag) => { let p = null; for (let i = 0; i <= 10; i++) { const t = i / 10, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; if (p) wires.push(...p, ...q); p = q; } };
  const poles = [-90, -58, -26, 20, 58, 90]; poles.forEach((x, i) => { prop('pole', x, -5.7, 1.571, 1.18); box(x - .15, x + .15, -5.85, -5.55, 8); if (i) for (const o of [-.7, 0, .7]) for (const y of [6.95, 5.6]) wire([poles[i - 1], y, -5.7 + o], [x, y, -5.7 + o], .7); wire([x, 6.4, -5.7], [x + 5, 5.4, 8], .4); wire([x, 6.4, -5.7], [x - 4, 5.6, -8], .2); });
  const lampAt = (x, z, oz) => { B.tube('metal', [x, 0, z], [x, 6.4, z], .08, .055, { n:6 }); B.tube('metal', [x, 6.3, z], [x, 6.8, z + oz * 1.7], .04, .035, { n:5 }); B.box('metal', x, 6.72, z + oz * 1.9, .22, .1, .6, { col:[1.2, 1.2, 1.2] }); box(x - .1, x + .1, z - .1, z + .1, 6); };
  for (const x of [-80, -40, -14, 12, 40, 80]) lampAt(x, 5.5, -1); for (const x of [-70, -30, 30, 70]) lampAt(x, 43, 1);
  const wm = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)), new THREE.LineBasicMaterial({ color:0x15181a })); town.add(wm);
  // bunting over the road
  const FC = [[.9, .2, .15], [.98, .72, .1], [.15, .5, .28], [.95, .95, .9], [.1, .32, .62]]; for (const [x, z0, z1, y] of [[-20, -7.6, 7.6, 6], [-12, -7.6, 7.6, 6.2], [24, -7.6, 7.6, 6.1], [32, -7.6, 7.6, 6]]) for (let i = 0; i < 22; i++) { const t = (i + .5) / 22, z = z0 + (z1 - z0) * t, yy = y - 1.1 * 4 * t * (1 - t), c = FC[i % 5]; B.quad('flag', [x, yy - .42, z - .13], [x, yy - .42, z + .13], [x, yy, z + .2], [x, yy, z - .2], undefined, c, null, [.9, .9, 0, 0]); }

  // street things
  for (const [n, x, z, y, r] of [['car', -36, -4.1, 1.571, 1], ['car', 66, 3.7, 1.571, 1], ['car', -52.9, -16, 0, 1], ['car', 66, 45, 1.571, 1], ['cart', -39, -6.6, 0, .6], ['cart', 14, 6.4, 3.14, .6], ['cart', 26, 42, 0, .6], ['bin', -30, -7.3, .4, .3], ['bin', 9, 7.3, 2, .3], ['bin', 44.6, -7.2, 0, .3], ['bin', -60, -7.2, 1, .3], ['bags', -29.2, -7.4, 0, .3], ['bags', 10, 7.4, 1, .3], ['bags', -62, 41, 2, .3], ['bags', 45, 41.8, 2, .3], ['barrier', -53, 10, 0, .7], ['barrier', 5.5, -28, 0, .7], ['barrier', -5.5, -28, 0, .7]]) { prop(n, x, z, y); const s = n === 'car' ? [.95, 2.2] : n === 'barrier' ? [.8, .35] : [r, r], q = Math.abs(Math.sin(y)) > .7; box(x - s[q ? 1 : 0], x + s[q ? 1 : 0], z - s[q ? 0 : 1], z + s[q ? 0 : 1], height(x, z) + (n === 'car' ? 1.4 : n === 'cart' ? 1.2 : .85)); }
  for (const [n, x, z, y] of [['scooter', -44.5, -6.9, 1.4], ['scooter', 36, 6.9, -1.75], ['scooter', -11.5, 41.7, 1.65], ['bicycle', -27.4, -7.35, 1.5], ['bicycle', 18.5, 7.35, -1.62], ['bicycle', 60, -7.3, 1.5], ['bicycle', 27.8, 41.4, -1.5], ['foodcart', 32, -6.7, 0], ['foodcart', -47, 6.6, 3.14]]) { prop(n, x, z, y); const a = n === 'foodcart' ? .85 : .9, b = n === 'foodcart' ? .7 : .28; box(x - a, x + a, z - b, z + b, height(x, z) + 1.05); }
  for (const [x, y, z, a] of [[-44.2, 4.4, -7.75, 0], [-8, 4.6, -7.75, 0], [22, 4.3, -7.75, 0], [70, 4.5, -7.75, 0], [18, 4.4, 7.8, 3.14], [-22, 4.6, 7.8, 3.14]]) prop('ac', x, z, a, 1, y);
  for (const [x, z, r] of [[-86, 18, 0], [-86.6, 17.3, .5], [-72, 34, 1], [-72, 33.1, 1.2], [-64, 20, .3], [-92, 30, 1.6], [-40, 22, 0], [-20, 32, .7], [28, 20, .4], [38, 32, 0], [-34, -107, .5], [-22, -112, 1.1], [-38, -100, .1]]) { prop('crate', x, z, r); if (rnd() < .5) prop('crate', x, z, r + .3, 1, height(x, z) + .46); box(x - .5, x + .5, z - .5, z + .5, height(x, z) + .9); }
  for (const [x, z, r] of [[-79, 21, 0], [-79.5, 21.8, 1], [-60, 30, .4], [-35, 26, 0], [15, 26, 2], [35, 24, .2], [-19, 24, .6]]) { prop('carton', x, z, r, 1.3); }
  // plants in town
  for (const [x, z, h] of [[-56, 8, 9], [-68, 32, 8], [-92, 41, 10], [-82, 32, 8.5], [-25, 22, 9], [-42, 30, 8], [12, 33, 9.5], [41, 20, 8.5], [58, 10, 9], [92, 10, 10], [90, 38, 9]]) { palm(B, '|t', rnd, x, KERB, z, h); box(x - .2, x + .2, z - .2, z + .2, 6); }
  for (const [x, z] of [[-57, 34], [-58.4, 35.4], [-56.6, 36.4], [-84, 40.6], [-82, 41.4], [-37, 33], [-9, 22], [-8, 33], [9, 21], [21, 34], [42, 34], [-94, 9], [-93, 11]]) banana(B, '|t', rnd, x, KERB, z, 1 + rnd() * .5);
  for (const [x, z, h] of [[-26, 33, 8], [27, 32, 8], [-64, 41, 7]]) { oak(B, '|t', rnd, x, KERB, z, h, 1); box(x - .3, x + .3, z - .3, z + .3, 5); }
  for (let i = 0; i < 60; i++) { const x = -95 + rnd() * 190, z = -35.4 + rnd() * 8; if (Math.abs(x) < 6) continue; if (i % 5 === 0) { const h = 6 + rnd() * 4; rnd() < .5 ? palm(B, '|n', rnd, x, 0, z, h) : oak(B, '|n', rnd, x, 0, z, h, 0); box(x - .25, x + .25, z - .25, z + .25, 6); } else if (i % 5 === 1) banana(B, '|n', rnd, x, 0, z, 1.2); else for (const a of [0, 1.571]) card(B, 'leaf|n', x, -.05, z, a + rnd(), 0, 1.5, .75, AT.grass, [.95, 1, .8], [0, 1, 0], 0, .5); }

  // canal and bridge
  for (const s of [-1, 1]) for (let x = -96; x < 96; x += 24) { const z0 = s > 0 ? -36 : -48, z1 = s > 0 ? -39 : -45; if (s > 0) B.quad('mud|w', [x + 24, -1.6, z1], [x, -1.6, z1], [x, 0, z0], [x + 24, 0, z0], [x / 4, 0, x / 4 + 6, 1], [.75, .7, .6], [0, .8, -.6]); else B.quad('mud|w', [x, -1.6, z1], [x + 24, -1.6, z1], [x + 24, 0, z0], [x, 0, z0], [x / 4, 0, x / 4 + 6, 1], [.75, .7, .6], [0, .8, .6]); }
  const wnm = T.dirtN.clone(); wnm.repeat.set(40, 3); const water = new THREE.Mesh(new THREE.PlaneGeometry(196, 11).rotateX(-1.5708), new THREE.MeshStandardMaterial({ color:0x31473d, roughness:.1, metalness:0, normalMap:wnm, normalScale:new THREE.Vector2(.22, .22), envMapIntensity:1.5 })); water.position.set(0, -.85, -42); town.add(water);
  flat('pave|w', -3.2, 3.2, -48.4, -35.6, .1, 2.4, [.85, .82, .78]); for (const s of [-1, 1]) { B.box('white|w', s * 3.1, .1, -42, .3, .95, 13, { s:3, col:[.85, .83, .78] }); box(s * 3.1 - .15, s * 3.1 + .15, -48.5, -35.5, 1.05); for (let i = 0; i < 3; i++) B.box('white|w', s * 2.4, -2, -38.5 - i * 3.5, .8, 2, .8, { col:[.6, .58, .52] }); B.box('white|w', s * 3.25, -.5, -42, .1, .62, 13, { col:[.7, .68, .62] }); }

  // forest floor
  const GX = 47, GZ = 52, cell = 3, fg = new THREE.PlaneGeometry(GX * cell, GZ * cell, GX, GZ).rotateX(-1.5708).translate(0, 0, -48 - GZ * cell / 2), fp = fg.attributes.position, mix = new Float32Array(fp.count * 3);
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i), o = offPath(x, z); fp.setY(i, z > -48.1 ? 0 : height(x, Math.min(z, -48.01))); mix[i * 3] = 1 - smooth(-.8, 1.8, o + Math.sin(x * 1.3) * .5 + Math.sin(z * 1.7) * .5); mix[i * 3 + 1] = smooth(.15, .7, Math.sin(x * .19 + 2) * Math.sin(z * .23) * .5 + .4); mix[i * 3 + 2] = .8 + .2 * Math.sin(x * .7) * Math.cos(z * .6); }
  fg.setAttribute('mixer', new THREE.BufferAttribute(mix, 3)); fg.computeVertexNormals(); const fu = fg.attributes.uv; for (let i = 0; i < fp.count; i++) fu.setXY(i, fp.getX(i) / 3.4, fp.getZ(i) / 3.4);
  M.floor = new THREE.MeshLambertMaterial({ map:T.leaves, color:0xcdc6ba }); M.floor.onBeforeCompile = s => { s.uniforms.tB = { value:T.dirt }; s.uniforms.tC = { value:T.mud }; s.vertexShader = 'attribute vec3 mixer; varying vec3 vMix;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMix = mixer;'); s.fragmentShader = 'uniform sampler2D tB, tC; varying vec3 vMix;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 mA = texture2D(map, vMapUv), mB = texture2D(tB, vMapUv * .8), mC = texture2D(tC, vMapUv * .7); float hh = dot(mA.rgb, vec3(.6)); vec4 mm = mix(mA * 1.25, mC, smoothstep(.35, .65, vMix.y + hh - .25)); mB.rgb = mix(mB.rgb, vec3(dot(mB.rgb, vec3(.4, .45, .15))), .32); diffuseColor.rgb *= mix(mm, mB, smoothstep(.3, .7, vMix.x + (hh - .2) * .6)).rgb * vMix.z;'); };
  const floor = new THREE.Mesh(fg, M.floor); woods.add(floor);

  // forest plants, in 36 m patches
  const patch = (x, z) => `|f${Math.floor((x + 72) / 36)}_${Math.floor((z + 204) / 36)}`, spots = []; let tries = 0;
  while (spots.length < 175 && tries++ < 6000) { const x = (rnd() - .5) * 136, z = -51 - rnd() * 148; if (offPath(x, z) < 1.6 || spots.some(s => (s[0] - x) ** 2 + (s[1] - z) ** 2 < 26)) continue; spots.push([x, z]); }
  for (const [x, z] of spots) { const k = patch(x, z), y = height(x, z), r = rnd(), near = offPath(x, z) < 14, h = 9 + rnd() * 6; if (r < .16) palm(B, k, rnd, x, y, z, 7 + rnd() * 4); else oak(B, k, rnd, x, y, z, h, r > .62 ? 1 : 0); box(x - .32, x + .32, z - .32, z + .32, y + 6, y - 1); if (!near) continue; }
  for (let i = 0; i < 950; i++) {
    const x = (rnd() - .5) * 130, z = -50 - rnd() * 146, o = offPath(x, z); if (o < .1 || (o > 22 && rnd() < .75)) continue; const k = patch(x, z), y = height(x, z) - .06, r = rnd(), g = .75 + rnd() * .35, c = [g, g, g * .85], up = [0, 1, 0], q = rnd() * 3;
    if (r < .4) for (const a of [0, 1.05, 2.1]) card(B, 'leaf' + k, x, y, z, q + a, 0, 1.3 + rnd() * .6, .6 + rnd() * .5, AT.grass, c, up, 0, .45); else if (r < .66) for (const a of [0, 1.571]) card(B, 'leaf' + k, x, y, z, q + a, 0, 1.6 + rnd() * .5, .8, rnd() < .5 ? AT.fern1 : AT.fern2, c, up, 0, .3);
    else if (r < .78) for (const a of [0, 1.571]) card(B, 'leaf' + k, x, y, z, q + a, 0, 1.9, 1.9 + rnd() * .8, AT.pach, c, up, 0, .5); else if (r < .88) for (const a of [0, 1.571]) card(B, 'leaf' + k, x, y, z, q + a, 0, .6, 1.2, AT.nettle, c, up, 0, .4); else if (r < .94) banana(B, k, rnd, x, y, z, .9 + rnd() * .7); else for (const a of [0, 1.571]) card(B, 'leaf' + k, x, y, z, q + a, 0, 1.4, .8, AT.twig, c, up, 0, .5);
  }
  for (let i = 0; i < 30; i++) { const x = (rnd() - .5) * 110, z = -54 - rnd() * 136, o = offPath(x, z); if (o < .7) continue; const n = ['boulder', 'rock', 'rockb', 'log', 'stump'][i % 5], s = .7 + rnd() * .7; prop(n, x, z, rnd() * 6.28, s, height(x, z) - .15); if (n !== 'stump') { const w = .8 * s; box(x - w, x + w, z - w, z + w, height(x, z) + .8 * s); } }
  // camp
  const [CX, CZ] = CAMP, [RX0, RZ0] = RUINS; shed(CX - 9, CZ - 6, 8, 5, 2.6, .5); shed(CX + 9, CZ - 7, 6, 4.5, 2.5, -.6); prop('tent', CX - 2, CZ - 12.5, 0, .85); box(CX - 6.2, CX + 2.2, CZ - 14.6, CZ - 10.4, height(CX - 2, CZ - 12.5) + 2.6);
  { const x = CX - 12, z = CZ + 8, y = height(x, z); prop('tower', x, z, 1.571); for (const a of [-1.4, 1.4]) for (const b of [-1.4, 1.4]) box(x + a - .25, x + a + .25, z + b - .25, z + b + .25, y + 4.5); box(x - 1.6, x + 1.6, z - 1.6, z + 1.6, y + 5.6, y + 4.4); }
  prop('camonet', CX + 6, CZ - .6, 0); box(CX + 2.6, CX + 9.4, CZ - 3.6, CZ + 2.3, height(CX + 6, CZ) + 2.3); for (const [x, z, h, r] of [[4.6, .8, 0, .1], [5.2, .9, 0, .2], [4.9, .8, .46, .5], [7, -.4, 0, 1], [7.6, -.2, 0, 1.2], [7.3, -.4, .46, .9], [5.8, -1.8, 0, .3], [6.5, -1.9, 0, .1]]) prop('crate', CX + x, CZ + z, r, 1, height(CX + x, CZ + z) + h);   // the bullets store: nobody walks under the net
  for (const [x, z, s] of [[CX - 4, CZ + 12, 1], [RX0 - 9, RZ0 + 11, -1]]) { const y = height(x, z); prop('sandbags', x, z, s > 0 ? 0 : Math.PI, 1, y - .04); box(x - 1.75, x + 1.75, z + s * 1.45 - .33, z + s * 1.45 + .33, y + 1.05); for (const a of [-1.42, 1.42]) box(x + a - .33, x + a + .33, z - (s > 0 ? 1.1 : 1.45), z + (s > 0 ? 1.45 : 1.1), y + 1.05); }
  for (let i = 1; i < PATH.length; i++) for (const s of [-1, 1]) { const [ax, az] = PATH[i - 1], [bx, bz] = PATH[i], l = Math.hypot(bx - ax, bz - az), x = (ax + bx) / 2 + (bz - az) / l * 3.9 * s, z = (az + bz) / 2 - (bx - ax) / l * 3.9 * s; if (z < -54 && offPath(x, z) > 1.2) prop('bananatree', x, z, i * 2.1 + s, .8, height(x, z) - .08); }
  for (const [x, z, w, y] of [[-6, 6, 4.5, 0], [5, 8, 4, .5], [9, 1, 4, 1.571], [-12, 3, 4, 1.571], [1, -2, 3.5, 0]]) wall('iron', CX + x, CZ + z, w, 1.5, .1, Math.round(y / 1.571) * 1.571, { s:1.8 });
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, x = CX + Math.cos(a) * 16.6, z = CZ + Math.sin(a) * 16.6; if (offPath2(x, z) < 3.2) continue; for (let j = 0; j < 4; j++) { const b = a + j * .036, X = CX + Math.cos(b) * 16.6, Z = CZ + Math.sin(b) * 16.6, y = height(X, Z); B.tube('bark', [X, y - .2, Z], [X + (rnd() - .5) * .12, y + 1.9 + rnd() * .4, Z + (rnd() - .5) * .12], .1, .07, { n:5, col:[.72, .6, .44] }); } box(x - .9, x + .9, z - .9, z + .9, height(x, z) + 1.9); }
  // ruins: stone pillars on a platform, like the old kings' cities
  const [RX, RZ] = RUINS; B.box('stone', RX, 0, RZ - 4, 15, .5, 13, { s:3 }); solid.add(RX - 7.5, RX + 7.5, RZ - 10.5, RZ + 2.5, .5); B.box('stone', RX, 0, RZ + 2.9, 4, .25, .9, { s:3 }); solid.add(RX - 2, RX + 2, RZ + 2.4, RZ + 3.4, .25);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = RX - 6.3 + i * 4.2, z = RZ - 9.6 + j * 3.7, h = rnd() < .3 ? 1.1 + rnd() : 3 + rnd() * .7, tx = (rnd() - .5) * .22, tz = (rnd() - .5) * .22; B.box('stone', x, .5, z, .52, h, .52, { yaw:(rnd() - .5) * .2, s:2, low:.75 }); if (h > 2.6) B.box('stone', x + tx, .5 + h, z + tz, .8, .28, .8, { s:2 }); box(x - .3, x + .3, z - .3, z + .3, .5 + h); }
  for (const [x, z, w, h, y] of [[-12, 6, 5, 1.1, 0], [11, 7, 5, 1, 0], [-13, -8, 5, 1.6, 1.571], [13, -7, 5, 1.4, 1.571], [0, 11, 3.5, .95, 0]]) wall('stone', RX + x, RZ + z, w, h, .6, y, { s:2.4 });

  // the south, the water and the new stairs
  const S2 = buildSouth({ shop, leaf, B, solid, M, T, rnd, prop, palm, banana, tree:oak, grove, card, AT, height, group, town, woods, std, shed, roofs:box.roofs }), { south, far, rail } = S2, { east, west } = rail;
  for (const [x, y, z, s] of S2.hang) { const m = new THREE.Mesh(lathe, domeMat); m.position.set(x, y, z); m.scale.setScalar(s); m.updateMatrix(); m.matrixAutoUpdate = false; m.castShadow = s < 1; (s < 1 ? south : far).add(m); }

  // a bus at the stand by the old market, a lorry on the way to Station Road
  const car = vehicles(T.vehicles); for (const [k, x, z, yaw] of [['bus', -73, 3.5, 1.5708], ['lorry', -2.75, 29, 0], ['lorry', 87, 50.4, -1.5708]]) { const v = car(k), q = yaw !== 0; v.mesh.position.set(x, 0, z); v.mesh.rotation.y = yaw; v.mesh.updateMatrix(); v.mesh.matrixAutoUpdate = false; town.add(v.mesh); const a = q ? v.hl : v.hw, b = q ? v.hw : v.hl; box(x - a, x + a, z - b, z + b, v.h); }

  // things from scans
  const near = [], byName = new Map(); for (const p of put) { if (!byName.has(p[0])) byName.set(p[0], []); byName.get(p[0]).push(p); }
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), UP = V(0, 1, 0), REACH = { scooter:48, bicycle:42, foodcart:70, bananatree:55, sandbags:60, tower:75, tent:70, camonet:65 }; let done = 0;   // REACH: detailed things, each on its own and only drawn when near
  const single = (n, g, list) => { for (const p of list) g.traverse(o => { if (!o.isMesh) return; const c = new THREE.Mesh(o.geometry, o.material); c.matrixAutoUpdate = false; c.matrix.compose(V(p[1], p[2], p[3]), qq.setFromAxisAngle(UP, p[4]), V(p[5], p[5], p[5])).multiply(o.matrixWorld); o.material.envMapIntensity = .7; c.castShadow = c.receiveShadow = true; c.visible = false; (p[1] > 190 ? east : p[1] < -190 ? west : p[3] > 74 ? south : p[3] > -49 ? town : woods).add(c); near.push([c, p[1], p[3], REACH[n] ** 2]); }); };
  await Promise.all([...byName].map(async ([n, list]) => { const g = await loadStory(n); if (REACH[n]) single(n, g, list); else for (const [grp, ps] of [[east, list.filter(p => p[1] > 190)], [west, list.filter(p => p[1] < -190)], [south, list.filter(p => p[3] > 74 && Math.abs(p[1]) <= 190)], [town, list.filter(p => p[3] > -49 && p[3] <= 74)], [woods, list.filter(p => p[3] <= -49)]]) if (ps.length) g.traverse(o => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, o.material, ps.length); ps.forEach((p, i) => im.setMatrixAt(i, m4.compose(V(p[1], p[2], p[3]), qq.setFromAxisAngle(UP, p[4]), V(p[5], p[5], p[5])).multiply(o.matrixWorld))); o.material.envMapIntensity = .7; im.castShadow = n !== 'ac'; im.receiveShadow = true; im.computeBoundingSphere(); im.matrixAutoUpdate = false; grp.add(im); }); report(.8 + .2 * ++done / byName.size); }));
  const cast = /^(rockstep|shop|eleph|mural|board|shed|wall|old|iron|bark|leaf|tiles|white|stone|leafless|flag)/, big = [];
  for (const k of B.m.keys()) { const mat = M[k.split('|')[0]]; if (!mat || !B.get(k).i.length) continue; const m = B.mesh(k, mat); m.name = k; m.castShadow = cast.test(k) || /^(lime|trim|hedge|shedskin|silk)/.test(k); m.receiveShadow = !/^(text|poster|leafless)/.test(k); m.geometry.computeBoundingSphere(); (/\|m$/.test(k) ? S2.estate.root : /\|e$/.test(k) ? east : /\|v$/.test(k) ? west : /\|s\d?$/.test(k) ? south : /\|c$/.test(k) ? far : /\|f/.test(k) || k === 'stone' ? woods : /^(bark|leafless|iron|board)$/.test(k) ? group : town).add(m); if (k.startsWith('text')) m.renderOrder = 2; big.push(m); }
  B.m.clear();
  function offPath2(x, z) { let d = 1e9; for (let i = 1; i < PATH.length; i++) d = Math.min(d, segD(x, z, PATH[i - 1], PATH[i])); return d; }
  // everything that grows, and the mountains
  const map = M.land.userData.own.image, sea = map.getContext('2d').getImageData(0, 0, map.width, map.height).data, shore = [];
  { const r = seeded(808); for (let i = 0; i < 46; i++) { const a = r() * 6.283, e = 1.03 + r() * .07, x = LAKE[0] + Math.cos(a) * LAKE[2] * e, z = LAKE[1] + Math.sin(a) * LAKE[3] * e; if (!(x > -50 && Math.abs(z - 122) < 9)) shore.push([x, z]); } for (let i = 0; i < 9; i++) { const a = 1.2 + i * .33; shore.push([POND[0] + Math.cos(a) * 11, POND[1] + Math.sin(a) * 11]); } for (let i = 0; i < 44; i++) { const z = 80 + r() * 70, q = i & 1 ? 1 : -1; let x = 226; while (Math.abs(x - 226) < 22 && countryY(x, z) < -12.05) x += q * .5; if (Math.abs(z - 116) > 7) shore.push([x + q * (r() * 2.4 - 1), z, 1 + r() * 1.3]); } for (let i = 0; i < 34; i++) { const x = (i & 1 ? 1 : -1) * (102 + r() * 250); if (Math.abs(x + 330) > 14) shore.push([x, i % 3 ? -49.6 : -34.6]); } for (let i = 0; i < 12; i++) shore.push([-398 - r() * 10, i < 6 ? 232 + r() * 60 : -20 - r() * 30]); }
  const wild = (x, z) => { if (x > -97 && x < 97 && z > -36.5 && z < 74.5) return 0; if (Math.abs(x) < 69 && z < -48.5 && z > -203) return offPath(x, z) < .5 ? 0 : 2; if (kept(x, z) || inEstate(x, z)) return 0; if (Math.abs(x) < 184 && z > 74 && z < 334) { if (z > STRIP[2] - 2 && z < STRIP[3] + 2 && Math.abs(x) < 154 || z > 76 && z < 89 || Math.abs(x) < 5.5 && z < 171) return 0; return x > -13 && x < 63 && z > 129 && z < 171 || Math.abs(z - 120) < 5.5 && x > -40 && x < 98 || Math.hypot(x - ROCK[0], z - ROCK[1]) < 19 ? 3 : 1; } if (x > 199 && x < 253 && z > 63 && z < 171) return railFree(x, z) && Math.abs(z - 116) < 9 ? 0 : 1; return railFree(x, z) || nearRoad(x, z) < 4.6 ? 0 : 1; };
  // the drawn ground is a net of points: plants must stand on the net, not on the perfect curve
  const net = (x, z) => { const [a, b, s, d] = x > 180 && x < 430 && z > -30 && z < 250 ? [180, -30, 5, .05] : x < -180 && x > -420 && z > 60 && z < 230 ? [-420, 60, 6, .05] : Math.abs(x) < 180 && z > 74 && z < 330 ? [-180, 74, 4, .035] : [0, 0, 0, 0]; if (!s) return height(x, z); const i = Math.floor((x - a) / s), j = Math.floor((z - b) / s), u = (x - a) / s - i, v = (z - b) / s - j, X = a + i * s, Z = b + j * s; return height(X, Z) * (1 - u) * (1 - v) + height(X + s, Z) * u * (1 - v) + height(X, Z + s) * (1 - u) * v + height(X + s, Z + s) * u * v - d; };
  const nature = await createNature({ net, T, load:loadStory, group, fog, trees:grove, height, water:waterAt, solid, wild, shore, few:!!globalThis.matchMedia?.('(pointer:coarse)').matches, colour(x, z, o) { if (x > 201 && x < 251 && z > 66 && z < 168) { o[0] = 88; o[1] = 105; o[2] = 50; return; } const i = clamp(Math.round((x / 1400 + .5) * 1024), 0, 1023), j = clamp(Math.round(((z - 60) / 1400 + .5) * 1024), 0, 1023), k = (j * 1024 + i) * 4; o[0] = sea[k]; o[1] = sea[k + 1]; o[2] = sea[k + 2]; } });
  const cityTree = (k, far) => { const list = far ? [[farShape(k).clone(), skins.far([33, 40])]] : treeParts(nature.models[k], skins, false); return list.map(([g, m]) => new THREE.Mesh(g.scale(10, 10, 10), m)); }, skins = treeSkins(T);
  // the glow round the sun
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms:{ uK:{ value:0 }, uC:{ value:new THREE.Color(1, .9, .7) } }, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, vertexShader:'varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader:'uniform float uK; uniform vec3 uC; varying vec2 vU; void main() { float d = length(vU), a = pow(max(0., 1. - d), 2.6) * .62 + exp(-d * 34.) * .9; gl_FragColor = vec4(uC * a * uK, 1.); }' })); halo.frustumCulled = false; halo.renderOrder = 5; group.add(halo);

  // dust in the sun, leaves in the forest
  const DN = 150, dp = new Float32Array(DN * 3).map(() => rnd() * 20), dg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), du = { uAt:{ value:V() }, uLeaf:{ value:0 }, uWind:wind.uWind }; const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms:du, transparent:true, depthWrite:false, vertexShader:'uniform vec3 uAt; uniform vec4 uWind; uniform float uLeaf; varying float vA; varying float vK; void main(){ vK = step(fract(position.x*7.13), uLeaf*.45); vec3 p = position; p.xz += uWind.xy*uWind.w*(.35+.5*vK); p.y -= uWind.w*mix(.08,.75,vK); p.x += sin(uWind.w*1.3+position.y*3.)*.4*vK; p = mod(p-uAt, 20.)-10.; p.y *= .35; vec4 m = viewMatrix*vec4(uAt+p,1.); vA = smoothstep(10.,5.,length(p.xz))*smoothstep(.6,1.6,-m.z); gl_Position = projectionMatrix*m; gl_PointSize = mix(26.,46.,vK)/max(.5,-m.z); }', fragmentShader:'varying float vA; varying float vK; void main(){ vec2 c = gl_PointCoord-.5; float d = length(vK>.5 ? vec2(c.x*2.1+c.y, c.y*1.2-c.x*.5) : c); if(d>.5) discard; gl_FragColor = vec4(mix(vec3(1.,.93,.78), vec3(.38,.31,.1), vK), vA*mix(.22*(1.-d*2.), .9, vK)); }' })); dust.frustumCulled = false; group.add(dust);

  // The sky's light goes only on materials that reflect it.
  let air = env; const glossy = new Set();
  const lit = root => (root.traverse(o => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial) { m.envMap = air; glossy.add(m); } }), root); lit(group);

  const way = new Way(solid), t = V(), tg = V(); let n = 0, wt = 0; const lerp = (a, b, k) => a + (b - a) * k; let inCity = false;
  /** The sun's shadows follow you. */
  function shade(p, base) { const s = 46 / 1024;tg.copy(p); tg.x = Math.round(tg.x / s) * s; tg.z = Math.round(tg.z / s) * s; tg.y = p.y - base > 12 ? 0 : base; stage.camera.getWorldDirection(t); tg.x += Math.round(t.x * 11 / s) * s; tg.z += Math.round(t.z * 11 / s) * s; sun.target.position.copy(tg); sun.position.copy(tg).addScaledVector(toSun, 45); renderer.shadowMap.needsUpdate = n++ % 2 === 0; }
  const C = { fog0:new THREE.Color(0xadc0cd), fogC:new THREE.Color(0xb4bcc0), fogR:new THREE.Color(0x7d878d), sun0:new THREE.Color(0xffe6bd), sunC:new THREE.Color(0xdfe6ee), top0:new THREE.Color(0xc4daf5), topC:new THREE.Color(0xc2ccd6), low0:new THREE.Color(0x9a8468), lowC:new THREE.Color(0x75716a), lamp:new THREE.Color(0xfff1de), lamp2:new THREE.Color(0xcfc0ab), gold:new THREE.Color(0xff9c48), topG:new THREE.Color(0xa9b2d4), lowG:new THREE.Color(0xa87c50), fogG:new THREE.Color(0xe8c093), fogH:new THREE.Color(0xdde3dd), sunH:new THREE.Color(0xfff0d2) }; let mist = 0, lamps = 0, golden = 0, hazy = 0; const skyL = new THREE.Color();
  return {
    /** The light of the weather: all 0..1. */
    mood(cloud, rain, dark, flash, gold = 0, haze = 0) {
      gold *= 1 - cloud * .7; toSun.copy(noon).lerp(dusk, gold).normalize(); golden = gold; hazy = haze;
      sun.intensity = 4.6 * (1 - .84 * cloud) * (1 - .5 * dark); sun.color.copy(C.sun0).lerp(C.sunH, haze).lerp(C.gold, gold).lerp(C.sunC, cloud); fill.intensity = 2.1 * (1 + .3 * cloud + .4 * gold) * (1 - .34 * dark) + flash * 5; fill.color.copy(C.top0).lerp(C.topG, gold).lerp(C.topC, cloud); fill.groundColor.copy(C.low0).lerp(C.lowG, gold).lerp(C.lowC, cloud); if (lamps > .01) { fill.intensity *= 1 + .28 * lamps; fill.color.lerp(C.lamp, lamps); fill.groundColor.lerp(C.lamp2, lamps); } fog.color.copy(C.fog0).lerp(C.fogH, haze).lerp(C.fogG, gold).lerp(C.fogC, cloud).lerp(C.fogR, dark); mu.uFar.value.copy(fog.color); mu.uGold.value = gold; mu.uMist.value = haze * .8; const day = 1 - .84 * cloud; skyL.copy(fill.color).multiplyScalar(.3 * (1 - .34 * dark)); nature.light(toSun, sun.color, sun.intensity * .5, .9 * day, skyL, Math.max(haze * .5, cloud * .3, gold * .25), lerp(lerp(1900, 1250, Math.max(gold, cloud)), 420, Math.max(haze, rain))); halo.material.uniforms.uK.value = day * (.5 + .22 * gold + .3 * haze) * (1 - dark); halo.material.uniforms.uC.value.copy(sun.color); halo.scale.setScalar(150 + 110 * gold + 90 * haze); mist = Math.max(rain, dark * .6);
      mu.uCloud.value = cloud; mu.uLit.value = 1 - dark * .42 + flash * .9; dust.material.visible = rain < .1; const g = cloud > .55 ? env2 : gold > .5 ? env3 : env; if (g !== air) { for (const m of glossy) if (m.envMap === air) m.envMap = g; air = g; }
    },
    nature, group, solid, way, sun, env, lit, height, toSun, fog, car, T,
    /** Moving bumps for water. */
    waves() { const w = T.dirtN.clone(); w.wrapS = w.wrapT = THREE.RepeatWrapping; w.needsUpdate = true; return w; },
    /** One tree to copy many times. far: a light one for the distance. */
    plant(kind, seed) {
      const b = new Bake(), r = seeded(seed), k = ''; if (kind === 'palm') palm(b, k, r, 0, 0, 0, 9); else if (kind[0] === 't') return cityTree(+kind[1], false); else if (kind[0] === 'f') return cityTree(+kind[1], true); 
      return [...b.m.keys()].map(q => b.mesh(q, M[q]));
    },
    /** Height a pair of feet stands on, with crates and steps. */
    ground:(x, z, y) => Math.max(height(x, z), solid.top(x, z, y)),
    sight(a, b) { t.subVectors(b, a); const l = t.length(); t.multiplyScalar(1 / l); return solid.ray(a, t, l) >= l - .3; },
    /** base: height of the floor under you. */
    update(p, dt, base = 0) {
      const city = p.x > FAR && !!away.city; if (city !== inCity) { inCity = city; dust.visible = !city; if (city) { town.visible = woods.visible = south.visible = far.visible = false; for (const n of near) n[0].visible = false; } away.city?.show(city); stage.camera.far = city ? 3400 : 2700; stage.camera.updateProjectionMatrix(); }
      nature.update(p, stage.camera.position, city, roofed(p.x, p.y, p.z)); halo.position.copy(stage.camera.position).addScaledVector(toSun, 285); halo.lookAt(stage.camera.position);
      if (city) { sky.position.set(p.x, p.y * .985, p.z); rail.update(p, 0); const up = smooth(20, 220, p.y); fog.near = lerp(130, 420, up); fog.far = lerp(1250, 2350, up) * (1 - .62 * mist); fog.near *= 1 - .7 * mist; away.city.look(p, dt); return shade(p, base); }
      for (const n of near) n[0].visible = (n[1] - p.x) ** 2 + (n[2] - p.z) ** 2 < n[3];
      sky.position.set(p.x, p.y * .96, p.z); du.uAt.value.copy(p); S2.update(wt += dt, p); const leafy = smooth(-44, -60, p.z) * smooth(-190, -130, p.x); du.uLeaf.value = leafy; const high = smooth(7, 42, p.y), open = Math.max(smooth(70, 84, p.z), smooth(98, 112, Math.abs(p.x))); fog.near = lerp(lerp(45 - 27 * leafy, 90, open), 170, high); fog.far = lerp(lerp(260 - 110 * leafy, 980, open), 1500, high); town.visible = high > 0 || p.z > -100; woods.visible = high > 0 || p.z < 60 || open > 0 && p.z < 74; south.visible = high > 0 || p.z > -40; far.visible = high > 0 || open > 0 || p.z > 55 || p.z < -24 || Math.abs(p.x) > 58; rail.update(p, high, wt); S2.estate.update(wt, p, high); lamps += ((roofed(p.x, p.y, p.z) ? 1 : 0) - lamps) * Math.min(1, dt * 3.5); fog.near *= (1 - .6 * mist) * (1 - .72 * hazy); fog.far *= (1 - .42 * mist) * (1 - .4 * hazy) * (1 + .15 * golden); wnm.offset.x += dt * .015; wnm.offset.y += dt * .006; shade(p, base);
    },
    dispose() { away.city?.dispose(); scene.remove(group); group.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); o.dispose?.(); }); for (const k in T) T[k].dispose(); wnm.dispose(); S2.dispose(); env.dispose(); env2.dispose(); env3.dispose(); sc.map?.dispose(); },
  };
}
