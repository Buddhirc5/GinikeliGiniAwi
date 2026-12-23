// The two solo places, plus the shared drawing helpers (instanced actors, model slimming).
import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { rayAABB } from './physics.js';

export const FLOOR = -1.45;
const rand = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- instanced actors ---------- */

/** One mesh of a loaded model as plain float geometry in metres, with fewer triangles. */
export async function slim(mesh, { keep = 1, scale = 1, offset = [0, 0, 0], error = .02 } = {}) {
  const src = mesh.geometry, m = new THREE.Matrix4().makeScale(scale, scale, scale).multiply(mesh.matrixWorld), n = src.attributes.position.count;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(m); pos[i * 3] = v.x + offset[0]; pos[i * 3 + 1] = v.y + offset[1]; pos[i * 3 + 2] = v.z + offset[2];
    if (src.attributes.uv) { uv[i * 2] = src.attributes.uv.getX(i); uv[i * 2 + 1] = src.attributes.uv.getY(i); }
  }
  let index = src.index ? Uint32Array.from(src.index.array) : Uint32Array.from({ length:n }, (_, i) => i);
  if (keep < 1 && MeshoptSimplifier.supported) { await MeshoptSimplifier.ready; index = MeshoptSimplifier.simplify(index, pos, 3, Math.floor(index.length * keep / 3) * 3, error)[0]; }
  // Drop the vertices nobody uses any more.
  const map = new Int32Array(n).fill(-1), P = [], U = [], I = new Uint16Array(index.length); let c = 0;
  for (let i = 0; i < index.length; i++) { const k = index[i]; if (map[k] < 0) { map[k] = c++; P.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); U.push(uv[k * 2], uv[k * 2 + 1]); } I[i] = map[k]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals();
  return g;
}
export function mergeGeo(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const out = new THREE.BufferGeometry(), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let vo = 0, io = 0;
  for (const g of list) { const s = g.index.array; for (let i = 0; i < s.length; i++) I[io + i] = s[i] + vo; io += s.length; vo += g.attributes.position.count; }
  for (const k of Object.keys(list[0].attributes)) {
    const size = list[0].attributes[k].itemSize, a = new Float32Array(nv * size); let o = 0;
    for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(a, size));
  }
  out.setIndex(new THREE.BufferAttribute(I, 1)); for (const g of list) g.dispose(); return out;
}

/** Many copies in one draw call. Each copy has a tint and a white flash (0..1), or with fade: how transparent it is. */
export class Crowd {
  constructor(geometry, material, max, { lit = true, order = 0, boost = .2, fade = false } = {}) {
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.fx.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aFx', this.fx);
    material.onBeforeCompile = s => {
      s.vertexShader = 'attribute vec4 aFx; varying vec4 vFx;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx = aFx;');
      s.fragmentShader = 'varying vec4 vFx;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vFx.rgb;')
        .replace('#include <opaque_fragment>', `${lit ? 'outgoingLight += diffuseColor.rgb * ' + boost.toFixed(2) + ';' : ''}\n${fade ? 'diffuseColor.a *= 1. - vFx.w;' : 'outgoingLight = mix(outgoingLight, vec3(1., .97, .9), clamp(vFx.w, 0., 1.));'}\n#include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => 'crowd' + lit + boost + fade;
    this.mesh = new THREE.InstancedMesh(geometry, material, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.matrixAutoUpdate = false; this.max = max; this.n = 0; this.mesh.count = 0; this.mesh.visible = false;
  }
  push(matrix, flash = 0, r = 1, g = 1, b = 1) {
    if (this.n >= this.max) return; const i = this.n++, a = this.fx.array; matrix.toArray(this.mesh.instanceMatrix.array, i * 16);
    a[i * 4] = r; a[i * 4 + 1] = g; a[i * 4 + 2] = b; a[i * 4 + 3] = flash;
  }
  flush() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.fx.needsUpdate = true; } this.n = 0; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

/* ---------- static geometry with the light painted in ---------- */
const V = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Color(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), E = new THREE.Euler(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();
class Build {
  constructor(light) { this.light = light; this.p = []; this.c = []; this.u = []; this.i = []; }
  vert(x, y, z, nx, ny, nz, r, g, b, u = 0, v = 0) { const o = this.light(x, y, z, nx, ny, nz); this.p.push(x, y, z); this.c.push(r * o[0], g * o[1], b * o[2]); this.u.push(u, v); return this.p.length / 3 - 1; }
  add(geo, color, x = 0, y = 0, z = 0, { ry = 0, rx = 0, rz = 0, s = 1, sx = s, sy = s, sz = s } = {}) {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)); NM.getNormalMatrix(M); C.set(color);
    const a = geo.attributes.position, n = geo.attributes.normal, base = this.p.length / 3;
    for (let k = 0; k < a.count; k++) { V.fromBufferAttribute(a, k).applyMatrix4(M); N.fromBufferAttribute(n, k).applyMatrix3(NM).normalize(); this.vert(V.x, V.y, V.z, N.x, N.y, N.z, C.r, C.g, C.b); }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(base + geo.index.getX(k)); else for (let k = 0; k < a.count; k++) this.i.push(base + k);
    return this;
  }
  box(w, h, d, color, x, y, z, o) { return this.add(BOX, color, x, y, z, { ...o, sx:w, sy:h, sz:d }); }
  can(r, h, color, x, y, z, o = {}) { return this.add(o.top ? CONE : CAN, color, x, y, z, { ...o, sx:r, sy:h, sz:r }); }
  /** Four corners anti-clockwise seen from the front, uv rectangle [u0,v0,u1,v1]. */
  quad(a, b, c, d, color, uv = [0, 0, 1, 1], normal) {
    C.set(color); if (normal) N.fromArray(normal); else { V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); N.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); N.crossVectors(V, N).normalize(); }
    const { x, y, z } = N, i = this.vert(...a, x, y, z, C.r, C.g, C.b, uv[0], uv[1]); this.vert(...b, x, y, z, C.r, C.g, C.b, uv[2], uv[1]); this.vert(...c, x, y, z, C.r, C.g, C.b, uv[2], uv[3]); this.vert(...d, x, y, z, C.r, C.g, C.b, uv[0], uv[3]);
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  mesh(material, uv = false) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i); const m = new THREE.Mesh(g, material); m.matrixAutoUpdate = false; m.frustumCulled = false; return m;
  }
}
const BOX = new THREE.BoxGeometry(1, 1, 1), CAN = new THREE.CylinderGeometry(1, 1, 1, 8), CONE = new THREE.CylinderGeometry(.04, 1, 1, 8), BALL = new THREE.SphereGeometry(1, 8, 6);
const basic = o => new THREE.MeshBasicMaterial({ vertexColors:true, toneMapped:false, ...o });

function palm(b, x, z, h, r, tone = '#5d8a3a') {
  let px = x, pz = z, lean = (r() - .5) * .9, turn = r() * 6.28; const seg = 7, top = [];
  for (let i = 0; i < seg; i++) {
    const k = i / seg, w = .17 - k * .07, nx = x + Math.cos(turn) * lean * (k + 1 / seg) ** 2 * h * .35, nz = z + Math.sin(turn) * lean * (k + 1 / seg) ** 2 * h * .35;
    b.can(w, h / seg * 1.04, i % 2 ? '#8b7a63' : '#7a6a55', (px + nx) / 2, FLOOR + (k + .5 / seg) * h, (pz + nz) / 2, { rz:-(nx - px) / (h / seg), rx:(nz - pz) / (h / seg) }); px = nx; pz = nz;
  }
  top.push(px, FLOOR + h, pz); const fronds = 11;
  for (let f = 0; f < fronds; f++) {
    const a = f / fronds * 6.283 + r() * .4, L = 2.3 + r() * .7, up = .35 + r() * .75, ca = Math.cos(a), sa = Math.sin(a), at = t => [top[0] + ca * L * t, top[1] + up * t * 1.5 - 2.2 * t * t, top[2] + sa * L * t];
    for (let s = 0; s < 5; s++) {
      const t0 = s / 5, t1 = (s + 1) / 5, w0 = .42 * Math.sin(Math.PI * (.12 + t0 * .86)), w1 = .42 * Math.sin(Math.PI * Math.min(1, .12 + t1 * .86)), p0 = at(t0), p1 = at(t1), dy = .22;
      for (const q of [-1, 1]) b.quad(p0, p1, [p1[0] - sa * w1 * q, p1[1] - w1 * dy * 3, p1[2] + ca * w1 * q], [p0[0] - sa * w0 * q, p0[1] - w0 * dy * 3, p0[2] + ca * w0 * q], s % 2 ? tone : '#6d9a45', undefined, [0, .75, .4 * q]);
    }
  }
  for (let i = 0; i < 4; i++) b.add(BALL, i % 2 ? '#d98a2b' : '#7a9a3a', top[0] + Math.cos(i * 1.7) * .22, top[1] - .22, top[2] + Math.sin(i * 1.7) * .22, { s:.14 });
}
/** A sleeping street dog. Every junction has one. */
function dog(b, x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (a, d) => [x + a * c + d * s, z - a * s + d * c];
  const put = (a, y, d, sx, sy, sz, col) => { const [X, Z] = at(a, d); b.add(BALL, col, X, FLOOR + y, Z, { ry, sx, sy, sz }); };
  put(0, .13, 0, .36, .14, .19, '#b98a55'); put(.38, .1, .1, .13, .1, .1, '#c2945f'); put(.5, .08, .13, .08, .05, .06, '#8d6438'); put(.36, .2, .04, .04, .06, .03, '#7a5530'); put(-.38, .06, .12, .2, .03, .04, '#a87b49'); put(.12, .05, .24, .16, .04, .05, '#c2945f'); put(-.15, .05, .25, .16, .04, .05, '#c2945f');
}
/** Food or fruit cart. Returns the box that blocks bullets and bodies. */
function cart(b, x, z, ry, colors, r, bulbs, goods) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (a, d) => [x + a * c + d * s, z - a * s + d * c], put = (w, h, d, col, a, y, e, o) => { const [X, Z] = at(a, e); b.box(w, h, d, col, X, FLOOR + y, Z, { ry, ...o }); };
  put(1.9, .5, .85, colors[0], 0, .62, 0); put(1.92, .08, .88, colors[1], 0, .9, 0); put(1.92, .07, .88, colors[1], 0, .4, 0);
  for (const a of [-.62, 0, .62]) put(.36, .3, .02, colors[2], a, .64, .435);
  for (const a of [-.88, .88]) for (const e of [-.36, .36]) put(.05, 1.35, .05, '#e8e2d0', a, 1.6, e);
  for (let i = 0; i < 8; i++) { const w = 2.3 / 8, a = -1.15 + w * (i + .5), col = i % 2 ? colors[0] : '#fff3dc'; put(w, .04, .78, col, a, 2.38, .3, { rx:.24 }); put(w, .04, .78, col, a, 2.38, -.42, { rx:-.24 }); put(w, .16, .03, col, a, 2.22, .7); }
  for (const a of [-.6, .6]) { const [X, Z] = at(a, .47); b.add(CAN, '#33302c', X, FLOOR + .3, Z, { ry, rx:Math.PI / 2, sx:.3, sy:.05, sz:.3 }); b.add(CAN, '#d8cfb8', X, FLOOR + .3, Z, { ry, rx:Math.PI / 2, sx:.08, sy:.07, sz:.08 }); }
  if (goods === 'vade') { put(1.1, .42, .5, '#ffdf8a', -.3, 1.16, .08); put(1.14, .04, .54, '#c9c9c4', -.3, 1.39, .08); for (let i = 0; i < 12; i++) { const [X, Z] = at(-.75 + (i % 6) * .18, .3); b.add(BALL, i % 3 ? '#b3651f' : '#d9822b', X, FLOOR + 1.02 + (i > 5 ? .17 : 0), Z + .04, { sx:.075, sy:.05, sz:.075 }); } b.add(CAN, '#8f9499', ...(([X, Z]) => [X, FLOOR + 1.12, Z])(at(.62, 0)), { sx:.2, sy:.36, sz:.2 }); }
  else for (let i = 0; i < 26; i++) { const [X, Z] = at(-.8 + (i % 9) * .2 + r() * .03, .28 - Math.floor(i / 9) * .24), col = goods === 'coconut' ? ['#f08c1e', '#e77a14', '#ff9f33'][i % 3] : ['#d8b13a', '#6f9e3a', '#c4452c', '#e5c04a'][Math.floor(i % 9 / 2.3)]; b.add(BALL, col, X, FLOOR + 1.03 + Math.floor(i / 9) * .06, Z, { sx:.1, sy:.12, sz:.1 }); }
  if (bulbs) for (let i = 0; i < 7; i++) { const [X, Z] = at(-1.05 + i * .35, .74); bulbs(X, FLOOR + 2.1, Z, i % 2 ? '#ffd27a' : '#ff9a4a', .26); }
  const hx = Math.abs(c) * 1 + Math.abs(s) * .46, hz = Math.abs(s) * 1 + Math.abs(c) * .46; return { min:[x - hx, FLOOR, z - hz], max:[x + hx, FLOOR + 1, z + hz] };
}

const load = url => new Promise((ok, no) => new THREE.TextureLoader().load(url, ok, undefined, no));
async function texture(url, { repeat = false, aniso = 4 } = {}) {
  let t; try { t = await load(url); } catch { t = new THREE.DataTexture(new Uint8Array([150, 145, 135, 255]), 1, 1); t.needsUpdate = true; }
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const NAMES = ['KADE OF NO CHANGE', 'AUNTY\'S PHARMACY', 'BRIGHT IDEA LIGHTS', 'OLD MONEY LODGE', 'HOTEL DE KOTTU', 'UNCLE HARDWARE', 'TOMORROW TAILORS', 'WIRE & MORE WIRE', 'HANDSOME SALOON', 'NO SIGNAL MOBILES', 'FRESH-ISH FISH', 'ISSO VADE (ALMOST)', 'THAMBILI LOVE', 'KOTTU UNIVERSITY', 'SPICY? NO, SPICY.', 'PINEAPPLE + CHILLI'];
const signs = () => canvas(1024, 1024, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
  NAMES.forEach((n, i) => { const x = i % 2 * 512 + 256, y = Math.floor(i / 2) * 128 + 64; let s = 92; do { g.font = `700 ${s}px "Stick No Bills","Barlow Condensed","Arial Narrow",sans-serif`; s -= 3; } while (g.measureText(n).width > 480 && s > 20); g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineJoin = 'round'; g.strokeText(n, x, y + 4); g.fillStyle = '#fff3dc'; g.fillText(n, x, y); });
});
const signUV = i => { const x = i % 2 / 2, y = 1 - Math.floor(i / 2) / 8; return [x + .004, y - .123, x + .496, y - .002]; };
/** The four people from the loading screen now have jobs. One texture. */
async function crew() {
  const im = await Promise.all(['uncle', 'aunty', 'driver', 'chicken'].map(n => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = `/art/load_${n}.webp`; })));
  return canvas(1024, 512, g => im.forEach((i, k) => { if (i) { const s = Math.min(250 / i.width, 506 / i.height); g.drawImage(i, k * 256 + 128 - i.width * s / 2, 512 - i.height * s, i.width * s, i.height * s); } }));
}

/** A shopkeeper standing behind a counter: the pictures stop at the knees, so they start at knee height. */
function person(b, x, z, k, tone) {
  const top = [.772, .699, .886, .77][k], h = 1.38, y = FLOOR + .42, l = Math.hypot(x, z), w = h / top / 4, rx = -z / l * w, rz = x / l * w;
  b.quad([x - rx, y, z - rz], [x + rx, y, z + rz], [x + rx, y + h, z + rz], [x - rx, y + h, z - rz], tone, [k / 4 + .004, .004, k / 4 + .246, top]);
}
/** Soft glowing dots in one draw call: bulbs, lamps, stars. */
function glowPoints(list) {
  const g = new THREE.BufferGeometry(), p = [], c = [], s = []; for (const [x, y, z, col, size] of list) { p.push(x, y, z); C.set(col); c.push(C.r, C.g, C.b); s.push(size); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, uniforms:{ uH:{ value:800 }, uT:{ value:0 } },
    vertexShader:`attribute vec3 color; attribute float size; uniform float uH, uT; varying vec3 vC; void main(){ vec4 q = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * q;
      float px = size * uH * projectionMatrix[1][1] * .5 / -q.z; float tw = size < 0. ? .6 + .4 * sin(uT * 2. + position.x * 9.) : 1.; vC = color * tw; gl_PointSize = size < 0. ? -size * uH / 800. : clamp(px, 1.5, 200.); }`,
    fragmentShader:`varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = max(0., 1. - d); gl_FragColor = vec4(vC * (a * a * .75 + smoothstep(.3, .1, d)), 1.); #include <colorspace_fragment>\n }`.replace('; #include', ';\n#include') });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}

/* ---------- where things stand ---------- */
const PROPS = {
  street:[
    ['tuk', 4.7, -7.4, 2.75], ['tuk', -5.2, -4.6, 1.1], ['tuk', 6.4, 4.2, -.5],
    ['crate', -2.2, -6.9, .3], ['crate', -1.45, -7.2, -.2], ['crate', -1.85, -7, .1, .36], ['crate', 6.0, -2.6, 1.3], ['crate', 6.1, -1.8, 1.7],
    ['gas', 1.5, -7.6, 0], ['gas', 2.0, -7.9, 1], ['gas', -5.9, -1.9, 2], ['gas', 4.6, -4.7, 1],
    ['barrel', -3.2, -8.2, 0], ['barrel', 3.4, -8.9, 1], ['barrel', 6.3, -.6, 2], ['barrel', -6.1, 1.6, 2],
  ],
  promenade:[
    ['tuk', 4.9, -8.6, 2.2], ['tuk', 6.6, 6.2, .4],
    ['crate', -3.1, -6.2, .3], ['crate', -2.5, -6.7, -.2], ['crate', -2.8, -6.45, .1, .36], ['crate', 4.8, -2.4, 1.3], ['crate', 4.6, 3.4, 1.7],
    ['gas', 1.9, -6.6, 0], ['gas', 2.4, -7, 1], ['gas', 4.9, -4.6, 2], ['gas', 4.9, 1, 1],
    ['barrel', -1.4, -9, 0], ['barrel', 3.2, -9.4, 1], ['barrel', 5, -.8, 2], ['barrel', -3.4, 4, 2],
  ],
  // One tidy group. Metres from its middle: right, towards the player. The player puts it on the floor.
  ar:[['crate', -.42, 0, .12], ['crate', .5, -.08, -.1], ['crate', .02, -.03, .06, .36], ['gas', 1.2, .1, 0], ['barrel', -1.25, -.12, 0], ['barrel', 1.75, -.2, 1]],
};

export async function createWorld({ stage, map, world }) {
  const place = !world ? arPlace() : map.id === 'promenade' ? await promenade() : await street();
  const { boxes, group } = place, O = { x:0, y:0, z:0 }, D = { x:0, y:0, z:0 }, scene = stage.scene, cam = stage.camera;
  const before = { fog:scene.fog, far:cam.far };
  if (group) { scene.add(group); scene.fog = place.fog; if (cam.far < 200) { cam.far = 200; cam.updateProjectionMatrix(); } }
  place.props = PROPS[world ? (map.id === 'promenade' ? 'promenade' : 'street') : 'ar'];
  /** Free distance along a direction (yaw 0 = -Z, positive = right). */
  place.free = yaw => { D.x = Math.sin(yaw); D.z = -Math.cos(yaw); let best = 40; for (const b of boxes) { if (b.max[1] < -.6) continue; const t = rayAABB(O, D, b.min, b.max); if (t >= 0 && t < best) best = t; } return best; };
  /** First wall, cart or floor a bullet meets. */
  place.ray = (o, d) => { let best = d.y < -1e-4 ? (FLOOR - o.y) / d.y : 1e9; for (const b of boxes) { const t = rayAABB(o, d, b.min, b.max); if (t > .1 && t < best) best = t; } return best; };
  /** Where a rooster may start running from. */
  place.ground = (yaw, dist, out) => {
    for (let i = 0; i < 12; i++) {
      const y = yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .22, x = Math.sin(y) * dist, z = -Math.cos(y) * dist, f = place.free(y);
      if (x < place.minX) continue; if (f > dist + .4) return out.set(x, FLOOR, z); if (f > 6.2) return out.set(Math.sin(y) * (f - .6), FLOOR, -Math.cos(y) * (f - .6));
    }
    return out.set(0, FLOOR, -dist);
  };
  place.dispose = () => {
    if (group) { group.removeFromParent(); group.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } }); scene.fog = before.fog; cam.far = before.far; cam.updateProjectionMatrix(); }
    place.update = () => {};
  };
  return place;
}
function arPlace() { return { group:null, boxes:[], minX:-1e9, update() {}, flash() {} }; }

/* ---------- Pettah Junction ---------- */
async function street() {
  const r = rand(77), group = new THREE.Group(), boxes = [], L = 7.4, W = 6.6, sun = [.45, .76, .47];
  const day = (x, y, z, nx, ny, nz) => { const s = Math.max(0, nx * sun[0] + ny * sun[1] + nz * sun[2]), k = .6 + ny * .06 + s * .5; return [k * 1.03, k, k * .95]; };
  const front = (x, y) => { const k = .74 + Math.min(1, (y - FLOOR) / 5) * .3; return [k * 1.02, k, k * .97]; };
  const [atlas, asphalt, sky, people] = await Promise.all([texture('/tex/facades.webp'), texture('/tex/g_asphalt.webp', { repeat:true, aniso:8 }), texture('/tex/sky.webp'), crew()]);
  const F = new Build(front), B = new Build(day), T = new Build(front), G = new Build(() => [1, 1, 1]), wires = [];
  // Where the blank boards are in the picture: [cell, x0, y0, x1, y1] in atlas pixels.
  const BOARD = { 0:[47, 242, 462, 316], 2:[1062, 250, 1502, 327], 3:[1645, 300, 1957, 350], 4:[40, 708, 478, 785], 5:[557, 697, 973, 763], 6:[1063, 703, 1502, 780] };
  const AWNING = { 0:[4, 318, 508, 350], 1:[536, 288, 1010, 358], 5:[516, 766, 1022, 828] };
  let sign = 0, cell = 0;
  /** ox,oz: middle of the shop front on the ground. (dx,dz): direction to the right seen from the street. (nx,nz): facing the street. */
  function shop(ox, oz, dx, dz, nx, nz, { w = W, h = 6.6 + r() * .9, floors = 0, c = cell++ % 7, deep = 7 } = {}) {
    const col = c % 4, row = Math.floor(c / 4), px = 512, at = (x, y, out = 0) => [ox + dx * (x - .5) * w + nx * out, FLOOR + (1 - y) * h, oz + dz * (x - .5) * w + nz * out];
    const face = (x0, y0, x1, y1, o0, o1, tone, up = 0, k = c) => {               // picture rectangle (0..1 in the cell) hung on the wall
      const cx = k % 4, cy = Math.floor(k / 4), e = .006, U = x => (cx + Math.min(1 - e, Math.max(e, x))) / 4, Y = y => 1 - (cy + Math.min(1 - e, Math.max(e, y))) / 2;
      const a = at(x0, y1, o1), b = at(x1, y1, o1), d = at(x1, y0, o0), f = at(x0, y0, o0); for (const q of [a, b, d, f]) q[1] += up;
      F.quad(a, b, d, f, tone, [U(x0), Y(y1), U(x1), Y(y0)], [nx, 0, nz]);
    };
    const tone = ['#ffffff', '#fff4e6', '#f1f4f8', '#ffeede'][Math.floor(r() * 4)];
    face(0, 0, 1, 1, 0, 0, tone); const fh = h * .85, H = h + floors * fh; for (let f = 0; f < floors; f++) face(0, 0, 1, .85, 0, 0, tone, fh + f * fh, 7);
    if (AWNING[c]) { const [a, b, d, e] = AWNING[c], X = v => (v - col * px) / px, Y = v => (v - row * px) / px; face(X(a), Y(b), X(d), Y(e), .03, .95, '#ffffff'); B.quad(at(X(d), Y(e), .94), at(X(a), Y(e), .94), at(X(a), Y(b), .02), at(X(d), Y(b), .02), '#4c4038', undefined, [0, -1, 0]); }
    if (BOARD[c]) {
      const [a, b, d, e] = BOARD[c], X = v => (v - col * px) / px, Y = v => (v - row * px) / px, o = c === 0 || c === 5 ? .16 : .12; face(X(a), Y(b), X(d), Y(e), o, o, '#ffffff');
      const p = at((X(a) + X(d)) / 2, (Y(b) + Y(e)) / 2, o / 2 - .01), bw = (X(d) - X(a)) * w, bh = (Y(e) - Y(b)) * h; B.box(Math.abs(dx) * bw + Math.abs(nx) * o, bh, Math.abs(dz) * bw + Math.abs(nz) * o, '#6b6258', ...p);
      const m = .03, uv = signUV(sign++ % 16); T.quad(at(X(a) + m, Y(e), o + .02), at(X(d) - m, Y(e), o + .02), at(X(d) - m, Y(b), o + .02), at(X(a) + m, Y(b), o + .02), '#ffffff', uv, [nx, 0, nz]);
    }
    const mx = ox - nx * deep / 2, mz = oz - nz * deep / 2; B.box(Math.abs(dx) * w * .995 + Math.abs(nx) * (deep - .06), H - .05, Math.abs(dz) * w * .995 + Math.abs(nz) * (deep - .06), ['#a89f8c', '#9aa39b', '#b7a48d', '#8f8d88'][Math.floor(r() * 4)], mx - nx * .02, FLOOR + H / 2 - .03, mz - nz * .02);
    B.box(Math.abs(dx) * w + Math.abs(nx) * .5, .32, Math.abs(dz) * w + Math.abs(nz) * .5, '#8d8579', ox + nx * .05, FLOOR + H + .1, oz + nz * .05);
    if (r() < .5) { const X = ox - nx * 2, Z = oz - nz * 2; B.can(.6, 1.1, r() < .5 ? '#2c2f33' : '#3f6f9c', X, FLOOR + H + .8, Z); }          // water tank on the roof
  }
  const Q4 = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [sx, sz] of Q4) {
    boxes.push({ min:[sx > 0 ? L : -L - 46, FLOOR, sz > 0 ? L : -L - 46], max:[sx > 0 ? L + 46 : -L, FLOOR + 9, sz > 0 ? L + 46 : -L] });
    for (let i = 0; i < 6; i++) {
      const p = L + W * (i + .5), tall = i > 0 && r() < .42 ? 1 + Math.floor(r() * 2) : 0;
      shop(sx * p, sz * L, -sz, 0, 0, -sz, { floors:tall }); cell++;                         // along the X road, facing z=0
      shop(sx * L, sz * p, 0, sx, -sx, 0, { floors:i > 0 && r() < .42 ? 1 : 0 });             // along the Z road, facing x=0
    }
    const pave = '#a59c8d'; B.box(42, .1, 1.7, pave, sx * (L + 19.3), FLOOR + .05, sz * (L - .85)); B.box(1.7, .1, 42, pave, sx * (L - .85), FLOOR + .05, sz * (L + 19.3));
    for (let i = 0; i < 26; i++) { const p = L - 1.2 + i * 1.6; B.box(.8, .12, .16, i % 2 ? '#e9e4d8' : '#2d2b28', sx * p, FLOOR + .06, sz * (L - 1.72)); B.box(.16, .12, .8, i % 2 ? '#e9e4d8' : '#2d2b28', sx * (L - 1.72), FLOOR + .06, sz * p); }
  }
  for (const k of [-1, 0, 1]) for (const s of [-1, 1]) { shop(k * W, s * 50, -s, 0, 0, -s, { floors:1 + (k + 1) % 2 }); shop(s * 50, k * W, 0, s, -s, 0, { floors:1 + (k + 2) % 2 }); }
  // Ground, crossings and lines.
  const road = new Build((x, y, z) => { const e = Math.min(Math.abs(Math.abs(x) - L), Math.abs(Math.abs(z) - L)), k = 1.15 - .25 * Math.max(0, 1 - e / 1.5); return [k * 1.04, k, k * .95]; });
  for (let i = -10; i < 10; i++) for (let j = -10; j < 10; j++) { const x = i * 6 + .7, z = j * 6 + .7; if (Math.abs(x + 3) > 12 && Math.abs(z + 3) > 12) continue; road.quad([x, FLOOR, z + 6], [x + 6, FLOOR, z + 6], [x + 6, FLOOR, z], [x, FLOOR, z], '#ffffff', [x / 3.4, z / 3.4 + 6 / 3.4, x / 3.4 + 6 / 3.4, z / 3.4], [0, 1, 0]); }
  const mark = (x, z, w, d, col) => G.quad([x - w / 2, FLOOR + .012, z + d / 2], [x + w / 2, FLOOR + .012, z + d / 2], [x + w / 2, FLOOR + .012, z - d / 2], [x - w / 2, FLOOR + .012, z - d / 2], col, undefined, [0, 1, 0]);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const p = -4.8 + i * 1.2, c = i % 2 ? '#cfcabd' : '#d9d4c6'; mark(p, s * 7.9, .6, 2.6, c); mark(s * 7.9, p, 2.6, .6, c); }
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { mark(0, s * (11.5 + i * 3.2), .13, 1.7, '#e2b23a'); mark(s * (11.5 + i * 3.2), 0, 1.7, .13, '#e2b23a'); }
  // Poles, tangled wires, flags across the road.
  const poles = [], pole = (x, z) => { B.can(.11, 7.4, '#8f8a80', x, FLOOR + 3.7, z); B.box(1.5, .1, .1, '#6d675e', x, FLOOR + 6.9, z); B.box(1.1, .1, .1, '#6d675e', x, FLOOR + 6.4, z); B.can(.2, .55, '#565c60', x + .3, FLOOR + 5.7, z); poles.push([x, z]); };
  for (const [sx, sz] of Q4) { pole(sx * 6.1, sz * 6.1); for (let i = 1; i < 3; i++) { pole(sx * 6.1, sz * (6.1 + i * 13)); pole(sx * (6.1 + i * 13), sz * 6.1); } }
  const hang = (a, b, drop, f = 10, tone = .1) => { let q = null; for (let i = 0; i <= f; i++) { const t = i / f, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; if (q) wires.push(...q, ...p); q = p; } return tone; };
  for (let i = 0; i < poles.length; i++) for (let j = i + 1; j < poles.length; j++) {
    const [ax, az] = poles[i], [bx, bz] = poles[j], d = Math.hypot(ax - bx, az - bz); if (d > 14 || (ax !== bx && az !== bz)) continue;
    for (let k = 0; k < 7; k++) hang([ax + (r() - .5) * 1.3, FLOOR + 6 + r(), az], [bx + (r() - .5) * 1.3, FLOOR + 6 + r(), bz], .3 + r() * .9, 8);
  }
  for (let k = 0; k < 7; k++) hang([-6.1 + r() * .4, FLOOR + 6.3 + r() * .6, -6.1], [6.1, FLOOR + 6.2 + r() * .7, 6.1 * (k % 2 ? 1 : -1)], .5 + r() * .5, 12);
  const flags = (a, b, y, drop, n) => { hang([a[0], y, a[1]], [b[0], y, b[1]], drop, 14); for (let i = 1; i < n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, h = y - drop * 4 * t * (1 - t), ux = (b[0] - a[0]) / n * .34, uz = (b[1] - a[1]) / n * .34, c = ['#ff5a1f', '#ffb627', '#1f9d8a', '#e8f0ef', '#d8315b'][i % 5]; G.quad([x - ux, h, z - uz], [x + ux, h, z + uz], [x, h - .42, z], [x, h - .42, z], c); G.i.splice(-3); } };
  flags([-7.3, -11], [7.3, -11], 4.2, .7, 26); flags([-7.3, -19], [7.3, -19], 4.6, .8, 26); flags([11, -7.3], [11, 7.3], 4.2, .7, 26); flags([-11, -7.3], [-11, 7.3], 4.2, .7, 26); flags([-7.3, 11], [7.3, 11], 4.2, .7, 26);
  for (const [x, y, z] of [[-1.2, 5.05, -6.1], [.3, 4.95, -6.1], [.65, 4.95, -6.1], [6.1, 5.2, -1.5]]) { B.add(BALL, '#1c1d22', x, FLOOR + y + .75, z, { sx:.13, sy:.09, sz:.08 }); B.add(BALL, '#1c1d22', x + .12, FLOOR + y + .83, z, { s:.06 }); }
  for (const [x, z, h] of [[-6.4, -9.2, 7.5], [6.5, -12.4, 8.5], [10.5, 6.5, 7.8], [-13, -6.5, 8], [-6.5, 14, 8], [6.4, 22, 9], [-6.4, -27, 9], [20, -6.5, 8]]) palm(B, x, z, h, r);
  for (const [x, z, ry, cols, goods] of [[-6.2, -6.2, .78, ['#c93b2b', '#ffd05a', '#fff3dc'], 'fruit'], [6.3, -6.2, -.78, ['#12756f', '#ffb627', '#fff3dc'], 'coconut'], [6.2, 6.4, -2.35, ['#d9822b', '#0b2f33', '#fff3dc'], 'vade'], [-6.2, 6.4, 2.35, ['#7a2f8f', '#ffd05a', '#fff3dc'], 'fruit']]) boxes.push(cart(B, x, z, ry, cols, r, null, goods));
  dog(B, -4.3, -8.8, .6); dog(B, 1.2, 9.5, 2.4);
  // A slim concrete tower far away, because every Colombo view has one.
  for (const [rad, h, y, c] of [[1.6, 34, 17, '#c9cdc9'], [3.2, 2.2, 34, '#5f8f6a'], [4.6, 4, 36.8, '#b56a9c'], [2.6, 2, 39.6, '#d9a0c2'], [.35, 12, 46, '#e6e6e6']]) B.add(new THREE.CylinderGeometry(1, rad === 3.2 ? .5 : .85, 1, 12), c, 26, FLOOR + y, -78, { sx:rad, sy:h, sz:rad });
  const cutout = new Build(() => [1, 1, 1]), who = (x, z, k) => person(cutout, x, z, k, '#f4ece0');
  who(-6.95, -6.95, 0); who(7.05, -6.95, 1); who(6.95, 7.15, 2); who(-6.95, 7.15, 3);
  // Sky last to build, first to draw.
  sky.wrapS = THREE.MirroredRepeatWrapping; sky.repeat.set(2, 1);
  const dome = new THREE.SphereGeometry(95, 32, 10, 0, Math.PI * 2, .1, Math.PI / 2 - .02), duv = dome.attributes.uv, dp = dome.attributes.position; for (let i = 0; i < duv.count; i++) duv.setY(i, Math.min(.985, Math.max(.02, (Math.asin(dp.getY(i) / 95) + .05) / 1.25)));
  const skyMesh = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ map:sky, side:THREE.BackSide, fog:false, depthWrite:false, toneMapped:false })); skyMesh.rotation.y = 1.1; skyMesh.renderOrder = -20; skyMesh.frustumCulled = false; group.add(skyMesh);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(12, 16), new THREE.MeshBasicMaterial({ color:'#3f8fdb', fog:false, depthWrite:false, toneMapped:false })); cap.rotation.x = Math.PI / 2; cap.position.y = 94; cap.renderOrder = -21; group.add(cap);
  const wireGeo = new THREE.BufferGeometry(); wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  const lines = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color:'#22211f', toneMapped:false })); lines.frustumCulled = false;
  group.add(F.mesh(basic({ map:atlas }), true), B.mesh(basic({ side:THREE.DoubleSide })), road.mesh(basic({ map:asphalt }), true), G.mesh(basic({ side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 })),
    T.mesh(basic({ map:signs(), transparent:true, depthWrite:false }), true), cutout.mesh(basic({ map:people, alphaTest:.5, side:THREE.DoubleSide }), true), lines);
  return { group, boxes, minX:-1e9, fog:new THREE.Fog('#e6d3b4', 26, 92), update() {}, flash() {} };
}

/* ---------- Galle Face Night ---------- */
async function promenade() {
  const r = rand(5), group = new THREE.Group(), boxes = [], dots = [], lamps = [], SEA = -5.2, LAWN = 7.6;
  for (let z = -44; z <= 36; z += 8) lamps.push([SEA + .55, 2.35, z + 2, 1, .74, .42, 5.2]);
  for (const z of [-20, -11.5, -4.5, 3.2, 10]) lamps.push([6.6, .9, z, 1, .62, .3, 3.6]);
  const night = (x, y, z, nx, ny, nz) => {
    let R = .1, G = .12, B = .22;
    for (const [lx, ly, lz, a, b, c, reach] of lamps) { const dx = lx - x, dy = ly - y, dz = lz - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 170) continue; const d = Math.sqrt(d2) || 1, k = Math.max(.18, (dx * nx + dy * ny + dz * nz) / d) * reach * .55 / (1.4 + d2 * .5); R += a * k; G += b * k; B += c * k; }
    return [Math.min(1.25, R), Math.min(1.2, G), Math.min(1.1, B)];
  };
  const bulb = (x, y, z, c, s) => dots.push([x, y, z, c, s]);
  const B = new Build(night), T = new Build(() => [1, 1, 1]), G = new Build(night);
  // Paving, lawn, sea wall.
  for (let x = SEA; x < LAWN - .01; x += 1.6) for (let z = -46; z < 40; z += z < -20 || z > 14 ? 4 : 1.6) { const d = z < -20 || z > 14 ? 4 : 1.6, w = Math.min(1.6, LAWN - x); G.quad([x, FLOOR, z + d], [x + w, FLOOR, z + d], [x + w, FLOOR, z], [x, FLOOR, z], '#c9b8a4', [x / 1.6, -(z + d) / 1.6, (x + w) / 1.6, -z / 1.6], [0, 1, 0]); }
  for (let x = LAWN; x < 40; x += 3.4) for (let z = -46; z < 40; z += 4) B.quad([x, FLOOR - .02, z + 4], [x + 3.4, FLOOR - .02, z + 4], [x + 3.4, FLOOR - .02, z], [x, FLOOR - .02, z], (Math.floor(x) + z) % 3 ? '#4f7a3c' : '#5a8242', undefined, [0, 1, 0]);
  for (const q of [[SEA, -96, 96, -46], [SEA, 40, 96, 96], [40, -46, 96, 40]]) T.quad([q[0], FLOOR - .03, q[3]], [q[2], FLOOR - .03, q[3]], [q[2], FLOOR - .03, q[1]], [q[0], FLOOR - .03, q[1]], '#0b1418');
  for (let z = -46; z < 40; z += 2) { B.box(.42, .16, 2, '#e8dcc6', SEA, FLOOR + .86, z + 1); B.box(.3, .12, 2, '#cdbfa8', SEA, FLOOR + .08, z + 1); for (let k = 0; k < 4; k++) B.can(.085, .72, '#f0e6d2', SEA, FLOOR + .45, z + .25 + k * .5); if (z % 8 === 0) B.box(.5, 1.15, .5, '#efe4cf', SEA, FLOOR + .57, z); }
  B.quad([SEA + .1, FLOOR, 40], [SEA + .1, FLOOR, -46], [SEA - 1.6, FLOOR - 3, -46], [SEA - 1.6, FLOOR - 3, 40], '#57504a', undefined, [-.6, .4, 0]);
  boxes.push({ min:[SEA - .25, FLOOR - 2, -60], max:[SEA + .22, FLOOR + .95, 60] });
  for (const [x, , z] of lamps.slice(0, 11)) {
    B.can(.06, 3.7, '#20302f', x, FLOOR + 1.85, z); B.can(.13, .4, '#20302f', x, FLOOR + .2, z); B.box(.9, .05, .05, '#20302f', x, FLOOR + 3.6, z);
    for (const s of [-.42, .42]) { T.can(.11, .22, '#ffe2a6', x + s, FLOOR + 3.76, z); bulb(x + s, FLOOR + 3.76, z, '#ffb45a', 1.15); }
  }
  for (let i = 0; i < 10; i++) for (let k = 1; k < 12; k++) { const t = k / 12, z = -42 + i * 8 + t * 8; bulb(SEA + .55, FLOOR + 3.55 - .7 * 4 * t * (1 - t), z, ['#ffcf7a', '#ff7a4a', '#7fe0c8', '#ffcf7a', '#c9a4ff'][k % 5], .2); }
  for (const z of [-34, -26, -18, -10, 6, 14, 22, 30]) for (let k = 0; k < 19; k++) { const t = k / 18; bulb(SEA + .6 + t * 13.4, FLOOR + 3.9 + t * 1.1 - 1.1 * 4 * t * (1 - t), z + Math.sin(t * 3) * 1.2, ['#ffcf7a', '#ff7a4a', '#7fe0c8', '#ffcf7a', '#c9a4ff'][k % 5], .2); }
  // Food carts with their owners.
  const stalls = [[6.7, -4.6, -Math.PI / 2, ['#c93b2b', '#ffd05a', '#fff3dc'], 'vade', 11, 1], [6.7, -11.6, -Math.PI / 2, ['#12756f', '#ffb627', '#fff3dc'], 'coconut', 12, 0], [6.7, -20, -Math.PI / 2, ['#5b2f8f', '#ffd05a', '#fff3dc'], 'vade', 13, 2], [6.7, 3, -Math.PI / 2, ['#d9622b', '#0b2f33', '#fff3dc'], 'fruit', 15, 1], [6.7, 10, -Math.PI / 2, ['#1f5fa8', '#ffb627', '#fff3dc'], 'vade', 14, 0], [6.7, 18, -Math.PI / 2, ['#c93b2b', '#ffd05a', '#fff3dc'], 'coconut', 12, 3], [6.7, -29, -Math.PI / 2, ['#12756f', '#ffb627', '#fff3dc'], 'fruit', 15, 1]];
  const cutout = new Build((x, y) => { const k = .72 + Math.min(.3, (y - FLOOR) * .15); return [k * 1.05, k * .9, k * .76]; });
  const who = (x, z, k) => person(cutout, x, z, k, '#ffffff');
  for (const [x, z, ry, cols, goods, s, k] of stalls) {
    boxes.push(cart(B, x, z, ry, cols, r, bulb, goods)); who(x + .85, z * 1.06, k);
    T.quad([x - .75, FLOOR + 2.42, z - 1.05], [x - .75, FLOOR + 2.42, z + 1.05], [x - .75, FLOOR + 2.98, z + 1.05], [x - .75, FLOOR + 2.98, z - 1.05], '#123c40'); bulb(x - .1, FLOOR + 2, z, '#ff9a3a', 1.5);
  }
  const TX = new Build(() => [1, 1, 1]); for (const [x, z, , , , s] of stalls) TX.quad([x - .77, FLOOR + 2.44, z - 1.02], [x - .77, FLOOR + 2.44, z + 1.02], [x - .77, FLOOR + 2.96, z + 1.02], [x - .77, FLOOR + 2.96, z - 1.02], '#ffffff', signUV(s), [-1, 0, 0]);
  for (const [x, z, h] of [[9.2, -7.5, 8], [10.5, -15, 9], [9, 6, 8.4], [12, 14, 9], [9.6, -26, 9], [14, -2, 9.5], [12, -36, 9]]) palm(B, x, z, h, r, '#48713a');
  dog(B, 3.4, -10.6, .8); dog(B, -3.8, 7.4, 2);
  for (const [x, z, ry] of [[-3.9, -12, 0], [-3.9, 9, 0]]) { B.box(.5, .07, 1.7, '#8a5a35', x, FLOOR + .45, z, { ry }); B.box(.07, .4, 1.7, '#8a5a35', x + .25, FLOOR + .72, z, { ry }); for (const k of [-.7, .7]) B.box(.45, .44, .08, '#2a3534', x, FLOOR + .22, z + k); }
  // Kites with tails: Galle Face without kites is just a car park.
  for (const [x, y, z, s, a, b] of [[4, 12, -26, 1.5, '#ff5a1f', '#ffb627'], [-7, 15, -34, 1.8, '#1fb5a3', '#fff3dc'], [13, 14, -20, 1.4, '#e0367a', '#ffd05a'], [16, 11, 8, 1.4, '#7a4fe0', '#ffb627']]) { T.quad([x, y - s, z], [x + s * .7, y + .2, z], [x, y + s * .8, z], [x - s * .7, y + .2, z], a); T.quad([x, y - s, z + .02], [x + s * .7, y + .2, z + .02], [x, y + .2, z + .02], [x, y + .2, z + .02], b); for (let i = 0; i < 7; i++) { const q = x + Math.sin(i * .9) * .4, h = y - s - .3 - i * .42; T.quad([q - .13, h, z], [q + .13, h, z], [q + .1, h + .22, z], [q - .1, h + .22, z], i % 2 ? a : b); } }
  // The city, lit from inside.
  const windows = canvas(256, 512, (g, w, h) => { g.fillStyle = '#0b1420'; g.fillRect(0, 0, w, h); const q = rand(9); for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) { const k = q(); g.fillStyle = k > .8 ? '#ffd98a' : k > .62 ? '#c98f4a' : k > .57 ? '#9fd0ff' : k > .4 ? '#1b2a3d' : '#101c2b'; g.fillRect(x * 16 + 3, y * 16 + 4, 10, 8); } }); windows.wrapS = windows.wrapT = THREE.RepeatWrapping;
  const City = new Build(() => [1, 1, 1]);
  const tower = (x, z, w, h, d, tone) => { const u = w / 14, v = h / 34, o = Math.floor(r() * 8) / 8; for (const [ax, az, bx, bz] of [[x - w / 2, z + d / 2, x + w / 2, z + d / 2], [x - w / 2, z - d / 2, x - w / 2, z + d / 2], [x + w / 2, z - d / 2, x - w / 2, z - d / 2], [x + w / 2, z + d / 2, x + w / 2, z - d / 2]]) City.quad([ax, FLOOR, az], [bx, FLOOR, bz], [bx, FLOOR + h, bz], [ax, FLOOR + h, az], tone, [o, o, o + u, o + v]); bulb(x, FLOOR + h + .6, z, '#ff4a3a', 1.1); };
  for (const [x, z, w, h] of [[2, -78, 8, 22], [11, -74, 7, 36], [19, -80, 9, 27], [28, -72, 8, 44], [38, -66, 9, 30], [47, -56, 9, 38], [54, -44, 9, 25], [58, -30, 10, 34], [60, -15, 9, 20], [62, 2, 10, 29], [60, 19, 9, 40], [55, 34, 10, 24], [46, 48, 9, 33], [35, 58, 9, 22], [23, 66, 9, 30], [10, 72, 9, 20]]) tower(x, z, w, h * .82, 8, ['#ffffff', '#ffe8d0', '#d8e6ff'][Math.floor(r() * 3)]);
  for (const [rad, h, y, c] of [[1.3, 30, 15, '#4a3a78'], [2.8, 2, 30, '#3fae7a'], [4.2, 3.6, 32.6, '#d24fa6'], [2.2, 1.8, 35.2, '#ff8fd0'], [.3, 10, 41, '#ffd0ee']]) T.add(new THREE.CylinderGeometry(1, .8, 1, 12), c, -1 + 16, FLOOR + y, -64, { sx:rad, sy:h, sz:rad }); bulb(15, 32, -64, '#ff5fc0', 14);
  // Two ships waiting for the harbour.
  for (const [x, z] of [[-52, -46], [-70, 6]]) { const y = FLOOR - 2.2; T.box(7, .9, 2, '#1a2230', x, y + .3, z, { ry:.7 }); T.box(1.6, 1.6, 1.6, '#2b3648', x - 1.6, y + 1.4, z - 1.2, { ry:.7 }); for (let i = 0; i < 7; i++) bulb(x - 2.6 + i * .9, y + 1.1, z + (i - 3) * -.8, '#ffe2a0', .5); }
  for (let i = 0; i < 230; i++) { const a = r() * 6.283, e = .08 + r() * 1.4, R = 92; bulb(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R, ['#ffffff', '#cfe0ff', '#ffe7c4'][i % 3], -(1.6 + r() * 2.4)); }
  const moon = [-46, 44, -56]; bulb(...moon, '#fff1cf', 11); bulb(...moon, '#7f8fc0', 34);

  const uni = { uT:{ value:0 }, uFlash:{ value:new THREE.Vector4() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(96, 24, 14), new THREE.ShaderMaterial({ side:THREE.BackSide, depthWrite:false, uniforms:uni, vertexShader:'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader:`varying vec3 vP; uniform vec4 uFlash; void main(){ vec3 d = normalize(vP); float h = max(0., d.y); vec3 c = mix(vec3(.05,.04,.095), vec3(.006,.011,.035), smoothstep(0., .5, h)); float city = smoothstep(-.35, .9, d.x * .75 - d.z * .35);
      c += vec3(.34,.13,.05) * city * exp(-h * 8.); c += vec3(.045,.028,.08) * exp(-h * 3.5); c += uFlash.rgb * uFlash.a * (.035 + .12 * exp(-h * 2.)) * smoothstep(-.2, 1., -d.z * .8 - d.x * .5); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}` }));
  sky.renderOrder = -20; sky.frustumCulled = false;
  const seaGeo = new THREE.PlaneGeometry(96, 190, 1, 1); seaGeo.rotateX(-Math.PI / 2); seaGeo.translate(-48, 0, 0);
  const sea = new THREE.Mesh(seaGeo, new THREE.ShaderMaterial({ uniforms:uni, vertexShader:'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader:`varying vec3 vW; uniform float uT; uniform vec4 uFlash;
      float w(vec2 p){ return sin(p.x * 1.1 + uT * .9 + sin(p.y * .7 + uT * .5) * 1.4) * .5 + sin(p.y * 1.9 - uT * 1.1 + sin(p.x * .9) * 1.7) * .5; }
      void main(){ vec2 p = vW.xz; float dist = length(p); vec3 v = normalize(vec3(vW.x, vW.y, vW.z)); float a = w(p) * .6 + w(p * 2.7 + 3.) * .4; float near = exp(-dist * .035);
      vec3 c = mix(vec3(.035,.045,.095), vec3(.012,.05,.075), near) + vec3(.02,.05,.06) * a * near;
      vec2 m = normalize(vec2(-46., -56.)); float path = pow(max(0., dot(normalize(p), m)), 90.); c += vec3(.75,.68,.5) * path * smoothstep(.1, .8, a + .15) * .8;
      vec2 t = normalize(vec2(6., -70.)); float cityp = pow(max(0., dot(normalize(p), t)), 14.); c += vec3(.8,.38,.2) * cityp * smoothstep(.2, .9, a) * .45;
      c += uFlash.rgb * uFlash.a * smoothstep(0., .9, a) * .35;
      float shore = smoothstep(-13., -7., p.x + sin(p.y * .35 + uT * .4) * 1.2 + sin(uT * .6 + p.y * .1) * 1.6); c += vec3(.55,.62,.66) * shore * smoothstep(.15, .75, a) * .55;
      gl_FragColor = vec4(mix(vec3(.05,.04,.095), c, exp(-dist * .012)), 1.);\n#include <colorspace_fragment>\n}` }));
  sea.position.set(SEA - .8, FLOOR - 2.4, 0); sea.frustumCulled = false; sea.renderOrder = -10;
  const tiles = canvas(256, 256, (g, w) => { const q = rand(3); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const k = 168 + q() * 46 | 0; g.fillStyle = `rgb(${k},${k * .96 | 0},${k * .9 | 0})`; g.fillRect(x * 64, y * 64, 64, 64); } g.strokeStyle = 'rgba(40,32,30,.55)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, w); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${q() > .5 ? '255,245,230' : '30,26,30'},.12)`; g.fillRect(q() * w, q() * w, 2, 2); } }); tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.anisotropy = 8;
  const glow = glowPoints(dots), show = fireworks();
  group.add(sky, sea, G.mesh(basic({ map:tiles, fog:true }), true), B.mesh(basic({ side:THREE.DoubleSide })), T.mesh(basic({ side:THREE.DoubleSide, fog:false })), City.mesh(basic({ map:windows, fog:false, side:THREE.DoubleSide }), true),
    TX.mesh(basic({ map:signs(), transparent:true, depthWrite:false }), true), cutout.mesh(basic({ map:await crew(), alphaTest:.5, side:THREE.DoubleSide }), true), glow, show.points);
  return { group, boxes, minX:SEA + .9, fog:new THREE.Fog('#1b1628', 30, 110),
    update(dt, height, onBang) { uni.uT.value += dt; glow.material.uniforms.uT.value += dt; glow.material.uniforms.uH.value = show.uniforms.uH.value = height; const f = show.update(dt, onBang); uni.uFlash.value.set(f.r, f.g, f.b, f.k); },
    flash() { show.launch(); } };
}
/** Fireworks over the sea. All the motion is in the shader: the phone's CPU only starts them. */
function fireworks() {
  const BURSTS = 6, NUM = 120, p = [], b = [], uniforms = { uH:{ value:800 }, uB:{ value:Array.from({ length:BURSTS }, () => new THREE.Vector4(0, 30, -60, 99)) }, uC:{ value:Array.from({ length:BURSTS }, () => new THREE.Vector3(1, .6, .2)) } };
  for (let k = 0; k < BURSTS; k++) for (let i = 0; i < NUM; i++) { const a = i * 2.39996, y = 1 - 2 * (i + .5) / NUM, q = Math.sqrt(1 - y * y), s = i % 3 ? 1 : .62; p.push(Math.cos(a) * q * s, y * s, Math.sin(a) * q * s); b.push(k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('burst', new THREE.Float32BufferAttribute(b, 1));
  const m = new THREE.ShaderMaterial({ uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`attribute float burst; uniform vec4 uB[${BURSTS}]; uniform vec3 uC[${BURSTS}]; uniform float uH; varying vec3 vC; void main(){ int i = int(burst + .5); vec4 B = uB[i]; float t = B.w; vec3 q; float k;
      if (t < 0.) { float u = fract(position.x * 7.3 + position.y * 3.1); q = B.xyz + vec3(sin(u * 40.) * .2, -(-t) * 26. - u * 3.2, 0.); k = (1. - u) * .8; if (length(position) > .8) k *= .3; }
      else { q = B.xyz + position * 11. * (1. - exp(-t * 2.4)) - vec3(0., t * t * 1.5, 0.); k = max(0., 1. - t / 2.3); k *= k; }
      vC = mix(uC[i], vec3(1.), step(0., t) * exp(-t * 5.)) * k * (t > 1. ? .65 + .35 * sin(t * 40. + position.x * 90.) : 1.);
      vec4 v = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; gl_PointSize = k <= 0.001 ? 0. : clamp(1.15 * uH * projectionMatrix[1][1] * .5 / -v.z, 2., 40.); }`,
    fragmentShader:'varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = max(0., 1. - d); gl_FragColor = vec4(vC * (a * a + smoothstep(.35, .05, d)), 1.);\n#include <colorspace_fragment>\n}' });
  const points = new THREE.Points(g, m); points.frustumCulled = false; points.renderOrder = 4;
  const COL = [[1, .42, .1], [1, .75, .2], [.3, .95, .8], [1, .25, .45], [.65, .5, 1]], out = { r:0, g:0, b:0, k:0 }, r = rand(21); let next = .5, k = 0;
  const launch = () => { const B = uniforms.uB.value[k], c = COL[Math.floor(r() * COL.length)]; B.set(-44 + r() * 50, 19 + r() * 15, -50 - r() * 14, -.95); uniforms.uC.value[k].fromArray(c); k = (k + 1) % BURSTS; };
  return { points, uniforms, launch, update(dt, onBang) {
    if ((next -= dt) < 0) { next = .7 + r() * 2.1; launch(); }
    out.k *= Math.exp(-dt * 3.2);
    for (let i = 0; i < BURSTS; i++) { const B = uniforms.uB.value[i], was = B.w; if (was > 50) continue; B.w += dt; if (was < 0 && B.w >= 0) { const c = uniforms.uC.value[i]; out.r = c.x; out.g = c.y; out.b = c.z; out.k = 1; onBang?.(B.x, B.y, B.z); } if (B.w > 2.6) B.w = 99; }
    return out;
  } };
}
