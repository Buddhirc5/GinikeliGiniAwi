// The town bus and the painted lorry. Real photos of each side wrapped round simple bodies; front faces +z.
import { lacquer } from './mass.js';
import * as THREE from 'three';

const TW = 2048, TH = 1024;
/** Collects triangles that share one picture. Points are metres, picture places are pixels. */
class Shell {
  constructor() { this.p = []; this.u = []; this.i = []; }
  v(x, y, z, px, py) { this.p.push(x, y, z); this.u.push(px / TW, 1 - py / TH); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { const q = [a, b, c, d].map(v => this.v(...v)); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  /** Rows of points with the same length, joined into a skin with soft corners. */
  skin(rows, flip) { const id = rows.map(r => r.map(v => this.v(...v))); for (let j = 1; j < id.length; j++) for (let k = 1; k < id[j].length; k++) { const a = id[j - 1][k - 1], b = id[j - 1][k], c = id[j][k], d = id[j][k - 1]; flip ? this.i.push(a, c, b, a, d, c) : this.i.push(a, b, c, a, c, d); } }
  wheel(x, y, z, r, w, [cx, cy, pr]) {
    const n = 18, tread = [cx + pr * .93, cy], s = Math.sign(x);
    for (let k = 0; k < n; k++) { const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, P = (t, o) => [x + o * s, y + Math.sin(t) * r, z + Math.cos(t) * r], A = P(a, 0), B = P(b, 0), C = P(b, -w), D = P(a, -w), U = t => [cx + Math.cos(t) * pr, cy - Math.sin(t) * pr];
      const q = [this.v(x, y, z, cx, cy), this.v(...A, ...U(a)), this.v(...B, ...U(b))]; s > 0 ? this.i.push(q[0], q[2], q[1]) : this.i.push(q[0], q[1], q[2]);
      const e = [A, B, C, D].map(v => this.v(...v, ...tread)); s > 0 ? this.i.push(e[0], e[1], e[2], e[0], e[2], e[3]) : this.i.push(e[0], e[2], e[1], e[0], e[3], e[2]); }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}

function bus(S) {
  const L = 9, H = L * 418 / 1400, m = H / 1317, Z = x => ((x - 145) / 2287 - .5) * L, side = z => (z / L + .5) * 1400, up = y => (1 - y / H) * 418;
  // half the outline from the front: [half width, height, how far the nose leans back]
  const prof = [[541, 1560, 0], [541, 1390, 0], [541, 962, 0], [524, 950, .01], [514, 570, .07], [525, 548, .08], [514, 490, .08], [482, 440, .08], [425, 412, .09], [250, 393, .1], [0, 385, .1]].map(([x, y, b]) => [x * m, (1700 - y) * m, b]), nose = Z(2412), tail = Z(166);
  for (const s of [1, -1]) {
    const ring = z => prof.map(([x, y, b]) => { const q = z > 0 ? nose - b : tail; return [x * s, y, q, side(q), Math.max(26, up(y))]; }), mid = [ring(-1), ring(1)]; S.skin(mid, s < 0);
    const cap = (front) => prof.map(([x, y, b]) => { const z = front ? nose - b : tail; return [[0, y, z, front ? 1654 : 1484, front ? up(y) / 418 * 600 : 610 + up(y) / 418 * 360], [x * s, y, z, front ? 1654 + x * s / (1096 * m) * 500 : 1484 - x * s / (1096 * m) * 300, front ? up(y) / 418 * 600 : 610 + up(y) / 418 * 360]]; });
    S.skin(cap(true), s < 0); S.skin(cap(false), s > 0);
    for (const x of [800, 2040]) S.wheel(s * 541 * m + s * .012, 115 * m, Z(x), 114 * m, .3, [1976, 68, 66]);
  }
  const d = [1370, 500]; S.quad([-1.05, .36, tail, ...d], [1.05, .36, tail, ...d], [1.05, .36, nose, ...d], [-1.05, .36, nose, ...d]);
  return { hl:L / 2 - .05, hw:1.12, h:H };
}

function lorry(S) {
  const L = 5.9, H = L * 594 / 1328, k = L / 2068, Z = x => ((x - 250) / 2068 - .5) * L, Y = y => (1221 - y) * k, U = x => (x - 250) / 2068 * 1328, W = y => 424 + (y - 300) / 925 * 594, w = .9, bw = .96;
  const sheet = (X, x0, x1, y0, y1) => { for (const s of [1, -1]) { const a = [X * s, Y(y1), Z(x0), U(x0), W(y1)], b = [X * s, Y(y1), Z(x1), U(x1), W(y1)], c = [X * s, Y(y0), Z(x1), U(x1), W(y0)], d = [X * s, Y(y0), Z(x0), U(x0), W(y0)]; s > 0 ? S.quad(b, a, d, c) : S.quad(a, b, c, d); } };
  sheet(w, 1618, 2318, 335, 1140); sheet(bw, 250, 1614, 300, 912); sheet(.62, 285, 1650, 880, 1125);
  // cab: roof, windscreen, nose. px,py in the front picture are given by hand so lamps sit where the side shows them
  const paint = [U(1960), W(690)], roof = [[1650, 1020, ...paint], [1640, 420, ...paint], [1682, 356, U(1760), W(365)], [1900, 349, U(1900), W(365)], [2046, 366, U(2030), W(372)]];
  S.skin(roof.map(([x, y, u, v]) => [[-w, Y(y), Z(x), u, v], [w, Y(y), Z(x), u, v]]), true);
  S.skin([[2046, 366, 612], [2214, 645, 763], [2290, 742, 792], [2297, 925, 890], [2314, 940, 899], [2314, 1038, 966]].map(([x, y, v]) => [[-w, Y(y), Z(x), 1654, v], [w, Y(y), Z(x), 2026, v]]), true);
  // the open back: floor, front board, tail board
  const wood = [U(700), W(690)], wood2 = [U(900), W(780)]; S.quad([-bw, Y(870), Z(275), ...wood], [bw, Y(870), Z(275), wood2[0], wood[1]], [bw, Y(870), Z(1600), ...wood2], [-bw, Y(870), Z(1600), wood[0], wood2[1]]);
  for (const x of [272, 1600]) S.quad([-bw, Y(905), Z(x), U(300), W(905)], [bw, Y(905), Z(x), U(940), W(905)], [bw, Y(475), Z(x), U(940), W(475)], [-bw, Y(475), Z(x), U(300), W(475)]);
  for (const s of [1, -1]) for (const x of [785, 1888]) S.wheel(s * (w + .02), Y(1071), Z(x), 150 * k, .26, [1976, 208, 66]);
  return { hl:L / 2, hw:.98, h:H };
}

const MAKE = { bus, lorry };
export function vehicles(map) {
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest:.5, side:THREE.DoubleSide, roughness:.5, metalness:.05, envMapIntensity:.8 }); mat.onBeforeCompile = s => lacquer(s, '.6');
  return kind => { const s = new Shell(), size = MAKE[kind](s), mesh = new THREE.Mesh(s.geo(), mat); mesh.castShadow = mesh.receiveShadow = true; return { mesh, ...size }; };
}
