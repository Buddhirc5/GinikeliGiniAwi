// Cars, vans and buses: a body that follows the outline of the photo, with the photo of each side on it. Front faces +z.
import * as THREE from 'three';
import { Kit } from './machines.js';
import { Sheet } from './train.js';

const one = n => Array(n).fill(1), N = 32;
/** at: the side picture (x, y, width, height); front, back: their pictures; top: the outline from nose to tail; wheels: middle x, x, y and radius in the side picture. */
const KIND = {
  car:{ L:3.5, W:1.52, H:1.5, at:[0, 545, 640, 296], front:[700, 400], back:[1050, 400], belt:.63, sill:.15, roof:.8, wheels:[102, 555, 243, 53], top:[.5, .57, .608, .635, .65, .669, .684, .715, .745, .787, .833, .878, .924, .962, .981, ...one(14), .985, .943, .833, .726] },
  van:{ L:4.5, W:1.7, H:2, at:[0, 250, 640, 290], front:[1400, 0], back:[1400, 400], belt:.62, sill:.13, roof:.86, wheels:[150, 491, 240, 47], top:[.5, .6, .68, .74, .817, .897, .943, .973, ...one(23), .985, .95] },
  bus:{ L:8.2, W:2.36, H:3, at:[0, 0, 660, 244], front:[700, 0], back:[1050, 0], belt:.55, sill:.13, roof:.93, wheels:[142, 457, 205, 37], top:[.955, .99, ...one(29), .99, .965] },
};
export function photoCar(kind, hex, mat) {
  const { L, W, H, at:[ax, ay, aw, ah], front, back, belt, sill, roof, wheels, top } = KIND[kind], S = new Sheet(1024), k = new Kit(), w = W / 2, mix = (a, b, t) => a + (b - a) * t, col = new THREE.Color(hex);
  const wide = y => y < belt * H ? w * .99 : w * mix(.99, roof, (y - belt * H) / (H - belt * H)), nose = i => 1 - .13 * Math.max(0, 1 - Math.min(i, N - i) / 1.6) ** 1.6;
  const ring = i => { const t = top[i] * H, z = L / 2 - i / N * L, q = nose(i), y0 = sill * H, hi = t - .045 * H, m = Math.min(belt * H, hi - .06 * H), v = [[w * .93, y0], [w * .99, y0 + .1 * H], [wide(m), m], [wide((m + hi) / 2), (m + hi) / 2], [wide(hi) * .985, hi], [wide(t) * .93, t - .012 * H], [wide(t) * .72, t], [0, t + .012 * H]]; return v.map(([x, y]) => [x * q, y, z]); };
  const rings = Array.from({ length:N + 1 }, (_, i) => ring(i)), face = ([fx, fy], e) => ([x, y, z]) => [x, y, z, fx + 170 + e * x / w * 164, fy + Math.min(386, Math.max(4, (1 - y / H) * 390))], F = face(front, 1), B = face(back, -1);
  for (const e of [1, -1]) {
    const side = (p, i) => { const lid = top[i] * H - .05 * H; return [p[0], p[1], p[2], ax + Math.min(aw - 5, Math.max(5, (L / 2 - p[2]) / L * aw)), ay + (1 - Math.min(p[1], lid) / H) * ah]; };
    const put = (a, b, c) => { const n = new THREE.Vector3(b[0][0] - a[0][0], b[0][1] - a[0][1], b[0][2] - a[0][2]).cross(new THREE.Vector3(c[0][0] - a[0][0], c[0][1] - a[0][1], c[0][2] - a[0][2])).normalize(), T = q => n.z > .4 ? F(q[0]) : n.z < -.4 ? B(q[0]) : side(...q); S.tri(T(a), T(b), T(c)); };
    const flip = p => [p[0] * e, p[1], p[2]];
    for (let i = 0; i < N; i++) for (let j = 0; j < 7; j++) { const a = [flip(rings[i][j]), i], b = [flip(rings[i + 1][j]), i + 1], c = [flip(rings[i + 1][j + 1]), i + 1], d = [flip(rings[i][j + 1]), i]; if (e > 0) { put(a, b, c); put(a, c, d); } else { put(a, c, b); put(a, d, c); } }
    for (const [i, P, s] of [[0, F, 1], [N, B, -1]]) S.skin(rings[i].map(p => [P([0, p[1], p[2] + s * .05]), P([p[0] * e * .6, p[1], p[2] + s * .045]), P(flip(p))]), e * s < 0);
    // wheels with the real rims
    const pm = aw / L, r = wheels[3] / pm, y = r; for (const cx of wheels.slice(0, 2)) { const z = L / 2 - cx / pm, X = e * (w + .012), n = 20, P = (a, q) => [X, y + Math.sin(a) * r * q, z - Math.cos(a) * r * q, ax + cx + Math.cos(a) * wheels[3] * q * .97, ay + wheels[2] - Math.sin(a) * wheels[3] * q * .97], c = P(0, 0); for (let i = 0; i < n; i++) { const a = P(i / n * 6.2832, 1), b = P((i + 1) / n * 6.2832, 1); e > 0 ? S.tri(c, a, b) : S.tri(c, b, a); } k.disc(e * (w - .1), y, z, r, .215, 0x17181a, 'x', n); }
  }
  const body = new Kit(); S.into(body); const c = body.g[0].attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, col.r, col.g, col.b); k.g.push(body.g[0]);
  k.box(0, sill * H + .02, 0, W * .86, .1, L * .95, 0x151617, { r:0 }); for (const e of [-1, 1]) k.box(e * (w + .1), (belt + .04) * H, L / 2 - L * (kind === 'bus' ? .02 : kind === 'van' ? .12 : .32), .16, kind === 'bus' ? .34 : .15, .08, kind === 'car' ? hex : 0x1c1d1f, { r:.035 }); k.box(0, .3, L / 2 + .02, W * .8, .08, .06, 0x1c1d1f, { r:.02 });
  const mesh = k.mesh(mat); return { mesh, hl:L / 2, hw:w, h:H };
}
