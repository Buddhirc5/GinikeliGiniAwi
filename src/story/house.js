// Country houses: a village house with a tiled verandah and a two-floor house with a balcony. The nearest ones are drawn with every
// gutter, rafter and pot; those far away with a light shape of the same size.
import * as THREE from 'three';
import { tileRoof, sideWall, WINDOWS, at } from './shop.js';
import { seeded } from './wind.js';

const W = 9.4, D = 6.4, UP = new THREE.Vector3(0, 1, 0), WHITE = [1.02, 1, .95];
export const HOUSE = { w:W / 2 + .2, front:D / 2 + 2.3, back:D / 2 + .2 };

function build(Bake, kind, AT) {
  const B = new Bake(), r = seeded(kind * 91 + 5), F = .5, z0 = D / 2, P = (l, y, o) => [l, y, z0 + o], R = (l, y, o) => [W / 2 + o, y, -l], L = (l, y, o) => [-W / 2 - o, y, l], K = (l, y, o) => [-l, y, -z0 - o], H = kind ? 6.6 : 3.5, wood = [.62, .42, .28];
  // floor, steps, walls
  B.box('old', 0, -1.4, 0, W + .3, 1.4 + F - .02, D + .3, { s:3, col:[.7, .6, .52], low:.6 }); B.box('pave', 0, -1.4, z0 + 1.15, W + .3, 1.4 + F, 2.3, { s:2.2, col:[.95, .62, .5], low:.7 }); for (let i = 0; i < 3; i++) B.box('old', 0, -.6, z0 + 2.3 + .17 + i * .33, 2.2, .6 + F * (3 - i) / 4, .34, { s:2, col:[.85, .8, .74], low:.7 });
  for (const Q of [R, L]) sideWall(B, '', Q, D, F, H, WHITE, r, true); sideWall(B, '', K, W, F, H, WHITE, r, true);
  // front wall: door in the middle, a window on each side, all set in frames
  B.quad('stucco', P(-W / 2, F, 0), P(W / 2, F, 0), P(W / 2, H, 0), P(-W / 2, H, 0), [.25, 0, .25 + W / 6, 1], WHITE);
  const hole = (x, y, w, h, c, box, sill = true) => { B.quad(c > 7 ? 'shopb' : 'shop', P(x - w / 2, y, .02), P(x + w / 2, y, .02), P(x + w / 2, y + h, .02), P(x - w / 2, y + h, .02), at(c, ...box), [1.02, 1, .98]); for (const s of [-1, 1]) B.box('board', x + s * (w / 2 + .04), y - .04, z0 + .05, .1, h + .1, .12, { s:1.4, col:wood }); B.box('board', x, y + h, z0 + .05, w + .2, .11, .14, { s:1.4, col:wood }); if (sill) B.box('stucco', x, y - .12, z0 + .1, w + .34, .1, .26, { s:6, col:[.9, .88, .82] }); };
  const [c, a, t, b, u] = WINDOWS[kind ? 5 : 1]; hole(0, F, 1.25, 2.3, 3, [.435, .69, .595, .985], false); for (const x of [-2.9, 2.9]) hole(x, F + .85, 1.6, 1.5, c, [a, t, b, u]);
  // verandah: round pillars, a low wall with gaps, its own tiled roof
  const vz = 2.05, top = F + 2.55; for (const x of [-W / 2 + .2, -1.55, 1.55, W / 2 - .2]) { B.box('stucco', x, F, z0 + vz, .42, .3, .42, { s:6, col:WHITE }); B.tube('stucco', [x, F + .3, z0 + vz], [x, top - .16, z0 + vz], .145, .12, { n:12, s:6, col:WHITE, low:.9 }); B.box('stucco', x, top - .17, z0 + vz, .38, .17, .38, { s:6, col:WHITE }); }
  for (const s of [-1, 1]) { const m = s * (W / 2 + 1.35) / 2, w = W / 2 - 1.75; B.box('stucco', m, F + .62, z0 + vz, w, .1, .24, { s:6, col:WHITE }); for (let i = 0; i < 9; i++) { const x = m + ((i + .5) / 9 - .5) * w; B.tube('stucco', [x, F, z0 + vz], [x, F + .36, z0 + vz], .035, .075, { n:6, s:6, col:WHITE }); B.tube('stucco', [x, F + .36, z0 + vz], [x, F + .62, z0 + vz], .075, .035, { n:6, s:6, col:WHITE, low:1 }); } B.box('stucco', s * (W / 2 - .1), F, z0 + vz / 2, .16, .72, vz - .3, { s:6, col:WHITE }); }
  B.box('board', 0, top, z0 + vz, W, .16, .16, { s:1.6, col:wood });
  if (!kind) {
    const N = 7, zA = z0 + 2.75, zB = z0 - .02, yA = top + .06, yB = H + .02; for (let i = 0; i < N; i++) { const p = i / N, q = (i + 1) / N, y = yA + (yB - yA) * p, e = zA + (zB - zA) * p, f = zA + (zB - zA) * q, g = .95 + i * 3 % 4 * .03, A = W / 2 + .4; B.quad('tiles', [-A, y + .05, e], [A, y + .05, e], [A, yA + (yB - yA) * q, f], [-A, yA + (yB - yA) * q, f], [0, p, 3.2, q], [g, g, g]); B.quad('tiles', [-A, y - .01, e], [A, y - .01, e], [A, y + .05, e], [-A, y + .05, e], [0, 0, 3.2, .02], [.5, .46, .43]); }
    B.quad('board', [W / 2, yA - .04, zA], [-W / 2, yA - .04, zA], [-W / 2, yB - .06, zB], [W / 2, yB - .06, zB], [0, 0, W / 2, 2], [.5, .38, .28]); for (let x = -W / 2 + .3; x < W / 2; x += .8) B.tube('board', [x, yA - .08, zA - .05], [x, yB - .1, zB], .045, .045, { n:4, col:[.5, .36, .26] }); B.tube('metal', [-W / 2 - .4, yA - .03, zA + .07], [W / 2 + .4, yA - .03, zA + .07], .07, .07, { n:7, col:[2.4, 2.4, 2.3] }); B.tube('metal', [W / 2 + .1, yA - .05, zA], [W / 2 + .1, 0, zA - .1], .04, .04, { n:6, col:[2.3, 2.3, 2.2] });
    tileRoof(B, '', '', P, W, H, 2.2, 0, -D, WHITE);
  } else {
    B.box('stucco', 0, top + .16, z0 + 1.1, W + .2, .2, 2.3, { s:6, col:[.92, .9, .84] }); B.quad('stucco', [W / 2, top + .15, z0], [-W / 2, top + .15, z0], [-W / 2, top + .15, z0 + 2.2], [W / 2, top + .15, z0 + 2.2], [0, .4, 1.6, .6], [.62, .6, .56]); const y = top + .36; hole(-1.1, y, 1.1, 2.1, 3, [.435, .69, .595, .985], false); for (const x of [-3.2, 2.4]) hole(x, y + .8, 1.8, 1.25, 7, [.135, .16, .375, .285]);
    for (const q of [.95, .5]) { B.tube('metal', [-W / 2, y + q, z0 + 2.15], [W / 2, y + q, z0 + 2.15], .035, .035, { n:6, col:[2.2, 2, 1.7] }); for (const s of [-1, 1]) B.tube('metal', [s * W / 2, y + q, z0], [s * W / 2, y + q, z0 + 2.15], .035, .035, { n:6, col:[2.2, 2, 1.7] }); } for (let i = 0; i <= 20; i++) { const x = -W / 2 + i * W / 20; B.tube('metal', [x, y, z0 + 2.15], [x, y + .95, z0 + 2.15], .018, .018, { n:4, col:[2.2, 2, 1.7] }); } tileRoof(B, '', '', P, W, H, 2, .5, -D, WHITE);
  }
  // pots with plants, a bench, a water jar, a hedge
  const leaf = (x, y, z, w, h, uv, g = .95) => { for (const e of [0, 1.05, 2.1]) { const C = Math.cos(e) * w / 2, S = Math.sin(e) * w / 2; B.quad('leaf', [x - C, y, z + S], [x + C, y, z - S], [x + C, y + h, z - S], [x - C, y + h, z + S], uv, [g, g, g * .8], [0, 1, 0], [0, 0, .3, .3], .55); } };
  for (const [x, z] of [[-1.05, 2.75], [1.05, 2.75], [-3.9, 1.7], [3.95, .5], [-4.1, .4]]) { const y = z > 2.3 ? 0 : F; B.tube('tiles', [x, y, z0 + z], [x, y + .34, z0 + z], .13, .2, { n:10, s:4, col:[.95, .8, .7] }); leaf(x, y + .28, z0 + z, .8, .85, x > 0 ? AT.pach : AT.fern1); }
  B.box('board', 2.9, F + .42, z0 + .45, 1.6, .06, .42, { s:1.4, col:wood }); for (const s of [-.7, .7]) B.box('board', 2.9 + s, F, z0 + .45, .07, .42, .38, { s:1.4, col:wood }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) leaf(s * (1.9 + i * .95), -.15, z0 + 3.1, 1.25, .95, i % 2 ? AT.bush1 : AT.bush2, .8 + i % 3 * .1); return B;
}
/** The light shape: walls with doors and windows, and a roof of the same size. */
function plain(Bake, kind) {
  const B = new Bake(), H = kind ? 6.6 : 3.5, z = D / 2, rise = kind ? 2 : 2.2; B.box('stucco', 0, -1.2, 0, W, H + 1.2, D, { s:6, col:WHITE, top:false }); const f = kind ? .5 : 0, ridge = H + rise, zm = (z + f - z) / 2;
  for (const s of [-1, 1]) { const q = [[-s * (W / 2 + .2), H, s > 0 ? z + f + .6 : -z - .6], [s * (W / 2 + .2), H, s > 0 ? z + f + .6 : -z - .6], [s * (W / 2 + .2), ridge, zm], [-s * (W / 2 + .2), ridge, zm]]; B.quad('tiles', ...q, [0, 0, 3, 1.3]); B.quad('stucco', [s * W / 2, H, s * z], [s * W / 2, H, -s * z], [s * W / 2, ridge, zm], [s * W / 2, ridge, zm], [0, .5, 1, .9], WHITE); }
  if (kind) { B.box('stucco', 0, 3.2, z + 1.1, W, 1, 2.2, { s:6, col:[.9, .88, .82] }); } else B.quad('tiles', [-W / 2 - .3, 3.05, z + 2.7], [W / 2 + .3, 3.05, z + 2.7], [W / 2 + .3, H, z], [-W / 2 - .3, H, z], [0, 0, 3, 1]);
  for (const x of [-4.4, -1.55, 1.55, 4.4]) B.box('stucco', x, 0, z + 2.05, .28, 3.1, .28, { s:6, col:WHITE, top:false }); B.box('old', 0, -1.4, z + 1.1, W, 1.9, 2.2, { col:[.8, .6, .5] });
  const [c, a, t, b, u] = WINDOWS[kind ? 5 : 1], win = (x, y, w, h, s, cell = c, uv = [a, t, b, u]) => { const e = s * (z + .03), q = [[x - s * w / 2, y, e], [x + s * w / 2, y, e], [x + s * w / 2, y + h, e], [x - s * w / 2, y + h, e]]; B.quad(cell > 7 ? 'shopb' : 'shop', ...q, at(cell, ...uv)); }; for (let y = 1.35; y < H - 1; y += 3) for (const s of [1, -1]) for (const x of [-2.9, 2.9]) win(x, y, 1.6, 1.5, s); win(0, .5, 1.25, 2.3, 1, 3, [.435, .69, .595, .985]); return B;
}

/** list: [x, y, z, quarter turns, size]. */
export function createHouses({ Bake, M, AT, list, group }) {
  const NEAR = 6, REACH = 85, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), PAINT = [0xffffff, 0xf4e3b8, 0xcfe3dc, 0xf3cdb8, 0xdfe6ee, 0xd9e4b4, 0xf6d7d0], at0 = { x:1e9, z:0 }, sets = [0, 1].map(kind => {
    const mine = list.map((h, i) => [h, i]).filter(([, i]) => (i % 3 === 1 ? 1 : 0) === kind), mk = (B, n) => [...B.m.keys()].map(k => { const src = B.mesh(k, M[k]), m = new THREE.InstancedMesh(src.geometry, M[k], n); m.receiveShadow = true; m.count = 0; m.frustumCulled = false; if (k === 'stucco') for (let i = 0; i < n; i++) m.setColorAt(i, c.setHex(0xffffff)); group.add(m); return m; });
    const fine = mk(build(Bake, kind, AT), NEAR), rough = mk(plain(Bake, kind), Math.max(1, mine.length)); for (const m of fine) m.castShadow = m.material !== M.leaf; return { mine, fine, rough };
  });
  const place = h => m4.compose(new THREE.Vector3(h[0], h[1], h[2]), q.setFromAxisAngle(UP, h[3] * Math.PI / 2), new THREE.Vector3(h[4], h[4], h[4]));
  function sort(p) { at0.x = p.x; at0.z = p.z; for (const s of sets) { const d = s.mine.map(e => [Math.hypot(e[0][0] - p.x, e[0][2] - p.z), e]).sort((a, b) => a[0] - b[0]); let n = 0, f = 0; for (const [far, [h, i]] of d) { const near = far < REACH && n < NEAR, k = near ? n++ : f++; place(h); c.setHex(PAINT[i * 5 % PAINT.length]); for (const m of near ? s.fine : s.rough) { m.setMatrixAt(k, m4); if (m.instanceColor) m.setColorAt(k, c); } } for (const [l, k] of [[s.fine, n], [s.rough, f]]) for (const m of l) { m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } }
  sort({ x:0, z:0 }); return { update(p) { if ((p.x - at0.x) ** 2 + (p.z - at0.z) ** 2 > 100) sort(p); } };
}
