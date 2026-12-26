// A fast collector of triangles for the city: one skin, many pictures. The picture number rides along with the colour.
import * as THREE from 'three';
import { wet, moon } from './wind.js';

/** Layers up to FACADES are walls from photos (see WALLS); the rest are plain materials. */
const F = 67; export const FACADES = F, LAYERS = F + 21, L = { roof:F, tiles:F + 1, iron:F + 2, plain:F + 3, shiny:F + 4, road:F + 5, pave:F + 6, grass:F + 7, dirt:F + 8, stone:F + 9, yard:F + 10, sign:F + 11, brick:F + 12, lime:F + 13, carved:F + 14, carving:F + 15, room1:F + 16, room2:F + 17, bank:42, hotel:43, mall:44, old1:45, old2:46, old3:47, arches:48, eaves:49, pharmacy:50, market:51, mosque:32, stoneHall:33, whiteHall:34, station:35, triGlass:36, pink:37, ribs:38, greenGlass:39, scales:40, panels:41,
  cobble:F + 18, ballast:F + 19, fort:F + 20, bakery:52, phones:53, salon:54,
  // the same places in the stack, filled by whichever world is loaded: first the island, then Colombo
  galle1:55, galle2:56, galle3:57, kandy1:58, kandy2:59, nuwara1:60, teafactory:61, jaffna1:62, fishhouse:63, villagehouse:64, mudhouse:65, nuwara2:66,
  hospital:55, police:56, fire:57, busstand:58, cinema:59, gym:60, showroom:61, flats2:62, rising:63, warehouse:64, box:65, manor:66 };
const LIN = new Map(), c0 = new THREE.Color();
/** A colour as three bytes, ready for the light sums. */
export const tint = hex => { let v = LIN.get(hex); if (!v) { c0.set(hex); LIN.set(hex, v = [c0.r * 255, c0.g * 255, c0.b * 255]); } return v; };
const PI2 = Math.PI * 2;

export class Geo {
  constructor(n = 2048) { this.size(n); this.v = 0; this.k = 0; this.fine = 0; }
  size(n) { const o = this, big = (T, a, s) => { const b = new T(n * s); if (a) b.set(a); return b; }; o.cap = n; o.p = big(Float32Array, o.p, 3); o.n = big(Int8Array, o.n, 4); o.u = big(Float32Array, o.u, 2); o.c = big(Uint8Array, o.c, 4); o.i = big(Uint32Array, o.i, 3); o.f = big(Uint8Array, o.f, 1); }
  vert(x, y, z, nx, ny, nz, u, v, c, l) { if (this.v >= this.cap) this.size(this.cap * 2); const i = this.v++; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.n[i * 4] = nx * 127; this.n[i * 4 + 1] = ny * 127; this.n[i * 4 + 2] = nz * 127; this.u[i * 2] = u; this.u[i * 2 + 1] = v; this.c[i * 4] = c[0]; this.c[i * 4 + 1] = c[1]; this.c[i * 4 + 2] = c[2]; this.c[i * 4 + 3] = l; return i; }
  tri(a, b, c) { if (this.k + 3 > this.i.length) this.size(this.cap * 2); this.f[this.k / 3] = this.fine; this.i[this.k++] = a; this.i[this.k++] = b; this.i[this.k++] = c; }
  /** Corners seen from the front: bottom left, bottom right, top right, top left. */
  quad(a, b, c, d, col, l = L.plain, uv = null, n = null) {
    if (!n) { const x0 = b[0] - a[0], y0 = b[1] - a[1], z0 = b[2] - a[2], x1 = d[0] - a[0], y1 = d[1] - a[1], z1 = d[2] - a[2]; let x = y0 * z1 - z0 * y1, y = z0 * x1 - x0 * z1, z = x0 * y1 - y0 * x1; if (!x && !y && !z) { const x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2]; x = y0 * z2 - z0 * y2; y = z0 * x2 - x0 * z2; z = x0 * y2 - y0 * x2; } const q = Math.hypot(x, y, z) || 1; n = [x / q, y / q, z / q]; }
    uv ||= [0, 0, 1, 1]; const i = this.vert(...a, ...n, uv[0], uv[1], col, l), j = this.vert(...b, ...n, uv[2], uv[1], col, l), k = this.vert(...c, ...n, uv[2], uv[3], col, l), m = this.vert(...d, ...n, uv[0], uv[3], col, l); this.tri(i, j, k); this.tri(i, k, m);
  }
  /** A box: middle of its floor, size, turn. */
  box(x, y, z, w, h, d, col, { yaw = 0, l = L.plain, s = 3, top = true, low = false, r = 0 } = {}) {
    const C = Math.cos(yaw), S = Math.sin(yaw), a = w / 2, b = d / 2, y1 = y + h, P = (p, q, t) => [x + p * C + t * S, q, z - p * S + t * C];
    for (const [p, q, t, u, len] of [[-a, b, a, b, w], [a, b, a, -b, d], [a, -b, -a, -b, w], [-a, -b, -a, b, d]]) this.quad(P(p, y, q), P(t, y, u), P(t * (1 - r), y1, u * (1 - r)), P(p * (1 - r), y1, q * (1 - r)), col, l, [0, 0, len / s, h / s]);
    if (top) this.quad(P(-a * (1 - r), y1, b * (1 - r)), P(a * (1 - r), y1, b * (1 - r)), P(a * (1 - r), y1, -b * (1 - r)), P(-a * (1 - r), y1, -b * (1 - r)), col, l, [0, 0, w / s, d / s]); if (low) this.quad(P(-a, y, -b), P(a, y, -b), P(a, y, b), P(-a, y, b), col, l);
  }
  /** A turned shape. prof: [radius, height, colour?] from the bottom up. f(angle, height share) may bend the radius. */
  lathe(x, z, prof, col, { n = 32, l = L.plain, f = null, us = 1, vs = 4 } = {}) {
    const rows = []; for (let j = 0; j < prof.length; j++) { const [r, y, c] = prof[j], q = prof[Math.min(j + 1, prof.length - 1)], o = prof[Math.max(j - 1, 0)]; let dr = q[0] - o[0], dy = q[1] - o[1]; const m = Math.hypot(dr, dy) || 1; dr /= m; dy /= m; const row = []; for (let i = 0; i <= n; i++) { const a = i / n * PI2, R = r * (f ? f(a, j / (prof.length - 1)) : 1), s = Math.sin(a), k = Math.cos(a); row.push(this.vert(x + s * R, y, z + k * R, s * dy, -dr, k * dy, i / n * us, y / vs, c === undefined ? col : tint(c), l)); } rows.push(row); }
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) { const a = rows[j - 1][i], b = rows[j - 1][i + 1], c = rows[j][i + 1], d = rows[j][i]; this.tri(a, b, c); this.tri(a, c, d); }
  }
  /** A round bar between two points. */
  rod(a, b, r, col, { n = 7, r2 = r, l = L.plain } = {}) {
    const was = this.fine; if (r < .3) this.fine = 1;
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], m = Math.hypot(...d) || 1; d[0] /= m; d[1] /= m; d[2] /= m; const e = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let s = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]; const q = Math.hypot(...s); s = s.map(v => v / q); const t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]]; let p0, p1;
    for (let i = 0; i <= n; i++) { const w = i / n * PI2, C = Math.cos(w), S = Math.sin(w), x = s[0] * C + t[0] * S, y = s[1] * C + t[1] * S, z = s[2] * C + t[2] * S, u = this.vert(a[0] + x * r, a[1] + y * r, a[2] + z * r, x, y, z, i / n, 0, col, l), v = this.vert(b[0] + x * r2, b[1] + y * r2, b[2] + z * r2, x, y, z, i / n, m / 3, col, l); if (i) { this.tri(p0, u, v); this.tri(p0, v, p1); } p0 = u; p1 = v; } this.fine = was;
  }
  /** A net of points with smooth light. P(u, v) gives [x, y, z]; colour may be a function too. */
  net(P, nu, nv, col, { l = L.plain, su = 1, sv = 1 } = {}) {
    const id = [], e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = P(u, v), a = P(Math.min(1, u + e), v), b = P(Math.max(0, u - e), v), c = P(u, Math.min(1, v + e)), d = P(u, Math.max(0, v - e)), x0 = a[0] - b[0], y0 = a[1] - b[1], z0 = a[2] - b[2], x1 = c[0] - d[0], y1 = c[1] - d[1], z1 = c[2] - d[2]; let x = y0 * z1 - z0 * y1, y = z0 * x1 - x0 * z1, z = x0 * y1 - y0 * x1; const q = Math.hypot(x, y, z) || 1; id.push(this.vert(...p, x / q, y / q, z / q, u * su, v * sv, typeof col === 'function' ? col(u, v) : col, l)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; this.tri(id[a], id[b], id[c]); this.tri(id[a], id[c], id[d]); }
  }
  /** Fills a flat shape. rings: [[x, z]...], the first is the outside. */
  flat(rings, y, col, l, s) {
    const V2 = rings.map(r => r.map(p => new THREE.Vector2(p[0], p[1]))), f = THREE.ShapeUtils.triangulateShape(V2[0], V2.slice(1)), all = V2.flat(), o = this.v; for (const p of all) this.vert(p.x, y, p.y, 0, 1, 0, p.x / s, -p.y / s, col, l);
    for (const [a, b, c] of f) { const A = all[a], B = all[b], C = all[c]; (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 0 ? this.tri(o + a, o + c, o + b) : this.tri(o + a, o + b, o + c); }
  }
  /** Walls round a ring. */
  walls(ring, y0, y1, col, l = L.plain, s = 3) { const n = ring.length, w = turn(ring); for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], m = Math.hypot(b[0] - a[0], b[1] - a[1]); if (m < .02) continue; const uv = [0, y0 / s, m / s, y1 / s]; w ? this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], col, l, uv) : this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col, l, uv); } }
  /** Cuts a big collection into squares so that only what you look at is drawn. Small things (marked fine) come last: full(on) leaves them out far away. */
  parts(mat, size) {
    const cells = new Map(), p = this.p, I = this.i; for (let t = 0; t < this.k; t += 3) { const a = I[t] * 3, k = Math.floor(p[a] / size) * 1000 + Math.floor(p[a + 2] / size); (cells.get(k) || cells.set(k, [[], []]).get(k))[this.f[t / 3]].push(t); }
    const id = new Int32Array(this.v).fill(-1), out = []; for (const [far, near] of cells.values()) {
      const g = new Geo(1024), used = []; for (const t of [...far, ...near]) { const q = [0, 0, 0]; for (let e = 0; e < 3; e++) { const o = I[t + e]; if (id[o] < 0) { if (g.v >= g.cap) g.size(g.cap * 2); const n = id[o] = g.v++; used.push(o); for (let j = 0; j < 3; j++) g.p[n * 3 + j] = p[o * 3 + j]; for (let j = 0; j < 4; j++) { g.n[n * 4 + j] = this.n[o * 4 + j]; g.c[n * 4 + j] = this.c[o * 4 + j]; } g.u[n * 2] = this.u[o * 2]; g.u[n * 2 + 1] = this.u[o * 2 + 1]; } q[e] = id[o]; } g.tri(...q); } for (const o of used) id[o] = -1;
      const m = g.mesh(mat), n = far.length * 3, all = g.k; m.full = on => m.geometry.setDrawRange(0, on ? all : n); out.push(m); }
    return out;
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(), v = this.v; g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, v * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, v * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.u.slice(0, v * 2), 2)); g.setAttribute('aC', new THREE.BufferAttribute(this.c.slice(0, v * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(v < 65536 ? new Uint16Array(this.i.subarray(0, this.k)) : this.i.slice(0, this.k), 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.receiveShadow = true; return m;
  }
}
/** True when a ring runs the way the map gives buildings. */
export const turn = r => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a > 0; };
export const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

/** The one material: a stack of pictures, a stack of shapes (light direction, glass), and thin haze for tall things. */
const A = F - .5, B = L.shiny - .5, C = L.shiny + .5, D = L.pave + .5, E = L.yard + .5;
export function skinOf(arr, nor, o = {}) {
  const { haze = 1, ...rest } = o, m = new THREE.MeshStandardMaterial({ roughness:.9, metalness:0, envMapIntensity:.8, side:THREE.DoubleSide, ...rest });
  m.onBeforeCompile = s => {
    s.uniforms.uArr = { value:arr }; s.uniforms.uNor = { value:nor }; s.uniforms.uWet = wet; s.uniforms.uMoon = moon;
    s.vertexShader = 'attribute vec4 aC; varying vec3 vAt; varying vec3 vT; flat varying float vL; varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = aC.rgb; vL = floor(aC.a*255.+.5); vU = uv; vAt = position;');
    s.fragmentShader = 'uniform float uWet; uniform float uMoon; varying vec3 vAt; uniform sampler2DArray uArr; uniform sampler2DArray uNor; varying vec3 vT; flat varying float vL; varying vec2 vU;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `vec3 nm = vL < ${A} ? texture(uNor, vec3(vU, vL)).xyz : vec3(.5,.5,0.); float gl = vL < ${A} ? nm.z : (vL > ${B} && vL < ${C} ? .75 : 0.); diffuseColor.rgb *= texture(uArr, vec3(vU, vL)).rgb * vT * (vL < ${A} ? 1.22 : 1.); if (gl > .02 && vL < ${A}) { float g2 = texture(uNor, vec3(vU + vec2(.005, .011), vL)).z; diffuseColor.rgb *= 1. - .62 * clamp(gl - g2, 0., 1.); } if (vL > ${A}) { bool wl = abs(vL - ${L.plain}.) < .5 || abs(vL - ${L.lime}.) < .5 || abs(vL - ${L.brick}.) < .5, rf = abs(vL - ${L.tiles}.) < .5 || abs(vL - ${L.iron}.) < .5 || abs(vL - ${L.stone}.) < .5; if (wl || rf) { vec3 fn = normalize(cross(dFdx(vAt), dFdy(vAt))); float al = vAt.x * abs(fn.z) + vAt.z * abs(fn.x), mean = textureLod(uArr, vec3(.5, .5, ${L.dirt}.), 9.).g, soft = texture(uArr, vec3(vAt.xz * .043 + vAt.y * .031, ${L.dirt}.)).g / mean - 1., side = 1. - abs(fn.y), run = texture(uArr, vec3(al * .19, vAt.y * .021 + soft * .05, ${L.dirt}.)).g / mean - 1., age = clamp(-soft * 1.1 + .12, 0., 1.) * .5 + clamp(-run * 1.5 + .05, 0., 1.) * side * .8; age = min(age, .75) * (wl ? 1. : .7); diffuseColor.rgb *= mix(vec3(1.), wl ? vec3(.52, .47, .38) : vec3(.42, .46, .36), age) * (1. + clamp(soft, 0., 1.) * .1); } }
 float gW = vL > ${C} && vL < ${E} ? uWet : 0., pud = gW > .01 ? smoothstep(.1, .8, sin(vU.x * 1.9 + sin(vU.y * 1.1) * 1.4) * sin(vU.y * 2.3 + sin(vU.x * .8) * 1.7) + .15) * step(vL, ${D}) : 0.; diffuseColor.rgb *= mix(1., mix(.62, .42, pud), gW);`)
      .replace('#include <emissivemap_fragment>', `if (uMoon > .01 && vL < ${A}) { vec3 c = floor(vec3(vAt.x / 3.1, vAt.y / 3.35, vAt.z / 3.1)); float h = fract(sin(dot(c, vec3(12.9, 78.2, 37.7))) * 43758.5); totalEmissiveRadiance += mix(vec3(1., .66, .3), vec3(.8, .9, 1.), step(.86, h)) * step(.52, h) * smoothstep(.12, .5, gl) * (.5 + .7 * fract(h * 7.)) * uMoon * mix(.16, 1., smoothstep(.004, .12, dot(diffuseColor.rgb, vec3(.34)))); }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(mix(roughness, .07, gl), mix(.42, .05, pud), gW * step(vL, ${D}));`).replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gl*.55;')
      .replace('#include <normal_fragment_maps>', `if (vL < ${A}) { vec3 up = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec2 q = nm.xy*2.-1.; vec3 tn = cross(up, normal); if (dot(tn,tn) > .1) normal = normalize(normalize(tn)*q.x + up*q.y + normal*sqrt(max(.05, 1.-dot(q,q)))); }`)
      .replace('#include <fog_fragment>', haze === 1 ? '#include <fog_fragment>' : `#ifdef USE_FOG\n float fogFactor = smoothstep(fogNear, fogFar, vFogDepth)*${haze.toFixed(2)}; gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);\n#endif`);
  }; m.customProgramCacheKey = () => 'cityskin' + haze; return m;
}
