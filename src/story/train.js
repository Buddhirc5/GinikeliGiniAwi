// The train: photos of a real diesel engine and real coaches on round bodies. Front faces +z.
import * as THREE from 'three';
import { Kit } from './machines.js';

const T = 2048, PI = Math.PI, LL = 13.6, LC = 20.6, F = 1.1, DARK = 0x1d1b1a, STEEL = 0x6b6762;
/** Triangles that take their colour from the picture. A point is x, y, z and its place in the picture. */
export class Sheet {
  constructor(h = T) { this.p = []; this.u = []; this.h = h; }
  tri(a, b, c) { for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.u.push(v[3] / T, 1 - v[4] / this.h); } }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  /** Rows of points joined into a skin. */
  skin(rows, flip) { for (let j = 1; j < rows.length; j++) for (let k = 1; k < rows[j].length; k++) { const a = rows[j - 1][k - 1], b = rows[j - 1][k], c = rows[j][k], d = rows[j][k - 1]; flip ? this.quad(a, d, c, b) : this.quad(a, b, c, d); } }
  /** soft: join the corners so light runs smoothly over the round roof. */
  into(kit, soft = true) {
    const n = this.p.length / 3, N = new Float32Array(n * 3), P = this.p, at = new Map(); for (let i = 0; i < n; i += 3) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = P.slice(i * 3, i * 3 + 9), ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, m = Math.hypot(x, y, z) || 1; for (let k = 0; k < 3; k++) N.set([x / m, y / m, z / m], (i + k) * 3); }
    if (soft) { const key = i => P.slice(i * 3, i * 3 + 3).map(v => Math.round(v * 500)).join(); for (let i = 0; i < n; i++) { const k = key(i); (at.get(k) || at.set(k, []).get(k)).push(i); } const O = N.slice(); for (const l of at.values()) for (const i of l) { let x = 0, y = 0, z = 0; for (const j of l) if (O[i * 3] * O[j * 3] + O[i * 3 + 1] * O[j * 3 + 1] + O[i * 3 + 2] * O[j * 3 + 2] > .62) { x += O[j * 3]; y += O[j * 3 + 1]; z += O[j * 3 + 2]; } const m = Math.hypot(x, y, z) || 1; N.set([x / m, y / m, z / m], i * 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); return kit.add(g, 0xffffff, true);
  }
}

function engine() {
  // picture places are those of the big photo; s: metres in one of its pixels
  const k = new Kit(), S = new Sheet(), s = LL / 1202, Z = x => LL / 2 - (x - 45) * s, Y = y => (548 - y) * s, U = x => (x - 40) / 1210 * 1280, V = y => (y - 205) / 344 * 364, side = (X, x, y, dy = Y(y)) => [X, dy, Z(x), U(x), V(y)], f = .00619, D = Y(410);
  const front = (x, y, z) => [x, y, z, 1282 + (x / f + 1932 - 1700) / 465 * 350, (92 + (3.62 - y) / f - 55) / 609 * 500], back = (x, y, z) => [x, y, z, 1636 + (-x / .00602 + 643 - 412) / 463 * 350, (805 + (3.62 - y) / .00602 - 788) / 598 * 500];
  /** A body with a round roof between two places along the engine. prof: half width, height, from the deck to the ridge. */
  const body = (prof, xs) => { for (const e of [1, -1]) S.skin(xs.map(x => prof.map(([w, y, v]) => side(e * w, x, v ?? 548 - y / s, y))), e > 0); }, face = (prof, z, P, turn) => { for (const e of [1, -1]) S.skin(prof.map(([w, y]) => [P(0, y, z), P(e * w, y, z)]), (e > 0) !== turn); };
  const cab = [[1.27, D], [1.28, 1.95], [1.28, 3.16], [1.2, 3.28], [.86, 3.46], [.5, 3.59], [.22, 3.63], [0, 3.635]], hood = [[.83, D], [.83, 1.95], [.83, 3.3], [.8, 3.44], [.7, 3.53], [.45, 3.59], [0, 3.615, 233]], nose = [[.77, D], [.78, 2.45], [.75, 2.58], [.66, 2.67], [.4, 2.7], [0, 2.71]];
  body(cab, [205, 282, 360]); body(hood, [360, 560, 760, 960, 1172]); body(nose, [112, 122, 205]);
  face(cab, Z(205), front, true); face(nose, Z(112), front, true); face(cab, Z(360), back, false); face(hood, Z(1172), back, false);
  // beams at both ends, with the plough cut out of the picture
  for (const [P, z, e] of [[front, Z(84), 1], [back, Z(1210), -1]]) S.quad(P(-1.32 * e, .1, z), P(1.32 * e, .1, z), P(1.32 * e, D, z), P(-1.32 * e, D, z));
  // frame, tanks and wheels
  for (const e of [1, -1]) { const q = [side(e * 1.23, 75, 549), side(e * 1.23, 1235, 549), side(e * 1.23, 1235, 411), side(e * 1.23, 75, 411)]; e > 0 ? S.quad(...q) : S.quad(q[1], q[0], q[3], q[2]); for (const c of [338, 951]) { const a = c - 199, b = c + 199, X = e * 1.27, w = [[X, Y(549), Z(a), 0, 1964], [X, Y(549), Z(b), 1230, 1964], [X, Y(451), Z(b), 1230, 1664], [X, Y(451), Z(a), 0, 1664]]; e > 0 ? S.quad(...w) : S.quad(w[1], w[0], w[3], w[2]); } }
  S.into(k); k.box(0, D - .05, (Z(80) + Z(1215)) / 2, 2.56, .12, Z(80) - Z(1215), 0x34322f, { r:.02 }).box(0, .95, 0, 1.5, .8, 9.6, DARK, { r:0 }).box(0, .72, Z(645), 2.36, .6, 1.8, 0x2b2826, { r:.12 });
  for (const c of [338, 951]) for (const o of [-133, 0, 133]) { const z = Z(c + o); k.rod([-.74, .47, z], [.74, .47, z], .08, 0x2c2a28, .08, 6); for (const e of [-1, 1]) k.disc(e * .74, .47, z, .47, .13, 0x4a4541, 'x', 20).disc(e * .67, .47, z, .53, .03, 0x4a4541, 'x', 20); }
  // buffers, couplers, hand rails, horns, fans
  for (const [z, d] of [[Z(84), 1], [Z(1210), -1]]) { for (const x of [-.94, .94]) k.disc(x, .87, z + d * .2, .1, .4, 0x5a3a34, 'z', 12).disc(x, .87, z + d * .42, .21, .05, 0x35322f, 'z', 18); k.box(0, .9, z + d * .16, .24, .3, .34, 0x2c2826, { r:.04 }); for (const x of [-1.22, -.72, .72, 1.22]) k.rod([x, D, z - d * .04], [x, 2.4, z - d * .04], .02, 0xb9b6ae, .02, 6); for (const x of [-1, 1]) { k.rod([x * 1.22, 2.4, z - d * .04], [x * .72, 2.4, z - d * .04], .02, 0xb9b6ae, .02, 6); k.rod([x * 1.26, .45, z - d * .1], [x * 1.26, 2.1, z - d * .1], .018, 0xb9b6ae, .018, 6); } }
  for (const e of [-1, 1]) { for (let x = 380; x <= 1165; x += 98) k.rod([e * 1.24, D, Z(x)], [e * 1.24, 2.42, Z(x)], .017, 0x5f5b55, .017, 5); k.rod([e * 1.24, 2.42, Z(380)], [e * 1.24, 2.42, Z(1165)], .019, 0x77726a, .019, 6); k.rod([e * .1, 3.72, Z(214)], [e * .1, 3.72, Z(190)], .03, 0x8b8780, .075, 10); k.rod([e * 1.31, 2.35, Z(236)], [e * 1.31, 3.05, Z(236)], .014, 0xb9b6ae, .014, 5); }
  k.box(0, 3.66, Z(212), .3, .08, .1, DARK, { r:.01 }); for (const x of [990, 1090]) k.rod([0, 3.56, Z(x)], [0, 3.655, Z(x)], .46, 0x3c3e40, .43, 24), k.rod([0, 3.6, Z(x)], [0, 3.662, Z(x)], .36, 0x191a1b, .36, 24); k.rod([0, 3.56, Z(857)], [0, 3.78, Z(857)], .15, 0x201e1d, .15, 14);
  return k;
}

/** row: which coach picture. Seats, floor and inside walls are real, and one wide door stands open. */
function coach(row) {
  const k = new Kit(), S = new Sheet(), I = new Sheet(), s = 3.72 / 205, H = LC / 2, w = 1.38, q = T / 1500, top = 510 + row * 288, U = z => (750.5 - z / LC * 1465) * q, Y = y => (208 - y) * s, V = y => top + (208 - y / s) * q * .9998, roof = (x, y, z) => [x, y, z, (750.5 - z / LC * 1465) * q, 1086 + (527 - 422 + x / w * 98) * q];
  const wall = [[w - .05, Y(155)], [w, Y(140)], [w, Y(60)], [w - .02, Y(34)]], arch = [[w - .02, Y(34)], [w - .07, 3.31], [w - .22, 3.45], [w - .5, 3.58], [w - .85, 3.66], [0, 3.72]], open = row ? null : [(181 - 750.5) / 1465 * LC - .42, (181 - 750.5) / 1465 * LC + .42], cuts = [-H, ...(open || []), H];
  // the picture runs from left to right on both sides, so the open door is at the back on one side and at the front on the other
  for (const e of [1, -1]) {
    const P = (x, y, z) => [e * x, y, e * -z, (750.5 + z / LC * 1465) * q, V(y)]; for (let i = 1; i < cuts.length; i++) { const n = i === 2 && open ? [[w, Y(38)], [w - .02, Y(34)]] : wall; S.skin([cuts[i - 1], cuts[i]].map(z => n.map(([x, y]) => P(x, y, z))), true); }
    S.skin([-H, 0, H].map(z => arch.map(([x, y]) => roof(e * x, y, z))), e < 0);
    S.quad(P(1.2, 0, -H), P(1.2, 0, H), P(1.2, Y(155), H), P(1.2, Y(155), -H));
    const G = (y, z) => [e * (w - .07), y, e * -z, (750 - z / LC * 1490) * q, 1374 + (3.36 - y) / 2.26 * 284]; for (let i = 1; i < cuts.length; i++) { const lo = i === 2 && open ? Y(38) : F, a = cuts[i - 1], b = cuts[i]; I.quad(G(lo, b), G(lo, a), G(3.36, a), G(3.36, b)); }
    if (open) for (const z of open) { k.box(e * (w - .03), F + 1, e * -z, .1, 2.1, .06, 0x2f6d9a, { r:.01 }); k.rod([e * (w + .06), F + .3, e * -(z + Math.sign(z - (open[0] + open[1]) / 2) * .1)], [e * (w + .06), F + 1.7, e * -(z + Math.sign(z - (open[0] + open[1]) / 2) * .1)], .02, 0xc9c5ba, .02, 6); }
  }
  S.into(k); I.into(k, false); k.box(0, F - .08, 0, w * 2 - .12, .14, LC - .04, 0x4b4744, { r:0 }).box(0, 3.4, 0, w * 2 - .3, .03, LC - .1, 0xcfcab8, { r:0 }).box(0, .84, 0, 1.6, .28, LC - 1, DARK, { r:0 });
  for (const c of [-7.9, 7.9]) for (const o of [-1.02, 1.02]) { k.rod([-.74, .45, c + o], [.74, .45, c + o], .07, 0x2c2a28, .07, 6); for (const e of [-1, 1]) k.disc(e * .74, .45, c + o, .45, .13, 0x4a4541, 'x', 18); }
  const paint = row ? 0x7d2530 : 0x2f6d9a; for (const d of [-1, 1]) { const z = d * (H - .03); for (const e of [-1, 1]) k.box(e * .92, 2.1, z, .92, 2.36, .07, paint, { r:.02 }); k.box(0, 3.27, z, 2.3, .36, .07, paint, { r:.02 }).box(0, 2.05, z + d * .2, 1.02, 2.2, .4, 0x24211f, { r:.05 }); for (let i = 0; i < 4; i++) k.box(0, 2.05, z + d * (.07 + i * .1), 1.1, 2.28, .03, 0x35302d, { r:.01 }); k.rod([0, .87, z], [0, .87, z + d * .46], .09, 0x3a3734); for (const e of [-.94, .94]) k.disc(e, .9, z + d * .34, .19, .05, 0x35322f, 'z', 14).rod([e, .9, z], [e, .9, z + d * .34], .07, 0x4a4541); for (let i = 0; i < 7; i++) k.rod([1.06, 1.3 + i * .3, z + d * .06], [.7, 1.3 + i * .3, z + d * .06], .014, STEEL, .014, 5); }
  for (const z of [-6.6, -2.2, 2.2, 6.6]) k.rod([0, 3.7, z], [0, 3.86, z], .2, 0x77736c, .15, 16), k.box(0, 3.74, z, .46, .1, .46, 0x807c74, { r:.04 });
  for (let i = -1; i < 8; i++) for (const e of [-1, 1]) { const z = -4 + i * 1.6; k.box(e * .82, F + .42, z, .92, .12, .48, 0x23474c, { r:.04 }).box(e * .82, F + .8, z + .27, .92, .66, .09, 0x23474c, { r:.04 }).box(e * .82, F + .2, z, .8, .34, .08, 0x505558, { r:0 }); }
  return k;
}

export function makeTrain(map) {
  const root = new THREE.Group(), cars = [], glow = new THREE.MeshBasicMaterial({ color:0xfff2c8 }), mat = new THREE.MeshStandardMaterial({ map, vertexColors:true, alphaTest:.5, roughness:.52, metalness:.12, envMapIntensity:.9 }); map.anisotropy = 8;
  let o = 0; for (const [kit, l] of [[engine(), LL], [coach(0), LC], [coach(1), LC]]) { const g = new THREE.Group(); g.add(kit.mesh(mat)); root.add(g); cars.push({ g, l, o:o + l / 2 }); o += l + .9; }
  for (const x of [-.12, .12]) { const d = new THREE.Mesh(new THREE.CircleGeometry(.085, 16), glow); d.position.set(x, 3.455, LL / 2 - 160 * LL / 1202 + .03); cars[0].g.add(d); }
  return { root, cars, length:o - .9, floor:F, door:-(181 - 750.5) / 1465 * LC };
}
