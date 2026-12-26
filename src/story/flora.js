// Trees and bushes of Sri Lanka, grown from photographs: a trunk with limbs, leaf clusters cut from the same tree, and one picture for far away.
import * as THREE from 'three';
import { seeded } from './wind.js';
import { GARDEN } from './goodsmap.js';

/** Where each plant stands in flora.webp: left, bottom, right, top, width for a height of 1, how far the foot is from the middle. */
const RECT = {coconut: [0.001, 0.7471, 0.1621, 0.999, 0.6395, -0.02], kithul: [0.165, 0.7471, 0.3057, 0.999, 0.5581, -0.007], bamboo: [0.3086, 0.7471, 0.5239, 0.999, 0.8547, 0.004], jak: [0.5269, 0.7842, 0.7588, 0.999, 1.0795, -0.005], mangrove: [0.7617, 0.7891, 0.9858, 0.999, 1.0674, 0.007], mango: [0.001, 0.5293, 0.2471, 0.7441, 1.1455, -0.003], araliya: [0.25, 0.5566, 0.5273, 0.7441, 1.4792, 0.001], bo: [0.5303, 0.5586, 0.7959, 0.7441, 1.4316, -0.003], tea: [0.7988, 0.6387, 0.9756, 0.7441, 1.6759, -0.01], mara: [0.001, 0.3799, 0.2935, 0.5264, 1.9967, -0.003], flamboyant: [0.2964, 0.374, 0.5815, 0.5264, 1.8718, -0.005], fern: [0.5845, 0.3721, 0.8071, 0.5264, 1.443, 0.15], lantana: [0.8101, 0.376, 0.9956, 0.5264, 1.2338, -0.118], mana: [0.001, 0.1758, 0.1953, 0.3691, 1.0051, 0.005], reeds: [0.1982, 0.1758, 0.3638, 0.3691, 0.8561, -0.008], lotus: [0.3667, 0.1758, 0.5562, 0.3691, 0.9798, 0.048], bougainvillea: [0.5591, 0.2031, 0.7739, 0.3691, 1.2941, -0.085], vines: [0.7769, 0.208, 0.9629, 0.3691, 1.1545, 0.078], top0: [0.001, 0.0039, 0.1689, 0.1719, 1, 0], top1: [0.1719, 0.0039, 0.3398, 0.1719, 1, 0], top2: [0.3428, 0.0039, 0.5107, 0.1719, 1, 0], top3: [0.5137, 0.0039, 0.6816, 0.1719, 1, 0], top4: [0.6846, 0.0039, 0.8525, 0.1719, 1, 0]};
/** Tree kinds 5 and up. top: which crown from above. */
export const FLORA = [null, null, null, null, null, 'coconut', 'kithul', 'bamboo', 'jak', 'mangrove', 'mango', 'araliya', 'bo', 'mara', 'flamboyant'];
export const COCONUT = 5, KITHUL = 6, BAMBOO = 7, JAK = 8, MANGROVE = 9, MANGO = 10, ARALIYA = 11, BO = 12, RAIN = 13, FLAME = 14;
export const PLANTS = ['fern', 'lantana', 'mana', 'reeds', 'lotus', 'bougainvillea', 'vines'];
/** Garden bushes and flowers, from their own picture. Their numbers go on after PLANTS. */
export const BEDS = ['ixora', 'croton', 'copper', 'snowbush', 'murraya', 'cordyline', 'aralia', 'jasmine', 'graptoph', 'hibiscus', 'cosmos', 'periwinkle', 'marigold', 'torch', 'melastoma', 'sapling', 'watergrass', 'hyacinth'];
for (const n of BEDS) RECT[n] = [...GARDEN[n].slice(0, 5), 0];
const TOP = { coconut:[4, .64, .7], kithul:[4, .66, .55], jak:[0, .66, 1], mangrove:[0, .74, .95], mango:[0, .62, 1.05], araliya:[2, .62, 1.35], bo:[1, .62, 1.35], mara:[1, .7, 1.8], flamboyant:[3, .7, 1.7] };
/** cells of boughs.webp, where the trunk forks, how thick it is, the crown: middle, half width, half height, how far down it goes; clusters. */
const FORM = {
  mango:{ cell:[0, 1], fork:.3, r:.05, c:.6, w:.5, h:.33, low:-.72, n:52 }, jak:{ cell:[4, 5], fork:.36, r:.045, c:.63, w:.46, h:.32, low:-.6, n:50, fruit:1 },
  bo:{ bole:[.8, 1.6], cell:[2, 3, 14], fork:.38, r:.085, c:.62, w:.62, h:.32, low:-.5, n:60, root:1 }, araliya:{ cell:[6, 7], fork:.26, r:.042, c:.6, w:.62, h:.32, low:-.45, n:48 },
  mara:{ bole:[.62, 1.7], cell:[10, 11, 15], fork:.34, r:.055, c:.56, w:.86, h:.36, low:-.12, n:66 }, flamboyant:{ cell:[8, 9], fork:.34, r:.045, c:.55, w:.8, h:.38, low:-.12, n:60 },
  mangrove:{ cell:[13], fork:.5, r:.03, c:.74, w:.46, h:.21, low:-.6, n:40, stilts:1 },
};
const cellUv = i => { const c = i % 4, r = i >> 2, e = .004; return [c / 4 + e, 1 - (r + 1) / 5 + e, (c + 1) / 4 - e, 1 - r / 5 - e]; }, FROND = [.002, .004, .498, .196], KFROND = [.503, .052, .997, .197];

class Shape {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(P, N, U, C) { const b = this.p.length / 3; for (let i = 0; i < 4; i++) { this.p.push(...P[i]); this.n.push(...N[i]); this.u.push(...U[i]); this.c.push(...C[i]); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  tube(a, b, ra, rb, n = 6, v0 = 0, v1 = 1, turn = 1) {
    const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = norm(Math.abs(d[1]) > .95 ? [1, 0, 0] : cross(d, [0, 1, 0])), t = cross(d, s), o = this.p.length / 3;
    for (const [q, r, v] of [[a, ra, v0], [b, rb, v1]]) for (let i = 0; i <= n; i++) { const e = i / n * 6.2832, k = [0, 1, 2].map(j => s[j] * Math.cos(e) + t[j] * Math.sin(e)); this.p.push(q[0] + k[0] * r, q[1] + k[1] * r, q[2] + k[2] * r); this.n.push(...k); this.u.push(i / n * turn, v); this.c.push(1, 1, 1, 0); }
    for (let i = 0; i < n; i++) { const q = o + i, w = q + n + 1; this.i.push(q, q + 1, w, q + 1, w + 1, w); }
  }
  path(P, R, n, turn, len = 3) { let v = 0; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]) * len; this.tube(P[i - 1], P[i], R[i - 1], R[i], n, v, v + l, turn); v += l; } }
  done(colour) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); if (colour) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** A leaf picture standing at p. right, up: half sizes as arrows. */
function leafCard(L, p, right, up, uv, N, g, free, flip) { const q = (a, b) => [0, 1, 2].map(i => p[i] + right[i] * a + up[i] * b), [u0, v0, u1, v1] = flip ? [uv[2], uv[1], uv[0], uv[3]] : uv, lo = [g * .74, g * .76, g * .76, free * .7], hi = [g, g, g, free]; L.quad([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], [N, N, N, N], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [lo, lo, hi, hi]); }
/** A long leaf that bends down under its own weight, folded along the middle. */
function frond(L, from, yaw, pitch, len, wide, droop, uv, g, parts = 6, fold = .4) {
  const s = Math.sin(yaw), c = Math.cos(yaw), step = len / parts; let p = from, a = pitch; const vm = (uv[1] + uv[3]) / 2;
  for (let i = 0; i < parts; i++) {
    const q = [p[0] + s * Math.cos(a) * step, p[1] + Math.sin(a) * step, p[2] + c * Math.cos(a) * step], u0 = uv[0] + (uv[2] - uv[0]) * i / parts, u1 = uv[0] + (uv[2] - uv[0]) * (i + 1) / parts, w = wide / 2, f = -fold * w, k0 = i / parts, k1 = (i + 1) / parts, up = norm([-s * Math.sin(a), Math.cos(a) + .35, -c * Math.sin(a)]);
    for (const e of [-1, 1]) { const W = b => [b[0] + c * w * e, b[1] + f, b[2] - s * w * e], N = norm([up[0] + c * e * .35, up[1], up[2] - s * e * .35]), ve = e < 0 ? uv[1] : uv[3], sh = k => [g * (.7 + .4 * k), g * (.72 + .38 * k), g * (.72 + .3 * k), k * .9]; L.quad([p, q, W(q), W(p)], [up, up, N, N], [[u0, vm], [u1, vm], [u1, ve], [u0, ve]], [sh(k0), sh(k1), sh(k1), sh(k0)]); }
    p = q; a -= droop / parts * (.5 + i / parts);
  }
}
/** A round fruit. bump: how rough its skin is. */
const ball = (L, p, r, sy, col, uv, bump = 0, n = 6, m = 3) => { const P = (a, b) => { const t = a / n * 6.2832, e = b / m * Math.PI, k = [Math.sin(e) * Math.cos(t), Math.cos(e), Math.sin(e) * Math.sin(t)], h = b && b < m ? 1 + bump * (((a % n) + b & 1) - .5) : 1, g = (.5 + .5 * (k[1] * .5 + .5)) * (bump ? h * h * h * h : 1); return [[p[0] + k[0] * r * h, p[1] + k[1] * r * sy, p[2] + k[2] * r * h], norm([k[0], k[1] / sy, k[2]]), [col[0] * g, col[1] * g, col[2] * g, .1]]; }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const Q = [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)]; L.quad(Q.map(q => q[0]), Q.map(q => q[1]), [uv, uv, uv, uv], Q.map(q => q[2])); } };

/** Real shapes made from pictures: a big trunk with roots, and the coconuts with their dry husks. */
const REAL = {};
export async function loadParts() {
  if (REAL.bole) return; const b = await fetch('/story/treeparts.bin').then(r => { if (!r.ok) throw new Error('trees ' + r.status); return r.arrayBuffer(); }); let o = 0;
  for (const name of ['bole', 'nuts']) { const [n, m] = new Uint32Array(b, o, 2); o += 8; const take = (A, l) => { const a = new A(b, o, l); o += a.byteLength; return a; }; REAL[name] = { p:take(Int16Array, n * 3), u:take(Int16Array, n * 2), i:take(Uint16Array, m), n:take(Int8Array, n * 3), c:take(Uint8Array, n * 3) }; o += -o & 3; }
}
/** Puts a real shape into S. at: its place. sx, sy: how wide and how high. */
function real(S, g, at, sx, sy, turn = 0) { const b = S.p.length / 3, c = Math.cos(turn), s = Math.sin(turn); for (let i = 0; i < g.p.length; i += 3) { const x = g.p[i] / 32767 * sx, z = g.p[i + 2] / 32767 * sx, k = norm([g.n[i] / sx, g.n[i + 1] / sy, g.n[i + 2] / sx]); S.p.push(at[0] + x * c + z * s, at[1] + g.p[i + 1] / 32767 * sy, at[2] - x * s + z * c); S.n.push(k[0] * c + k[2] * s, k[1], k[2] * c - k[0] * s); S.u.push(g.u[i / 3 * 2] / 1024, g.u[i / 3 * 2 + 1] / 1024); S.c.push(g.c[i] / 48, g.c[i + 1] / 48, g.c[i + 2] / 48, .05); } for (const v of g.i) S.i.push(b + v); }

/** A tree 1 m high for close by: [wood, leaves]. */
export function grown(kind) {
  const name = FLORA[kind], W = new Shape(), L = new Shape(), r = seeded(kind * 131 + 7), STALK = [.6914, .1148];
  if (name === 'coconut' || name === 'kithul') {
    const co = name === 'coconut', top = co ? .64 : .6, lean = co ? .075 : .012, at = t => [lean * t * t, top * t, lean * .4 * t * t], P = [], R = [], n = co ? 8 : 5; for (let i = 0; i <= n; i++) { P.push(at(i / n)); R.push(i ? (co ? .0135 : .0145) - i / n * .0035 : co ? .026 : .021); } P[0][1] = -.03; W.path(P, R, 9, 1, 2.4); const T = at(1);
    if (co) {
      for (let i = 0; i < 26; i++) { const k = i / 26; frond(L, [T[0], T[1] + .004, T[2]], i * 2.4 + r() * .3, 1.32 - k * 1.75 + r() * .14, .33 + r() * .05 - (k > .85 ? .05 : 0), .125, 1.0 + (1 - k) * .75 + r() * .25, FROND, .98 - k * .24 + r() * .08); }
      if (REAL.nuts) real(L, REAL.nuts, [T[0], T[1] + .012, T[2]], .72, .72); else for (let i = 0; i < 16; i++) { const a = i * 2.4, q = .021 + (i % 3) * .009; ball(L, [T[0] + Math.sin(a) * q, T[1] - .02 - (i % 4) * .008, T[2] + Math.cos(a) * q], .0098, 1.25, i % 5 ? [2.1, .95, .3] : [1.1, 1.1, .35], STALK); }
    } else {
      for (let i = 0; i < 17; i++) { const k = i / 17, y = T[1] + .1 - k * .16; frond(L, [T[0], y, T[2]], i * 2.4 + r() * .4, 1.2 - k * 1.05 + r() * .15, .27 + r() * .05, .125, .95 + r() * .4, KFROND, 1.25 - k * .3, 5, .3); } W.tube(T, [T[0], T[1] + .13, T[2]], .011, .003, 7, 0, .3);
      for (let i = 0; i < 4; i++) { const a = i * 1.7, x = T[0] + Math.sin(a) * .03, z = T[2] + Math.cos(a) * .03; for (const b of [0, 1.57]) { const s = Math.sin(a + b) * .024, c = Math.cos(a + b) * .024, y1 = T[1] - .02 - i * .035, y0 = y1 - .19, u0 = .503, u1 = .745, v0 = .003, v1 = .044; L.quad([[x - c, y0, z + s], [x + c, y0, z - s], [x + c, y1, z - s], [x - c, y1, z + s]], Array(4).fill([s * 8, .8, c * 8]), [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], Array(4).fill([1.1, 1.1, .9, .3])); } }
    }
    return [W.done(), L.done(true)];
  }
  if (name === 'bamboo') {
    const uv = cellUv(12); for (let i = 0; i < 24; i++) {
      const a = i * 2.4, q = .012 + Math.sqrt(i / 24) * .07, out = .05 + (i / 24) * .26 + r() * .05, h = .72 + r() * .26 - (i / 24) * .12, at = t => [Math.sin(a) * (q + out * t * t * t), h * t - (t > .8 ? (t - .8) * .25 : 0), Math.cos(a) * (q + out * t * t * t)], P = [], R = []; for (let j = 0; j <= 5; j++) { P.push(at(j / 5)); R.push(.0082 * (1 - j / 5 * .8)); } P[0][1] = -.03; W.path(P, R, 5, 1, 4);
      for (let j = 0; j < 5; j++) { const t = .42 + j * .145 + r() * .05, p = at(Math.min(1, t)), s = .115 - j * .007, b = r() * 6.28; for (const e of [0, 1.571]) leafCard(L, [p[0] + Math.sin(b) * .03, p[1], p[2] + Math.cos(b) * .03], [Math.cos(b + e) * s, 0, -Math.sin(b + e) * s], [Math.sin(b + e) * s * .25, s, Math.cos(b + e) * s * .25], uv, norm([p[0] * 2.4, .7, p[2] * 2.4]), .78 + t * .34, .75, r() < .5); }
    }
    return [W.done(), L.done(true)];
  }
  const f = FORM[name], F = [(r() - .5) * .04, f.fork, (r() - .5) * .04], wob = () => (r() - .5) * .05, tips = [];
  if (f.stilts) for (let i = 0; i < 17; i++) { const a = i * 2.4, R = .16 + (i % 4) * .085 + r() * .04, y = .27 + (i % 3) * .07, m = [Math.sin(a) * R * .55, y * .78, Math.cos(a) * R * .55], e = [Math.sin(a) * R * .9, y * .34, Math.cos(a) * R * .9], z = [Math.sin(a) * R, -.05, Math.cos(a) * R]; W.path([[0, y + .05, 0], m, e, z], [.015, .012, .009, .007], 5, 1); if (i % 2) W.tube(m, [m[0] * 1.15, -.05, m[2] * 1.15], .007, .005, 4, 0, 1); }
  else if (f.bole && REAL.bole) real(W, REAL.bole, [0, -.025, 0], ...f.bole);
  else for (let i = 0; i < (f.root ? 11 : 6); i++) { const n = f.root ? 11 : 6, a = i / n * 6.283 + r() * .3, R = f.r * (f.root ? 3.2 : 2.3) * (.8 + r() * .4); W.path([[Math.sin(a) * R, -.03, Math.cos(a) * R], [Math.sin(a) * R * .5, f.r * .5, Math.cos(a) * R * .5], [Math.sin(a) * f.r * .55, f.r * (f.root ? 3 : 2.1), Math.cos(a) * f.r * .55], [F[0] * .5, f.fork * .72, F[2] * .5]], [f.r * .2, f.r * .36, f.r * .5, f.r * .45], 5, 1); }
  if (!f.bole || !REAL.bole) W.path([[0, f.stilts ? .2 : -.03, 0], [F[0] * .4, f.fork * .5, F[2] * .4], F], [f.r * 1.12, f.r * .86, f.r * .8], 9, 2);
  const limbs = f.w > .7 ? 9 : 7; for (let i = 0; i < limbs; i++) { const a = i / limbs * 6.283 + r() * .5, e = i % 2 ? .72 : .46, E = [Math.sin(a) * f.w * e, f.c + f.h * (e > .6 ? .12 : .5) + wob(), Math.cos(a) * f.w * e], M = mix(F, E, .5); M[1] += (f.w > .7 ? .05 : .01) + wob() * .4; W.path([[F[0] * .8, f.fork * .86, F[2] * .8], M, E], [f.r * .6, f.r * .36, f.r * .14], 6, 1); for (const s of [-1, 1]) { const q = a + s * (.35 + r() * .3), G = [Math.sin(q) * f.w * (e + .16), E[1] + .06 + wob(), Math.cos(q) * f.w * (e + .16)]; W.tube(M, G, f.r * .24, f.r * .07, 4, 0, 1); tips.push(G); } tips.push(E); }
  const size = Math.min(.21, f.w * .3), put = (N, k, g) => { const p = [N[0] * f.w * k + F[0], f.c + N[1] * f.h * k, N[2] * f.w * k + F[2]], O = norm([N[0] / f.w, N[1] / f.h + .3, N[2] / f.w]), s = size * (.82 + r() * .4), uv = cellUv(f.cell[r() * f.cell.length | 0]), t = norm(cross([0, 1, 0], [O[0] + 1e-4, 0, O[2]])), u = norm(cross(O, t)), up = norm([u[0] * .8 + (r() - .5) * .4, u[1] * .8 + .35, u[2] * .8 + (r() - .5) * .4]); leafCard(L, p, t.map(v => v * s), up.map(v => v * s), uv, O, g, .55, r() < .5); const b = r() * 3.14, q = [Math.cos(b) * s, 0, -Math.sin(b) * s]; leafCard(L, p, q, [Math.sin(b) * s * .2, s, Math.cos(b) * s * .2], uv, O, g * .92, .55, r() < .5); };
  for (let i = 0; i < f.n; i++) { const y = 1 - (i + .5) / f.n * (1 - f.low), a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)); put([Math.sin(a) * q, y, Math.cos(a) * q], .74 + r() * .14, .74 + .36 * Math.max(0, y * .6 + .4) + r() * .1); }
  for (let i = 0; i < f.n / 5; i++) { const a = i * 2.39996; put([Math.sin(a) * .8, .1 + r() * .5, Math.cos(a) * .8], .5, .55); }
  if (f.fruit) for (let i = 0; i < 8; i++) { const a = i * 2.4, y = .17 + i * .024, z = .0125 + (i % 3) * .0022, q = f.r * .95 + z; W.tube([Math.sin(a) * f.r * .5, y + z * 2.4, Math.cos(a) * f.r * .5], [Math.sin(a) * q, y + z * 1.2, Math.cos(a) * q], .0022, .0016, 4); ball(L, [Math.sin(a) * q, y, Math.cos(a) * q], z, 1.4, i % 3 ? [.95, .72, .28] : [1.25, .8, .26], STALK, .07, 12, 9); }
  if (f.root) for (let i = 0; i < 16; i++) { const a = i * 2.4, R = f.w * (.2 + r() * .4), x = Math.sin(a) * R, z = Math.cos(a) * R; W.tube([x, .5, z], [x + wob() * .3, .2 + r() * .12, z], .0028, .0016, 3, 0, 2); }
  return [W.done(), L.done(true)];
}
/** The picture of a tree for far away, 1 m high, two crossed ones and the crown from above. */
export function farFlora(kind) {
  const name = FLORA[kind], [u0, v0, u1, v1, w, off] = RECT[name], p = [], n = [], u = [], a = [], ix = [], quad = (P, N, U, up) => { const b = p.length / 3; P.forEach((q, i) => { p.push(...q); n.push(...N[i]); a.push(up); }); u.push(...U.flat()); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const v of [0, 1]) { const l = (-.5 - off) * w, r = (.5 - off) * w, P = (x, y) => v ? [0, y, -x] : [x, y, 0], N = (x, y) => norm(v ? [0, y, -x] : [x, y, 0]), [a0, a1] = v ? [u1, u0] : [u0, u1], [L, R] = v ? [-r, -l] : [l, r]; quad([P(L, -.012), P(R, -.012), P(R, .99), P(L, .99)], [N(-.4, 1), N(.4, 1), N(.35, 1), N(-.35, 1)], [[a0, v0], [a1, v0], [a1, v1], [a0, v1]], -v); }
  const t = TOP[name]; if (t) { const [b0, c0, b1, c1] = RECT['top' + t[0]], h = t[2] / 2; quad([[-h, t[1], h], [h, t[1], h], [h, t[1], -h], [-h, t[1], -h]], Array(4).fill([0, 1, 0]), [[b0, c0], [b1, c0], [b1, c1], [b0, c1]], 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aUp', new THREE.Float32BufferAttribute(a, 1)); g.setIndex(ix); return g;
}
/** A bush 1 m high: its picture from three sides, bulging out so it is never a flat card. */
export function bush(name, planes = 3) {
  const [u0, v0, u1, v1, w, off] = RECT[name], L = new Shape(), hang = name === 'vines';
  for (let i = 0; i < planes; i++) { const t = i / planes * 3.1416 + .2, c = Math.cos(t), s = Math.sin(t), P = (x, y, o) => [(x - off * w) * c + o * s, y, -(x - off * w) * s + o * c], K = 4, f = i % 2; for (let k = 0; k < K; k++) { const a = k / K, b = (k + 1) / K, X = q => (q - .5) * w, O = q => .13 * w * (1 - (q * 2 - 1) ** 2) * (i % 2 ? -1 : 1), U = q => f ? u1 + (u0 - u1) * q : u0 + (u1 - u0) * q, N = q => norm([X(q) * c, .75, -X(q) * s]), C = y => [.6 + .5 * y, .6 + .5 * y, .6 + .45 * y, hang ? (1 - y) * .8 : y * .85];
    L.quad([P(X(a), -.02, O(a)), P(X(b), -.02, O(b)), P(X(b), .99, O(b) * .4), P(X(a), .99, O(a) * .4)], [N(a), N(b), N(b), N(a)], [[U(a), v0], [U(b), v0], [U(b), v1], [U(a), v1]], [C(0), C(0), C(1), C(1)]); } }
  return L.done(true);
}
