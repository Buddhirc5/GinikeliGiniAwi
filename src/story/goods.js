// Small things with a real body: fruit, baskets, pots, barrels, stalls. Each starts as a photo; round things are turned like on a wheel,
// others swell out from their edge, so nothing is a flat card. All of it is baked into the big meshes of the place.
import { GOODS, GARDEN, DECALS } from './goodsmap.js';
import { seeded } from './wind.js';

const PI = Math.PI, of = n => GOODS[n] ? ['goods', GOODS[n]] : ['garden', GARDEN[n]];
const tri = a => { a = Math.atan2(Math.sin(a), Math.cos(a)); return a > PI / 2 ? 2 - a / (PI / 2) : a < -PI / 2 ? -2 - a / (PI / 2) : a / (PI / 2); };

/** A round thing: its own outline, turned. at: middle of the foot. */
export function turn(B, k, name, x, y, z, h, yaw = 0, { n = h < .45 ? 9 : 12, col = [1, 1, 1], rows = h < .45 ? 6 : 12 } = {}) {
  const [m, [u0, v0, u1, v1, ar, , E]] = of(name), g = B.get(m + k), o = g.p.length / 3, W = h * ar, st = 12 / rows, C = Math.cos(yaw), S = Math.sin(yaw); let mid = 0; for (let i = 0; i < 13; i++) mid += (E[i * 2] + E[i * 2 + 1]) / 26;
  const R = i => (E[i * 2 + 1] - E[i * 2]) / 2 * W, put = (r, a, yy, ny, u, v, l) => { const s = Math.sin(a), c = Math.cos(a), nl = Math.hypot(1, ny), X = r * s, Z = r * c; g.p.push(x + X * C + Z * S, yy, z - X * S + Z * C); g.n.push((s * C + c * S) / nl, ny / nl, (-s * S + c * C) / nl); g.u.push(u0 + (u1 - u0) * u, v1 - (v1 - v0) * v); g.c.push(col[0] * l, col[1] * l, col[2] * l, 0); };
  for (let j = 0; j <= rows; j++) { const i = Math.round(j * st), t = i / 12, a = E[i * 2], b = E[i * 2 + 1], r = R(i), up = R(Math.max(0, i - 1)), dn = R(Math.min(12, i + 1)), ny = Math.max(-1.5, Math.min(1.5, (dn - up) / (h / 6))), l = .72 + .28 * Math.min(1, (1 - t) * 3);
    for (let q = 0; q <= n; q++) { const w = q / n * 2 * PI, f = .5 + (Math.sin(w) * .5 + tri(w) * .5) * .47; put(r, w, y + h * (1 - t), ny, a + (b - a) * f, Math.min(.985, Math.max(.015, t)), l); } }
  for (let j = 0; j < rows; j++) for (let q = 0; q < n; q++) { const a = o + j * (n + 1) + q, b = a + n + 1; g.i.push(a, b, a + 1, a + 1, b, b + 1); }
  if (R(0) > W * .06) { const c = g.p.length / 3; put(0, 0, y + h, 9, mid, .05, 1); for (let q = 0; q < n; q++) g.i.push(c, o + q, o + q + 1); }
}

/** Any other thing: it swells from its edge to its middle, front and back. tilt lays it back. hang: at is the top. */
export function puff(B, k, name, x, y, z, h, yaw = 0, { deep = 1, tilt = 0, col = [1, 1, 1], fine = false, back = true, roll = 0, wide = 1 } = {}) {
  const [m, [u0, v0, u1, v1, ar, G]] = of(name), g = B.get(m + k), W = h * ar * wide, I = fine ? [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : [-1, 0, 2, 4, 6, 8, 9], n = I.length, C = Math.cos(yaw), S = Math.sin(yaw), ct = Math.cos(tilt), sq = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll);
  const D = (i, j) => i < 0 || j < 0 || i > 8 || j > 8 ? 0 : (G.charCodeAt(j * 9 + i) - 48) / 60 * .5 * h * deep, U = i => i < 0 ? 0 : i > 8 ? 1 : (i + .5) / 9;
  for (const f of back ? [1, -1] : [1]) { const o = g.p.length / 3;
    for (const j of I) for (const i of I) {
      let a = (U(i) - .5) * W, b = (1 - U(j) - .5) * h; const d = D(i, j) * f, nx = (D(i - 1, j) - D(i + 1, j)) / (W / 4.5), ny = (D(i, j + 1) - D(i, j - 1)) / (h / 4.5), l = Math.hypot(nx, ny, 1); let N = [nx / l, ny / l, f / l];
      const A = a * cr - b * sr, b2 = a * sr + b * cr, y2 = (b2 + h / 2) * ct + d * sq, z2 = d * ct - (b2 + h / 2) * sq, n2 = [N[0] * cr - N[1] * sr, 0, 0], q = N[0] * sr + N[1] * cr; n2[1] = q * ct + N[2] * sq; n2[2] = N[2] * ct - q * sq;
      g.p.push(x + A * C + z2 * S, y + y2, z - A * S + z2 * C); g.n.push(n2[0] * C + n2[2] * S, n2[1], -n2[0] * S + n2[2] * C); g.u.push(u0 + (u1 - u0) * U(i), v1 - (v1 - v0) * U(j)); const s = f < 0 ? .82 : 1; g.c.push(col[0] * s, col[1] * s, col[2] * s, 0);
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = o + j * n + i, b = a + n; if (f > 0) g.i.push(a, b, a + 1, a + 1, b, b + 1); else g.i.push(a, a + 1, b, a + 1, b + 1, b); }
  }
}

/** A mark on the ground: cracks, covers, leaves, litter. */
export function mark(B, k, name, x, y, z, size, yaw = 0, col = [1, 1, 1], stretch = 1) {
  const [u0, v0, u1, v1, ar] = DECALS[name], w = size * Math.min(1, ar) / 2, h = size * Math.min(1, 1 / ar) / 2 * stretch, C = Math.cos(yaw), S = Math.sin(yaw), P = (a, b) => [x + a * C + b * S, y, z - a * S + b * C]; B.quad('mark' + k, P(-w, h), P(w, h), P(w, -h), P(-w, -h), [u0, v0, u1, v1], col, [0, 1, 0]);
}

/** Cloth or tin over a stall: high at the back, low in front, sagging between the poles, with a loose edge. */
export function awning(B, k, P, i, w, y0, y1, o0, o1) {
  const [u0, v0, u1, v1] = GOODS['aw' + i], tin = i === 1 || i === 6, vm = v1 - (v1 - v0) * .68, nx = 10, ny = tin ? 1 : 3, at = (a, b) => [(a - .5) * w, y0 + (y1 - y0) * b - (tin ? (Math.round(a * nx) % 2 ? .025 : 0) : (Math.sin(a * PI) * .09 + Math.sin(a * PI * 3) * .02) * Math.sin(Math.max(.12, b) * PI * .85)), o0 + (o1 - o0) * b];
  for (let j = 0; j < ny; j++) for (let q = 0; q < nx; q++) { const a = q / nx, b = (q + 1) / nx, c = j / ny, d = (j + 1) / ny, A = P(...at(a, d)), Bq = P(...at(b, d)), Cq = P(...at(b, c)), D = P(...at(a, c)), uv = [u0 + (u1 - u0) * a, v1 + (vm - v1) * d, u0 + (u1 - u0) * b, v1 + (vm - v1) * c]; B.quad('goods' + k, A, Bq, Cq, D, uv, [1.04, 1.04, 1.02]); B.quad('goods' + k, Bq, A, D, Cq, [uv[2], uv[1], uv[0], uv[3]], [.62, .6, .57]); }
  if (!tin) for (let q = 0; q < nx; q++) { const a = q / nx, b = (q + 1) / nx, e = at(a, 1), f = at(b, 1), d = .24, s = Math.sin(q * 1.9) * .03, t = Math.sin((q + 1) * 1.9) * .03, A = P(e[0], e[1] - d, e[2] + .02 + s), Bq = P(f[0], f[1] - d, f[2] + .02 + t), uv = [u0 + (u1 - u0) * a, v0 + .004, u0 + (u1 - u0) * b, vm]; B.quad('goods' + k, A, Bq, P(...f), P(...e), uv); B.quad('goods' + k, Bq, A, P(...e), P(...f), [uv[2], uv[1], uv[0], uv[3]], [.6, .58, .55]); }
}

/** A wooden stool. */
export function stool(B, k, x, y, z, yaw = 0, s = 1) { const C = Math.cos(yaw), S = Math.sin(yaw), P = (a, u, b) => [x + (a * C + b * S) * s, y + u * s, z + (b * C - a * S) * s]; B.box('plank' + k, ...P(0, .42, 0), .36 * s, .045 * s, .3 * s, { yaw, s:.9, col:[.9, .74, .56] }); for (const a of [-1, 1]) { for (const b of [-1, 1]) B.tube('bark' + k, P(a * .18, 0, b * .15), P(a * .14, .42, b * .11), .022 * s, .02 * s, { n:4, col:[.75, .55, .38] }); B.tube('bark' + k, P(a * .165, .16, -.135), P(a * .165, .16, .135), .013 * s, .013 * s, { n:4, col:[.7, .5, .35] }); } }
/** The white plastic chair that stands in every shop. */
export function chair(B, k, x, y, z, yaw = 0, col = [1.1, 1.1, 1.08]) {
  const C = Math.cos(yaw), S = Math.sin(yaw), P = (a, u, b) => [x + a * C + b * S, y + u, z + b * C - a * S], q = 'white' + k; for (const a of [-1, 1]) { B.tube(q, P(a * .25, 0, .22), P(a * .23, .62, .2), .022, .026, { n:5, col }); B.tube(q, P(a * .25, 0, -.25), P(a * .22, .42, -.18), .022, .026, { n:5, col }); B.tube(q, P(a * .23, .62, .2), P(a * .25, .66, -.2), .026, .024, { n:5, col }); }
  B.box(q, ...P(0, .39, .01), .46, .03, .44, { yaw, col }); let p = null; for (let i = 0; i <= 8; i++) { const t = i / 8 * PI, e = P(-Math.cos(t) * .25, .62 + Math.sin(t) * .26, -.2 - Math.sin(t) * .06); if (p) B.tube(q, p, e, .024, .024, { n:5, col }); p = e; } for (let i = -2; i < 3; i++) for (const f of [0, 1]) { const a = i * .078, A = [P(a - .024, .42, -.2), P(a + .024, .42, -.2), P(a * 1.3 + .026, .85 - i * i * .02, -.25), P(a * 1.3 - .026, .85 - i * i * .02, -.25)]; B.quad(q, ...(f ? [A[1], A[0], A[3], A[2]] : A), undefined, col); }
}

/* ---------- what lies on a stall ---------- */
const VEG = ['tomato', 'onion', 'chilli', 'carrot', 'pumpkin', 'brinjal', 'beans', 'cabbage', 'potato'], ROUND = new Set([...VEG, 'jak', 'melon', 'pineapple', 'pot', 'steelpot', 'tea', 'juice', 'gas', 'barrel', 'tank', 'cone', 'postbox', 'potplant', 'basin', 'sack', 'mangoes', 'claylamp']);
/** Puts one thing down, turned or swollen, whichever fits it. */
export const item = (B, k, n, x, y, z, h, yaw = 0, o) => ROUND.has(n) ? turn(B, k, n, x, y, z, h, yaw, o) : puff(B, k, n, x, y, z, h, yaw, o);

export const STALLS = ['veg', 'fruit', 'food', 'cloth', 'pots', 'flower', 'coconut'];
/** A market stall 2.6 m wide. Its front looks along yaw. k: which big mesh it goes to. */
export function stall(B, k, x, y, z, yaw, kind, seed = 1, box = null) {
  const r = seeded(seed * 977 + 5), C = Math.cos(yaw), S = Math.sin(yaw), P = (l, u, o) => [x + l * C + o * S, y + u, z - l * S + o * C], put = (n, l, u, o, h, a = 0, op) => item(B, k, n, ...P(l, u, o), h, yaw + a, op), w = 2.6, any = a => a[r() * a.length | 0], wood = [.95, .84, .7];
  const post = (l, o, h) => B.tube('bark' + k, P(l, -.1, o), P(l, h, o), .042, .035, { n:6, col:[.95, .74, .48] }), aw = any(kind === 'food' ? [1, 6, 3, 8] : kind === 'flower' ? [2, 5, 7] : [0, 2, 3, 4, 5, 7, 8]);
  for (const l of [-1.26, 1.26]) { post(l, .62, 2.12); post(l, -.6, 2.55); B.tube('bark' + k, P(l, 2.5, -.6), P(l, 2.08, .64), .026, .026, { n:5, col:[.9, .7, .45] }); } B.tube('bark' + k, P(-1.36, 2.1, .62), P(1.36, 2.1, .62), .028, .028, { n:5, col:[.9, .7, .45] }); B.tube('bark' + k, P(-1.36, 2.52, -.6), P(1.36, 2.52, -.6), .028, .028, { n:5, col:[.9, .7, .45] });
  awning(B, k, P, aw, w + .5, 2.62, 2.1, -.85, 1.12);
  const table = (o, d, h) => { B.box('plank' + k, ...P(0, h - .05, o), 2.44, .05, d, { yaw, s:1.3, col:wood }); for (const l of [-1.1, 1.1]) for (const e of [-1, 1]) B.tube('bark' + k, P(l, 0, o + e * (d / 2 - .08)), P(l, h - .05, o + e * (d / 2 - .08)), .032, .032, { n:5, col:[.85, .66, .45] }); };
  const skirt = (o, h, key = 'batik') => { const n = 12, e = i => Math.sin(i * 2.1) * .025; for (let i = 0; i < n; i++) { const a = -1.22 + 2.44 * i / n, b = -1.22 + 2.44 * (i + 1) / n; B.quad(key + k, P(a, .12, o + .02 + e(i) * 1.6), P(b, .12, o + .02 + e(i + 1) * 1.6), P(b, h, o + .01), P(a, h, o + .01), [a / 1.1, .1, b / 1.1, h / 1.1 + .1], [1, 1, 1], null, undefined, .8); } };
  if (kind === 'veg') {
    table(.28, .62, .62); table(-.3, .56, .92); skirt(.59, .6, r() < .5 ? 'batik' : 'cadjan'); const a = VEG.slice().sort(() => r() - .5); for (let i = 0; i < 4; i++) { put(a[i], -.9 + i * .6, .62, .28, .43 + r() * .04, r() * 6); put(a[i + 4], -.9 + i * .6, .92, -.3, .43 + r() * .04, r() * 6); } put('sack', -1.05, 0, 1, .62, .3); put(a[8], .95, 0, 1.02, .46, 1); put('banana', -.55, 1.62, .6, .36, 0, { deep:.8 });
  } else if (kind === 'fruit') {
    table(.24, .7, .66); table(-.34, .46, .94); skirt(.59, .64); for (let i = 0; i < 5; i++) put('banana', -1 + i * .5, 1.56 + r() * .1, .6, .36 + r() * .06, (r() - .5) * .5, { deep:.8 }); put('mangoes', -.95, .66, .3, .34, .2); put('rambutan', -.42, .66, .32, .28, 0, { deep:1.1 }); put('woodapple', .06, .66, .32, .28, 0, { deep:1.1 }); put('papaya', .5, .66, .34, .24, .3, { deep:1.1 }); put('mangoes', 1, .66, .3, .34, 1); for (let i = 0; i < 4; i++) put('pineapple', -1.05 + i * .24, .94, -.34 + (i % 2) * .08, .4, r() * 6); for (let i = 0; i < 3; i++) put('melon', .1 + i * .28, .94, -.36, .3, r() * 6); put('jak', 1.02, .94, -.34, .48, 1); put('jak', 1, 0, 1, .55, 2); put('kingcoconut', -1, 0, 1, .55, .3);
  } else if (kind === 'food') {
    table(.2, .8, .82); skirt(.61, .8, 'plank'); const a = ['kottu', 'hopper', 'stringhopper', 'rice', 'wade', 'roti', 'bun'].sort(() => r() - .5); for (let i = 0; i < 5; i++) put(a[i], -.98 + i * .4, .835, .5, .27, (r() - .5) * .6, { deep:.35, tilt:1.05 }); for (let i = 0; i < 4; i++) put(i % 3 ? 'tea' : 'juice', 1.02 + (i % 2) * .1, .82, .16 + (i >> 1) * .12, .12, r() * 6); put('kettle', -.95, .82, -.04, .32, .3, { deep:1.2 }); put('steelpot', -.45, .82, -.02, .34); put('pot', .1, .82, -.02, .26); put('scraper', .62, .82, 0, .2, .4); put('gas', -1.05, 0, -.2, .62, 2); put('fan', 1.02, 1.75, .55, .5, .2, { deep:.5 }); put('lantern', -.1, 1.72, .6, .3);
    for (const l of [-.8, 0, .8]) stool(B, k, ...P(l, 0, 1.25), yaw + r());
  } else if (kind === 'cloth') {
    table(.24, .7, .7); skirt(.6, .68); const a = ['sarong', 'sari', 'shirt', 'batikcloth', 'frock', 'towel', 'uniform', 'trousers'].sort(() => r() - .5); for (let i = 0; i < 6; i++) put(a[i], -1.06 + i * .42, 1.12 + r() * .04, .58, .94, (r() - .5) * .3, { deep:.32 }); for (let i = 0; i < 5; i++) put('stack', -.96 + i * .48, .7, .2, .3, (r() - .5) * .2, { deep:1.3 }); for (let i = 0; i < 4; i++) put(a[(i + 3) % 8], -.9 + i * .6, 1.4, -.55, 1, 0, { deep:.32 });
  } else if (kind === 'pots') {
    table(-.2, .8, .6); for (let i = 0; i < 5; i++) put('pot', -1 + i * .5, .6, -.1 + (i % 2) * .1, .26 + r() * .1, r() * 6); for (let i = 0; i < 4; i++) put('pot', -.8 + i * .52, .9, -.3, .22, r() * 6); for (let i = 0; i < 6; i++) put(i % 3 === 2 ? 'steelpot' : 'pot', -1.05 + i * .42, 0, .75 + (i % 2) * .3, .28 + r() * .2, r() * 6); put('broom', 1.18, .05, .55, 1.25, .2, { deep:.6 }); put('broom', 1, .05, .6, 1.2, -.2, { deep:.6 }); for (let i = 0; i < 3; i++) put(['lantern', 'basin', 'lantern'][i], -.8 + i * .7, 1.7, .6, .34); put('basin', .4, 0, 1.2, .24); put('tin', -1.15, 0, 1.15, .4, .4, { deep:1.5 });
  } else if (kind === 'flower') {
    table(.24, .7, .68); skirt(.6, .66); for (let i = 0; i < 6; i++) put('garland', -1.05 + i * .42, 1.3, .6, .78, 0, { deep:.8 }); for (let i = 0; i < 7; i++) put(['lily', 'marigold', 'lily', 'pichcha', 'lily', 'hibiscus', 'lily'][i], -1.02 + i * .34, .68, .3 + (i % 2) * .12, .24, (r() - .5), { deep:.9, tilt:.5 }); for (let i = 0; i < 4; i++) put('claylamp', -.7 + i * .4, .68, .02, .12, r() * 6); put('oillamp', 1, .68, 0, .7); put('oillamp', -1.02, .68, 0, .7); for (const l of [-1.1, 1.1]) put('potplant', l, 0, 1, .7, r() * 6);
  } else {   // king coconuts, as at every road side
    table(-.15, .7, .74); skirt(.21, .72, 'cadjan'); for (let i = 0; i < 6; i++) put('kingcoconut', -1.05 + i * .42, 1.42 + (i % 2) * .08, .6, .52, r() - .5, { deep:.9 }); for (let i = 0; i < 5; i++) put('kingcoconut', -1 + i * .5, 0, .7 + (i % 2) * .34, .5, r() * 2, { deep:.9 }); for (let i = 0; i < 3; i++) put('kingcoconut', -.7 + i * .7, .74, -.1, .42, r(), { deep:.9 }); put('barrel', 1.12, 0, .95, .8); put('juice', .95, .74, .06, .14); put('juice', 1.1, .74, 0, .14);
  }
  if (box) { const e = Math.abs(C) * 1.32 + Math.abs(S) * .72, f = Math.abs(S) * 1.32 + Math.abs(C) * .72; box(x - e, x + e, z - f, z + f, y + 1.15); }
}
export { VEG };
