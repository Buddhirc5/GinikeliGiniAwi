// First person gun. Art guns come as side pictures inflated to 3D: `carve` squares them up, then real parts
// (rail, sights, barrel, optics, handles) are built in code so the rear view reads as machined metal.
// Gun space: metres, origin at the trigger hand, muzzle along -Z, right +X. `f` below always means forward (= -z).
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import META from './gunmeta.json';
import { Particles } from './fx.js';

const { F, SMOKE, ADD } = { F:Particles.F, SMOKE:Particles.SMOKE, ADD:Particles.ADD };
const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rs = a => (Math.random() * 2 - 1) * a, rnd = (a, b) => a + Math.random() * (b - a);

/* ------------------------------------------------------------------ gun data */
// w: [forward, half width, squareness 0..1] profile. rail: [from, to]. iron: rear/front positions. eye: eye relief for iron sights.
// feel: kick back (m), up (rad), roll, side jitter, spring speed, damping ratio. fore: where the support hand goes [forward, y, half width, half height].
const CFG = {
  klb56: { spine:[-.284,.41], w:[[-.3,.017,1],[-.1,.016,1],[-.07,.021,1],[.19,.022,1],[.21,.025,1],[.41,.024,1],[.425,.0065,1]], gripW:.0145, magW:.0125, rail:[.03,.4], iron:[.045,.385], ref:.055,
    knob:[-.027,.098,.1], barrel:[.41,.5745,.0092,.0145], shell:'brass', fore:[.3,.055,.025,.045], feel:[.03,.03,.02,.008,24,.62] },
  bambara: { spine:[-.035,.33], cut:-.045, wire:true, w:[[-.29,.013,.9],[-.05,.012,.9],[-.03,.02,1],[.32,.021,1],[.335,.006,1]], gripW:.014, magW:.0115, rail:[-.02,.31], iron:[.0,.29], ref:.055,
    knob:[-.026,.095,.12], barrel:[.31,.3808,.0085,.0115], shell:'brass', fore:[.245,.07,.021,.035], feel:[.02,.017,.02,.009,30,.6] },
  mama12: { spine:[-.29,.215], round:[-.3,-.035], w:[[-.3,.02,.55],[-.12,.019,.5],[-.02,.018,.7],[.015,.021,1],[.215,.021,1],[.225,.007,1],[.7,.007,1]], gripW:.0165, gripY:-.2, magW:.024, magK:.45, rail:[.03,.2], iron:[.05,.6], frontY:.082, ref:.045,
    barrel:[.21,.6235,.0142,.0142], metal:.36, rough:.6, pad:[-.106,.026], pump:true, shell:'shot', fore:[.4,.022,.026,.03], feel:[.065,.105,.05,.015,15,.6] },
  kadala: { spine:[-.303,.575], w:[[-.32,.018,1],[-.11,.018,1],[-.08,.024,1],[.27,.026,1],[.28,.02,.8],[.575,.02,.8],[.59,.008,1]], gripW:.0155, magW:.05, magK:1, rail:[.03,.27], iron:[.05,.56], frontY:.125, ref:.06,
    knob:[-.031,.1,.12], barrel:[.55,.676,.012,.0182], shell:'brass', fore:[.35,.035,.022,.035], feel:[.034,.022,.03,.012,20,.55] },
  ginikeli: { hand:{ post:true }, hip:[.035,-.075,.2], w:[[-.6,.022,1],[.4,.022,1]], gripW:.0155, rail:[-.1,.03], railY:.205, frontY:.194, iron:[-.09,.251], ref:.055, big:.082, boreY:.1165, tubes:true, shell:'none', fore:[.215,-.03,.017,.05], feel:[.1,.12,.05,.02,11,.6], eye:.24, metal:.12, rough:.62 },
  kukula: { spine:[-.244,.3], w:[[-.26,.017,1],[-.08,.016,1],[-.06,.022,1],[.27,.024,1],[.3,.03,0],[.7,.03,0]], gripW:.015, magW:.036, magK:1, rail:[.055,.27], iron:[.07,.262], ref:.055, comb:.3, skinTo:.29,
    knob:[-.03,.108,.12], shell:'none', fore:[.24,.02,.022,.03], chicken:true, feel:[.045,.055,.06,.02,17,.42] },
  loku50: { hip:[-.012,.022,-.03], hipL:[-.045,.015,0], hammer:.0055, spine:[-.004,.285], w:[[-.09,.013,.9],[-.035,.012,.9],[-.022,.0165,1],[.108,.017,1],[.118,.0175,.62],[.3,.0175,.62]], gripW:.0155, gripY:.012, rail:[.02,.2], opticF:.075, notch:[-.012,.272], ref:.05, small:.86, eye:.36, pistol:true, drumY:.047,
    cyl:[.034,.101,.0305], underAt:[.215,.012], shell:'none', feel:[.055,.24,.06,.02,13,.5] },
  thunpara: { spine:[-.272,.385], w:[[-.3,.017,1],[-.1,.016,1],[-.075,.02,1],[.2,.022,1],[.375,.022,1],[.392,.004,1],[.6,.004,1]], gripW:.0148, magW:.0135, rail:[-.02,.37], iron:[.0,.355], ref:.16, boreY:.0537, pad:[-.055,.08],
    stack:[.0727,.0537,.0332], barrel:[.375,.5264,.0066,.0088], knob:[-.026,.079,.12], shell:'brass', fore:[.27,.04,.022,.034], feel:[.026,.026,.02,.008,26,.6] },
  // Scans: `at` is the trigger hand in the file, +X is the muzzle.
  podi9: { hip:[-.012,.03,-.06], hipL:[-.045,.03,-.03], magAt:[.083,.0,0], magFoot:0, scan:'podi9', at:[.012,.02], meta:{ muzzle:[.162,.0445], eject:[.05,.06], sight:.0605, rail:.057, back:-.06 }, iron:null, opticF:-.012, small:.74, eye:.27, rail:null, underAt:[.105,.02], shell:'brass', slide:true, pistol:true,
    ref:-.03, feel:[.024,.075,.03,.012,23,.52] },
  peek: { scan:'peek', at:[-.335,-.012], meta:{ muzzle:[.931,.0445], eject:[.1,.065], sight:.0865, rail:.074, back:-.3 }, iron:null, opticF:.115, eye:.2, eyeF:.23, rail:[.06,.17], railBase:.062, noIronRail:true, underAt:[.5,.012], boltAct:true, shell:'brass', shellSize:1.6,
    fore:[.34,.012,.022,.022], ref:.05, feel:[.085,.11,.04,.012,12,.6] },
};
for (const id in CFG) CFG[id].meta ??= META[id];

/* ------------------------------------------------------------------ small mesh builder: everything ends in one vertex-coloured mesh */
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(), _k = new THREE.Vector3(), _nm = new THREE.Matrix3();
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.mr = []; this.m = new THREE.Matrix4(); this.col = new THREE.Color(); this.metal = .8; this.rough = .4; }
  style(hex, metal, rough) { this.col.set(hex); this.metal = metal; this.rough = rough; return this; }
  steel() { return this.style(0x6a6d72, .9, .36); }
  poly() { return this.style(0x2a2c30, .25, .46); }
  bright() { return this.style(0xa4a8ad, .95, .3); }
  at(m) { if (m) this.m.copy(m); else this.m.identity(); return this; }
  /** Triangle in gun space x,y,f. Winding follows the normal, so callers never think about it. */
  tri(a, b, c, na, nb, nc) {
    const v = [a, b, c].map(q => new THREE.Vector3(q[0], q[1], -q[2]).applyMatrix4(this.m)); _nm.getNormalMatrix(this.m);
    const m = [na, nb || na, nc || na].map(q => new THREE.Vector3(q[0], q[1], -q[2]).applyMatrix3(_nm).normalize());
    _a.subVectors(v[1], v[0]); _b.subVectors(v[2], v[0]); _c.crossVectors(_a, _b); _n.copy(m[0]).add(m[1]).add(m[2]);
    for (const i of _c.dot(_n) < 0 ? [0, 2, 1] : [0, 1, 2]) { this.p.push(v[i].x, v[i].y, v[i].z); this.n.push(m[i].x, m[i].y, m[i].z); this.c.push(this.col.r, this.col.g, this.col.b); this.mr.push(this.metal, this.rough); }
  }
  quad(a, b, c, d, na, nb, nc, nd) { this.tri(a, b, c, na, nb || na, nc || na); this.tri(a, c, d, na, nc || na, nd || na); }
  /** Convex section [[x,y]..] swept along the barrel. `end` may shrink the far section. */
  prism(sec, f0, f1, end = 1) {
    const N = sec.length, cx = sec.reduce((s, q) => s + q[0], 0) / N, cy = sec.reduce((s, q) => s + q[1], 0) / N, far = sec.map(q => [cx + (q[0] - cx) * end, cy + (q[1] - cy) * end]);
    for (let i = 0; i < N; i++) {
      const a = sec[i], b = sec[(i + 1) % N], c = far[(i + 1) % N], d = far[i]; let nx = b[1] - a[1], ny = a[0] - b[0]; if (nx * (a[0] - cx) + ny * (a[1] - cy) < 0) { nx = -nx; ny = -ny; }
      this.quad([...a, f0], [...b, f0], [...c, f1], [...d, f1], [nx, ny, 0]);
    }
    for (let i = 1; i < N - 1; i++) { this.tri([...sec[0], f0], [...sec[i], f0], [...sec[i+1], f0], [0, 0, f0 < f1 ? -1 : 1]); this.tri([...far[0], f1], [...far[i], f1], [...far[i+1], f1], [0, 0, f0 < f1 ? 1 : -1]); }
    return this;
  }
  /** Box with cut corners, centred on x,y. */
  box(w, h, f0, f1, x = 0, y = 0, c = Math.min(w, h) * .16) { const a = w / 2, b = h / 2; return this.prism([[x-a+c,y-b],[x+a-c,y-b],[x+a,y-b+c],[x+a,y+b-c],[x+a-c,y+b],[x-a+c,y+b],[x-a,y+b-c],[x-a,y-b+c]], f0, f1); }
  /** Turned part along the barrel: profile [[radius, f]..] walked with the outside on the left. */
  lathe(pts, x = 0, y = 0, seg = 20) {
    for (let j = 0; j < pts.length - 1; j++) {
      const [r0, f0] = pts[j], [r1, f1] = pts[j+1]; const nr = f1 - f0, nf = r0 - r1; if (!nr && !nf) continue;
      for (let i = 0; i < seg; i++) {
        const t0 = i / seg * 2 * PI, t1 = (i + 1) / seg * 2 * PI, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1), n0 = [c0*nr, s0*nr, nf], n1 = [c1*nr, s1*nr, nf];
        this.quad([x+c0*r0, y+s0*r0, f0], [x+c1*r0, y+s1*r0, f0], [x+c1*r1, y+s1*r1, f1], [x+c0*r1, y+s0*r1, f1], n0, n1, n1, n0);
      }
    }
    return this;
  }
  rod(r, f0, f1, x = 0, y = 0, seg = 16) { return this.lathe([[0, f0], [r * .9, f0], [r, f0 + r * .15], [r, f1 - r * .15], [r * .9, f1], [0, f1]], x, y, seg); }
  /** Pipe with a dark bore you can look into. */
  pipe(ro, ri, f0, f1, x = 0, y = 0, seg = 20) {
    this.lathe([[ro * .93, f0], [ro, f0 + .001], [ro, f1 - .0015], [ro - .0015, f1], [ri, f1]], x, y, seg); this.lathe([[0, f0], [ro * .93, f0]], x, y, seg);
    const k = [this.col.getHex(), this.metal, this.rough]; this.style(0x040404, .1, .9).lathe([[ri, f1], [ri, f1 - .03], [0, f1 - .03]], x, y, seg); return this.style(...k);
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('mr', new THREE.Float32BufferAttribute(this.mr, 2)); return g;
  }
}
const M = (x, y, f, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, -f), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
const UPWARD = (x, y, f) => M(x, y, f, PI / 2), SIDE = (x, y, f, s = 1) => M(x, y, f, 0, -PI / 2 * s);

/* ------------------------------------------------------------------ picture mesh -> gun shape */
function carve(root, nodeName, cfg, isMag) {
  let mesh; root.traverse(o => { if (o.isMesh && (o.name === nodeName || o.parent?.name === nodeName)) mesh = o; }); if (!mesh) return null;
  const src = mesh.geometry, P = src.attributes.position, T = src.attributes.uv, n = P.count, idx = src.index ? src.index.array : Uint32Array.from({ length:n }, (_, i) => i);
  const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { _a.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); p[i*3] = _a.x; p[i*3+1] = _a.y; p[i*3+2] = _a.z; }
  // The picture is projected from the side, so uv is a straight line fit on z and y.
  const fit = (get, k) => { let sx = 0, sy = 0, xx = 0, xy = 0; for (let i = 0; i < n; i++) { const x = p[i*3+k], y = get(i); sx += x; sy += y; xx += x*x; xy += x*y; } const b = (n*xy - sx*sy) / (n*xx - sx*sx); return [(sy - b*sx) / n, b]; };
  const [u0, u1] = fit(i => T.getX(i), 2), [v0, v1] = fit(i => T.getY(i), 1);
  // Smooth the pixel steps on the outline: only outline points move, along the outline.
  const side = new Int8Array(n); for (let i = 0; i < n; i++) side[i] = Math.abs(p[i*3]) < .0006 ? 0 : Math.sign(p[i*3]);
  const near = Array.from({ length:n }, () => []), third = new Map();
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = idx[t+e], b = idx[t+(e+1)%3], c = idx[t+(e+2)%3]; near[a].push(b); if (!side[a] && !side[b]) { const k = a < b ? a * n + b : b * n + a; third.set(k, (third.get(k) || 0) | (side[c] > 0 ? 1 : side[c] < 0 ? 2 : 4)); } }
  const rim = Array.from({ length:n }, () => []); for (const [k, s] of third) if (s === 3) { const a = Math.floor(k / n), b = k % n; rim[a].push(b); rim[b].push(a); }
  const ring = new Uint8Array(n); for (let i = 0; i < n; i++) if (side[i] && near[i].some(j => !side[j])) ring[i] = 1;
  for (let it = 0; it < 12; it++) { const q = p.slice(); for (let i = 0; i < n; i++) { const L = !side[i] ? rim[i] : ring[i] ? near[i] : null; if (!L || L.length < 2) continue; let y = 0, z = 0; for (const j of L) { y += q[j*3+1]; z += q[j*3+2]; } const k = side[i] ? .35 : .5; p[i*3+1] = lerp(p[i*3+1], y / L.length, k); p[i*3+2] = lerp(p[i*3+2], z / L.length, k); } }
  const uv = new Float32Array(n * 2), W = cfg.w, gripY = cfg.gripY ?? -.012, top = cfg.railY ?? cfg.meta.rail;
  const width = f => { let j = 0; while (j < W.length - 2 && f > W[j+1][0]) j++; const t = clamp((f - W[j][0]) / (W[j+1][0] - W[j][0]), 0, 1); return [lerp(W[j][1], W[j+1][1], t), lerp(W[j][2], W[j+1][2], t)]; };
  for (let i = 0; i < n; i++) {
    const x0 = Math.abs(p[i*3]), y = p[i*3+1], f = -p[i*3+2]; uv[i*2] = u0 + u1 * p[i*3+2]; uv[i*2+1] = v0 + v1 * y;
    let hw, k;
    if (isMag) { hw = cfg.magW; k = cfg.magK ?? 1; }
    else { [hw, k] = width(f); if (f > -.09 && f < .03) hw = lerp(hw, cfg.gripW, ss(gripY + .012, gripY - .006, y)); if (cfg.hammer && f < -.016 && y > .038) hw = cfg.hammer; }
    const s = ss(.0015, .0105, x0); p[i*3] = side[i] * lerp(x0, hw * (.55 * s + .37 * Math.sqrt(s) + .08 * Math.min(1, x0 / .03)), k);
    if (!isMag && !cfg.tubes && y > top - .001) p[i*3+1] = cfg.comb && f > cfg.comb ? top + (y - top) * lerp(1, .33, ss(cfg.comb, cfg.comb + .03, f)) : top - .001;
  }
  // The flat walls round the outline have no picture. Fold the side picture over them (mirrored) instead of stretching one pixel row.
  for (let i = 0; i < n; i++) if (!side[i]) {
    let y = 0, z = 0, k = 0, w = 0; for (const j of near[i]) if (side[j]) { y += p[j*3+1]; z += p[j*3+2]; w = Math.max(w, Math.abs(p[j*3])); k++; } if (!k) continue;
    y = y / k - p[i*3+1]; z = z / k - p[i*3+2]; const l = Math.hypot(y, z) || 1, q = Math.min(w, .02) * .95; uv[i*2] += u1 * z / l * q; uv[i*2+1] += v1 * y / l * q;
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  let ix = idx; if (cfg.tubes) { ix = []; for (let t = 0; t < idx.length; t += 3) if (Math.min(p[idx[t]*3+1], p[idx[t+1]*3+1], p[idx[t+2]*3+1]) < .036) ix.push(idx[t], idx[t+1], idx[t+2]); }
  if (cfg.cut && !isMag) { const src = ix; ix = []; for (let t = 0; t < src.length; t += 3) if (-Math.max(p[src[t]*3+2], p[src[t+1]*3+2], p[src[t+2]*3+2]) > cfg.cut) ix.push(src[t], src[t+1], src[t+2]); }
  g.setIndex(Array.from(ix)); g = toCreasedNormals(g, .75);
  if (cfg.spine && !isMag) g = spine(g, p, side, width, cfg, [u0, u1, v0, v1]);
  return { geo:g, map:mesh.material.map, uv:[u0, u1, v0, v1] };
}

/** Clean bevelled cap along the top line. From behind this is the face you look at most, and the picture has nothing for it. */
function spine(g, p, side, width, cfg, uv) {
  const [from, to] = cfg.spine, D = .004, n = Math.ceil((to - from) / D), line = [];
  const y = new Float32Array(n + 1).fill(-1); for (let i = 0; i < side.length; i++) { const j = Math.round((-p[i*3+2] - from) / D); if (j >= 0 && j <= n) y[j] = Math.max(y[j], p[i*3+1]); }
  for (let j = 0; j <= n; j++) { const m = Math.max(y[j], y[Math.max(0, j-1)], y[Math.min(n, j+1)]); if (m > -1) line.push([from + j * D, m + .0016]); }
  const keep = (a, b) => { let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const t = (line[i][0] - line[a][0]) / (line[b][0] - line[a][0]), e = Math.abs(line[i][1] - lerp(line[a][1], line[b][1], t)); if (e > m) { m = e; k = i; } } return m > .0028 ? [...keep(a, k), ...keep(k, b).slice(1)] : [line[a], line[b]]; };
  const L = keep(0, line.length - 1), P = [], N = [], T = [];
  const sec = f => { const [w] = width(f), r = cfg.round && f > cfg.round[0] && f < cfg.round[1]; return r ? [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = i / 8 * PI; return [-Math.cos(a) * w * (i % 8 ? 1.02 : .86), (i % 8 ? -.016 : -.024) + Math.sin(a) ** .8 * .0172]; }) : [[-w*1.03,-.02],[-w*1.03,-.0065],[-w*.74,.0012],[-w*.3,.0012],[-w*.24,-.0004],[w*.24,-.0004],[w*.3,.0012],[w*.74,.0012],[w*1.03,-.0065],[w*1.03,-.02]]; };
  const tri = (a, b, c) => { _a.fromArray(a); _b.fromArray(b); _c.fromArray(c); _n.subVectors(_b, _a).cross(_k.subVectors(_c, _a)); if (_n.lengthSq() < 1e-14) return; _n.normalize(); for (const v of [a, b, c]) { P.push(v[0], v[1], v[2]); N.push(_n.x, _n.y, _n.z); T.push(uv[0] + uv[1] * v[2], uv[2] + uv[3] * v[3]); } };
  const fold = (q, y, f) => { const a = []; let c = 0; const k = q.length === 9 ? 0 : 1, o = q.map((_, i) => Math.min(i, q.length - 1 - i)); const run = []; for (let i = 0; i <= Math.floor((q.length - 1) / 2); i++) { if (i > k) c += Math.hypot(q[i][0] - q[i-1][0], q[i][1] - q[i-1][1]); run.push(i <= k ? y + q[i][1] : y + q[k][1] - Math.min(c, .0115)); } for (let i = 0; i < q.length; i++) a.push([q[i][0], y + q[i][1], -f, run[o[i]]]); return a; };
  for (let i = 0; i < L.length - 1; i++) {
    const [f0, y0] = L[i], [f1, y1] = L[i+1], m = (f0 + f1) / 2, a = sec(cfg.round && m > cfg.round[0] && m < cfg.round[1] ? clamp(f0, cfg.round[0] + .001, cfg.round[1] - .001) : f0 + 1e-4), b = sec(cfg.round && m > cfg.round[0] && m < cfg.round[1] ? clamp(f1, cfg.round[0] + .001, cfg.round[1] - .001) : f1 - 1e-4); if (a.length !== b.length) continue; const fa = fold(a, y0, f0), fb = fold(b, y1, f1);
    for (let j = 0; j < a.length - 1; j++) { const A = fa[j], B = fa[j+1], C = fb[j+1], E = fb[j]; tri(A, B, C); tri(A, C, E); }
    for (const [q, s] of [[fa, 1], [fb, 0]]) if (i === (s ? 0 : L.length - 2)) for (let j = 1; j < q.length - 1; j++) s ? tri(q[0], q[j+1], q[j]) : tri(q[0], q[j], q[j+1]);
  }
  const cat = (k, x, s) => { const o = g.attributes[k].array, r = new Float32Array(o.length + x.length); r.set(o); r.set(x, o.length); return new THREE.BufferAttribute(r, s); }, h = new THREE.BufferGeometry();
  const cr = toCreasedNormals(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)), .5); const NN = cr.attributes.normal.array;
  h.setAttribute('position', cat('position', P, 3)); h.setAttribute('normal', cat('normal', NN, 3)); h.setAttribute('uv', cat('uv', T, 2)); return h;
}

const swing = { x:0, vx:0, r:0, vz:0, z:0, px:0 };
/* ------------------------------------------------------------------ skins */
const SKINS = {}, PAINTED = { jungle:'jungle', night:'night', tiger:'tiger2', gold:'gold2', carbon:'carbon', rust:'rust', lacquer:'lacquer', lava:'lava' };
function skinTexture(id) {
  if (SKINS[id]) return SKINS[id];
  if (PAINTED[id]) { const t = new THREE.TextureLoader().load(`/tex/skin_${PAINTED[id]}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return SKINS[id] = t; }
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); let seed = 91; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const wrap = fn => { for (const x of [-S, 0, S]) for (const y of [-S, 0, S]) { g.save(); g.translate(x, y); fn(); g.restore(); } };
  const blob = (x, y, R, k) => { g.beginPath(); for (let i = 0; i <= 14; i++) { const t = i / 14 * 2 * PI, q = R * k[i % 14]; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * q * 1.5, y + Math.sin(t) * q); } g.fill(); };
  const jit = (a, b) => Array.from({ length:14 }, () => a + r() * b);
  if (id === 'leaf') {
    g.fillStyle = '#35602a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S, a = r() * 6.28, L = 90 + r() * 70, w = 26 + r() * 16, hue = 88 + r() * 34, l = 20 + r() * 26; wrap(() => { g.translate(x, y); g.rotate(a); const q = g.createLinearGradient(0, -w, 0, w); q.addColorStop(0, `hsl(${hue} 46% ${l * .8}%)`); q.addColorStop(.5, `hsl(${hue - 14} 50% ${l * .9 + 9}%)`); q.addColorStop(1, `hsl(${hue} 46% ${l * .6}%)`); g.fillStyle = q; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -w * 2, L, 0); g.quadraticCurveTo(0, w * 2, -L, 0); g.fill(); g.strokeStyle = `hsl(${hue - 24} 46% ${l + 20}%)`; g.lineWidth = 4; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); g.lineWidth = 1.4; g.globalAlpha = .6; for (let k = -L * .8; k < L * .8; k += 11) { const h = w * (1 - (k / L) ** 2) * .9; g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 13, -h); g.moveTo(k, 0); g.lineTo(k + 13, h); g.stroke(); } }); }
  } else if (id === 'sand') {
    g.fillStyle = '#c9ab7c'; g.fillRect(0, 0, S, S);
    for (const [col, n, R] of [['#a98a5c', 15, 44], ['#e2cba0', 14, 34], ['#8b6f49', 11, 26], ['#6d583b', 8, 13]]) { g.fillStyle = col; for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, k = jit(.6, .7), q = R * (.7 + r() * .6); wrap(() => blob(x, y, q, k)); } }
  } else if (id === 'tiger') {
    const q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, '#ff9a1f'); q.addColorStop(.5, '#f26a10'); q.addColorStop(1, '#ff9a1f'); g.fillStyle = q; g.fillRect(0, 0, S, S); g.fillStyle = '#0d0a08';
    for (let i = 0; i < 15; i++) { const x = i / 15 * S + r() * 12, up = i % 2, L = 200 + r() * 190, w = 15 + r() * 13, sway = 26 + r() * 30, y = r() * S; wrap(() => { g.translate(x, y); if (up) g.scale(1, -1); g.beginPath(); g.moveTo(-w, 0); g.bezierCurveTo(sway - w, L * .3, -sway - w * .5, L * .6, 6, L); g.bezierCurveTo(-sway + w, L * .6, sway + w * 1.3, L * .3, w, 0); g.quadraticCurveTo(0, -26, -w, 0); g.fill(); }); }
  } else if (id === 'gold') {
    g.fillStyle = '#ffc94a'; g.fillRect(0, 0, S, S); g.strokeStyle = 'rgba(120,66,4,.5)'; g.lineWidth = 4; g.lineCap = 'round';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.save(); g.translate(x * 128 + 64, y * 128 + 64); g.scale(x % 2 ? -1 : 1, y % 2 ? -1 : 1); for (const s of [1, -1]) { g.beginPath(); g.moveTo(-60 * s, 56 * s); g.bezierCurveTo(-20 * s, 50 * s, 34 * s, 20 * s, 20 * s, -14 * s); g.bezierCurveTo(8 * s, -34 * s, -24 * s, -18 * s, -10 * s, 2 * s); g.stroke(); g.beginPath(); g.ellipse(34 * s, 30 * s, 14, 6, .8, 0, 7); g.stroke(); } g.restore(); }
  } else {                                                       // batik
    g.fillStyle = '#1d1c52'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) for (const [ox, oy, R, a, b] of [[128, 128, 1, '#b3203a', '#f2b233'], [0, 0, .72, '#0f7c80', '#f6e6c2']]) { const cx = x * 256 + ox, cy = y * 256 + oy; wrap(() => { g.translate(cx, cy); g.scale(R, R); for (let k = 0; k < 8; k++) { g.rotate(PI / 4); g.fillStyle = a; g.strokeStyle = '#f6e6c2'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 20); g.bezierCurveTo(44, 50, 26, 100, 0, 122); g.bezierCurveTo(-26, 100, -44, 50, 0, 20); g.fill(); g.stroke(); g.fillStyle = b; g.beginPath(); g.ellipse(0, 74, 7, 22, 0, 0, 7); g.fill(); } g.fillStyle = b; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill(); g.stroke(); g.fillStyle = a; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); }); }
    g.strokeStyle = 'rgba(246,230,194,.32)'; g.lineWidth = 1.2; for (let i = 0; i < 40; i++) { let x = r() * S, y = r() * S, a = r() * 6.28; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += rsn(r); x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); } g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return SKINS[id] = t;
}
const rsn = r => (r() - .5) * 1.1;

const PATCH = {
  head:'uniform sampler2D uSkin; uniform float uMix,uGold,uHot,uRef,uSkinTo,uFold,uSoft; varying vec3 vGun,vNg; float gLum;\n',
  map:`#include <map_fragment>
  float topf=uFold*(1.-smoothstep(.5,.85,abs(normalize(vNg).x))); if(topf*uSoft>0.) { float r=vGun.z/.0052, w=1.-smoothstep(.25,.6,fwidth(r)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(texture2D(map,vMapUv,5.5).rgb,vec3(.09),.22)*(1.-.45*w*smoothstep(.55,.75,fract(r))*(1.-smoothstep(.0068,.0074,abs(vGun.x)))*smoothstep(.9,.98,normalize(vNg).y)),topf*uSoft); }   // aiming: calm the folded picture right under the eye
  gLum=dot(diffuseColor.rgb,vec3(.3,.55,.15));
  float sk=uMix*step(-uSkinTo,vGun.z); vec3 hot=vec3(0.);
  if(sk>0.){ vec3 pt=texture2D(uSkin,vec2(vGun.z+vGun.x*.35,vGun.y+abs(vGun.x)*.9)*5.2).rgb; float dt=clamp(pow(gLum/uRef,.75),.1,1.2); diffuseColor.rgb=mix(diffuseColor.rgb,pt*dt*mix(.82,1.15,uGold),sk); hot=pt*smoothstep(.3,.75,pt.r-pt.b)*uHot*sk; }`,
};
function patch(mat, u) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vGun,vNg;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGun=position; vNg=normal;');
    s.fragmentShader = PATCH.head + s.fragmentShader.replace('#include <map_fragment>', PATCH.map)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(clamp(roughnessFactor-gLum*.35+topf*(.24+uSoft*.3),.2,1.),.2+.25*(1.-clamp(gLum/uRef,0.,1.)),uGold*sk);')
      .replace('#include <normal_fragment_maps>', 'vec3 n0=normal;\n#include <normal_fragment_maps>\nif(uFold>0.) normal=normalize(mix(n0,normal,smoothstep(.5,.85,abs(normalize(vNg).x))));')   // folded walls repeat the picture: no relief there
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(mix(metalnessFactor,.15,sk),1.,uGold*sk);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=hot;');
  };
  mat.customProgramCacheKey = () => 'gun-skin2';
}
function kitMaterial(env) {
  const m = new THREE.MeshStandardMaterial({ vertexColors:true, metalness:1, roughness:1, envMap:env, envMapIntensity:1.55 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec2 mr; varying vec2 vMR; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR=mr; vO=position;');
    // Rough parts (gloves, sleeves) get wrinkles and a woven grain, no texture needed
    s.fragmentShader = `varying vec2 vMR; varying vec3 vO;
float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float cloth=step(.84,vMR.y), wr=0.; if(cloth>0.){ wr=n3(vO*vec3(95.,70.,45.))*.65+n3(vO*210.)*.35; float wv=sin(vO.z*2600.+vO.x*900.)*sin(vO.y*2600.-vO.x*900.); diffuseColor.rgb*=.5+wr*.85+wv*.13; }`)
      .replace('#include <normal_fragment_maps>', `if(cloth>0.){ vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal),r2=cross(normal,dx); float dt=dot(dx,r1); vec2 g=vec2(dFdx(wr),dFdy(wr))*.0032; normal=normalize(abs(dt)*normal-sign(dt)*(g.x*r1+g.y*r2)); }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vMR.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMR.x;');
  };
  m.customProgramCacheKey = () => 'gun-kit'; return m;
}
/** Sight glass. The dot sits at infinity along the bore, so it stays on target while the gun sways, like the real thing. */
function lensMaterial(kind) {
  return new THREE.ShaderMaterial({ transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor, uniforms:{ uKind:{ value:kind } },
    vertexShader:'varying vec3 vV,vF,vR,vU; varying vec2 vQ; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); vV=m.xyz; mat3 k=mat3(modelViewMatrix); vF=k*vec3(0.,0.,-1.); vR=k*vec3(1.,0.,0.); vU=k*vec3(0.,1.,0.); vQ=uv; gl_Position=projectionMatrix*m; }',
    fragmentShader:`uniform float uKind; varying vec3 vV,vF,vR,vU; varying vec2 vQ;
void main(){ vec3 d=normalize(vV); float z=dot(d,normalize(vF)); vec2 q=vec2(dot(d,normalize(vR)),dot(d,normalize(vU)))/z; float r=length(q), w=fwidth(r)+1e-5, g;
if(uKind<.5) g=(1.-smoothstep(.0042,.0042+w*1.5,r))+.5*exp(-r*r*9000.);
else { float ring=1.-smoothstep(.0012,.0012+w*1.5,abs(r-.026)); float tk=(1.-smoothstep(.0011,.0011+w*1.5,min(abs(q.x),abs(q.y))))*step(.026,r)*step(r,.034); g=max(max(ring,tk),1.-smoothstep(.0028,.0028+w*1.5,r))+.35*exp(-pow((r-.026)*260.,2.))+.3*exp(-r*r*20000.); }
float e=smoothstep(.2,1.,length(vQ-.5)*2.); vec3 tint=mix(vec3(.02,.05,.06),vec3(.10,.16,.22),e)+vec3(.05,.08,.1)*smoothstep(.55,.9,vQ.y+vQ.x*.3)*.6;
vec3 dot3=vec3(1.,.13,.09)*g+vec3(1.,.6,.5)*max(0.,g-.9); gl_FragColor=vec4(tint*.55+dot3,.10+.22*e+min(1.,g)*.5); }` });
}

/* ------------------------------------------------------------------ parts */
const SIGHT_H = { iron:.026, reddot:.03, holo:.034, x4:.038, x8:.042 };
function rail(k, y, f0, f1, w = .0212) { k.steel().box(w * .78, .006, f0, f1, 0, y + .002, .001); for (let f = f0; f < f1 - .004; f += .01) k.prism([[-w*.4,y+.0045],[w*.4,y+.0045],[w/2,y+.0068],[w*.4,y+.0095],[-w*.4,y+.0095],[-w/2,y+.0068]], f, f + .0055); }
function irons(k, y, h, rf, ff, fy, brass) {
  const s = y + h;
  // Rear: base, two ears and a thin ghost ring
  k.steel().box(.022, .009, rf - .012, rf + .012, 0, y + .003); for (const x of [-1, 1]) k.prism([[x*.0115,y+.004],[x*.009,y+.004],[x*.0086,s+.001],[x*.0096,s+.0035],[x*.0108,s+.0028],[x*.0115,s-.006]], rf - .007, rf + .007);
  k.lathe([[.0062,rf-.0015],[.0078,rf-.0015],[.0078,rf+.0015],[.0062,rf+.0015],[.0062,rf-.0015]], 0, s, 24); k.box(.005, s - y - .0066, rf - .0015, rf + .0015, 0, (y + s - .0066) / 2, .0006);
  // Front: hooded post, white tip
  (brass ? k.style(0xc79a4c, .95, .3) : k).box(.017, .01, ff - .012, ff + .012, 0, fy + .003); k.box(.0085, s - fy - .012, ff - .006, ff + .006, 0, (fy + s - .012) / 2 + .001);
  for (const x of [-1, 1]) k.prism([[x*.0085,s-.012],[x*.0045,s-.012],[x*.0082,s-.002],[x*.0086,s+.005],[x*.0102,s+.005],[x*.0104,s-.004]], ff - .004, ff + .004);
  k.box(.0026, .013, ff - .0013, ff + .0013, 0, s - .0065, .0003); k.style(0xf4ffe8, 0, .4).box(.0026, .0032, ff - .0018, ff - .0013, 0, s - .0016, .0003);
}
/** Returns sight height above y. Lens discs go in `lens`. */
function optic(k, lens, id, y, f, s = 1) {
  const h = SIGHT_H[id] * (s < 1 ? .8 : 1), c = y + h;
  if (id === 'reddot') {
    k.steel().box(.026 * s, .009, f - .02 * s, f + .02 * s, 0, y + .0045); k.box(.013 * s, c - y - .012 * s, f - .013 * s, f + .013 * s, 0, (y + c - .012 * s) / 2);
    k.poly().lathe([[.0152*s,f-.024*s],[.0178*s,f-.024*s],[.0186*s,f-.022*s],[.0186*s,f+.018*s],[.0195*s,f+.02*s],[.0195*s,f+.026*s],[.0165*s,f+.026*s],[.0152*s,f-.024*s]], 0, c, 30);
    k.at(SIDE(.0185*s, c, f)).steel().lathe([[0,0],[.0075*s,0],[.0075*s,.007*s],[.0062*s,.0085*s],[0,.0085*s]].reverse().map(([r, q]) => [r, -q]).reverse().map(([r, q]) => [r, -q]), 0, 0, 14); k.at();
    k.poly().box(.009 * s, .007 * s, f - .012 * s, f + .012 * s, 0, c + .0195 * s); lens.push([.0156 * s, .0156 * s, c, f + .01 * s, 0]);
  } else if (id === 'holo') {
    k.steel().box(.03 * s, .012, f - .036 * s, f + .036 * s, 0, y + .006); k.poly().box(.034 * s, .013 * s, f - .036 * s, f + .014 * s, 0, y + .015 * s);
    const w = .0215 * s, b = c - .018 * s, t = c + .0185 * s, q = .0028 * s, f0 = f - .004 * s, f1 = f + .03 * s;
    for (const x of [-1, 1]) k.prism([[x*w,b-.006],[x*(w-q),b-.006],[x*(w-q),t-.004*s],[x*w,t-.005*s]], f0, f1); k.prism([[-w,t-.005*s],[-w+.006*s,t+q],[w-.006*s,t+q],[w,t-.005*s],[w-q,t-.005*s],[-w+q,t-.005*s]], f0 - .004 * s, f1);
    k.box(w * 2, .006 * s, f0, f1, 0, b - .003 * s); k.style(0xc23a1a, .2, .5).box(.006 * s, .004 * s, f - .038 * s, f - .036 * s, .009 * s, y + .015 * s); lens.push([w - q, (t - b - .004 * s) / 2, (t + b - .004 * s) / 2, f + .012 * s, 1, c]);
  } else {
    const big = id === 'x8', L = big ? .125 : .078, r = .0135 * s, ro = (big ? .0265 : .0205) * s, re = .0185 * s;
    k.poly().lathe([[re-.003,f-L],[re,f-L],[re+.001,f-L+.004],[re+.001,f-L+.03],[r,f-L+.042],[r,f+L*.42],[ro,f+L*.62],[ro+.001,f+L*.66],[ro+.001,f+L-.004],[ro,f+L],[ro-.003,f+L]], 0, c, 28);
    k.style(0x050506, .1, .8).lathe([[ro-.003,f+L],[ro-.003,f+L-.012]], 0, c, 28).lathe([[re-.003,f-L+.01],[re-.003,f-L]], 0, c, 28);
    k.style(0x0c1830, .9, .06).lathe([[ro-.003,f+L-.012],[0,f+L-.008]], 0, c, 28); k.style(0x101c2c, .9, .06).lathe([[0,f-L+.006],[re-.003,f-L+.01]], 0, c, 28);
    k.steel().lathe([[re+.0016,f-L+.012],[re+.0025,f-L+.013],[re+.0025,f-L+.022],[re+.0016,f-L+.023]], 0, c, 28);
    for (const q of [-L * .32, L * .28]) { k.box(.024 * s, c - y - r * .4, f + q - .007, f + q + .007, 0, (y + c - r * .4) / 2); k.lathe([[r+.0002,f+q-.007],[r+.003,f+q-.007],[r+.003,f+q+.007],[r+.0002,f+q+.007]], 0, c, 20); }
    k.box(.024, .024, f - .012, f + .012, 0, c, .006); k.at(UPWARD(0, c + .01, f)).lathe([[.0095,0],[.0095,.013],[.008,.015],[0,.015]], 0, 0, 18); k.at(SIDE(.01, c, f)).lathe([[.0095,0],[.0095,.011],[.008,.013],[0,.013]], 0, 0, 18); k.at();
  }
  return h;
}
function muzzlePart(k, id, y, f, r, big, thin, short) {
  // r: barrel radius. Returns how far the muzzle moved forward.
  if (id === 'silencer') { const R = big ? big * 1.04 : short ? .0145 : Math.max(.0175, r * 1.5), L = big && !thin ? .16 : short ? .115 : .165; k.poly().lathe([[r*.9,f-.03],[R*.8,f-.026],[R,f-.018],[R,f-.004],[R*.95,f],[R*.95,f+.004],[R,f+.008],[R,f+L-.03],[R*.95,f+L-.027],[R*.95,f+L-.022],[R,f+L-.018],[R,f+L-.003],[R-.003,f+L],[r*.75,f+L]], 0, y, 28); k.style(0x030303, 0, .95).lathe([[r*.75,f+L],[r*.75,f+L-.03],[0,f+L-.03]], 0, y, 20); return L; }
  if (id === 'comp') {
    const R = big ? big * 1.05 : Math.max(.0155, r * 1.35), L = big && !thin ? .1 : .068; k.bright().lathe([[r*.9,f-.014],[R*.85,f-.012],[R,f-.006],[R,f+.008],[R*.72,f+.009]], 0, y, 26);
    for (let i = 0; i < 3; i++) { const a = f + .009 + i * (L - .012) / 3, b = a + (L - .012) / 3 - .007; k.style(0x080808, .2, .8).lathe([[R*.72,a],[R*.72,b]], 0, y, 20); k.style(0x85898f, .95, .32).lathe([[R*.72,b],[R,b],[R,b+.007],[R*.72,b+.007]], 0, y, 26); }
    for (const x of [-1, 1]) k.box(R * .34, R * .6, f, f + L - .004, x * R * .9, y); k.style(0x030303, 0, .95).lathe([[R*.6,f+L-.0045],[0,f+L-.02]], 0, y, 20); return L;
  }
  if (id === 'choke') { const R = big ? big * .92 : Math.max(.0105, r), L = big && !thin ? .16 : .13; k.steel().lathe([[r*.9,f-.022],[R*1.3,f-.02],[R*1.3,f+.004],[R,f+.008],[R,f+L-.02],[R*1.18,f+L-.018],[R*1.18,f+L-.002],[R*1.1,f+L],[R*.72,f+L]], 0, y, 24); k.style(0x030303, 0, .95).lathe([[R*.72,f+L],[R*.72,f+L-.03],[0,f+L-.03]], 0, y, 20); return L; }
  return 0;
}
/** Foregrip or laser box. The laser returns where its beam starts. */
function underPart(K, id, uf, uy, pistol, sx, sy) {
  if (id === 'grip') { const s = pistol ? .62 : 1; K.steel().box(.022 * s, .008, uf - .022 * s, uf + .022 * s, 0, uy - .003); K.poly(); let y = uy - .007; const seg = [[.017, .019], [.0145, .0165], [.0158, .0178], [.0145, .0165], [.0158, .0178], [.0148, .0168], [.0165, .0185]]; seg.forEach(([w, d], i) => { const hh = .0125 * s; K.box(w * 2 * s * .86, hh + .001, uf - d * s - i * .0012, uf + d * s * .8 - i * .0012, 0, y - hh / 2, .005 * s); y -= hh; }); K.steel().box(.031 * s, .005, uf - .024 * s, uf + .009 * s, 0, y - .001, .004 * s); }
  if (id === 'laser') { const lx = pistol ? 0 : sx, ly = pistol ? uy - .012 : sy; K.poly().box(.021, .022, uf - .03, uf + .034, lx, ly, .003); K.steel().box(.014, .014, uf - .014, uf + .014, lx + (pistol ? 0 : .011), ly + (pistol ? .011 : 0), .002); K.pipe(.0065, .005, uf + .03, uf + .042, lx, ly + .002, 14); K.style(0xff2418, 0, .3).box(.005, .003, uf - .031, uf - .029, lx, ly + .004, .0005); K.style(0xffb627, .1, .5).box(.0215, .003, uf - .02, uf + .02, lx, ly - .007, .0005); return new THREE.Vector3(lx, ly + .002, -(uf + .043)); }
}
/** Rocket for the fireworks launcher and shell for the shotgun: loose parts used while loading. */
function rocketKit() { const k = new Kit(); k.style(0xc22a2f, .05, .5).rod(.027, -.16, .02, 0, 0, 18); k.style(0xe8b23a, .9, .3).lathe([[.0275,-.02],[.0275,.012]], 0, 0, 18).lathe([[.0275,-.14],[.0275,-.115]], 0, 0, 18); k.style(0xf4d9a0, .1, .5).lathe([[.031,.018],[.031,.022],[0,.085]], 0, 0, 18); return k; }
function shotKit() { const k = new Kit(); k.style(0xb8201a, .05, .45).rod(.0098, -.02, .046, 0, 0, 14); k.style(0xd9a441, .95, .25).rod(.0104, -.028, -.012, 0, 0, 14); return k; }

/* ------------------------------------------------------------------ gloved hands: capsules blended with a smooth union, skinned by surface nets */
const GLOVE = 0x2b2f33, PAD = 0x15171a, TRIM = 0xe8641f, SLEEVE = 0x1f474b, CUFF = 0xe0a02c;
/** prims: [x,y,f, x,y,f, r0, r1, colour, blend]. Coordinates in gun space. */
function flesh(prims, cell = .0034) {
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of prims) for (const o of [0, 3]) for (let i = 0; i < 3; i++) { const r = Math.max(p[6], p[7]) + cell * 2.5; lo[i] = Math.min(lo[i], p[o+i] - r); hi[i] = Math.max(hi[i], p[o+i] + r); }
  const N = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), [X, Y, Z] = N, D = new Float32Array(X * Y * Z);
  const one = (p, x, y, z) => { const ax = p[3] - p[0], ay = p[4] - p[1], az = p[5] - p[2], bx = x - p[0], by = y - p[1], bz = z - p[2], h = clamp((ax*bx + ay*by + az*bz) / (ax*ax + ay*ay + az*az + 1e-12), 0, 1); return Math.hypot(bx - ax*h, by - ay*h, bz - az*h) - lerp(p[6], p[7], h); };
  const field = (x, y, z) => { let d = 9; for (const p of prims) { const q = one(p, x, y, z), k = p[9] || .006, h = Math.max(k - Math.abs(d - q), 0) / k; d = Math.min(d, q) - h * h * k * .25; } return d; };
  for (let k = 0, o = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++, o++) D[o] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const id = new Int32Array(D.length).fill(-1), P = [], C = [], NR = [], MR = [], I = [], col = new THREE.Color(), s = [1, X, X * Y];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const o = i + j * X + k * X * Y; let n = 0, x = 0, y = 0, z = 0;
    for (let a = 0; a < 3; a++) for (let q = 0; q < 4; q++) { const b = (a + 1) % 3, c = (a + 2) % 3, u = q & 1, v = q >> 1, p = o + u * s[b] + v * s[c], d0 = D[p], d1 = D[p + s[a]]; if (d0 < 0 === d1 < 0) continue; const t = d0 / (d0 - d1), e = [0, 0, 0]; e[a] = t; e[b] = u; e[c] = v; x += e[0]; y += e[1]; z += e[2]; n++; }
    if (!n) continue; id[o] = P.length / 3; x = lo[0] + (i + x / n) * cell; y = lo[1] + (j + y / n) * cell; z = lo[2] + (k + z / n) * cell; const e = .0012, g = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)], l = Math.hypot(...g) || 1;
    P.push(x, y, -z); NR.push(g[0] / l, g[1] / l, -g[2] / l); let best = 9, bp = prims[0]; for (const p of prims) { const d = one(p, x, y, z) - (p[10] || 0); if (d < best) { best = d; bp = p; } } col.set(bp[8]); C.push(col.r, col.g, col.b); MR.push(.02, bp[8] === PAD ? .5 : .86);
  }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const o = i + j * X + k * X * Y; for (let a = 0; a < 3; a++) { if (D[o] < 0 === D[o + s[a]] < 0) continue; const b = s[(a + 1) % 3], c = s[(a + 2) % 3], q = [id[o], id[o - b], id[o - b - c], id[o - c]]; if (q.some(v => v < 0)) continue; if (D[o] < 0) I.push(q[0], q[2], q[1], q[0], q[3], q[2]); else I.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('mr', new THREE.Float32BufferAttribute(MR, 2)); g.setIndex(I); return g;
}
/** Glove cuff and sleeve from the wrist to a point off screen. */
function sleeve(a, b, r = .03) {
  const k = new Kit(), d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], -(b[2] - a[2])), L = d.length(); k.at(new THREE.Matrix4().compose(new THREE.Vector3(a[0], a[1], -a[2]), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), d.normalize()), new THREE.Vector3(1, .9, 1)));
  k.style(PAD, .05, .7).lathe([[r*.8,-.012],[r*.98,-.006],[r*1.02,.004],[r*1.02,.018],[r*.95,.022]], 0, 0, 22).style(TRIM, .05, .6).box(.018, r * 2.1, .002, .015, 0, 0, .003); k.style(CUFF, .02, .85).lathe([[r*.95,.026],[r*1.14,.026],[r*1.17,.03],[r*1.17,.036]], 0, 0, 22);
  k.style(SLEEVE, .02, .92); const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([r * (1.16 + t * .5) + Math.sin(i * 2.4) * .0022 + (i % 3 === 1 ? .0018 : 0), .036 + t * (L - .036)]); } k.lathe(pts, 0, 0, 22); return smoothLathe(k.geometry());
}
/** Soften facets along folds of cloth. */
const smoothLathe = g => { const q = toCreasedNormals(g, 1); return q; };
/** Fist round an upright handle. m = 1 right hand, -1 left. grow: thicker handle. */
function fist(m, { w = .0145, lean = .4, trigger = true, fat = 0, y = 0, f = 0, front = .003, back = -.068, elbow }) {
  const P = [], q = (x, yy, ff) => [x * m, y + yy, f + ff - lean * Math.max(0, -yy - .012)], add = (a, b, r0, r1, c = GLOVE, k = .006, bias = 0) => P.push([...a, ...b, r0, r1, c, k, bias]), W = w + fat;
  add(q(.004, -.022, back - .008), q(.008, -.078, back - .012), .019, .018, GLOVE, .02); add(q(W + .008, -.026, back + .016), q(W + .007, -.072, back + .014), .0145, .013, GLOVE, .02);   // back of the hand, palm
  for (let i = 0; i < 3; i++) { const yy = -.03 - i * .0195, r = .0098 - i * .0005; add(q(W + .012, yy, back + .012), q(W + .011, yy - .002, front - .012), r + .0008, r, GLOVE, .008); add(q(W + .011, yy - .002, front - .012), q(W * .25, yy - .003, front + .0085), r, r); add(q(W * .25, yy - .003, front + .0085), q(-W - .0065, yy - .002, front - .012), r, r * .96); add(q(-W - .0065, yy - .002, front - .012), q(-W - .0055, yy, front - .034), r * .96, r * .86); add(q(W + .0175, yy, back + .02), q(W + .017, yy, back + .032), .0052, .0052, PAD, .002, .0015); }
  if (trigger) { add(q(W + .012, -.01, back + .016), q(W + .009, -.002, front - .004), .0098, .0092, GLOVE, .008); add(q(W + .009, -.002, front - .004), q(W * .4, -.006, front + .03), .0092, .008); } else { add(q(W + .012, -.0105, back + .012), q(W + .011, -.0125, front - .012), .0104, .0098, GLOVE, .008); add(q(W + .011, -.0125, front - .012), q(W * .25, -.0135, front + .0085), .0098, .0098); add(q(W * .25, -.0135, front + .0085), q(-W - .0065, -.0125, front - .014), .0098, .0092); add(q(-W - .0065, -.0125, front - .014), q(-W - .0055, -.0105, front - .034), .0092, .0084); }
  add(q(.004, -.014, back - .002), q(-W * .8 - .008, -.01, back + .018), .0155, .0125, GLOVE, .014); add(q(-W * .8 - .008, -.01, back + .018), q(-W - .009, -.0045, back + .048), .0118, .0098);     // web and thumb
  add(q(-W - .0085, -.006, back + .04), q(-W - .0095, -.0045, back + .049), .0104, .0102, PAD, .002, .001);
  const wr = [m * .012, y - .072, f + back - .046 - lean * .055]; add(q(.008, -.055, back - .012), wr, .021, .0225, GLOVE, .02); return { prims:P, wrist:wr, elbow:elbow || [m * .12, y - .27, f - .5] };
}
/** Open support hand under a handguard, thumb on the near side. */
function cradle([f, y, hw, hh], elbow) {
  const P = [], b = y - hh, add = (a, c, r0, r1, col = GLOVE, k = .006, bias = 0) => P.push([...a, ...c, r0, r1, col, k, bias]);
  add([-.006, b - .015, f - .034], [-.002, b - .015, f + .03], .0165, .015, GLOVE, .02); add([.012, b - .013, f - .03], [.014, b - .013, f + .03], .013, .013, GLOVE, .018); add([-hw * .7, b - .013, f - .035], [-hw * .7, b - .012, f + .012], .0135, .0115, GLOVE, .018);
  for (let i = 0; i < 4; i++) { const g = f + .034 - i * .0205, r = .0098 - (i === 3 ? .001 : 0); add([.012, b - .012, g], [hw + .011, b - .001, g + .003], r + .001, r, GLOVE, .01); add([hw + .011, b - .001, g + .003], [hw + .0105, b + .024, g + .005], r, r * .96); add([hw + .0105, b + .024, g + .005], [hw + .004, b + .043, g + .006], r * .96, r * .85); }
  add([-hw * .8, b - .012, f - .03], [-hw - .0115, b + .008, f - .008], .0145, .0118, GLOVE, .014); add([-hw - .0115, b + .008, f - .008], [-hw - .0105, b + .028, f + .024], .0115, .0094); add([-hw - .0125, b + .018, f + .008], [-hw - .0125, b + .0265, f + .02], .0103, .0098, PAD, .002, .001);
  const wr = [-.02, b - .036, f - .078]; add([-.006, b - .017, f - .034], wr, .0195, .0225, GLOVE, .02); return { prims:P, wrist:wr, elbow:elbow || [-.075, y - .4, f - .33] };
}
const handCache = new Map();
/** One arm as a group at the gun origin. */
function arm(key, make, mat) {
  let g = handCache.get(key); if (!g) { const h = make(); g = { hand:flesh(h.prims), arm:sleeve(h.wrist, h.elbow) }; handCache.set(key, g); }
  const o = new THREE.Group(); for (const q of [g.hand, g.arm]) { const m = new THREE.Mesh(q, mat); m.frustumCulled = false; o.add(m); } return o;
}

/* ------------------------------------------------------------------ assemble */
/** Bake a scanned node into gun space as plain floats. */
function bake(root, names, m) {
  const out = { pos:[], nor:[], uv:[] }; let mat = null; root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh) return; let q = o, hit = false; while (q && !hit) { hit = names.includes(q.name); q = q.parent; } if (!hit || o.material.transparent) return; mat = o.material;
    const g = o.geometry, X = new THREE.Matrix4().multiplyMatrices(m, o.matrixWorld), N = new THREE.Matrix3().getNormalMatrix(X), ix = g.index;
    for (let i = 0; i < (ix ? ix.count : g.attributes.position.count); i++) { const j = ix ? ix.getX(i) : i; _a.fromBufferAttribute(g.attributes.position, j).applyMatrix4(X); _b.fromBufferAttribute(g.attributes.normal, j).applyMatrix3(N).normalize(); out.pos.push(_a.x, _a.y, _a.z); out.nor.push(_b.x, _b.y, _b.z); out.uv.push(g.attributes.uv.getX(j), g.attributes.uv.getY(j)); }
  });
  if (!mat) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2)); g.computeBoundingBox();
  return { geo:g, mat };
}
/** Add turned tubes that keep the picture's paint (fireworks launcher). */
function paintedTubes(geo, uv, list) {
  const p = Array.from(geo.attributes.position.array), n = Array.from(geo.attributes.normal.array), t = Array.from(geo.attributes.uv.array), S = 22;
  for (const [x, y, r, f0, f1] of list) for (let i = 0; i < S; i++) {
    const a = i / S * 2 * PI, b = (i + 1) / S * 2 * PI, q = [[a, f0], [b, f1], [b, f0], [a, f0], [a, f1], [b, f1]];
    for (const [w, f] of q) { const c = Math.cos(w), s = Math.sin(w); p.push(x + c * r, y + s * r, -f); n.push(c, s, 0); t.push(uv[0] - uv[1] * f, uv[2] + uv[3] * (y + s * r * .86)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); return g;
}
const TUBES = [[-.0375, .155], [.0375, .155], [-.0375, .078], [.0375, .078]];

/** Load and shape one gun once. */
async function prepare(id, load) {
  const c = CFG[id], root = await load(c.scan || id);
  if (!c.scan) {
    const body = carve(root, 'body', c, false), mag = c.cyl ? null : carve(root, 'mag', c, true);
    if (c.tubes) body.geo = paintedTubes(body.geo, body.uv, TUBES.map(([x, y]) => [x, y, .0365, -.44, .33]));
    body.geo.computeBoundingBox(); mag?.geo.computeBoundingBox();
    return { body:body.geo, mag:mag?.geo, map:body.map, low:c.fore && !c.pump && !c.tubes ? under(body.geo, c.fore[0]) : null };
  }
  // Scans: rotate +X to -Z and move the trigger hand to the origin.
  const m = new THREE.Matrix4().makeRotationY(PI / 2).multiply(new THREE.Matrix4().makeTranslation(-c.at[0], -c.at[1], 0));
  if (id === 'podi9') {
    const s = 'service_pistol_', body = bake(root, [s + 'pistol_a', s + 'trigger_a', s + 'hammer_a'], m), slide = bake(root, [s + 'slide_a'], m), mag = bake(root, [s + 'magazine_loaded'], new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(...c.magAt)));
    return { body:body.geo, mover:slide.geo, mag:mag.geo, mat:body.mat };
  }
  const s = 'bolt_action_rifle_7_62', body = bake(root, [s, s + '_trigger', s + '_wrap'], m), wrap = bake(root, [s + '_wrap'], m), bolt = bake(root, [s + '_bolt_a'], m), round = bake(root, [s + '_bullet_54mm'], m);
  const only = bake(root.getObjectByName(s), [s], m), trig = bake(root, [s + '_trigger'], m);
  return { low:under(only.geo, c.fore[0]), body:joinGeo([only.geo, trig.geo]), wrap:wrap.geo, wrapMat:wrap.mat, mover:bolt.geo, round:round.geo, mat:only.mat };
}
/** Lowest point of the handguard where the support hand goes. */
function under(g, f) { const p = g.attributes.position.array, y = []; for (let i = 0; i < p.length; i += 3) if (Math.abs(-p[i+2] - f) < .03) y.push(p[i+1]); y.sort((a, b) => a - b); return y.length ? y[Math.floor(y.length * .06)] : 0; }
function joinGeo(list) { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = []; for (const q of list) for (const v of q.attributes[k].array) a.push(v); g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); } g.computeBoundingBox(); return g; }

const CHARMS = ['elephant', 'tuk', 'thambili', 'mask', 'chilli', 'fish', 'lotus', 'drum', 'rooster']; let charmM = null;
function charmMat() { if (!charmM) { const t = new THREE.TextureLoader().load('/art/ic_charms.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; charmM = new THREE.MeshBasicMaterial({ map:t, alphaTest:.45, side:THREE.DoubleSide, color:0xffffff }); } return charmM; }
/** Build the gun with its accessories. Everything here is disposed on the next change, shaped art is shared. */
function assemble(id, kit, art, mats) {
  const c = CFG[id], m = c.meta, g = new THREE.Group(), own = [], K = new Kit(), Mv = new Kit(), lens = [], railY = c.railY ?? m.rail, by = c.boreY ?? m.muzzle[1], small = c.small || 1;
  const mesh = (geo, mat, parent = g) => { const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; parent.add(o); return o; };
  const out = { id, cfg:c, group:g, own, kit };
  const skin = kit.skin && kit.skin !== 'black' ? kit.skin : null, u = { uSkin:{ value:skinTexture(skin || 'gold') }, uMix:{ value:skin ? 1 : 0 }, uGold:{ value:skin === 'gold' ? 1 : 0 }, uHot:{ value:skin === 'lava' ? 1.5 : 0 }, uRef:{ value:c.scan ? .12 : c.ref }, uSkinTo:{ value:c.skinTo ?? 9 }, uFold:{ value:c.scan ? 0 : 1 }, uSoft:out.soft = { value:0 } };
  const paint = mat => { const q = mat.clone(); patch(q, u); own.push(q); return q; };
  const paper = art.mat ? paint(art.mat) : paint(new THREE.MeshStandardMaterial({ map:art.map, metalness:c.metal ?? .42, roughness:c.rough ?? .56, bumpMap:art.map, bumpScale:1.5 }));
  paper.envMap = mats.env; paper.envMapIntensity = art.mat ? 1.1 : 1; if (art.mat) { paper.side = THREE.FrontSide; } out.paper = paper;
  mesh(art.body, paper);
  const mover = out.mover = new THREE.Group(); g.add(mover); if (art.mover) mesh(art.mover, paper, mover);
  if (art.wrap) { const w = art.wrapMat.clone(); w.envMap = mats.env; own.push(w); mesh(art.wrap, w); }

  // Revolver: a real fluted cylinder with chambers in place of the flat picture
  if (c.cyl) {
    K.steel().box(.026, .036, -.024, .0, 0, .073, .006).at(M(0, .072, -.034, -.35)).box(.0085, .034, -.008, .008, 0, 0, .002).at(M(0, .09, -.043, .5)).box(.013, .0055, -.012, .009, 0, 0, .0015); for (let i = 0; i < 4; i++) K.box(.0125, .002, -.01 + i * .004, -.008 + i * .004, 0, .0032, .0004); K.at();
    const [f0, f1, r] = c.cyl, mag = out.mag = new THREE.Group(), C = new Kit(), big = kit.mag === 'ext' ? 1.09 : 1, S = 48, cy = c.drumY, fm = f0 + (f1 - f0) * .36; g.add(mag); mag.position.set(0, cy, 0); mag.userData.home = mag.position.clone(); out.drum = new THREE.Group(); mag.add(out.drum);
    const rr = (t, fl) => r * big - (fl ? .0065 * Math.pow(Math.max(0, -Math.cos(6 * t)), .7) : 0), ring = (fA, flA, fB, flB, s = 1) => { for (let i = 0; i < S; i++) { const a = i / S * 2 * PI, b = (i + 1) / S * 2 * PI, p = (t, q, f) => [Math.cos(t) * rr(t, q) * (f === f1 ? .975 : 1), Math.sin(t) * rr(t, q) * (f === f1 ? .975 : 1), f], n = t => { const e = .03, u = p(t - e, flB, 0), v = p(t + e, flB, 0); return [v[1] - u[1], u[0] - v[0], 0]; }; C.quad(p(a, flA, fA), p(b, flA, fA), p(b, flB, fB), p(a, flB, fB), n(a), n(b)); } };
    C.style(0x5b5f66, .92, .3); ring(f0, 0, fm, 0); ring(fm, 0, fm + .007, 1); ring(fm + .007, 1, f1, 1); C.lathe([[0, f0], [r * big, f0]], 0, 0, S).style(0x4a4d52, .92, .4).lathe([[r * .8 * big, f1], [0, f1]], 0, 0, S).lathe([[r * .995 * big, f1 - .001], [r * .7 * big, f1]], 0, 0, S); C.bright().lathe([[0, f0 - .003], [.006, f0 - .003], [.006, f0]], 0, 0, 14);
    const R6 = (k, fn) => { for (let i = 0; i < 6; i++) { const a = i * PI / 3 ; fn(Math.cos(a) * .0195 * big, Math.sin(a) * .0195 * big); } }; R6(C, (x, y) => { C.style(0x050505, .2, .9).lathe([[.0078, f1 + .0004], [0, f1 + .0004]], x, y, 14); });
    const B = new Kit(); R6(B, (x, y) => { B.style(0xd9a441, .95, .26).lathe([[0, f0 - .0022], [.0088, f0 - .0022], [.0088, f0], [.0075, f0], [.0075, f0 + .03]], x, y, 14).style(0x9c7428, .95, .4).lathe([[0, f0 - .0026], [.003, f0 - .0026]], x, y, 10).style(0xb5693c, .9, .35).lathe([[.0075, f0 + .03], [.005, f0 + .044], [0, f0 + .048]], x, y, 12); });
    if (kit.mag === 'fast') B.style(0xff5a1f, .1, .5).lathe([[.026, f0 - .004], [.031, f0 - .004], [.031, f0 - .0005], [.026, f0 - .0005]], 0, 0, 24).lathe([[0, f0 - .012], [.007, f0 - .012], [.007, f0 - .003]], 0, 0, 14);
    const q = mesh(C.geometry(), mats.kit, out.drum); out.rounds = mesh(B.geometry(), mats.kit, out.drum); own.push(q.geometry, out.rounds.geometry);
    if (kit.mag === 'ext') { K.poly().box(.004, .03, -.02, .024, -.0205, .058, .001); }
  } else
  // Magazine (or pump) with a pivot at its top so it can swing out.
  if (art.mag) { const mag = out.mag = new THREE.Group(); g.add(mag);
    const b = art.mag.boundingBox, px = (b.min.z + b.max.z) / 2, py = c.pump ? 0 : b.max.y; mag.position.set(0, py, px); mag.userData.home = mag.position.clone(); const mm = id === 'kukula' ? paper.clone() : paper; if (mm !== paper) { patch(mm, { ...u, uMix:{ value:0 } }); own.push(mm); }
    const q = mesh(art.mag, mm, mag); q.position.set(0, -py, -px); const ext = kit.mag === 'ext', fast = kit.mag === 'fast', hh = b.max.y - b.min.y, f = -px, X = new Kit();
    if (!c.pump) {
      const drum = c.magW > .03 && !c.scan;
      if (ext) { if (c.pistol) { X.poly().box(.021, .034, f - .017 + c.magFoot, f + .018 + c.magFoot, 0, b.min.y - .012, .004); X.style(0xff5a1f, .1, .5).box(.0225, .004, f - .018 + c.magFoot, f + .019 + c.magFoot, 0, b.min.y + .002, .001); } else if (drum) { mag.scale.set(1.12, 1.16, 1.16); } else { mag.scale.set(1.04, 1.34, 1.05); X.poly().box(c.magW * 2.3, .012, -b.max.z - .002, -b.min.z + .002, 0, b.min.y + .013, .003); } }
      if (fast) {
        X.style(0xff5a1f, .05, .55);
        if (drum || c.pistol) { const y0 = b.min.y + (c.pistol ? .001 : .004), w = c.pistol ? .0225 : .03, ff = f + (c.pistol ? c.magFoot : 0); X.box(w, .007, ff - .017, ff + .019, 0, y0, .002); for (const x of [-1, 1]) X.box(.004, .022, ff - .007, ff + .007, x * w * .42, y0 - .012, .001); X.box(w * .84 + .004, .005, ff - .007, ff + .007, 0, y0 - .023, .002); }
        else { const twin = mesh(art.mag, mm, mag); twin.position.set(-c.magW * 2.25, -py - hh * .16, -px); for (const y of [.42, .7]) X.box(c.magW * 4.7, .013, -b.max.z - .003 + (y - .5) * .02, -b.min.z + .003 + (y - .5) * .02, -c.magW * 1.12, b.max.y - hh * y, .003); }
      }
    } else if (ext || fast) {                                  // shotgun: shells carried on the receiver, longer tube
      K.poly().box(.004, .052, .04, .165, -.0225, .054, .001); for (let i = 0; i < 6; i++) { K.style(ext ? 0xb8201a : 0xff7a1a, .05, .45).at(UPWARD(-.0335, .038, .052 + i * .02)).rod(.0094, 0, .05, 0, 0, 12); K.style(0xd9a441, .95, .25).rod(.0099, -.012, .004, 0, 0, 12).at(); }
      if (ext) K.steel().rod(.0135, .6, .66, 0, .0226, 18);
    }
    if (X.p.length) { const o = mesh(X.geometry(), mats.kit, mag); own.push(o.geometry); o.position.set(0, -py, -px); }
  } else if (kit.mag === 'ext' && c.tubes) for (const x of [-1, 1]) { K.style(0xb0262c, .05, .5).rod(.027, -.16, .3, x * .108, .1165, 20); for (const f of [-.15, .05, .22]) K.style(0xc99a35, .95, .3).lathe([[.0275,f],[.0275,f+.03]], x * .108, .1165, 20).steel().box(.03, .02, f + .005, f + .025, x * .082, .1165); K.style(0x040404, 0, .9).lathe([[.024,.301],[0,.301]], x * .108, .1165, 20); }
  else if (kit.mag === 'fast' && c.tubes) for (const [x, y] of TUBES) K.style(0xff5a1f, .05, .5).lathe([[.038,-.475],[.039,-.47],[.039,-.45],[.038,-.445]], x, y, 20).lathe([[0,-.478],[.03,-.478],[.038,-.475]], x, y, 20);
  if (c.boltAct && (kit.mag === 'ext' || kit.mag === 'fast')) { K.poly().box(.024, kit.mag === 'ext' ? .075 : .03, .085, .16, 0, kit.mag === 'ext' ? -.075 : -.055, .004); K.style(0xff5a1f, .1, .5).box(.0255, .005, .083, .162, 0, kit.mag === 'ext' ? -.112 : -.07, .001); }

  // Barrel, rail, sights
  for (const by of c.barrel ? c.stack || [c.boreY ?? m.muzzle[1]] : []) { const [f0, f1, r, rm] = c.barrel, br = Math.min(.055, (f1 - f0) * .5); K.steel(); if (rm > r) { K.lathe([[r,f0],[r,f1-br]], 0, by, 20).lathe([[r,f1-br],[rm,f1-br+.004],[rm,f1-br*.62],[rm*.74,f1-br*.6]], 0, by, 22); for (let i = 0; i < 2; i++) { const a = f1 - br * (.6 - i * .3); K.style(0x060606, .3, .8).lathe([[rm*.74,a],[rm*.74,a+br*.18]], 0, by, 20).steel().lathe([[rm*.74,a+br*.18],[rm,a+br*.18],[rm,a+br*.3],[rm*.74,a+br*.3]], 0, by, 22); } K.pipe(rm, rm * .55, f1 - .004, f1 + .003, 0, by, 22); } else K.pipe(r, r * .72, f0, f1 + .001, 0, by, 24); }
  if (c.wire) {                                                // folding stock, rebuilt in metal
    K.steel().box(.033, .062, -.05, -.026, 0, .074, .006).box(.027, .03, -.04, -.02, 0, .036, .005).box(.017, .019, -.262, -.045, 0, .082, .004).box(.0125, .0125, -.258, -.236, 0, .02, .003); K.poly().box(.0205, .012, -.2, -.085, 0, .0965, .004);
    K.at(M(0, .055, -.15, .32)).steel().box(.011, .01, -.095, .1, 0, 0, .002).at(); K.at(M(0, .031, -.272)).poly().box(.03, .122, -.008, .008, 0, 0, .007).style(0x0f1011, 0, .8); for (let i = 0; i < 9; i++) K.box(.026, .006, -.0105, -.006, 0, -.048 + i * .012, .001); K.at(); K.bright().at(SIDE(.017, .083, -.038)).rod(.007, 0, .004, 0, 0, 14).at(SIDE(-.017, .083, -.038, -1)).rod(.007, 0, .004, 0, 0, 14).at();
  } else if (!c.scan && !c.tubes && !c.cyl) { const sy = c.pad || [-.03, .1]; K.style(0x141516, 0, .78).box((c.w[0][1] + .0015) * 2, sy[1] - sy[0], m.back - .011, m.back + .006, 0, (sy[0] + sy[1]) / 2, .006); for (let i = 0; i < 6; i++) K.box(c.w[0][1] * 1.7, .004, m.back - .013, m.back - .01, 0, lerp(sy[0], sy[1], (i + 1) / 7), .001); }
  if (c.pump) { K.steel().rod(.0122, .2, .612, 0, .0226, 18); K.style(0xa98042, .95, .34).box(.034, .064, .575, .592, 0, .046, .008).rod(.0142, .605, .622, 0, .0226, 20); }
  if (c.tubes) {
    for (const f of [-.345, -.085, .235]) { const h = .0775, y = .1165, q = .006; K.style(0x4a4c50, .9, .42); for (const s of [-1, 1]) { K.box(q, h * 2 - .02, f, f + .032, s * h, y, .001); K.box(h * 2 - .02, q, f, f + .032, 0, y + s * h, .001); for (const t of [-1, 1]) K.prism([[s*(h+q/2),y+t*(h-.011)],[s*(h-.011),y+t*(h+q/2)],[s*(h-.014),y+t*(h-q/2)],[s*(h-q/2),y+t*(h-.014)]], f, f + .032); } K.bright(); for (const x of [-1, 1]) K.at(UPWARD(x * .05, .1165 + h + .003, f + .016)).rod(.0045, 0, .003, 0, 0, 8).at(); }
    K.style(0x3c3e42, .85, .45).box(.158, .16, -.462, -.436, 0, .1165, .02).box(.05, .05, -.485, -.455, 0, .1165, .012); for (const [x, y] of TUBES) K.steel().lathe([[0,-.468],[.024,-.468],[.026,-.462]], x, y, 18);
    for (let i = 0; i < 9; i++) { const a = i * .55; K.style(i % 2 ? 0xc9a877 : 0xa98855, 0, .9).rod(.007, -.485 - i * .011, -.472 - i * .011, Math.sin(a) * .004, .1165 - i * i * .0007, 8); }
    for (const [x, y] of TUBES) { K.style(0xd2a13a, .9, .35).lathe([[.0368,.285],[.0375,.287],[.0375,.332],[.0365,.334],[.031,.334]], x, y, 24).style(0x1a0d0a, 0, .95).lathe([[.031,.334],[.031,.27],[0,.27]], x, y, 20); }
    K.steel().box(.018, .012, -.11, .04, 0, .2, .002);
  }
  if (c.rail && !((c.noIronRail || c.notch) && (!kit.optic || kit.optic === 'iron'))) { if (c.railBase) K.steel().box(.02, m.rail - c.railBase, c.rail[0] + .004, c.rail[1] - .004, 0, (m.rail + c.railBase) / 2, .002); rail(K, railY, ...c.rail); }
  const op = kit.optic && kit.optic !== 'iron' ? kit.optic : null, top = railY + .009;
  if (op) {
    const mini = c.pistol && !c.rail, f = c.opticF ?? (c.rail[0] + Math.min(.075, (c.rail[1] - c.rail[0]) * .5)), T = mini ? Mv : K; if (mini) T.steel().box(.02, .008, f - .022, f + .022, 0, railY + .003, .002);
    const y0 = mini ? railY + .005 : top, h = optic(T, lens, op, y0, f, small); out.sight = y0 + h; out.sightF = f - (op === 'x4' ? .08 : op === 'x8' ? .13 : .02); out.eye = c.pistol ? .25 : op === 'x4' || op === 'x8' ? .09 : .17;
  } else if (c.notch) {                                        // revolver: notch and blade
    const [rf, ff] = c.notch, y = railY, h = .0135; K.steel().box(.024, .006, rf - .012, rf + .012, 0, y + .002, .0015); for (const x of [-1, 1]) { K.box(.0082, h - .003, rf - .004, rf + .003, x * .0069, y + .004 + (h - .003) / 2 - .001, .001); K.style(0xf4ffe8, 0, .4).box(.0026, .0026, rf - .0048, rf - .0038, x * .0062, y + h - .0036, .0006).steel(); }
    K.box(.01, .006, ff - .016, ff + .01, 0, y + .002, .001).prism([[-.0021,y+.003],[.0021,y+.003],[.0021,y+h],[-.0021,y+h]], ff - .004, ff + .006); K.style(0xff6a1f, 0, .4).box(.0034, .0042, ff - .0052, ff - .0038, 0, y + h - .0021, .0004); out.sight = y + h; out.sightF = rf; out.eye = c.eye;
  } else if (c.iron) { irons(K, top, SIGHT_H.iron, c.iron[0], c.iron[1], c.frontY ?? railY, id === 'mama12' || id === 'ginikeli'); out.sight = top + SIGHT_H.iron; out.sightF = c.iron[0]; out.eye = c.eye || .165; }
  else { out.sight = m.sight; out.sightF = c.eyeF ?? 0; out.eye = c.eye; }
  // Charging handle runs with the bolt
  if (c.knob) { const [x, y, f] = c.knob; Mv.steel().box(.012, .008, f - .012, f + .008, x + .004, y, .002); Mv.at(SIDE(x, y, f, -1)).lathe([[0,0],[.0055,0],[.0055,.012],[.0045,.014],[0,.014]].map(([r, q]) => [r, q]), 0, 0, 12).at(); K.style(0x08090a, .3, .8).box(.002, .0075, f - .075, f + .012, x + .0055, y, .0005); }

  // Muzzle
  const mr = c.barrel ? c.barrel[2] : c.pistol ? .0075 : c.boltAct ? .0085 : id === 'kukula' ? .014 : .01, dl = Math.max(...(c.stack || [by]).map(y => muzzlePart(K, kit.muzzle, y, m.muzzle[0], mr, c.big || (c.stack ? .0088 : 0), !!c.stack, c.pistol))); out.muzzle = new THREE.Vector3(0, by, -(m.muzzle[0] + dl)); out.quiet = kit.muzzle === 'silencer';
  // Under barrel
  if (art.low != null) c.fore[3] = c.fore[1] - art.low;                       // seat hand and grip on the real underside
  const fo = c.fore || [c.underAt[0], c.underAt[1], .012, .012], uf = c.underAt ? c.underAt[0] : fo[0] + (c.tubes ? -.42 : .03), uy = c.underAt ? c.underAt[1] : c.pump ? .008 : c.tubes ? .02 : fo[1] - fo[3] + .006;
  const lit = underPart(K, kit.under, uf, uy, c.pistol, -(fo[2] + .013), fo[1] + .006); if (lit) out.laser = lit;

  const s1 = mesh(K.geometry(), mats.kit); own.push(s1.geometry); if (Mv.p.length) { const s2 = mesh(Mv.geometry(), mats.kit, mover); own.push(s2.geometry); }
  for (const [w, h, y, f, kind, cy] of lens) { const geo = kind ? new THREE.PlaneGeometry(w * 2, h * 2) : new THREE.CircleGeometry(w, 28), o = mesh(geo, mats.lens[kind], c.pistol && !c.rail ? mover : g); o.position.set(0, y, -f); o.renderOrder = 5; own.push(geo); }
  if (c.boltAct && art.round) { out.round = mesh(art.round, paper); out.round.visible = false; const b = art.round.boundingBox; out.roundHome = new THREE.Vector3(0, .055 - (b.min.y + b.max.y) / 2, 0); }
  if (c.tubes) { out.rockets = TUBES.map(([x, y]) => { const o = mesh(mats.rocket, mats.kit); o.position.set(x, y, -.3); return o; }); }
  if (c.pump) { out.round = mesh(mats.shot, mats.kit); out.round.visible = false; }
  if (art.mag && !c.pump && !c.cyl) out.magLow = art.mag.boundingBox.min.y;
  if (kit.charm && kit.charm !== 'none') {                     // a little thing on a ring at the left side, it swings on its own
    const n = CHARMS.indexOf(kit.charm), geo = new THREE.PlaneGeometry(.084, .084).translate(0, -.039, 0), uv = geo.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, (Math.max(0, n) + uv.getX(i)) / 9);
    const o = out.charm = mesh(geo, charmMat()); own.push(geo); o.position.set(-(c.w ? Math.max(...c.w.map(q => q[1])) : c.pistol ? .014 : .024) - .012, by + .004, -(c.pistol ? m.muzzle[0] * .5 : (c.fore?.[0] ?? .2) * .5)); o.renderOrder = 4;
  }
  out.back = m.back; out.eject = new THREE.Vector3(.02, m.eject[1], -m.eject[0]);
  const box = art.body.boundingBox.clone(); if (art.mag) box.union(art.mag.boundingBox); box.min.z = Math.min(box.min.z, out.muzzle.z); box.max.z = Math.max(box.max.z, -m.back); box.max.y = Math.max(box.max.y, out.sight); out.box = box;
  // Hands
  const H = c.hand || {}, key = id + (c.pistol ? 'p' : '');
  out.right = arm('R' + key, () => fist(1, { w:c.gripW || .0145, ...H.r }), mats.kit); g.add(out.right);
  out.left = arm('L' + key, () => c.pistol ? fist(-1, { w:c.gripW || .0145, fat:.0115, trigger:false, front:.014, back:-.052, y:-.012, elbow:[-.13, -.3, -.42], ...H.l }) : H.post ? fist(-1, { w:c.fore[2] - .003, trigger:false, y:c.fore[1] + .035, f:c.fore[0], lean:.1, front:.01, back:-.045, elbow:[-.09, -.42, c.fore[0] - .4], ...H.l }) : cradle(c.fore, H.elbow), mats.kit); g.add(out.left);
  return out;
}

/* ------------------------------------------------------------------ motion */
class Spring { constructor(w, z) { this.x = 0; this.v = 0; this.w = w; this.z = z; } kick(peak) { this.v += peak * this.w * 2.1; } step(dt, to = 0) { this.v += (-this.w * this.w * (this.x - to) - 2 * this.z * this.w * this.v) * dt; this.x += this.v * dt; } zero() { this.x = this.v = 0; } }

// Hip pose: where the trigger hand sits in camera space [right, down, away] and the point the barrel looks at.
const HIP = { portrait:{ p:[0.101, -0.192, 0.581], aim:[-.03, .04, 3], fov:58, ads:.05 }, landscape:{ p:[.205, -.172, .6], aim:[-.02, .03, 3], fov:62, ads:0 } };

export function createGunView({ stage, load, env }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .012, 12); scene.environment = env;
  const key = new THREE.DirectionalLight(0xfff8f0, 2.3), rim = new THREE.DirectionalLight(0xa9d2ff, 3.2), blast = new THREE.PointLight(0xffa64d, 0, 1.6, 1.4);
  key.position.set(-1.1, 1.7, 1.1); rim.position.set(1.3, 1, -1.5); scene.add(key, rim, blast);
  const rig = new THREE.Group(); scene.add(rig);
  const puff = new Particles(140); scene.add(puff.mesh);
  const mats = { env, kit:kitMaterial(env), lens:[lensMaterial(0), lensMaterial(1)], rocket:rocketKit().geometry(), shot:shotKit().geometry() };
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.0011, .0011, 1, 6, 1, true).rotateX(-PI / 2).translate(0, 0, -.5), new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor, blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor, vertexShader:'varying float k; void main(){ k=-position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader:'varying float k; void main(){ gl_FragColor=vec4(vec3(1.,.08,.05)*(.55*pow(1.-k,5.)+.05),0.); }' }));
  beam.frustumCulled = false; beam.visible = false; scene.add(beam);
  const dot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent:true, depthWrite:false, depthTest:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor, blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor, vertexShader:'varying vec2 u; void main(){ u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader:'varying vec2 u; void main(){ float r=length(u)*2.; float g=smoothstep(.24,.14,r)+.5*exp(-r*r*7.)*(1.-r); gl_FragColor=vec4((vec3(1.,.1,.07)*g+vec3(.6,.35,.3)*smoothstep(.13,.04,r)),0.); }' }));
  dot.position.set(0, 0, -7); dot.scale.setScalar(.2); dot.visible = false; scene.add(dot);

  const cache = new Map(); let cur = null, token = 0, shown = true, W = 390, H = 844;
  const get = id => { if (!cache.has(id)) cache.set(id, prepare(id, load).catch(e => { cache.delete(id); throw e; })); return cache.get(id); };
  // Springs: back, up, side, pitch, yaw, roll, plus look lag
  const S = { z:new Spring(20, .6), y:new Spring(20, .6), x:new Spring(20, .6), p:new Spring(20, .6), w:new Spring(20, .6), r:new Spring(20, .6), lx:new Spring(11, .75), ly:new Spring(11, .75), lr:new Spring(9, .6) };
  let ads = false, a01 = 0, adsV = 0, equipT = 9, equipDur = .55, shotT = 9, shots = 0, rel = null, relT = 0, relDur = 1, relStep = 0, time = 0, bright = 1, blastK = 0, rimK = 3, keyK = 2.3, envK = 1, heat = 0, wisp = 0;
  let insp = false, inspK = 0, inspYaw = -.7, inspV = 0, inspTouch = 0, pendingShell = -1;
  const lastQ = new THREE.Quaternion(); let hasQ = false;
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), hipP = new THREE.Vector3(), hipQ = new THREE.Quaternion(), adsP = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), m1 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();

  const layout = () => {
    const port = clamp((H / W - .9) / .5, 0, 1), A = HIP.landscape, B = HIP.portrait, L = i => lerp(A.p[i], B.p[i], port), long = lerp(A.fov, B.fov, port);
    camera.aspect = W / H; camera.fov = H >= W ? long : 2 * Math.atan(Math.tan(long * PI / 360) * H / W) * 180 / PI; camera.updateProjectionMatrix();
    const o = (port < .5 && cur?.cfg.hipL) || cur?.cfg.hip || [0, 0, 0]; hipP.set(L(0) + o[0], L(1) + o[1], -L(2) - o[2]);
    v1.set(lerp(A.aim[0], B.aim[0], port), lerp(A.aim[1], B.aim[1], port), -3); v2.copy(hipP); if (cur) v2.y += cur.cfg.boreY ?? cur.cfg.meta.muzzle[1];
    m1.lookAt(v2, v1, UP); hipQ.setFromRotationMatrix(m1); q1.setFromAxisAngle(v3.set(0, 0, 1), -.05); hipQ.multiply(q1);
    if (cur) adsP.set(0, -cur.sight, cur.sightF - cur.eye - lerp(A.ads, B.ads, port));   // the sight lands on the view axis
  };
  const drop = o => { if (!o) return; rig.remove(o.group); o.own.forEach(x => x.dispose()); };
  const world = (v, out, depth) => {                            // gun camera point -> same pixel in the world camera
    v1.copy(v).project(camera); const d = Math.max(.35, depth), c = stage.camera, t = Math.tan(c.fov * PI / 360);
    return out.set(v1.x * t * c.aspect * d, v1.y * t * d, -d).applyQuaternion(c.quaternion).add(c.position);
  };
  const muzzleCam = v => (v.copy(cur.muzzle), cur.cfg.stack && (v.y = cur.cfg.stack[shots % 3]), v).applyQuaternion(rig.quaternion).add(rig.position);

  function flash() {
    const m = muzzleCam(v2), c = cur.cfg, big = c.feel[0] / .03, k = (cur.quiet ? .28 : 1) * clamp(.75 + big * .22, .8, 1.5) * lerp(1, .62, a01), hidden = cur.scoped && a01 > .8; if (hidden) return;
    v3.set(0, 0, -1).applyQuaternion(rig.quaternion); const x = m.x + v3.x * .012, y = m.y + v3.y * .012, z = m.z + v3.z * .012;
    if (c.chicken) {                        // chicken: feathers and a small puff, no fire
      for (let i = 0; i < 7; i++) puff.add(F.feather, 3, x, y, z, v3.x + rs(.5), v3.y + rnd(-.1, .6), v3.z + rs(.4), rnd(.4, .8), .02, .022, i % 2 ? 0xffffff : 0xe8b070, 1, 3, 1.2, 0, rs(8));
      for (let i = 0; i < 4; i++) puff.add(F.puff, SMOKE, x, y, z, v3.x * .8 + rs(.2), v3.y + rs(.2), v3.z * .8, rnd(.2, .4), .03, .11, 0xf4efe4, .6, 4, -.3, 0, rs(3)); return;
    }
    const L = rnd(.85, 1.2) * k, hot = c.tubes ? 0xff9ad0 : 0xffb45a;
    puff.add(F.glow, ADD, x, y, z, 0, 0, 0, .06, .2 * L, .12 * L, 0xff8a30, .55);
    puff.add(F.star, ADD, x, y, z, 0, 0, 0, .042, .072 * L, .098 * L, 0xffd9a0, 1);
    puff.add(F.star, ADD, x, y, z, v3.x, v3.y, v3.z, .034, .034 * L, .055 * L, 0xffffff, 1);
    const fl = (dx, dy, dz, s, w) => puff.add(F.flame, ADD, x + dx * .05 * s, y + dy * .05 * s, z + dz * .05 * s, dx * 4 * s, dy * 4 * s, dz * 4 * s, .045, .05 * s * w, .062 * s * w, hot, .95, 0, 0, .012);
    fl(v3.x, v3.y, v3.z, 1.2 * L, 1);
    if (cur.kit.muzzle === 'comp') { v1.set(0, 1, 0).applyQuaternion(rig.quaternion); const u = v1.x, w = v1.y, q = v1.z; fl(u, w, q, .8 * L, .8); v1.set(1, .25, 0).applyQuaternion(rig.quaternion); fl(v1.x, v1.y, v1.z, .9 * L, .8); fl(-v1.x, v1.y, v1.z, .9 * L, .8); }
    else if (!cur.quiet) { const t = Math.random() * 6.28; for (let i = 0; i < 3; i++) { const a = t + i * 2.09; v1.set(Math.cos(a), Math.sin(a), -.7).applyQuaternion(rig.quaternion); fl(v1.x, v1.y, v1.z, .55 * L, .7); } }
    for (let i = 0; i < 4 * k; i++) puff.add(F.streak, ADD, x, y, z, v3.x * 5 + rs(1.3), v3.y * 5 + rs(1.3), v3.z * 5, rnd(.05, .13), .0035, .001, 0xffc872, 1, 2, 2, .02);
    for (let i = 0; i < 2 + big; i++) puff.add(F.puff, SMOKE, x, y, z, v3.x * rnd(.3, 1.5) + rs(.12), v3.y + rnd(0, .15), v3.z * rnd(.4, 1.6), rnd(.25, .5), .03, rnd(.08, .13) * clamp(big, 1, 2), 0xb9b4ac, .2 * lerp(1, .5, a01), 4, -.35, 0, rs(2));
    blast.position.set(m.x, m.y + .04, m.z + .06); blast.color.set(hot); blastK = 1.1 * k;
  }
  function ejectShell() {
    const c = cur.cfg; if (c.shell === 'none' || (cur.scoped && a01 > .8)) return;
    v2.copy(cur.eject).applyQuaternion(rig.quaternion).add(rig.position); world(v2, v3, -v2.z + .12);
    v2.set(rnd(1.1, 1.8), rnd(1.3, 2.1), rnd(-.1, .5)).applyQuaternion(stage.camera.quaternion); stage.fx.shell(v3, v2, c.shell, c.shellSize || 1);
    v2.copy(cur.eject).applyQuaternion(rig.quaternion).add(rig.position); puff.add(F.puff, SMOKE, v2.x, v2.y, v2.z, .25, .25, 0, .3, .015, .06, 0xb9b4ac, .16, 3, -.3, 0, 1);
  }

  const step = { phase:0, want:0, n:0, run:0, r:0 };
  const gun = {
    scene, camera, get visible() { return shown && !!cur && !(cur.scoped && a01 > .93 && !insp); },
    get adsAmount() { return a01; }, get ready() { return !!cur && equipT >= equipDur * .8 && !rel; }, get id() { return cur?.id ?? null; }, get reloading() { return !!rel; },
    preload(ids) { return Promise.all([].concat(ids).map(get)); },
    async equip(id, kit = {}) {
      if (!CFG[id]) id = 'klb56'; const my = ++token, art = await get(id); if (my !== token) return false;
      const same = cur?.id === id; drop(cur); cur = assemble(id, { ...kit }, art, mats); cur.scoped = kit.optic === 'x4' || kit.optic === 'x8'; rig.add(cur.group);
      const f = cur.cfg.feel; for (const k of ['z', 'y', 'x', 'p', 'w', 'r']) { S[k].w = f[4]; S[k].z = f[5]; S[k].zero(); }
      shots = 0; rel = null; shotT = 9; pendingShell = -1; heat = 0; if (!insp || !same) equipT = 0; layout(); gun.onBuild?.(cur); return true;
    },
    fire() {
      if (!cur || rel || equipT < equipDur * .8) return false; const f = cur.cfg.feel, a = lerp(1, .55, a01), m = (cur.kit.muzzle === 'comp' ? .72 : cur.quiet ? .9 : 1) * (cur.kit.under === 'grip' ? .8 : 1) * a;
      S.z.kick(f[0] * lerp(1, .8, a01) * m * rnd(.9, 1.1)); S.p.kick(f[1] * m * rnd(.85, 1.15)); S.y.kick(f[1] * .1 * m); S.r.kick(rs(f[2]) * m); S.w.kick(rs(f[3]) * m); S.x.kick(rs(f[3]) * .15 * m);
      shotT = 0; shots++; heat = Math.min(1, heat + .12); flash(); if (cur.cfg.pump) pendingShell = .3; else if (cur.cfg.boltAct) pendingShell = .5; else ejectShell();
      stage.fx.muzzle?.(cur.cfg.chicken ? 0 : cur.quiet ? .2 : clamp(f[0] / .03, .7, 2.6)); return true;
    },
    reload(seconds = 2) { if (!cur || rel) return; relDur = Math.max(.5, seconds); relT = 0; relStep = 0; rel = cur.cfg.cyl ? 'cyl' : cur.cfg.pump ? 'shells' : cur.cfg.boltAct ? 'bolt' : cur.cfg.tubes ? 'rockets' : 'mag'; },
    setAds(on) { ads = !!on; },
    show(on) { shown = !!on; },
    /** phase 0..1 over two steps, amount 0..1, run 0..1 */
    walk(phase, amount, run = 0) { step.phase = phase; step.want = amount; step.run = run; },
    inspect(on) { insp = !!on; inspV = 0; inspTouch = 0; if (on) inspYaw = -.75; },
    inspectDrag(dx) { inspYaw += dx * .011; inspV = dx * .3; inspTouch = 1.2; },
    muzzleWorld(out) { if (!cur) return out.set(.15, -.15, -.6).applyQuaternion(stage.camera.quaternion).add(stage.camera.position); muzzleCam(v2); if (cur.scoped && a01 > .9) v2.set(0, -.03, -.6); return world(v2, out, -v2.z); },
    resize(w, h) { W = w; H = h; layout(); },
    light(k, night) { bright = k; keyK = 2.3 * k; key.color.set(night ? 0xffd2a0 : 0xfff8f0); rimK = 2.7 * (.35 + k * .65); rim.color.set(night ? 0x86a8ff : 0xa9d2ff); envK = Math.min(1.05, Math.max(.26, k * 1.25 - .28)); puff.mat.uniforms.uLight.value = Math.min(1, .3 + k * .65); },
    setEnv(t) { env = mats.env = t; scene.environment = t; mats.kit.envMap = t; if (cur) cur.group.traverse(o => { if (o.material?.envMap) o.material.envMap = t; }); },
    update(dt) {
      time += dt; puff.update(dt); blastK *= Math.exp(-dt * 28); blast.intensity = blastK; heat = Math.max(0, heat - dt * .16);
      // Look lag from how fast the phone turns
      const q = stage.camera.quaternion; if (hasQ && dt > 0) { q1.copy(lastQ).invert().multiply(q); if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); const k = 2 / Math.max(dt, .008), sc = lerp(1, .22, a01), yaw = clamp(q1.y * k, -6, 6), pit = clamp(q1.x * k, -6, 6); S.lx.to = -yaw * .021 * sc; S.ly.to = -pit * .018 * sc; S.lr.to = yaw * .03 * sc; } lastQ.copy(q); hasQ = true;
      const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n; for (let i = 0; i < n; i++) for (const k in S) S[k].step(h, S[k].to || 0);
      const goal = ads && !rel && equipT > equipDur * .6 && !insp ? 1 : 0, wA = goal ? 17 : 14; for (let i = 0; i < n; i++) { adsV += (wA * wA * (goal - a01) - 2 * wA * adsV) * h; a01 += adsV * h; } a01 = clamp(a01, 0, 1); if (goal && a01 > .997) a01 = 1; if (!goal && a01 < .003) a01 = 0;
      if (cur) { cur.left.visible = cur.right.visible = inspK < .25; }
      if (!cur) { beam.visible = dot.visible = false; return; }
      equipT += dt; shotT += dt; const c = cur.cfg, a = ss(0, 1, a01), sw = lerp(1, .12, a); cur.soft.value = c.tubes ? 0 : a; rim.intensity = rimK * (1 - .97 * a); key.intensity = keyK * (1 + inspK * .9); scene.environmentIntensity = envK * (1 + inspK * .9); if (!cur.envs) { const l = new Set(); cur.group.traverse(o => { if (o.material?.envMap) l.add(o.material); }); cur.envs = [...l]; for (const m of l) m.userData.env ??= m.envMapIntensity; } for (const m of cur.envs) m.envMapIntensity = m.userData.env * scene.environmentIntensity;   // seen from behind the sights the rim light would glare

      /* moving parts */
      let slide = 0;                                             // bolt or slide travel 0..1
      if (c.slide || c.knob) { const s = shotT / (c.slide ? .1 : .075); slide = s < .3 ? s / .3 : s < 1 ? 1 - (s - .3) / .7 : 0; }
      let pump = 0; if (c.pump) { const s = shotT; pump = ss(.2, .34, s) * (1 - ss(.4, .56, s)); }
      let bUp = 0, bBack = 0; if (c.boltAct) { const s = shotT; bUp = ss(.3, .4, s) * (1 - ss(.82, .92, s)); bBack = ss(.4, .55, s) * (1 - ss(.66, .82, s)); }
      if (pendingShell > 0 && shotT > pendingShell) { pendingShell = -1; ejectShell(); S.r.kick(.02); }

      /* reload */
      let px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, mx = 0, my = 0, mz = 0, mrx = 0, magOn = true, t = 1, out01 = 0, lh = 0, lhx = 0, lhy = 0, lhz = 0; const mag = cur.mag; gun.handT = -1;
      const click = (i, at, z, p, r) => { if (relStep === i && t >= at) { relStep++; S.z.kick(z); S.p.kick(p); S.r.kick(r); } };
      if (cur.round && !rel) cur.round.visible = false;
      if (rel) {
        relT += dt; t = relT / relDur; gun.handT = t; const inn = ss(0, .16, t) * (1 - ss(.84, 1, t));
        if (rel === 'cyl') {
          px = -.035 * inn; py = .03 * inn; pz = -.03 * inn; ry = .3 * inn; rx = .3 * inn; rz = -.3 * inn; out01 = ss(.1, .2, t) * (1 - ss(.72, .8, t)); const st = clamp((t - .24) / .1, 0, 1), ld = ss(.44, .62, t); rx += .4 * ss(.2, .27, t) * (1 - ss(.36, .44, t));
          if (relStep === 0 && st > .3) { relStep = 1; S.p.kick(.05); for (let i = 0; i < 6; i++) { v2.set(-.05 + rs(.012), cur.cfg.drumY + rs(.012), -.01).applyQuaternion(rig.quaternion).add(rig.position); world(v2, v3, -v2.z); v2.set(rs(.35) - .1, rnd(-.4, .1), rnd(.1, .5)).applyQuaternion(stage.camera.quaternion); stage.fx.shell(v3, v2, 'brass', 1.15); } }
          cur.rounds.visible = st < .3 || t > .44; cur.rounds.position.z = t > .44 ? .09 * (1 - ld) : 0; click(1, .62, -.01, -.03, .02); click(2, .79, .008, .02, -.12); lh = 1; lhx = -.05 - .02 * (1 - ld); lhy = .03; lhz = .04 * (1 - ld);
        } else if (rel === 'mag') {
          const lift = c.pistol ? .035 : .03; px = -.035 * inn; py = lift * inn; pz = -.03 * inn; rx = (c.pistol ? .5 : .34) * inn; rz = -(c.pistol ? .35 : .5) * inn; ry = .16 * inn;
          const o = clamp((t - .17) / .19, 0, 1), i = ss(.42, .6, t); if (t < .42) { my = -.42 * o * o; mrx = -.7 * o * o; mz = .05 * o; magOn = o < 1; } else { my = -.24 * (1 - i); mrx = .35 * (1 - i); mz = -.03 * (1 - i); magOn = true; }
          if (t > .6) my = 0; click(0, .17, -.006, .02, .02); click(1, .6, -.012, -.05, .03); if (relStep === 1 || relStep === 2) { /* rack */ }
          if (c.slide) slide = Math.max(slide, t < .74 ? ss(.1, .16, t) : 1 - ss(.74, .77, t)); else slide = Math.max(slide, ss(.68, .75, t) * (1 - ss(.77, .8, t))); click(2, .77, .016, -.03, -.03);
        } else if (rel === 'shells') {
          px = -.03 * inn; py = .05 * inn; rx = .26 * inn; rz = -.85 * inn; ry = .22 * inn; const n = Math.max(2, Math.round(relDur * 1.9)), u = clamp((t - .16) / .6, 0, .9999) * n, s = u % 1, k = Math.floor(u), r = cur.round; r.visible = t > .16 && t < .76;
          const up = ss(0, .5, s), inS = ss(.5, .9, s); r.position.set(-.05 * (1 - up), -.17 * (1 - up) + .0, -.12 - .05 * inS); r.rotation.x = .5 * (1 - up); if (relStep === k && s > .8 && r.visible) { relStep = k + 1; S.p.kick(.02); S.z.kick(-.006); } pump = Math.max(pump, ss(.8, .86, t) * (1 - ss(.9, .96, t)));
        } else if (rel === 'bolt') {
          px = -.03 * inn; py = .02 * inn; rx = .14 * inn; rz = .3 * inn; bUp = Math.max(bUp, ss(.1, .16, t) * (1 - ss(.88, .92, t))); bBack = Math.max(bBack, ss(.16, .24, t) * (1 - ss(.8, .88, t)));
          const n = 3, u = clamp((t - .28) / .46, 0, .9999) * n, s = u % 1, k = Math.floor(u), r = cur.round; r.visible = t > .28 && t < .74; const d = ss(0, .75, s); r.position.copy(cur.roundHome); r.position.y += .034 * (1 - d) + .012 * Math.sin(d * PI) - .004 - .012 * ss(.75, 1, s); r.position.x = -.05 * (1 - d); r.rotation.z = .5 * (1 - d); if (relStep === k && s > .75 && r.visible) { relStep++; S.p.kick(-.02); }
        } else {
          px = -.05 * inn; py = -.03 * inn; pz = -.1 * inn; rx = .5 * inn; ry = .3 * inn; rz = -.15 * inn;
          for (let i = 0; i < 4; i++) { const k = ss(.2 + i * .15, .34 + i * .15, t), r = cur.rockets[i]; r.visible = t > .2 + i * .15; r.position.z = -.3 - .3 * (1 - k); if (relStep === i && k >= 1) { relStep++; S.p.kick(-.03); S.z.kick(.012); } }
        }
        if (t >= 1) { rel = null; shots = 0; magOn = true; my = mz = mrx = 0; }
      } else if (cur.rockets) for (let i = 0; i < 4; i++) { cur.rockets[i].visible = i >= shots % 4 || shots % 4 === 0 && shotT > .5; cur.rockets[i].position.z = -.3; }

      cur.mover.position.z = (c.slide ? .024 : c.knob ? .055 : 0) * slide; if (c.boltAct) { const cy = .064, r = bUp * .95; cur.mover.rotation.z = r; cur.mover.position.set(Math.sin(r) * cy, cy - Math.cos(r) * cy, .085 * bBack); }
      if (c.cyl) { const tgt = shots * PI / 3, k = ss(0, .09, shotT); cur.drum.rotation.z = shots ? tgt - (1 - k) * PI / 3 : 0; mag.position.set(-.052 * out01, c.drumY - .016 * out01, 0); mag.rotation.z = .5 * out01; }
      else if (c.pump) mag.position.z = mag.userData.home.z + .075 * pump; else if (mag) { mag.visible = magOn; mag.position.copy(mag.userData.home); mag.position.x += mx; mag.position.y += my; mag.position.z += mz; mag.rotation.x = mrx; }

      /* support hand: follows the pump, or fetches the magazine */
      if (cur.left) {
        const L = cur.left, away = rel ? ss(.04, .16, t) * (1 - ss(.66, .82, t)) : 0; let x = 0, y = 0, z = c.pump ? .075 * pump : 0;
        if (rel === 'mag') { const go = ss(.05, .17, t) * (1 - ss(.62, .78, t)), b = cur.box; x = 0; y = (c.pistol ? -.075 : cur.magLow - (c.fore[1] - c.fore[3]) - .004) * go; z = (c.pistol ? .0 : c.fore[0] + mag.userData.home.z) * go; if (go > .6) { y += Math.max(my, -.4); z += mz; } }
        else if (rel === 'shells') { const r = cur.round, go = away; x = lerp(0, r.position.x - .01, go); y = lerp(0, r.position.y - .03, go); z = lerp(z, c.fore[0] + r.position.z, go); }
        else if (rel === 'bolt') { const r = cur.round, go = away; const dip = Math.sin(clamp((t - .28) / .46, 0, 1) * 6 * PI) * .008; x = -.05 * go; y = (.052 + dip) * go; z = (c.fore[0] - .115) * go; }
        else if (rel === 'rockets') { y = -.35 * away; }
        else if (rel === 'cyl') { x = lhx * away; y = lhy * away - .12 * away * (t < .44 ? 1 : 1 - ss(.44, .6, t)); z = (.05 + lhz) * away; }
        L.position.set(x, y, z);
      }
      /* pose */
      pos.lerpVectors(hipP, adsP, a); quat.copy(hipQ).slerp(q2.identity(), a); pos.y -= Math.sin(a * PI) * .012;
      const breathe = Math.sin(time * 1.7), b2 = Math.cos(time * .85); pos.y += breathe * .0016 * sw; pos.x += b2 * .0014 * sw;
      const eq = 1 - clamp(equipT / equipDur, 0, 1), e3 = eq * eq * eq; py -= .26 * e3; rx -= .95 * e3; rz += .5 * e3; ry += .3 * e3; if (equipT - dt < equipDur * .55 && equipT >= equipDur * .55) { S.p.kick(.03); S.z.kick(-.008); }
      if (step.n > .002 || step.want) {                          // carried along while walking, lowered while sprinting (story)
        step.n += (step.want - step.n) * (1 - Math.exp(-dt * 9)); step.r += ((rel || shotT < .5 || a > .1 ? 0 : step.run) - step.r) * (1 - Math.exp(-dt * 8));
        const u = step.phase * PI * 2, k = step.n * lerp(1, .13, a), s2 = Math.sin(u), c2 = Math.cos(u * 2); pos.x += s2 * .009 * k * (1 + step.r); pos.y += c2 * .006 * k * (1 + step.r) - .035 * step.r; pos.z += .03 * step.r; rz += s2 * .016 * k - .1 * step.r; ry += s2 * .012 * k + .5 * step.r; rx += c2 * .01 * k - .22 * step.r;
      }
      pos.x += px + S.lx.x + S.x.x; pos.y += py + S.ly.x + S.y.x; pos.z += pz + S.z.x;
      const pk = pump * .05 + bBack * .05;
      // Turn round the trigger hand; when aiming, round the rear sight so recoil keeps the sight picture honest.
      e1.set(rx + S.p.x + pk - S.ly.x * 1.4 + breathe * .003 * sw, ry + S.w.x + S.lx.x * 1.6, rz + S.r.x + S.lr.x + bUp * .06 + pk * .8, 'YXZ'); q1.setFromEuler(e1);
      v1.set(0, cur.sight * a, -cur.sightF * a); v2.copy(v1).applyQuaternion(quat); quat.multiply(q1); v3.copy(v1).applyQuaternion(quat); pos.add(v2).sub(v3);

      /* armory turntable */
      inspK += ((insp ? 1 : 0) - inspK) * (1 - Math.exp(-dt * 9)); if (!insp && inspK < .002) inspK = 0;
      if (inspK) {
        inspTouch -= dt; if (inspTouch < 0) inspYaw += dt * .45; else { inspYaw += inspV * dt; inspV *= Math.exp(-dt * 5); }
        const b = cur.box, L = b.max.z - b.min.z, th = Math.tan(camera.fov * PI / 360), tall = camera.aspect < 1, d = Math.max(L * .5 / (th * camera.aspect * (tall ? .92 : .62)) + L * .22 * (tall ? 1 : .4), (b.max.y - b.min.y) * (tall ? 1.5 : 1.25) / th);
        q2.setFromEuler(e1.set(.16, inspYaw + PI / 2, 0, 'XYZ')); v1.set(0, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2).applyQuaternion(q2); v2.set(tall ? 0 : -d * th * camera.aspect * .14, d * th * (tall ? .4 : .22), -d).sub(v1); pos.lerp(v2, inspK); quat.slerp(q2, inspK);
      }
      rig.position.copy(pos); rig.quaternion.copy(quat);
      if (cur.charm) {                                           // a pendulum: it hangs down, and every kick and turn swings it
        const h = Math.min(dt, .033); swing.vx += (-90 * swing.x - 3.2 * swing.vx) * h + (S.z.x - swing.z) * 130; swing.vz += (-90 * swing.r - 3.2 * swing.vz) * h - (pos.x - swing.px) * 60; swing.z = S.z.x; swing.px = pos.x;
        swing.x = clamp(swing.x + swing.vx * h, -1.1, 1.1); swing.r = clamp(swing.r + swing.vz * h, -1.2, 1.2); cur.charm.quaternion.copy(quat).invert().multiply(q2.setFromEuler(e1.set(swing.x, 0, swing.r, 'XYZ')));
      }

      /* barrel smoke after a long burst */
      if (heat > .45 && shotT > .12 && shotT < 1.6 && !cur.scoped) { wisp -= dt; if (wisp < 0) { wisp = .05; muzzleCam(v2); puff.add(F.puff, SMOKE, v2.x, v2.y, v2.z, rs(.02), .1, 0, .9, .012, .07, 0xc8c4bd, .13 * heat, .5, -.05, 0, rs(1.5)); } }
      /* laser */
      const las = !!cur.laser && !insp && shown; beam.visible = las; dot.visible = las && !rel;
      if (las) { beam.position.copy(cur.laser).applyQuaternion(quat).add(pos); if (rel || equipT < equipDur) { beam.quaternion.copy(quat); beam.scale.set(1, 1, 3); } else { v1.copy(dot.position); m1.lookAt(beam.position, v1, UP); beam.quaternion.setFromRotationMatrix(m1); beam.scale.set(1, 1, beam.position.distanceTo(v1)); } dot.scale.setScalar(.16 + .02 * Math.sin(time * 31)); }
      gun.pose?.(cur, t, dt);
    },
  };
  layout(); return gun;
}

/** One accessory (or a whole gun without hands) alone, for the armory pictures. Used by scripts/parts.html only. */
export async function partModel(tab, id, { load, env }) {
  const mats = { env, kit:kitMaterial(env), lens:[lensMaterial(0), lensMaterial(1)], rocket:rocketKit().geometry(), shot:shotKit().geometry() }, g = new THREE.Group();
  if (tab === 'gun') { const o = assemble(id, id === 'peek' ? { optic:'x4' } : {}, await prepare(id, load), mats); o.left.removeFromParent(); o.right.removeFromParent(); g.add(o.group); return g; }
  if (tab === 'mag') { const o = assemble('klb56', { mag:id }, await prepare('klb56', load), mats); g.add(o.mag); return g; }
  const K = new Kit(), lens = [], add = () => { g.add(new THREE.Mesh(K.geometry(), mats.kit)); for (const [w, h, y, f, kind] of lens) { const o = new THREE.Mesh(kind ? new THREE.PlaneGeometry(w * 2, h * 2) : new THREE.CircleGeometry(w, 40), mats.lens[kind]); o.position.set(0, y, -f); g.add(o); } return g; };
  if (tab === 'optic') { const n = id === 'iron' ? .07 : id === 'x8' ? .085 : id === 'x4' ? .055 : .045; rail(K, 0, -n, n); if (id === 'iron') irons(K, .009, SIGHT_H.iron, -.045, .045, .006); else optic(K, lens, id, .009, 0); add();
    const red = new THREE.MeshBasicMaterial({ color:0xff1a1a, depthTest:false, side:THREE.DoubleSide, toneMapped:false }), dot = (geo, y, f) => { const o = new THREE.Mesh(geo, red); o.position.set(0, y, -f); o.renderOrder = 9; g.add(o); };
    if (id === 'reddot') dot(new THREE.CircleGeometry(.0018, 20), .039, 0); if (id === 'holo') { dot(new THREE.CircleGeometry(.0013, 20), .043, .012); dot(new THREE.RingGeometry(.0066, .0078, 40), .043, .012); } return g; }
  if (tab === 'muzzle') { K.steel(); if (id === 'none') K.lathe([[.0092,-.08],[.0092,.0],[.0145,.004],[.0145,.02],[.011,.021]], 0, 0, 30).style(0x060606, .3, .8).lathe([[.011,.021],[.011,.03]], 0, 0, 30).steel().lathe([[.011,.03],[.0145,.03],[.0145,.036],[.011,.036]], 0, 0, 30).pipe(.0145, .008, .036, .05, 0, 0, 30); else { K.lathe([[.0092,-.055],[.0092,.0]], 0, 0, 30); muzzlePart(K, id, 0, 0, .0092, 0); } return add(); }
  K.poly().box(.036, .03, -.075, .075, 0, .017, .006); rail(K.at(M(0, 0, 0, 0, 0, PI)), -.004, -.07, .07); K.at(); if (id !== 'none') underPart(K, id, 0, -.004, id === 'laser', 0, 0); return add();
}
