// Colombo, from the real map: every road, lake and building outline stands where it stands in life. Map data (c) OpenStreetMap contributors.
import { mirror, wideShade, POST } from '../post.js';
import * as THREE from 'three';
import { lampLight } from './marks.js';
import { Geo, L, FACADES, LAYERS, tint, inside, skinOf } from './geo.js';
import { landmarks, TALL } from './landmarks.js';
import { CX, far } from './far.js';
import { seeded } from './wind.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wait = () => new Promise(r => setTimeout(r));
const DEEP = -3.2, WET = -.95, CELL = 16, PAVE = .13, STORY = 3.35;

const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];
const TINT = [0xffffff, 0xfff6e8, 0xe8edf0, 0xf2e8dc, 0xe2e2de, 0xffffff];
/** The photographed walls. w, b: metres and windows across; fh: one floor; e: where the floors begin in the picture, from the street up; the rest is the edge of the roof. */
const tower = c => ({ w:19.2, b:6, fh:3.35, c }), mid = (c, ...e) => ({ w:12.9, b:3, fh:3.35, c, e, top:1.25, bar:.3 }), fort = (c, b, ...e) => ({ w:4.35 * b, b, fh:4.4, c, e, top:1.5, bar:.42 }), stall = (c, cloth, ...e) => ({ w:7.8, b:1, fh:3.8, c, e, top:1.3, bar:.13, cloth });
const WALLS = [tower(0x8fa9b8), tower(0x9fc4b4), tower(0xf0f0ee), tower(0xd2b189), tower(0xaaa8a0), tower(0x3a3634), tower(0xf4f4f2), tower(0xc2beaf),
  mid(0x9db0a4, .2464, .4327, .6605, .8882), mid(0x9c8b62, .2505, .4741, .7039, .9006), mid(0xb28a7c, .2464, .4534, .6812, .9089), mid(0xa3ab8c, .2432, .4719, .7006, .9293), mid(0x9fb0ba, .2458, .475, .7, .9208), mid(0xa39c86, .2547, .4617, .6853, .9172), mid(0xa87c68, .2458, .4646, .7, .925), mid(0xaca898, .2458, .4646, .7, .925),
  fort(0xe0dcd4, 3, .3259, .6232, .9206), fort(0xc0b498, 4, .3102, .6286, .9265), fort(0xd0c09c, 3, .3224, .6122, .9265), fort(0xc4beb2, 3, .3149, .6299, .9202), fort(0xc4b088, 3, .3238, .6475, .9303), fort(0xdcd6cc, 3, .3224, .6245, .9061), fort(0xc4b48c, 4, .3361, .6373, .9303), fort(0xbcac88, 3, .3197, .6475, .9344),
  stall(0xb09a62, 0x9a938a, .3056, .632, .921), stall(0x5f9c96, 0xd9d4c2, .3111, .6409, .9207), stall(0xb492a0, 0x9c6a50, .3104, .6396, .9146), stall(0x587896, 0xa8484a, .3063, .6396, .9146), stall(0xb48450, 0x8c8a86, .3167, .6479, .9146), stall(0x8ea878, 0xc4bca4, .3112, .6452, .917), stall(0x9c5c50, 0x96583c, .3071, .6452, .9087), stall(0xb8a468, 0xbcb4a2, .3042, .6396, .9125)];
WALLS[L.station] = { w:15, b:5, fh:4.8, c:0xddd4bc, e:[.448, .861], top:1.6, bar:.4 };
Object.assign(WALLS, { [L.bank]:{ w:13.2, b:3, fh:4.8, c:0xb59c72, e:[.4, .865], top:1.3, bar:.45 }, [L.hotel]:{ w:25.6, b:8, fh:3.35, c:0xe6e3dc }, [L.mall]:{ w:17, b:1, fh:5.2, c:0x6d6c68, e:[.4, .64, .95], top:.8, bar:.2 }, [L.old1]:{ w:10.4, b:1, fh:3.9, c:0x9fa58a, e:[.285, .635, .915], top:1.2, bar:.3 }, [L.old2]:{ w:10.4, b:1, fh:3.9, c:0xb98d80, e:[.39, .655, .93], top:1.1, bar:.3 },
  [L.old3]:{ w:10.4, b:1, fh:4.3, c:0xbdb199, e:[.485, .945], top:.9, bar:.3 }, [L.arches]:{ w:13.6, b:4, fh:4.1, c:0xd8d2c6, e:[.495, .955], top:.7, bar:.3 }, [L.eaves]:{ w:9.6, b:2, fh:6.2, c:0xd8d0c0, e:[1], top:.1 }, [L.pharmacy]:{ w:10, b:1, fh:3.9, c:0xe4e4e0, e:[.43, .955], top:.7, bar:.2 }, [L.market]:{ w:11, b:1, fh:5.4, c:0x3f6a58, e:[1], top:.1 } });
WALLS[3] = { w:16, b:5, fh:3.35, c:0xe0c9a0 }; WALLS[19] = { w:13.2, b:3, fh:4.6, c:0xeceae4, e:[.408, .893], top:1.3, bar:.42 };
const DOORS = [8, 9, 10, 11, 12, 13, 14, 15];
/** Which wall a building gets: old market houses in Pettah, white and red stone in Fort, glass and flats where they stand in life. */
function wallOf(b, r) {
  const { st, h } = b, [x, z] = b.p[0], q = r(), low = h < 13; if (st !== 6 && x > -440 && x < -330 && z > -1190 && z < -1140) return L.station;
  if (st === 6) return L.iron; if (st === 1 && q < .2) return q < .1 ? L.bank : L.arches; if (st === 1) return 16 + Math.floor(q * 8); if (st === 3) return pick([0, 1, 5, 6, 0, 1], q); if (st === 4) return low ? pick([15, 12, 9, 13], q) : pick([2, 3, L.hotel, 3, 7], q);
  if (st === 2) return h > 13 && h < 27 && (q * 57) % 1 < .3 ? L.mall : low ? pick([11, 12, 13, 15, 7, 6], q) : pick([4, 7, 6, 5, 1, 4, 7, 0], q); if (st === 5) return pick([15, 12, 13, 15, 9, 10], q);
  const pettah = x > -300 && x < 620 && z < -1180; if (h < 16 && (q * 41) % 1 < (pettah ? .3 : .22)) return pick(pettah ? [L.old1, L.old2, L.old3] : [L.old1, L.pharmacy, L.old3, L.old2], (q * 173) % 1); return h > 23 ? pick([3, 7, L.hotel, 13, 12], q) : h < 14.5 && q < (pettah ? .92 : .3) ? 24 + Math.floor(r() * 8) : pick(DOORS, r());
}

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

/** Gets the photographed walls. */
export const walls = async () => Object.fromEntries(await Promise.all(['facade2', 'facade2_n', 'facade3', 'facade3_n', 'towers', 'towers_n', 'fronts5', 'fronts5_n', 'stupa5', 'carved5', 'woodcarve5', 'rooms5'].map(async n => [n, await new THREE.ImageLoader().loadAsync(`/story/${n}.webp`)])));
/** Makes the stacks of pictures. */
/** small: half the size, for a phone that ran out of memory before. */
export async function pictures(img, T, small) {
  const N = 512, Z = small ? 256 : N, LAY = LAYERS, arr = new Uint8Array(Z * Z * 4 * LAY), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently:true });
  const s = document.createElement('canvas'), sg = s.getContext('2d', { willReadFrequently:true }); s.width = s.height = Z;
  const lay = (i, f) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none'; f(); if (Z !== N) sg.drawImage(c, 0, 0, Z, Z); arr.set(new Uint8Array((Z === N ? g : sg).getImageData(0, 0, Z, Z).data.buffer), i * Z * Z * 4); };
  // pictures are read from the bottom, so each is drawn upside down
  const flip = (im, x, y, w, h, n = 1) => { g.setTransform(1, 0, 0, -1, 0, N); const s = N / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.drawImage(im, x, y, w, h, i * s, j * s, s, s); };
  const NEW = { 0:0, 3:1, 19:2 }, cell = i => i > 41 ? [img.fronts5, (i - 42) % 5, i > 46 ? 1 : 0] : i in NEW ? [img.towers, NEW[i], 0] : i < 32 ? [img.facade2, i % 8, i >> 3] : [img.facade3, (i - 32) % 5, i > 36 ? 1 : 0];
  for (let i = 0; i < FACADES; i++) { const [m, x, y] = cell(i); lay(i, () => flip(m, x * 512, y * 512, 512, 512)); if (i % 5 === 4) await wait(); }
  const whole = (i, m, n = 1, wash = null) => lay(i, () => { flip(m, 0, 0, m.width, m.height, n); if (wash) { g.globalAlpha = wash[1]; g.fillStyle = wash[0]; g.fillRect(0, 0, N, N); } });
  whole(L.roof, T.asphalt.image, 1, ['#b9b4a8', .72]); whole(L.tiles, T.tiles.image); whole(L.iron, T.iron.image, 1, ['#c8c4bc', .35]); await wait(); lay(L.plain, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); g.globalAlpha = .018; g.fillStyle = '#000'; for (let k = 0; k < 900; k++) g.fillRect(Math.random() * N, Math.random() * N, 3, 3); }); lay(L.shiny, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); });
  whole(L.road, T.asphalt.image); whole(L.pave, T.pave.image, 2); whole(L.grass, T.grass.image); await wait(); whole(L.dirt, T.dirt.image, 1, ['#a89a84', .3]); whole(L.stone, T.stone.image, 1, ['#cdc4b4', .55]); lay(L.yard, () => { flip(T.asphalt.image, 0, 0, T.asphalt.image.width, T.asphalt.image.height); g.globalAlpha = .6; g.fillStyle = '#b3b0a6'; g.fillRect(0, 0, N, N); g.globalAlpha = .13; flip(T.dirt.image, 0, 0, T.dirt.image.width, T.dirt.image.height); });
  whole(L.brick, T.brick.image, 1, ['#cf7a58', .42]); whole(L.lime, img.stupa5); whole(L.carved, img.carved5); await wait(); whole(L.carving, img.woodcarve5); for (const [i, x, y] of [[L.room1, 1, 1], [L.room2, 0, 0]]) lay(i, () => flip(img.rooms5, x * 512 + 4, y * 512 + 4, 504, 504));
  // ten painted shop names, two beside each other
  lay(L.sign, () => { g.setTransform(1, 0, 0, -1, 0, N); ['#8e2a22', '#6a3f22', '#1f5c50', '#e0c98c', '#7a2f5c', '#d9a53a', '#24508a', '#2c6a3c', '#5a2420', '#d8d2c2'].forEach((c, i) => { const x = i % 2 * 256, y = (i >> 1) * 102.4; g.fillStyle = c; g.fillRect(x, y, 256, 103); g.drawImage(T.signs.image, i % 2 * .5 * T.signs.image.width, (i >> 1) * .2 * T.signs.image.height, T.signs.image.width / 2, T.signs.image.height * .17, x + 12, y + 13, 232, 80); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 5; g.strokeRect(x + 2, y + 2, 252, 99); const d = g.createLinearGradient(0, y, 0, y + 102); d.addColorStop(0, 'rgba(40,30,20,.4)'); d.addColorStop(.3, 'rgba(40,30,20,.02)'); d.addColorStop(1, 'rgba(40,30,20,.24)'); g.fillStyle = d; g.fillRect(x, y, 256, 103); }); });
  const make = (d, n, lays) => { const t = new THREE.DataArrayTexture(d, n, n, lays); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const a = make(arr, Z, LAY); a.colorSpace = THREE.SRGBColorSpace; const K = small ? 128 : 256, nor = new Uint8Array(K * K * 4 * FACADES); c.width = c.height = K; for (let i = 0; i < FACADES; i++) { const [m, x, y] = cell(i); g.setTransform(1, 0, 0, -1, 0, K); g.drawImage(m === img.towers ? img.towers_n : m === img.fronts5 ? img.fronts5_n : m === img.facade2 ? img.facade2_n : img.facade3_n, x * K, y * K, K, K, 0, 0, K, K); nor.set(new Uint8Array(g.getImageData(0, 0, K, K).data.buffer), i * K * K * 4); if (i % 12 === 11) await wait(); }
  const free = t => { t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; }; return [free(a), free(make(nor, K, FACADES))];     // once on the graphics chip, no second copy
}

/** Everything hard in the city, in squares of 16 m: outlines with a floor and a top. */
export class Hard {
  constructor() { this.g = new Map(); this.stamp = 0; this.trunks = []; }   // trunks: [x, z, r, foot, top] of the trees around you
  bark(p, r, feet) { let hit = false; for (const t of this.trunks) { const dx = p.x - CX - t[0], dz = p.z - t[1], m = r + t[2], q = dx * dx + dz * dz; if (q < m * m && q > 1e-6 && feet < t[4] && feet > t[3] - 2) { const k = m / Math.sqrt(q); p.x = CX + t[0] + dx * k; p.z = t[1] + dz * k; hit = true; } } return hit; }
  key(i, j) { return (i + 500) * 4096 + j + 500; }
  add(p, h, low = -9, o = {}) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const b = { p, h, low, x0, x1, z0, z1, s:0, ...o }; for (let i = Math.floor((x0 - 1) / CELL); i <= Math.floor((x1 + 1) / CELL); i++) for (let j = Math.floor((z0 - 1) / CELL); j <= Math.floor((z1 + 1) / CELL); j++) { const k = this.key(i, j); let l = this.g.get(k); if (!l) this.g.set(k, l = []); l.push(b); } return b; }
  box(x, z, w, d, h, low, yaw = 0, o) { const C = Math.cos(yaw), S = Math.sin(yaw); return this.add([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * C + b * d / 2 * S, z - a * w / 2 * S + b * d / 2 * C]), h, low, o); }
  round(x, z, r, h, low, n = 16, o) { return this.add(Array.from({ length:n }, (_, i) => [x + Math.cos(i / n * 6.2832) * r, z + Math.sin(i / n * 6.2832) * r]), h, low, o); }
  list(x, z) { return this.g.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL))); }
  push(p, r, feet, step) {
    let hit = this.trunks.length > 0 && this.bark(p, r, feet); const l = this.list(p.x - CX, p.z); if (!l) return hit; for (const b of l) {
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
export class Scatter {
  constructor(parts, items, { near = 0, reach, max, lit, shade = true, y = 0 }) { this.items = items; this.y = y; this.near = near * near; this.reach = reach * reach; this.max = Math.min(max, items.length); this.m = parts.map(o => { const im = new THREE.InstancedMesh(o.geometry, o.material, Math.max(1, this.max)); im.frustumCulled = false; im.count = 0; im.castShadow = shade; im.receiveShadow = shade; lit(im); return im; }); }
  fill(x, z, k = 1) { const M = this.m, a = this.items, far = this.reach * k * k; let n = 0; for (let i = 0; i < a.length && n < this.max; i++) { const q = a[i], d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d > far || d < this.near) continue; const s = q[3], c = Math.cos(q[2]) * s, t = Math.sin(q[2]) * s; for (const im of M) { const e = im.instanceMatrix.array, o = n * 16; e[o] = c; e[o + 2] = -t; e[o + 5] = s; e[o + 8] = t; e[o + 10] = c; e[o + 12] = q[0]; e[o + 13] = q[4] ?? this.y; e[o + 14] = q[1]; e[o + 15] = 1; } n++; } for (const im of M) { im.count = n; im.instanceMatrix.needsUpdate = true; } }
}

/* ---------- a building ---------- */
/** Works out everything about a building once, the same every time. */
export function plan(b) {
  if (b.nf) return b; const r = seeded(b.i * 97 + 13), p = b.p; let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } b.area = Math.abs(a / 2); b.lay ??= wallOf(b, r); b.w = WALLS[b.lay]; b.nf = Math.max(1, Math.round(b.h / (b.w?.fh || STORY))); b.fh = b.h / b.nf; b.col = tint(b.st === 6 ? pick([0xc9cfd0, 0xa8bcc4, 0xc8a88c, 0x9fb4a4], r()) : pick(TINT, r())); b.r = r();
  let best = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length], l = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]); if (l > best) { best = l; b.yaw = Math.atan2(q[1] - p[i][1], q[0] - p[i][0]); } } const C = Math.cos(b.yaw), S = Math.sin(b.yaw); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, z] of p) { const u = x * C + z * S, v = z * C - x * S; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } b.U = [u0, u1, v0, v1]; b.full = b.area / ((u1 - u0) * (v1 - v0));
  b.hip = b.full > .8 && b.nf < 5 && Math.min(u1 - u0, v1 - v0) < 19 && (b.st === 5 || b.st === 1 && r() < .7 || b.st === 0 && r() < .42); b.lid = b.st === 6 || (b.st === 5 || b.st === 0) && r() < .35 ? L.iron : L.tiles; b.shop = b.st === 0 || b.st === 1 || b.lay === L.station || (b.st === 2 && b.r < .55); b.door = b.w && !b.w.e ? pick(DOORS, r()) : b.lay; return b;
}
const stallAt = (b, i, j) => 24 + (b.lay + b.i * 5 + i * 3 + j * 3 + (j >> 1)) % 8;
/** The part of a picture that fits on a wall: whole windows, or a plain strip on short walls. */
function span(w, m, i) { const bw = w.w / w.b, u0 = i % w.b / w.b; return m < bw * .6 ? [u0 + .01, u0 + .01 + m / w.w] : [u0, u0 + Math.max(1, Math.round(m / bw)) / w.b]; }
/** The shape you see from anywhere: walls with their windows, and a roof. */
export function shell(g, b, base = 0) {
  plan(b); const { p, h, nf, fh, col, w, lay } = b, n = p.length, cap = !b.hip && b.st !== 6, dirty = [col[0] * .8, col[1] * .78, col[2] * .74];
  for (let i = 0; i < n; i++) {
    const a = p[i], q = p[(i + 1) % n], dx = q[0] - a[0], dz = q[1] - a[1], m = Math.hypot(dx, dz); if (m < .05) continue; const N = [dz / m, 0, -dx / m];
    const W = (y0, y1, [u0, u1], v0, v1, l, c = col, foot = c) => { const o = g.v; g.vert(q[0], base + y0, q[1], ...N, u0, v0, foot, l); g.vert(a[0], base + y0, a[1], ...N, u1, v0, foot, l); g.vert(a[0], base + y1, a[1], ...N, u1, v1, c, l); g.vert(q[0], base + y1, q[1], ...N, u0, v1, c, l); g.tri(o, o + 1, o + 2); g.tri(o, o + 2, o + 3); };
    if (!w) { W(0, h, [0, m / 3], 0, h / 3, lay, col, dirty); if (cap) W(h, h + .9, [0, m / 3], 0, .3, L.plain); continue; }
    const U = span(w, m, b.i * 3 + i * 5); if (!w.e) { const D = b.shop ? WALLS[b.door] : null, y = D ? Math.min(h, 3.7) : 0; if (D) W(0, y, span(D, m, b.i + i), 0, D.e[0], b.door); if (h > y + .5) W(y, h, U, y ? 1 / 6 : 0, y ? (1 + Math.max(1, nf - 1)) / 6 : nf / 6, lay, col, y ? col : dirty); if (cap) W(h, h + .9, U, .97, 1, lay); continue; }
    // a row of market houses: every one has its own paint
    if (lay > 23 && lay < 32 && m >= w.w * 1.5) { const k = Math.round(m / w.w); for (let j = 0; j < k; j++) { const l = stallAt(b, i, j), e = WALLS[l].e, X = f => [q[0] + (a[0] - q[0]) * (j + f) / k, q[1] + (a[1] - q[1]) * (j + f) / k], A = X(0), B = X(1), Z = (y0, y1, v0, v1, foot = col) => { const o = g.v; g.vert(A[0], base + y0, A[1], ...N, 0, v0, foot, l); g.vert(B[0], base + y0, B[1], ...N, 1, v0, foot, l); g.vert(B[0], base + y1, B[1], ...N, 1, v1, col, l); g.vert(A[0], base + y1, A[1], ...N, 0, v1, col, l); g.tri(o, o + 1, o + 2); g.tri(o, o + 2, o + 3); }; Z(0, fh, 0, e[0], dirty); if (nf > 1) Z(fh, Math.min(nf, 3) * fh, e[0], e[Math.min(nf, 3) - 1]); for (let f = 3; f < nf; f++) Z(f * fh, (f + 1) * fh, e[1], e[2]); if (cap) Z(h, h + w.top, e[2], 1); } continue; }
    // the street floor, then the floors above in the order of the picture; more floors repeat the upper ones
    const e = w.e, k = e.length - 1; W(0, fh, U, b.shop ? 0 : e[0], b.shop ? e[0] : e[1], lay, col, dirty); for (let f = 1, at = 0; f < nf;) { const t = Math.min(k - at, nf - f); W(f * fh, (f + t) * fh, U, e[at], e[at + t], lay); f += t; at = b.lay > 15 ? k - 1 : 0; } if (cap) W(h, h + w.top, U, e[k], 1, lay);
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
export function detail(g, b, kind) {
  plan(b); const { p, h, nf, fh, st, w } = b, r = seeded(b.i * 31 + 7), n = p.length, T0 = tint(w?.c || 0xb9b6ae), grey = (T0[0] + T0[1] + T0[2]) / 3, trim = T0.map(v => (v * .4 + grey * .6) * .7), dark = tint(0x3a3f42), white = tint(0xe9e4d6), lim = Math.min(nf, 12), deep = w?.bar || 0;
  for (let i = 0; i < n; i++) {
    const a = p[i], q = p[(i + 1) % n], dx = q[0] - a[0], dz = q[1] - a[1], m = Math.hypot(dx, dz); if (m < 1.8) continue; const nx = dz / m, nz = -dx / m, tx = dx / m, tz = dz / m, yaw = Math.atan2(nx, nz), at = (s, o) => [a[0] + tx * s + nx * o, a[1] + tz * s + nz * o], mid = at(m / 2, 1.6), street = kind(mid[0], mid[1]) > 1;
    if (inside(p, mid[0], mid[1])) continue; const bar = (y, hh, o, c) => { const [x, z] = at(m / 2, o / 2); g.box(x, y, z, m + o * 1.6, hh, o, c, { yaw, low:true }); };
    if (deep) { for (let f = 1; f < lim; f++) { bar(f * fh - .09, .13, deep, trim); if (deep > .35) bar(f * fh - .2, .11, deep * .55, trim); } if (!b.hip) { bar(h - .14, .17, deep * 1.25, trim); if (deep > .35) for (let s = .35; s < m; s += .7) { const [x, z] = at(s, deep * .4); g.box(x, h - .36, z, .16, .22, deep * .8, trim, { yaw }); } bar(h + w.top - .05, .1, .1, trim); } }
    else if (w && (b.lay === 2 || b.lay === 3)) for (let f = 1; f < lim; f++) bar(f * fh - .1, .16, .4, trim);
    if (!b.shop || !street || b.lay === L.station || st === 1) continue;
    const D = WALLS[b.door], bw = D.w / D.b, bays = Math.max(1, Math.round(m / bw)), s = m / bays, high = w.e ? fh : 3.7; if (m < bw * .6) continue;
    const many = b.lay > 23 && m >= D.w * 1.5; for (let k = 0; k < bays; k++) {
      const door = many ? stallAt(b, i, bays - 1 - k) : b.door; if (D.cloth) {                                               // a roof of cloth or tin over the stall
        const y = high - .02, o = 1.15 + r() * .35, x0 = (k + .1) * s, x1 = (k + .9) * s, tin = door % 2 === 0, C = tint(WALLS[door].cloth), seg = 9, sag = f => tin ? 0 : -.05 * Math.sin(f * 9.42) ** 2, P = (f, o2, yy) => { const t = at(x1 + (x0 - x1) * f, o2); return [t[0], yy + sag(f), t[1]]; };
        for (let j = 0; j < seg; j++) { const f0 = j / seg, f1 = (j + 1) / seg, c = door === 25 && j % 2 ? tint(0x3f7a6c) : C, l = tin ? L.iron : L.plain, uv = [f0 * 2, 0, f1 * 2, .5]; g.quad(P(f0, o, y - .42), P(f1, o, y - .42), P(f1, 0, y), P(f0, 0, y), c, l, uv); g.quad(P(f1, o, y - .44), P(f0, o, y - .44), P(f0, 0, y - .02), P(f1, 0, y - .02), dark); if (!tin) { const d = [.2, .26, .2][j % 3]; g.quad(P(f0, o, y - .42 - d), P(f1, o, y - .42 - .2), P(f1, o, y - .42), P(f0, o, y - .42), c); } }
        for (const f of [.02, .98]) g.rod(P(f, .02, y - .9), P(f, o, y - .45), .018, dark, { n:4 });
      }
      if (r() < (D.cloth ? .5 : .62)) { const i = Math.floor(r() * 10), wide = Math.min(s * .8, 3.4), hh = wide * .29, y = D.cloth ? high + .16 : high - hh * .9, [x, z] = at((k + .5) * s, .1), u = i % 2 / 2, v = 1 - ((i >> 1) + 1) / 5, F = (o, t, d) => { const e = at((k + .5) * s - o * wide / 2, d); return [e[0], y + t * hh, e[1]]; }; g.box(x, y - .03, z, wide + .06, hh + .06, .1, dark, { yaw, low:true }); g.quad(F(-1, 0, .16), F(1, 0, .16), F(1, 1, .16), F(-1, 1, .16), white, L.sign, [u + .004, v + .003, u + .496, v + .197]); }
      if (nf > 1 && r() < .22) { const i = Math.floor(r() * 10), u = i % 2 / 2, v = 1 - ((i >> 1) + 1) / 5, y = high + .7, c = k * s + .2, F = (o, t, d) => { const e = at(c + d, o); return [e[0], y + t, e[1]]; }, uv = [u + .004, v + .003, u + .496, v + .197]; for (const f of [1, -1]) g.quad(F(f > 0 ? .15 : 1.75, 0, f * .04), F(f > 0 ? 1.75 : .15, 0, f * .04), F(f > 0 ? 1.75 : .15, .62, f * .04), F(f > 0 ? .15 : 1.75, .62, f * .04), white, L.sign, uv); g.rod(F(0, .66, 0), F(1.8, .66, 0), .025, dark, { n:4 }); }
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
  const [buf, img] = await Promise.all([fetch('/story/colombo1.bin').then(r => { if (!r.ok) throw new Error('map ' + r.status); return r.arrayBuffer(); }), walls()]); report(.2);
  const map = read(buf), [X0, X1, Z0, Z1, TILE] = map.j.area; await wait(); const [arr, nor] = await pictures(img, land.T, stage.light); report(.4); await wait();
  const root = new THREE.Group(); root.position.set(CX, 0, 0); root.updateMatrix(); root.matrixAutoUpdate = false; root.visible = false; group.add(root); const skin = skinOf(arr, nor), tall = skinOf(arr, nor, { haze:.62 }), lines = skinOf(arr, nor, { polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-6 }), under = skinOf(arr, nor, { polygonOffset:true, polygonOffsetFactor:3, polygonOffsetUnits:12 }), hard = new Hard(), W = tint(0xffffff);

  // a small picture of the map tells what is under your feet: 0 ground, 1 grass, 2 pavement, 3 road, 9 water
  const RS = 1.6, RW = Math.round((X1 - X0) / RS), RH = Math.round((Z1 - Z0) / RS), kinds = new Uint8Array(RW * RH);
  { const c = document.createElement('canvas'); c.width = RW; c.height = RH; const g = c.getContext('2d', { willReadFrequently:true }), draw = (cx, k, ps, f) => { cx.fillStyle = f; for (const q of ps) { cx.beginPath(); for (const ring of q) { ring.forEach(([x, z], i) => i ? cx.lineTo((x - X0) * k, (z - Z0) * k) : cx.moveTo((x - X0) * k, (z - Z0) * k)); cx.closePath(); } cx.fill('evenodd'); } };
    const all = k => map.tiles.flatMap(t => t[k]); g.imageSmoothingEnabled = false; for (const [k, v] of [['green', 40], ['side', 90], ['road', 140]]) draw(g, 1 / RS, all(k), `rgb(${v},0,0)`); draw(g, 1 / RS, map.water, 'rgb(250,0,0)'); const d = g.getImageData(0, 0, RW, RH).data; for (let i = 0; i < kinds.length; i++) { const v = d[i * 4]; kinds[i] = v > 195 ? 9 : v > 115 ? 3 : v > 65 ? 2 : v > 20 ? 1 : 0; } }
  const kind = (x, z) => { const i = Math.floor((x - X0) / RS), j = Math.floor((z - Z0) / RS); return i < 0 || j < 0 || i >= RW || j >= RH ? 9 : kinds[j * RW + i]; }; report(.5); await wait();

  // ground
  const add = (g, mat, o = {}) => { if (!g.k) return null; const m = g.mesh(mat); root.add(Object.assign(m, o)); return m; }, soil = tint(0xc4c6bd);
  for (const t of map.tiles) { const g = new Geo(4096); for (const p of t.base) g.flat(p, 0, soil, L.yard, 6); for (const p of t.green) g.flat(p, .02, W, L.grass, 4); for (const p of t.road) g.flat(p, 0, tint(0xeeeeee), L.road, 5); for (const p of t.side) { g.flat(p, PAVE, W, L.pave, 4.8); for (const ring of p) g.walls(ring, -.05, PAVE, tint(0xd9d6cd), L.plain, 3); } t.mesh = add(g, skin); if (t.x === X0) await wait(); }
  { const g = new Geo(8192), c = tint(0xe8e4da), shore = []; for (const p of map.water) { for (const ring of p) { const n = ring.length, wt = p === map.water[0]; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], m = Math.hypot(b[0] - a[0], b[1] - a[1]); if (m < .1 || a[0] <= X0 + 1 && b[0] <= X0 + 1 || Math.abs(a[1] - b[1]) < .1 && (a[1] <= Z0 + 1 || a[1] >= Z1 - 1)) continue; g.quad([a[0], -1.6, a[1]], [b[0], -1.6, b[1]], [b[0], .12, b[1]], [a[0], .12, a[1]], c, L.stone, [0, 0, m / 3, .57]); g.quad([a[0], .12, a[1]], [b[0], .12, b[1]], [b[0] + (b[1] - a[1]) / m * .5, .12, b[1] - (b[0] - a[0]) / m * .5], [a[0] + (b[1] - a[1]) / m * .5, .12, a[1] - (b[0] - a[0]) / m * .5], c, L.plain); shore.push([a, b, m, wt]); } } } add(g, skin); }
  // water
  const waves = land.waves(), wm = new THREE.MeshStandardMaterial({ color:0x23474c, roughness:.09, metalness:.1, normalMap:waves, normalScale:new THREE.Vector2(.55, .55), envMapIntensity:1.25 }); wm.onBeforeCompile = s => { mirror(s, '.95'); }; { const s = map.water.map(p => { const g = new THREE.ShapeGeometry(Object.assign(new THREE.Shape(p[0].map(([x, z]) => new THREE.Vector2(x, -z))), { holes:p.slice(1).map(h => new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z)))) })); g.rotateX(-Math.PI / 2); const u = g.attributes.uv, q = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i) / 9, q.getZ(i) / 9); return g; }); for (const g of s) { const m = new THREE.Mesh(g, wm); m.position.y = WET; root.add(m); } const sea = new THREE.Mesh(new THREE.PlaneGeometry(5200, 7000).rotateX(-Math.PI / 2).translate(X0 - 2600, WET, 0), wm); { const u = sea.geometry.attributes.uv, q = sea.geometry.attributes.position; for (let i = 0; i < 4; i++) u.setXY(i, q.getX(i) / 9, q.getZ(i) / 9); } root.add(sea); }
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
  let done = 0; for (const [k, l] of tiles) { const g = new Geo(16384); for (const b of l) { b.tall = b.h > 44; if (b.tall) TALL(sky, b, plan(b), shell); else shell(g, b); hard.add(b.p, b.h + (plan(b).hip ? 0 : .02)); } const m = add(g, skin); if (m) { m.castShadow = false; if (POST.on) wideShade(m); const t = map.tiles.find(t => t.x === X0 + Math.floor(k / 100) * TILE && t.z === Z0 + k % 100 * TILE); if (t) t.town = m; } if (++done % 6 === 0) { report(.6 + .2 * done / tiles.size); await wait(); } }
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
  // stalls and small things on the pavements; a real market in Pettah
  const stalls = Array.from({ length:7 }, () => []), sets = Array.from({ length:7 }, () => []), q9 = seeded(77);
  for (const e of map.edges) { if (e.w < 5) continue; let s = 5 + q9() * 8; const p = e.p; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], m = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / m, nz = -(b[0] - a[0]) / m; for (; s < m; ) { const t = s / m, X = a[0] + (b[0] - a[0]) * t, Z = a[1] + (b[1] - a[1]) * t, pettah = X > -300 && X < 620 && Z < -1180, side = q9() < .5 ? 1 : -1; s += pettah ? 4 + q9() * 4 : 13 + q9() * 16; const big = q9() < (pettah ? .62 : .22);
      for (const d of big ? [2.2, 2.9, 3.6, 4.6] : [1.9, 2.5, 3.3]) { const o = side * (e.w / 2 + d), x = X + nx * o, z = Z + nz * o, yaw = Math.atan2(-nx * side, -nz * side); if (kind(x, z) !== 2 || !clear(x, z, big ? 1 : .5) || big && (kind(x + nz * 1.2, z - nx * 1.2) === 3 || kind(x - nz * 1.2, z + nx * 1.2) === 3)) continue; if (big) { stalls[q9() * 7 | 0].push([x, z, yaw, 1]); hard.box(x, z, 2.5, 1.2, PAVE + 1.1, 0, yaw); } else { sets[q9() * 7 | 0].push([x, z, yaw, 1]); hard.box(x, z, 1.2, .5, PAVE + .6, 0, yaw); } break; } } s -= m; } }
  const lit = land.lit, S = [...stalls.map((l, i) => new Scatter(land.plant('s' + i, 5 + i), l, { reach:95, max:14, lit, y:PAVE })), ...sets.map((l, i) => new Scatter(land.plant('g' + i, 3), l, { reach:60, max:10, lit, y:PAVE })), ...[0, 1, 2, 13, 14, 10, 11].flatMap(k => { const l = trees.filter((_, i) => [0, 13, 1, 2, 14, 10, 13, 0, 11, 2][i % 10] === k); return [new Scatter(land.plant('t' + k, 11), l, { reach:42, max:26, lit }), new Scatter(land.plant('f' + k, 11), l, { near:31, reach:620, max:500, lit, shade:false })]; }), new Scatter(land.plant('t5'), palms, { reach:42, max:40, lit }), new Scatter(land.plant('f5'), palms, { near:31, reach:620, max:900, lit, shade:false }), new Scatter([lamp.mesh(skin)], lamps, { reach:240, max:260, lit }), new Scatter([pole.mesh(skin)], poles, { reach:150, max:200, lit })]; for (const s of S) { root.add(...s.m); if (POST.on && s.near) s.m.forEach(wideShade); } lit(root); report(.95); await wait();

  lampLight(root, lamps.map(([x, z, a]) => [x + Math.sin(a) * 1.95, 7.9, z + Math.cos(a) * 1.95, 0]));
  /* ---------- roads you can drive along ---------- */
  const at = new Map(); for (const e of map.edges) { e.l = 0; e.s = [0]; for (let i = 1; i < e.p.length; i++) e.s.push(e.l += Math.hypot(e.p[i][0] - e.p[i - 1][0], e.p[i][1] - e.p[i - 1][1])); for (const [n, d] of [[e.a, 1], [e.b, -1]]) (at.get(n) || at.set(n, []).get(n)).push([e, d]); }
  /** A spot on a road. d: which way along it, o: metres to the left. */
  const spot = (e, d, s, o, out) => { const u = clamp(d > 0 ? s : e.l - s, 0, e.l); let i = 1; while (i < e.s.length - 1 && e.s[i] < u) i++; const a = e.p[i - 1], b = e.p[i], m = e.s[i] - e.s[i - 1] || 1, t = (u - e.s[i - 1]) / m, dx = (b[0] - a[0]) / m * d, dz = (b[1] - a[1]) / m * d; out.x = CX + a[0] + (b[0] - a[0]) * t + dz * o; out.z = a[1] + (b[1] - a[1]) * t - dx * o; out.yaw = Math.atan2(dx, dz); return out; };
  const next = (e, d, big) => { const l = (at.get(d > 0 ? e.b : e.a) || []).filter(([q]) => q !== e && q.l > 4); if (!l.length) return [e, -d]; const y = spot(e, d, e.l - .5, 0, {}).yaw, w = l.map(([q, k]) => { const a = spot(q, k, 1, 0, {}).yaw - y; return Math.max(.02, 1.1 + Math.cos(a)) ** 2 * (big ? q.w * q.w / 60 : 1); }); let t = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) if ((t -= w[i]) <= 0) return l[i]; return l[0]; };
  const roadsNear = (x, z, a, b, min = 0) => map.edges.filter(e => { if (e.l < 12 || e.w < min) return false; const q = e.p[e.p.length >> 1], d = Math.hypot(q[0] + CX - x, q[1] - z); return d > a && d < b; });

  /* ---------- every frame ---------- */
  const wood = new Map(), WK = (x, z) => Math.floor(x / 40) * 4096 + Math.floor(z / 40); for (const [l, r0, h] of [[trees, .3, 4], [palms, .2, 9]]) for (const [x, z, , s] of l) { const k = WK(x, z); (wood.get(k) || wood.set(k, []).get(k)).push([x, z, r0 * s, 0, h * s]); }
  let fx = 1e9, fz = 1e9, fh = 0; const close = new Map(), todo = []; let place = '', placeAt = 0;
  function look(p, dt) {
    const x = p.x - CX, z = p.z; haze.position.set(x, p.y, z); waves.offset.x += dt * .011; waves.offset.y += dt * .007; famous.update(dt, p); if (Math.abs(x - fx) + Math.abs(z - fz) > 12 || Math.abs(p.y - fh) > 25) { fx = x; fz = z; fh = p.y; hard.trunks.length = 0; if (p.y < 60) for (let i = -80; i <= 80; i += 40) for (let j = -80; j <= 80; j += 40) { const l = wood.get(WK(x + i, z + j)); if (l) hard.trunks.push(...l); } for (const m of big) { const c = m.geometry.boundingSphere; m.full(Math.hypot(c.center.x - x, c.center.z - z) - c.radius < 480); } const see = (p.y > 40 ? 2350 : 1250) + 20; for (const m of tilesM) { const c = m.geometry.boundingSphere; m.visible = Math.hypot(c.center.x + m.position.x - x, c.center.z + m.position.z - z) - c.radius < see; } const lineFar = p.y > 40 ? 900 : 330; for (const m of marks) { const c = m.geometry.boundingSphere; m.visible = Math.hypot(c.center.x - x, c.center.z - z) - c.radius < lineFar; } const up = p.y > 40 ? .55 : 1; S.forEach((s, i) => s.fill(x, z, i === 15 ? 1 : up)); todo.length = 0; const R = 175; if (p.y < 70) for (const [k, l] of cells) { const cx = X0 + (Math.floor(k / 100) + .5) * 80, cz = Z0 + (k % 100 + .5) * 80, d = Math.hypot(cx - x, cz - z), m = close.get(k); if (d < R && !m) todo.push([d, k, l]); else if (m) m.visible = d < R + 45; if (m && d > 520) { m.geometry.dispose(); root.remove(m); close.delete(k); } } else for (const m of close.values()) m.visible = false; todo.sort((a, b) => b[0] - a[0]); }
    if (todo.length) { const [, k, l] = todo.pop(), g = new Geo(8192); for (const b of l) if (!b.tall) detail(g, b, kind); if (g.k) { const m = add(g, skin); lit(m); m.castShadow = true; close.set(k, m); } }
    if ((placeAt -= dt) < 0) { placeAt = .7; place = famous.place(x, z, p.y) || road(x, z) || 'Colombo'; }
  }
  const road = (x, z) => { let best = 26, n = ''; for (const e of map.edges) if (e.name) for (let i = 1; i < e.p.length; i++) { const a = e.p[i - 1], b = e.p[i], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), d = Math.hypot(a[0] + ex * t - x, a[1] + ez * t - z); if (d < best) { best = d; n = e.name; } } return n; };
  const city = { key:'city', name:'Colombo', goods:[stalls, sets],
    root, hard, skin, kind, box:[CX + X0, CX + X1, Z0, Z1], famous, edges:map.edges, spot, next, roadsNear, get place() { return place; },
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
