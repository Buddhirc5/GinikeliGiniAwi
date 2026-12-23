// Colombo, from the real map: every road, lake and building outline stands where it stands in life. Map data (c) OpenStreetMap contributors.
import * as THREE from 'three';
import { Geo, L, tint, inside, skinOf } from './geo.js';
import { landmarks, TALL } from './landmarks.js';
import { CX, far } from './far.js';
import { seeded } from './wind.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wait = () => new Promise(r => setTimeout(r));
const DEEP = -3.2, WET = -.95, CELL = 16, PAVE = .13, BAY = 3.2, STORY = 3.35;

const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];
const PAINT = { 0:[0xfff3dc, 0xf9e2b8, 0xdcebe6, 0xf6d3c0, 0xe3e9f2, 0xf5f2ea, 0xf0dfa6, 0xd5e6c8, 0xf3c7b2], 1:[0xffffff, 0xf8f0e0, 0xf2e6d0], 2:[0xffffff, 0xf4eee0, 0xe6e9e8, 0xf5e4cf, 0xdfe6ea], 3:[0xffffff, 0xe8f2f6], 4:[0xffffff, 0xf6eee2], 5:[0xfffaf0, 0xf6e6c6, 0xe6efe6, 0xf8ddcc, 0xe2ebf2, 0xfff0c8], 6:[0xffffff, 0xe6ecee, 0xf2ead8] };
const WALL = { 0:[12, 12, 8, 9], 1:[10, 11, 11], 2:[7, 8, 9, 5, 12, 2], 3:[0, 1, 2, 6], 4:[3, 4, 5, 3], 5:[13], 6:[14] };

/** Unpacks the map. */
function read(buf) {
  const n = new DataView(buf).getUint32(4, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), D = new Int16Array(buf.slice(8 + n)); let at = 0;
  const ring = () => { const m = D[at++], r = []; let x = 0, z = 0; for (let i = 0; i < m; i++) { x += D[at++]; z += D[at++]; r.push([x / 10, z / 10]); } return r; }, poly = () => { const m = D[at++], r = []; for (let i = 0; i < m; i++) { const q = ring(); if (q.length > 2) r.push(q); } return r; };
  const polys = k => { at = k; const m = D[at++], o = []; for (let i = 0; i < m; i++) { const p = poly(); if (p.length) o.push(p); } return o; }, lines = k => { at = k; const m = D[at++], o = []; for (let i = 0; i < m; i++) o.push([D[at++] / 10, ring()]); return o; };
  const M = { j, water:polys(j.water), marks:lines(j.marks), rails:lines(j.rails), tiles:j.tiles.map(t => ({ x:t.x, z:t.z, base:polys(t.base), green:polys(t.green), side:polys(t.side), road:polys(t.road) })), hand:j.marksHand };
  at = j.trees; M.trees = []; for (let m = D[at++]; m--;) M.trees.push([D[at++] / 10, D[at++] / 10]);
  at = j.edges; M.edges = []; for (let m = D[at++]; m--;) { const w = D[at++] / 10, a = D[at++], b = D[at++], q = D[at++]; M.edges.push({ w, a, b, name:j.roadNames[q], p:ring() }); }
  at = j.buildings; M.houses = []; for (let m = D[at++]; m--;) { const h = D[at++] / 10, st = D[at++]; M.houses.push({ h, st, p:ring(), i:M.houses.length }); } return M;
}

/** Makes the stacks of pictures. */
async function pictures(img, T) {
  const N = 512, LAY = 27, arr = new Uint8Array(N * N * 4 * LAY), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently:true });
  const lay = (i, f) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none'; f(); arr.set(new Uint8Array(g.getImageData(0, 0, N, N).data.buffer), i * N * N * 4); };
  // pictures are read from the bottom, so each is drawn upside down
  const flip = (im, x, y, w, h, n = 1) => { g.setTransform(1, 0, 0, -1, 0, N); const s = N / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.drawImage(im, x, y, w, h, i * s, j * s, s, s); };
  for (let i = 0; i < 16; i++) { lay(i, () => flip(img.facade1, (i % 4) * 512, (i >> 2) * 512, 512, 512)); if (i % 5 === 4) await wait(); }
  const whole = (i, m, n = 1, wash = null) => lay(i, () => { flip(m, 0, 0, m.width, m.height, n); if (wash) { g.globalAlpha = wash[1]; g.fillStyle = wash[0]; g.fillRect(0, 0, N, N); } });
  whole(L.roof, T.asphalt.image, 1, ['#b9b4a8', .72]); whole(L.tiles, T.tiles.image); whole(L.iron, T.iron.image, 1, ['#c8c4bc', .35]); await wait(); lay(L.plain, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); g.globalAlpha = .018; g.fillStyle = '#000'; for (let k = 0; k < 900; k++) g.fillRect(Math.random() * N, Math.random() * N, 3, 3); }); lay(L.shiny, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); });
  whole(L.road, T.asphalt.image); whole(L.pave, T.pave.image, 2); whole(L.grass, T.grass.image); await wait(); whole(L.dirt, T.dirt.image, 1, ['#a89a84', .3]); whole(L.stone, T.stone.image); lay(L.yard, () => { flip(T.asphalt.image, 0, 0, T.asphalt.image.width, T.asphalt.image.height); g.globalAlpha = .6; g.fillStyle = '#b3b0a6'; g.fillRect(0, 0, N, N); g.globalAlpha = .13; flip(T.dirt.image, 0, 0, T.dirt.image.width, T.dirt.image.height); });
  const make = (d, n, lays) => { const t = new THREE.DataArrayTexture(d, n, n, lays); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const a = make(arr, N, LAY); a.colorSpace = THREE.SRGBColorSpace; const K = 256, nor = new Uint8Array(K * K * 4 * 16); c.width = c.height = K; for (let i = 0; i < 16; i++) { g.setTransform(1, 0, 0, -1, 0, K); g.drawImage(img.facade1_n, (i % 4) * K, (i >> 2) * K, K, K, 0, 0, K, K); nor.set(new Uint8Array(g.getImageData(0, 0, K, K).data.buffer), i * K * K * 4); }
  const free = t => { t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; }; void free; return [a, make(nor, K, 16)];
}

/** Everything hard in the city, in squares of 16 m: outlines with a floor and a top. */
class Hard {
  constructor() { this.g = new Map(); this.stamp = 0; }
  key(i, j) { return (i + 500) * 4096 + j + 500; }
  add(p, h, low = -9, o = {}) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const b = { p, h, low, x0, x1, z0, z1, s:0, ...o }; for (let i = Math.floor((x0 - 1) / CELL); i <= Math.floor((x1 + 1) / CELL); i++) for (let j = Math.floor((z0 - 1) / CELL); j <= Math.floor((z1 + 1) / CELL); j++) { const k = this.key(i, j); let l = this.g.get(k); if (!l) this.g.set(k, l = []); l.push(b); } return b; }
  box(x, z, w, d, h, low, yaw = 0, o) { const C = Math.cos(yaw), S = Math.sin(yaw); return this.add([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * C + b * d / 2 * S, z - a * w / 2 * S + b * d / 2 * C]), h, low, o); }
  round(x, z, r, h, low, n = 16, o) { return this.add(Array.from({ length:n }, (_, i) => [x + Math.cos(i / n * 6.2832) * r, z + Math.sin(i / n * 6.2832) * r]), h, low, o); }
  list(x, z) { return this.g.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL))); }
  push(p, r, feet, step) {
    const l = this.list(p.x - CX, p.z); let hit = false; if (!l) return false; for (const b of l) {
      if (b.on === false || feet + step >= b.h - .02 || feet + 1.7 < b.low) continue; const x = p.x - CX, z = p.z; if (x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue; let best = 1e9, bx = 0, bz = 0; const q = b.p;
      for (let i = 0, n = q.length; i < n; i++) { const a = q[i], c = q[(i + 1) % n], ex = c[0] - a[0], ez = c[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), cx = a[0] + ex * t, cz = a[1] + ez * t, d = (x - cx) ** 2 + (z - cz) ** 2; if (d < best) { best = d; bx = cx; bz = cz; } }
      const d = Math.sqrt(best), into = inside(q, x, z); if (!into && d >= r) continue; hit = true; if (d < 1e-5) continue; const k = (into ? -1 : 1) * r / d; p.x = CX + bx + (x - bx) * k; p.z = bz + (z - bz) * k;
    } return hit;
  }
  top(X, z, y) { const x = X - CX, l = this.list(x, z); let t = -9; if (l) for (const b of l) if (b.on !== false && b.h <= y + .54 && b.h > t && !b.rail && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && inside(b.p, x, z)) t = b.h; return t; }
  at(X, y, z, r = 0) { const x = X - CX, l = this.list(x, z); if (l) for (const b of l) if (b.on !== false && y - r < b.h && y + r > b.low && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && inside(b.p, x, z)) return b; return null; }
  /** How far a straight line goes before it meets something. */
  ray(o, d, max) {
    const st = ++this.stamp, ox = o.x - CX, oz = o.z; let i = Math.floor(ox / CELL), j = Math.floor(oz / CELL), t = 0, best = max; const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1, ix = Math.abs(CELL / (d.x || 1e-9)), iz = Math.abs(CELL / (d.z || 1e-9)); let tx = ((d.x > 0 ? i + 1 : i) * CELL - ox) / (d.x || 1e-9), tz = ((d.z > 0 ? j + 1 : j) * CELL - oz) / (d.z || 1e-9);
    while (t < best) { const l = this.g.get(this.key(i, j)); if (l) for (const b of l) { if (b.s === st || b.rail || b.on === false) continue; b.s = st; const q = b.p; for (let k = 0, n = q.length; k < n; k++) { const a = q[k], c = q[(k + 1) % n], ex = c[0] - a[0], ez = c[1] - a[1], w = d.x * ez - d.z * ex; if (Math.abs(w) < 1e-9) continue; const ax = a[0] - ox, az = a[1] - oz, u = (ax * ez - az * ex) / w, v = (ax * d.z - az * d.x) / w; if (u >= 0 && u < best && v >= 0 && v <= 1) { const y = o.y + d.y * u; if (y < b.h && y > b.low) best = u; } }
        for (const y of d.y < 0 ? [b.h] : d.y > 0 && b.low > 0 ? [b.low] : []) { const u = (y - o.y) / d.y; if (u > 0 && u < best && inside(q, ox + d.x * u, oz + d.z * u)) best = u; } }
      if (tx < tz) { t = tx; tx += ix; i += sx; } else { t = tz; tz += iz; j += sz; } }
    if (d.y < 0) { const u = -o.y / d.y; if (u < best) best = Math.max(.1, u); } return best;
  }
}

/** Many copies of one thing. Only those near you are sent to the graphics chip. */
class Scatter {
  constructor(parts, items, { near = 0, reach, max, lit, shade = true }) { this.items = items; this.near = near * near; this.reach = reach * reach; this.max = Math.min(max, items.length); this.m = parts.map(o => { const im = new THREE.InstancedMesh(o.geometry, o.material, Math.max(1, this.max)); im.frustumCulled = false; im.count = 0; im.castShadow = shade; im.receiveShadow = shade; lit(im); return im; }); }
  fill(x, z, k = 1) { const M = this.m, a = this.items, far = this.reach * k * k; let n = 0; for (let i = 0; i < a.length && n < this.max; i++) { const q = a[i], d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d > far || d < this.near) continue; const s = q[3], c = Math.cos(q[2]) * s, t = Math.sin(q[2]) * s; for (const im of M) { const e = im.instanceMatrix.array, o = n * 16; e[o] = c; e[o + 2] = -t; e[o + 5] = s; e[o + 8] = t; e[o + 10] = c; e[o + 12] = q[0]; e[o + 13] = 0; e[o + 14] = q[1]; e[o + 15] = 1; } n++; } for (const im of M) { im.count = n; im.instanceMatrix.needsUpdate = true; } }
}

/* ---------- a building ---------- */
/** Works out everything about a building once, the same every time. */
function plan(b) {
  if (b.nf) return b; const r = seeded(b.i * 97 + 13), p = b.p; let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } b.area = Math.abs(a / 2); b.nf = Math.max(1, Math.round(b.h / STORY)); b.fh = b.h / b.nf; b.lay = pick(WALL[b.st], r()); b.col = tint(pick(PAINT[b.st], r())); b.r = r();
  let best = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length], l = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]); if (l > best) { best = l; b.yaw = Math.atan2(q[1] - p[i][1], q[0] - p[i][0]); } } const C = Math.cos(b.yaw), S = Math.sin(b.yaw); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, z] of p) { const u = x * C + z * S, v = z * C - x * S; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } b.U = [u0, u1, v0, v1]; b.full = b.area / ((u1 - u0) * (v1 - v0));
  b.hip = b.full > .8 && b.nf < 5 && Math.min(u1 - u0, v1 - v0) < 19 && (b.st === 5 || b.st === 1 && r() < .7 || b.st === 0 && r() < .42); b.lid = b.st === 6 || (b.st === 5 || b.st === 0) && r() < .35 ? L.iron : L.tiles; b.shop = b.st === 0 || (b.st === 2 && b.r < .55); return b;
}
/** The shape you see from anywhere: walls with their windows, and a roof. */
function shell(g, b, base = 0) {
  plan(b); const { p, h, nf, col } = b, n = p.length, wall = !b.hip && b.st !== 6 ? .9 : 0, low = b.shop && nf > 0 ? b.fh : 0, dirty = [col[0] * .8, col[1] * .78, col[2] * .74];
  for (let i = 0; i < n; i++) {
    const a = p[i], q = p[(i + 1) % n], dx = q[0] - a[0], dz = q[1] - a[1], m = Math.hypot(dx, dz); if (m < .05) continue; const N = [dz / m, 0, -dx / m], bays = m < 1.7 ? m / BAY : Math.max(1, Math.round(m / BAY)), u0 = ((b.i * 3 + i * 5) % 4) / 4, u1 = u0 + bays / 4, W = (y0, y1, uv, c, l) => { const o = g.v; g.vert(q[0], y0, q[1], ...N, uv[0], uv[1], c, l); g.vert(a[0], y0, a[1], ...N, uv[2], uv[1], c, l); g.vert(a[0], y1, a[1], ...N, uv[2], uv[3], c, l); g.vert(q[0], y1, q[1], ...N, uv[0], uv[3], c, l); g.tri(o, o + 1, o + 2); g.tri(o, o + 2, o + 3); };
    if (low) { const row = ((b.i + i) % 4) / 4; W(base, base + low, [u0, row + .003, u1, row + .247], col, L.shop); if (nf > 1) W(base + low, base + h, [u0, .25, u1, nf / 4], col, b.lay); } else { const y1 = Math.min(h, b.fh); W(base, base + y1, [u0, 0, u1, .25], dirty, b.lay); if (nf > 1) W(base + y1, base + h, [u0, .25, u1, nf / 4], col, b.lay); }
    if (wall) W(base + h, base + h + wall, [0, 0, m / 3, .3], col, L.plain);
  }
  roof(g, b, base);
}
function roof(g, b, base) {
  const { p, h } = b, y = base + h; if (!b.hip) { g.flat([p], y + .02, b.st === 6 ? tint(pick([0xb8c0c2, 0x9fb0b4, 0xb7a08c], b.r)) : tint(pick([0xffffff, 0xe8e2d6, 0xd6d2c8, 0xf2e2cc], b.r)), b.st === 6 ? L.iron : L.roof, 5); return; }
  const [u0, u1, v0, v1] = b.U, C = Math.cos(b.yaw), S = Math.sin(b.yaw), w = v1 - v0, vm = (v0 + v1) / 2, long = u1 - u0 > w, half = Math.min(u1 - u0, w) / 2, up = half * (b.st === 0 ? .42 : .55), um = (u0 + u1) / 2, r0 = long ? u0 + half * .82 : um, r1 = long ? u1 - half * .82 : um, q0 = long ? vm : v0 + half * .82, q1 = long ? vm : v1 - half * .82, col = tint(b.lid === L.iron ? pick([0xb59a86, 0x9aa4a4, 0xa8705a], b.r) : pick([0xffffff, 0xf0d8c8, 0xe0c0b0], b.r)), n = p.length, e = .55, cu = (u0 + u1) / 2, cv = vm;
  const out = p.map(([x, z]) => { const u = x * C + z * S, v = z * C - x * S; return [u + Math.sign(u - cu) * e, v + Math.sign(v - cv) * e]; }), W = (u, v, t) => [u * C - v * S, t, u * S + v * C], near = ([u, v]) => long ? [clamp(u, r0, r1), vm] : [um, clamp(v, q0, q1)];
  for (let i = 0; i < n; i++) { const a = out[i], q = out[(i + 1) % n], A = near(a), Q = near(q), m = Math.hypot(q[0] - a[0], q[1] - a[1]), s = Math.hypot(half, up) / 2.6; g.quad(W(...q, y - .18), W(...a, y - .18), W(...A, y + up), W(...Q, y + up), col, b.lid, [0, 0, m / 2.6, s]); g.quad(W(...q, y - .36), W(...a, y - .36), W(...a, y - .18), W(...q, y - .18), tint(0xe8dfcf), L.plain); }
}
/** What you see up close: ledges, balconies, boxes, cloth roofs, tanks. */
function detail(g, b, kind) {
  plan(b); const { p, h, nf, fh, st, col } = b, r = seeded(b.i * 31 + 7), n = p.length, white = tint(0xf2efe6), trim = [Math.min(255, col[0] * 1.08), Math.min(255, col[1] * 1.08), Math.min(255, col[2] * 1.08)], dark = tint(0x3a3f42), lim = Math.min(nf, 9);
  for (let i = 0; i < n; i++) {
    const a = p[i], q = p[(i + 1) % n], dx = q[0] - a[0], dz = q[1] - a[1], m = Math.hypot(dx, dz); if (m < 1.8) continue; const nx = dz / m, nz = -dx / m, tx = dx / m, tz = dz / m, yaw = Math.atan2(nx, nz), at = (s, o) => [a[0] + tx * s + nx * o, a[1] + tz * s + nz * o], bays = Math.max(1, Math.round(m / BAY)), bw = m / bays, mid = at(m / 2, 1.6), street = kind(mid[0], mid[1]) > 1;
    if (inside(p, mid[0], mid[1])) continue; const bar = (y, hh, o, c, l) => { const [x, z] = at(m / 2, o / 2); g.box(x, y, z, m + o * 1.6, hh, o, c, { yaw, l, low:true }); };
    if (st < 3 || st === 5) for (let f = 1; f < lim; f++) bar(f * fh - .1, .2, st === 1 ? .34 : .2, trim); if (!b.hip) { bar(h - .16, .32, st === 1 ? .55 : .3, trim); bar(h + .82, .14, .16, trim); }
    if (st === 1) { bar(0, .9, .14, tint(0xcfc6b2)); for (let k = 0; k <= bays; k++) { const [x, z] = at(k * bw, .16); g.box(x, 0, z, .46, h, .32, trim, { yaw }); } }
    for (let k = 0; k < bays; k++) {
      const s = (k + .5) * bw;
      if (b.shop && street) { const c = tint(pick([0xb8392c, 0x24608f, 0x2f7f4f, 0xd59a2a, 0x7a4a86, 0xc9642a, 0x2a8086, 0xeae4d4], r())); if (r() < .62) { const o = 1 + r() * .7, y = fh - .55, A = at(s - bw * .47, .02), B = at(s + bw * .47, .02), D = at(s - bw * .47, o), E = at(s + bw * .47, o); for (let w = 0; w < 6; w++) { const f0 = w / 6, f1 = (w + 1) / 6, mx = (P, Q, f) => [P[0] + (Q[0] - P[0]) * f, P[1] + (Q[1] - P[1]) * f], cc = w % 2 ? white : c, P0 = mx(B, A, f0), P1 = mx(B, A, f1), O0 = mx(E, D, f0), O1 = mx(E, D, f1); g.quad([O0[0], y - .42, O0[1]], [O1[0], y - .42, O1[1]], [P1[0], y, P1[1]], [P0[0], y, P0[1]], cc); g.quad([O0[0], y - .62, O0[1]], [O1[0], y - .62, O1[1]], [O1[0], y - .42, O1[1]], [O0[0], y - .42, O0[1]], cc); } }
        else { const [x, z] = at(s, .16); g.box(x, fh - .75, z, bw * .92, .72, .16, c, { yaw }); } if (nf > 1 && r() < .4) { const [x, z] = at(k * bw + .15, .62); g.box(x, fh + .5 + r() * .5, z, .12, 1.3 + r() * 1.4, .95, tint(pick([0xc23b2e, 0x1f5c96, 0xe0a52c, 0x2f7f4f, 0xf0ece0], r())), { yaw }); } }
      for (let f = b.shop ? 1 : 0; f < lim; f++) {
        const y = f * fh; if (f > 0 && (st === 4 || (st === 2 || st === 0) && (b.r * 7 + k) % 3 < 1 && b.lay !== 2)) { const [x, z] = at(s, .55), o = 1.1; g.box(x, y - .06, z, bw * .86, .16, o, trim, { yaw, low:true }); for (const e of [-1, 1]) { const A = at(s + e * bw * .42, .03), B = at(s + e * bw * .42, 1.06); for (const u of [.5, .98]) g.rod([A[0], y + u, A[1]], [B[0], y + u, B[1]], .022, dark, { n:4 }); } const A = at(s - bw * .42, 1.06), B = at(s + bw * .42, 1.06); for (const u of [.5, .98]) g.rod([A[0], y + u, A[1]], [B[0], y + u, B[1]], .025, dark, { n:4 }); for (let w = 0; w <= 8; w++) { const c = at(s + (w / 8 - .5) * bw * .84, 1.06); g.rod([c[0], y + .1, c[1]], [c[0], y + .98, c[1]], .014, dark, { n:3 }); } }
        else if (st < 3 && f < 5 && r() < .22) { const [x, z] = at(s + (r() - .5) * .8, .26); g.box(x, y + .55, z, .84, .58, .36, tint(0xe4e2d8), { yaw, low:true }); const [u, w] = at(s, .47); void u; void w; }
        else if (st < 3 && f < 5 || st === 5) { const [x, z] = at(s, .3); g.box(x, y + fh * .8, z, bw * .62, .07, .55, trim, { yaw, low:true }); }
      }
    }
  }
  if (!b.hip && b.area > 45 && st !== 6) {                          // things on the roof
    const [u0, u1, v0, v1] = b.U, C = Math.cos(b.yaw), S = Math.sin(b.yaw), put = f => { for (let t = 0; t < 6; t++) { const u = u0 + (u1 - u0) * (.15 + r() * .7), v = v0 + (v1 - v0) * (.15 + r() * .7), x = u * C - v * S, z = u * S + v * C; if (inside(p, x, z)) { f(x, z); return; } } }, cnt = b.area > 400 ? 4 : 2;
    put((x, z) => { g.box(x, h, z, 2.6, 2.5, 3.4, trim, { yaw:-b.yaw }); g.box(x, h + 2.5, z, 3, .14, 3.8, trim, { yaw:-b.yaw, low:true }); });
    for (let k = 0; k < cnt; k++) put((x, z) => { const c = tint(pick([0x23272a, 0x23272a, 0x2d5f97, 0xd8d4c6], r())); g.box(x, h, z, 1.5, .8, 1.5, tint(0xb9b2a4)); g.lathe(x, z, [[.02, h + .8], [.62, h + .8], [.66, h + 1.1], [.62, h + 1.3], [.66, h + 1.5], [.62, h + 1.7], [.6, h + 1.95], [.22, h + 2.18], [.2, h + 2.28], [0, h + 2.28]], c, { n:12 }); });
    if (r() < .6) put((x, z) => { g.rod([x, h, z], [x, h + 3.6, z], .025, dark, { n:4 }); for (let k = 0; k < 4; k++) g.rod([x - .5, h + 2.7 + k * .25, z], [x + .5, h + 2.7 + k * .25, z], .012, dark, { n:3 }); });
  }
}

/* ---------- the city ---------- */
export async function createColombo({ stage, land, group, report = () => {} }) {
  const load = n => new THREE.ImageLoader().loadAsync(`/story/${n}.webp`), [buf, facade1, facade1_n] = await Promise.all([fetch('/story/colombo1.bin').then(r => { if (!r.ok) throw new Error('map ' + r.status); return r.arrayBuffer(); }), load('facade1'), load('facade1_n')]); report(.2);
  const map = read(buf), [X0, X1, Z0, Z1, TILE] = map.j.area; await wait(); const [arr, nor] = await pictures({ facade1, facade1_n }, land.T); report(.4); await wait();
  const root = new THREE.Group(); root.position.set(CX, 0, 0); root.updateMatrix(); root.matrixAutoUpdate = false; group.add(root); const skin = skinOf(arr, nor), tall = skinOf(arr, nor, { haze:.62 }), lines = skinOf(arr, nor, { polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-6 }), under = skinOf(arr, nor, { polygonOffset:true, polygonOffsetFactor:3, polygonOffsetUnits:12 }), hard = new Hard(), W = tint(0xffffff);

  // a small picture of the map tells what is under your feet: 0 ground, 1 grass, 2 pavement, 3 road, 9 water
  const RS = 1.6, RW = Math.round((X1 - X0) / RS), RH = Math.round((Z1 - Z0) / RS), kinds = new Uint8Array(RW * RH), mapC = document.createElement('canvas'); mapC.width = 1024; mapC.height = Math.round(1024 * RH / RW);
  { const c = document.createElement('canvas'); c.width = RW; c.height = RH; const g = c.getContext('2d', { willReadFrequently:true }), draw = (cx, k, ps, f) => { cx.fillStyle = f; for (const q of ps) { cx.beginPath(); for (const ring of q) { ring.forEach(([x, z], i) => i ? cx.lineTo((x - X0) * k, (z - Z0) * k) : cx.moveTo((x - X0) * k, (z - Z0) * k)); cx.closePath(); } cx.fill('evenodd'); } };
    const all = k => map.tiles.flatMap(t => t[k]), mg = mapC.getContext('2d'), mk = 1024 / (X1 - X0); g.imageSmoothingEnabled = false; for (const [k, v] of [['green', 40], ['side', 90], ['road', 140]]) draw(g, 1 / RS, all(k), `rgb(${v},0,0)`); draw(g, 1 / RS, map.water, 'rgb(250,0,0)'); const d = g.getImageData(0, 0, RW, RH).data; for (let i = 0; i < kinds.length; i++) { const v = d[i * 4]; kinds[i] = v > 195 ? 9 : v > 115 ? 3 : v > 65 ? 2 : v > 20 ? 1 : 0; }
    mg.fillStyle = '#5b6262'; mg.fillRect(0, 0, mapC.width, mapC.height); draw(mg, mk, all('green'), '#4a6a40'); draw(mg, mk, all('side'), '#7d8484'); draw(mg, mk, all('road'), '#b4baba'); draw(mg, mk, map.water, '#4d7f8f'); draw(mg, mk, map.houses.map(b => [b.p]), '#8f8a80'); draw(mg, mk, Object.values(map.hand).flat().map(p => [p]), '#e8b04a'); }
  const kind = (x, z) => { const i = Math.floor((x - X0) / RS), j = Math.floor((z - Z0) / RS); return i < 0 || j < 0 || i >= RW || j >= RH ? 9 : kinds[j * RW + i]; }; report(.5); await wait();

  // ground
  const add = (g, mat, o = {}) => { if (!g.k) return null; const m = g.mesh(mat); root.add(Object.assign(m, o)); return m; }, soil = tint(0xc4c6bd);
  for (const t of map.tiles) { const g = new Geo(4096); for (const p of t.base) g.flat(p, 0, soil, L.yard, 6); for (const p of t.green) g.flat(p, .02, W, L.grass, 4); for (const p of t.road) g.flat(p, 0, tint(0xeeeeee), L.road, 5); for (const p of t.side) { g.flat(p, PAVE, W, L.pave, 4.8); for (const ring of p) g.walls(ring, -.05, PAVE, tint(0xd9d6cd), L.plain, 3); } t.mesh = add(g, skin); if (t.x === X0) await wait(); }
  { const g = new Geo(8192), c = tint(0xe8e4da), shore = []; for (const p of map.water) { for (const ring of p) { const n = ring.length, wt = p === map.water[0]; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], m = Math.hypot(b[0] - a[0], b[1] - a[1]); if (m < .1 || a[0] <= X0 + 1 && b[0] <= X0 + 1 || Math.abs(a[1] - b[1]) < .1 && (a[1] <= Z0 + 1 || a[1] >= Z1 - 1)) continue; g.quad([a[0], -1.6, a[1]], [b[0], -1.6, b[1]], [b[0], .12, b[1]], [a[0], .12, a[1]], c, L.stone, [0, 0, m / 3, .57]); g.quad([a[0], .12, a[1]], [b[0], .12, b[1]], [b[0] + (b[1] - a[1]) / m * .5, .12, b[1] - (b[0] - a[0]) / m * .5], [a[0] + (b[1] - a[1]) / m * .5, .12, a[1] - (b[0] - a[0]) / m * .5], c, L.plain); shore.push([a, b, m, wt]); } } } add(g, skin); }
  // water
  const waves = land.waves(), wm = new THREE.MeshStandardMaterial({ color:0x23474c, roughness:.09, metalness:.1, normalMap:waves, normalScale:new THREE.Vector2(.55, .55), envMapIntensity:1.25 }); { const s = map.water.map(p => { const g = new THREE.ShapeGeometry(Object.assign(new THREE.Shape(p[0].map(([x, z]) => new THREE.Vector2(x, -z))), { holes:p.slice(1).map(h => new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z)))) })); g.rotateX(-Math.PI / 2); const u = g.attributes.uv, q = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i) / 9, q.getZ(i) / 9); return g; }); for (const g of s) { const m = new THREE.Mesh(g, wm); m.position.y = WET; root.add(m); } const sea = new THREE.Mesh(new THREE.PlaneGeometry(5200, 7000).rotateX(-Math.PI / 2).translate(X0 - 2600, WET, 0), wm); { const u = sea.geometry.attributes.uv, q = sea.geometry.attributes.position; for (let i = 0; i < 4; i++) u.setXY(i, q.getX(i) / 9, q.getZ(i) / 9); } root.add(sea); }
  // land that goes on past the edge of the map, so the city never ends in nothing
  { const g = new Geo(64), c = tint(0xa9aa9c); for (const [a, b, d, e] of [[X1, X1 + 2600, Z0 - 2600, Z1 + 2600], [-900, X1, Z0 - 2600, Z0], [-700, X1, Z1, Z1 + 2600]]) g.quad([a, -.1, e], [b, -.1, e], [b, -.1, d], [a, -.1, d], c, L.yard, [0, 0, (b - a) / 9, (e - d) / 9]); add(g, under); }
  // haze where the sky meets the land; it moves with you
  const haze = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 18, 0, 6.2832, Math.PI * .4, Math.PI * .6), new THREE.ShaderMaterial({ side:THREE.BackSide, blending:THREE.CustomBlending, blendSrc:THREE.SrcAlphaFactor, blendDst:THREE.OneMinusSrcAlphaFactor, depthWrite:false, fog:false, uniforms:{ c:{ value:land.fog.color }, lift:{ value:0 } }, vertexShader:'varying vec3 p; void main(){ p = position/300.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader:'uniform vec3 c; uniform float lift; varying vec3 p; void main(){ float a = 1.-smoothstep(-.02, .2, p.y+lift); gl_FragColor = vec4(c, a*a*(3.-2.*a));\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }' })); haze.renderOrder = -8; haze.frustumCulled = false; root.add(haze);
  report(.6); await wait();

  // paint on the roads, and the railway
  const marks = [], tilesM = []; { const g = new Geo(16384), w = tint(0xf2f0e8), y = .012, strip = (a, b, o, half, yy, c, l = L.plain) => { const m = Math.hypot(b[0] - a[0], b[1] - a[1]); if (m < .05) return; const sx = (b[1] - a[1]) / m, sz = -(b[0] - a[0]) / m, P = (q, k) => [q[0] + sx * k, yy, q[1] + sz * k]; g.quad(P(a, o - half), P(a, o + half), P(b, o + half), P(b, o - half), c, l, [0, 0, half * 2 / 3, m / 3], [0, 1, 0]); };
    const walk = (p, step, f) => { let left = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], m = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = left; for (; s < m; s += step) f(a, b, s / m, m); left = s - m; } };
    for (const [wd, p] of map.marks) { walk(p, 7, (a, b, t, m) => { const u = Math.min(1, t + 3 / m), A = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], B = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; strip(A, B, 0, .075, y, w); if (wd > 12) { strip(A, B, wd / 4, .06, y, w); strip(A, B, -wd / 4, .06, y, w); } }); for (let i = 1; i < p.length; i++) for (const e of [-1, 1]) strip(p[i - 1], p[i], e * (wd / 2 - .35), .06, y, tint(0xe8b93a)); }
    const steel = tint(0x8a8078); for (const [, p] of map.rails) for (let i = 1; i < p.length; i++) { strip(p[i - 1], p[i], 0, 1.7, .03, tint(0x9a9288), L.stone); for (const e of [-.84, .84]) strip(p[i - 1], p[i], e, .045, .15, steel, L.shiny); }
    marks.push(...g.parts(lines, 240)); root.add(...marks); }
  // buildings: one far picture for each big square, close things for small squares when you come near
  const tiles = new Map(), cells = new Map(), sky = new Geo(16384); for (const b of map.houses) { const x = (Math.min(...b.p.map(q => q[0])) + Math.max(...b.p.map(q => q[0]))) / 2, z = (Math.min(...b.p.map(q => q[1])) + Math.max(...b.p.map(q => q[1]))) / 2; b.x = x; b.z = z; const k = Math.floor((x - X0) / TILE) * 100 + Math.floor((z - Z0) / TILE), q = Math.floor((x - X0) / 80) * 100 + Math.floor((z - Z0) / 80); (tiles.get(k) || tiles.set(k, []).get(k)).push(b); (cells.get(q) || cells.set(q, []).get(q)).push(b); }
  let done = 0; for (const [k, l] of tiles) { const g = new Geo(16384); for (const b of l) { b.tall = b.h > 44; if (b.tall) TALL(sky, b, plan(b), shell); else shell(g, b); hard.add(b.p, b.h + (plan(b).hip ? 0 : .02)); } const m = add(g, skin); if (m) { m.castShadow = false; const t = map.tiles.find(t => t.x === X0 + Math.floor(k / 100) * TILE && t.z === Z0 + k % 100 * TILE); if (t) t.town = m; } if (++done % 6 === 0) { report(.6 + .2 * done / tiles.size); await wait(); } }
  for (const t of map.tiles) for (const m of [t.mesh, t.town]) if (m) tilesM.push(m);
  // the same streets go on in the haze, so the city has no end
  { const again = (t, x, z) => { for (const m of [t.mesh, t.town]) if (m) { const c = new THREE.Mesh(m.geometry, skin); c.position.set(x, 0, z); c.updateMatrix(); c.matrixAutoUpdate = false; root.add(c); tilesM.push(c); } }, H = Z1 - Z0; for (const t of map.tiles) { if (t.x >= 480) for (const k of [1, 2]) again(t, 640 * k, 0); if (t.x >= -160 && t.z >= Z1 - 640) for (const k of [1, 2]) again(t, 0, 640 * k); if (t.x >= 0 && t.z < Z0 + 640) again(t, 0, -640); if (t.x >= 480 && t.z >= Z1 - 640) again(t, 640, 640); if (t.x >= 480 && t.z < Z0 + 640) again(t, 640, -640); } void H; }
  const big = []; { const g = sky, k = landmarks({ g, hard, map, root, skin, tall, kind, wm }); big.push(...g.parts(tall, 200)); root.add(...big); root.userData.k = k; } const famous = root.userData.k; report(.85); await wait();

  // green things and things along the road
  const r = seeded(9), trees = [], palms = [], lamps = [], poles = []; const clear = (x, z, d = 1) => { const l = hard.list(x, z); if (l) for (const b of l) if (x > b.x0 - d && x < b.x1 + d && z > b.z0 - d && z < b.z1 + d && inside(b.p, x, z)) return false; return true; };
  for (const [x, z] of map.trees) if (kind(x, z) < 3 && clear(x, z)) trees.push([x, z, r() * 6.3, .85 + r() * .5]);
  for (const e of map.edges) { let s = 6 + r() * 9; const p = e.p; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], m = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / m, nz = -(b[0] - a[0]) / m; for (; s < m; s += e.w > 8 ? 15 : 24) { const t = s / m, side = Math.round(s / 15 + i) % 2 ? 1 : -1, o = side * (e.w / 2 + 1.1), x = a[0] + (b[0] - a[0]) * t + nx * o, z = a[1] + (b[1] - a[1]) * t + nz * o; if (kind(x, z) !== 2 || !clear(x, z, .5)) continue; const yaw = Math.atan2(-nx * side, -nz * side), q = r(); if (e.w > 8) { if (q < .5) lamps.push([x, z, yaw, 1]); else (q < .85 ? trees : palms).push([x, z, r() * 6.3, .7 + r() * .35]); } else if (q < .6) poles.push([x, z, yaw + Math.PI / 2, 1]); } s -= m; } }
  for (let z = -760; z < 640; z += 11) for (let x = -1210; x < -1010; x += 3) if (kind(x, z) === 9 && kind(x + 7, z) !== 9 && kind(x + 10, z) < 3 && clear(x + 10, z)) { palms.push([x + 10 + r() * 2, z + r() * 3, r() * 6, .9 + r() * .4]); break; }
  for (let i = 0; i < 1500; i++) { const x = X0 + r() * (X1 - X0), z = Z0 + r() * (Z1 - Z0); if (kind(x, z) === 1 && x > -900 && clear(x, z, 3)) (r() < .8 ? trees : palms).push([x, z, r() * 6, .8 + r() * .6]); }
  for (let i = 0; i < 6500; i++) { const x = X0 + r() * (X1 - X0), z = Z0 + r() * (Z1 - Z0); if (kind(x, z) === 0 && x > -1000 && z > -900 && clear(x, z, 2) && clear(x + 2, z, 1) && clear(x - 2, z, 1)) (r() < .6 ? trees : palms).push([x, z, r() * 6, .6 + r() * .5]); }
  const lamp = new Geo(512), grey = tint(0x8d9599); lamp.lathe(0, 0, [[.16, 0], [.15, .5], [.085, .6], [.06, 7.2], [.05, 7.6]], grey, { n:8 }); lamp.rod([0, 7.5, 0], [0, 8, 1.7], .045, grey, { n:6 }); lamp.box(0, 7.95, 1.95, .28, .1, .75, tint(0x5a6064), { low:true }); lamp.box(0, 7.9, 1.95, .2, .06, .6, tint(0xfff4d0), { l:L.shiny, low:true });
  const pole = new Geo(512), con = tint(0xa9a397); pole.lathe(0, 0, [[.17, 0], [.12, 8.6], [0, 8.6]], con, { n:7 }); for (const y of [7.4, 8.2]) { pole.box(0, y, 0, .09, .1, 1.8, tint(0x6e6a62), { low:true }); for (const z of [-.8, -.3, .3, .8]) pole.lathe(0, z, [[.05, y + .1], [.06, y + .2], [.03, y + .27], [0, y + .27]], tint(0xd9d2c4), { n:6 }); }
  const lit = land.lit, S = [new Scatter(land.plant('tree', 11), trees, { reach:115, max:260, lit }), new Scatter(land.plant('far', 11), trees, { near:115, reach:620, max:2200, lit, shade:false }), new Scatter(land.plant('palm', 5), palms, { reach:190, max:240, lit }), new Scatter([lamp.mesh(skin)], lamps, { reach:240, max:260, lit }), new Scatter([pole.mesh(skin)], poles, { reach:150, max:200, lit })]; for (const s of S) root.add(...s.m); lit(root); report(.95); await wait();

  /* ---------- roads you can drive along ---------- */
  const at = new Map(); for (const e of map.edges) { e.l = 0; e.s = [0]; for (let i = 1; i < e.p.length; i++) e.s.push(e.l += Math.hypot(e.p[i][0] - e.p[i - 1][0], e.p[i][1] - e.p[i - 1][1])); for (const [n, d] of [[e.a, 1], [e.b, -1]]) (at.get(n) || at.set(n, []).get(n)).push([e, d]); }
  /** A spot on a road. d: which way along it, o: metres to the left. */
  const spot = (e, d, s, o, out) => { const u = clamp(d > 0 ? s : e.l - s, 0, e.l); let i = 1; while (i < e.s.length - 1 && e.s[i] < u) i++; const a = e.p[i - 1], b = e.p[i], m = e.s[i] - e.s[i - 1] || 1, t = (u - e.s[i - 1]) / m, dx = (b[0] - a[0]) / m * d, dz = (b[1] - a[1]) / m * d; out.x = CX + a[0] + (b[0] - a[0]) * t + dz * o; out.z = a[1] + (b[1] - a[1]) * t - dx * o; out.yaw = Math.atan2(dx, dz); return out; };
  const next = (e, d, big) => { const l = (at.get(d > 0 ? e.b : e.a) || []).filter(([q]) => q !== e && q.l > 4); if (!l.length) return [e, -d]; const y = spot(e, d, e.l - .5, 0, {}).yaw, w = l.map(([q, k]) => { const a = spot(q, k, 1, 0, {}).yaw - y; return Math.max(.02, 1.1 + Math.cos(a)) ** 2 * (big ? q.w * q.w / 60 : 1); }); let t = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) if ((t -= w[i]) <= 0) return l[i]; return l[0]; };
  const roadsNear = (x, z, a, b, min = 0) => map.edges.filter(e => { if (e.l < 12 || e.w < min) return false; const q = e.p[e.p.length >> 1], d = Math.hypot(q[0] + CX - x, q[1] - z); return d > a && d < b; });

  /* ---------- every frame ---------- */
  let fx = 1e9, fz = 1e9, fh = 0; const close = new Map(), todo = []; let place = '', placeAt = 0;
  function look(p, dt) {
    const x = p.x - CX, z = p.z; haze.position.set(x, p.y, z); waves.offset.x += dt * .011; waves.offset.y += dt * .007; famous.update(dt, p); if (Math.abs(x - fx) + Math.abs(z - fz) > 12 || Math.abs(p.y - fh) > 25) { fx = x; fz = z; fh = p.y; for (const m of big) { const c = m.geometry.boundingSphere; m.full(Math.hypot(c.center.x - x, c.center.z - z) - c.radius < 480); } const see = (p.y > 40 ? 2350 : 1250) + 20; for (const m of tilesM) { const c = m.geometry.boundingSphere; m.visible = Math.hypot(c.center.x + m.position.x - x, c.center.z + m.position.z - z) - c.radius < see; } const lineFar = p.y > 40 ? 900 : 330; for (const m of marks) { const c = m.geometry.boundingSphere; m.visible = Math.hypot(c.center.x - x, c.center.z - z) - c.radius < lineFar; } const up = p.y > 40 ? .55 : 1; S.forEach((s, i) => s.fill(x, z, i === 1 ? 1 : up)); todo.length = 0; const R = 175; if (p.y < 70) for (const [k, l] of cells) { const cx = X0 + (Math.floor(k / 100) + .5) * 80, cz = Z0 + (k % 100 + .5) * 80, d = Math.hypot(cx - x, cz - z), m = close.get(k); if (d < R && !m) todo.push([d, k, l]); else if (m) m.visible = d < R + 45; if (m && d > 520) { m.geometry.dispose(); root.remove(m); close.delete(k); } } else for (const m of close.values()) m.visible = false; todo.sort((a, b) => b[0] - a[0]); }
    if (todo.length) { const [, k, l] = todo.pop(), g = new Geo(8192); for (const b of l) if (!b.tall) detail(g, b, kind); if (g.k) { const m = add(g, skin); lit(m); m.castShadow = true; close.set(k, m); } }
    if ((placeAt -= dt) < 0) { placeAt = .7; place = famous.place(x, z, p.y) || road(x, z) || 'Colombo'; }
  }
  const road = (x, z) => { let best = 26, n = ''; for (const e of map.edges) if (e.name) for (let i = 1; i < e.p.length; i++) { const a = e.p[i - 1], b = e.p[i], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), d = Math.hypot(a[0] + ex * t - x, a[1] + ez * t - z); if (d < best) { best = d; n = e.name; } } return n; };
  const city = {
    root, hard, skin, kind, map:mapC, box:[CX + X0, CX + X1, Z0, Z1], famous, edges:map.edges, spot, next, roadsNear, get place() { return place; },
    height:(x, z) => { const k = kind(x - CX, z); return k === 9 ? famous.dry(x - CX, z) ? 0 : DEEP : k === 2 ? PAVE : 0; }, water:(x, z) => kind(x - CX, z) === 9 && !famous.dry(x - CX, z) ? WET : -99,
    /** The edge of the world, with some metres to spare. */
    out:(x, z, m = 0) => x < CX + X0 + m || x > CX + X1 - m || z < Z0 + m || z > Z1 - m, free:(x, z) => kind(x - CX, z) !== 9 && !hard.at(x, 1, z, .4), paved:(x, z) => kind(x - CX, z) === 2, look,
    /** A free place at the left side of the road nearest to a spot: x, z, yaw. */
    curb(x, z, min = 5) { let best = 1e9, out = null; const q = {}; for (const e of map.edges) if (e.w >= min && e.l > 14) for (let s = 5; s < e.l - 5; s += 4) for (const d of [1, -1]) { spot(e, d, s, e.w / 2 - 1.15, q); const l = Math.hypot(q.x - CX - x, q.z - z); if (l < best && kind(q.x - CX, q.z) === 3 && clear(q.x - CX, q.z, 1.5)) { best = l; out = [q.x, q.z, q.yaw]; } } return out || [CX + x, z, 0]; },
    green:[CX - 1068, -20, Math.PI + .06],
    /** Get the close things ready before the first picture. */
    ready(p) { look(p, .01); while (todo.length) look(p, .001); }, show(on) { root.visible = on; },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.dispose?.(); }); for (const t of [arr, nor, waves]) t.dispose(); for (const m of [skin, tall, lines, under, wm, haze.material]) m.dispose(); group.remove(root); far.city = null; },
  }; report(1); return far.city = city;
}
