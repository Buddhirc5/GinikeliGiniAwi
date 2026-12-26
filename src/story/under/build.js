// The secret level B14 under Mandiraya: rooms, neon light and materials.
// No real lamps are used. Every corner of every wall knows how much neon reaches it (worked out once), and the shaders
// add the part that moves with the music. That keeps it smooth on phones.
import * as THREE from 'three';
import { mirror, POST } from '../../post.js';

const BASE = import.meta.env?.BASE_URL ?? '/', pics = new THREE.TextureLoader();
export const pic = (n, wrap = THREE.RepeatWrapping) => pics.loadAsync(`${BASE}story/${n}.webp`).then(t => { t.wrapS = t.wrapT = wrap; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Shared by all shaders down here. uClub: the light of the show now. uRgb: the bedroom. uSpot: four moving spots [x, z, size, strength]. */
export const U = { uT:{ value:0 }, uBeat:{ value:0 }, uShow:{ value:1 }, uClub:{ value:new THREE.Color(1, .2, .8) }, uRgb:{ value:new THREE.Color(1, .2, .8) }, uSpot:{ value:Array.from({ length:4 }, () => new THREE.Vector4(0, 30, 2.4, 0)) }, uSpotC:{ value:Array.from({ length:4 }, () => new THREE.Color()) } };
const SPOTS = 'uniform vec4 uSpot[4]; uniform vec3 uSpotC[4];\n vec3 spots(vec3 p) { vec3 c = vec3(0.); if (p.z < 11.5 || p.z > 44.5 || abs(p.x) > 16.5) return c; for (int i = 0; i < 4; i++) { float d = distance(p.xz, uSpot[i].xy + (uSpot[i].xy - vec2(0., 28.)) * p.y * -.09) / uSpot[i].z; c += uSpotC[i] * uSpot[i].w * (1. - smoothstep(.55, 1.05, d)); } return c; }\n';
/** Gives a standard material the baked neon. o.glow: bright parts of the picture shine; o.mirror: how much it mirrors (GLSL); o.each: one light value per copy; o.tone: colours and gloss come with the corners. */
export function lit(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = (o.skin ? 'uniform vec3 uBk; uniform vec2 uAx; varying vec3 vR;' : o.each ? 'attribute vec3 iBake; attribute vec2 iAux;' : 'attribute vec3 bake; attribute vec2 aux;') + (o.tone ? 'attribute vec3 _tone; attribute vec4 _mat; varying vec3 vTone; varying vec4 vMat;' : '') + 'varying vec3 vBake; varying vec2 vAux; varying vec3 vP; varying vec3 vN;\n' + s.vertexShader.replace('#include <begin_vertex>', o.skin ? '#include <begin_vertex>\n vR = position; vTone = _tone * _tone; vMat = _mat;' : `#include <begin_vertex>
 vec4 wp = vec4(transformed, 1.); vec3 wn = objectNormal;
 #ifdef USE_INSTANCING
 wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
 #endif
 vP = (modelMatrix * wp).xyz; vN = normalize(mat3(modelMatrix) * wn); ${o.each ? 'float up = .62 + .38 * vN.y; vBake = iBake * up; vAux = iAux * up;' : 'vBake = bake; vAux = aux;'} ${o.tone ? 'vTone = _tone * _tone; vMat = _mat;' : ''}`).replace('#include <project_vertex>', o.skin ? '#include <project_vertex>\n vP = (modelMatrix * vec4(transformed, 1.)).xyz; vN = normalize(mat3(modelMatrix) * objectNormal); { float up = .62 + .38 * vN.y; vBake = uBk * up; vAux = uAx * up; }' : '#include <project_vertex>');
    s.fragmentShader = 'uniform float uT, uBeat, uShow; uniform vec3 uClub, uRgb; varying vec3 vBake; varying vec2 vAux; varying vec3 vP; varying vec3 vN;\n' + (o.skin ? 'varying vec3 vR;' : '') + SPOTS + (o.tone ? 'varying vec3 vTone; varying vec4 vMat;\n' : '') + (o.head || '') + s.fragmentShader
      .replace('#include <map_fragment>', `${o.uv || ''}\n#include <map_fragment>\n${o.tone ? 'diffuseColor.rgb *= vTone;' : ''}\n${o.paint || ''}`)
      .replace('#include <roughnessmap_fragment>', o.tone ? 'float roughnessFactor = max(.08, vMat.x);' : `#include <roughnessmap_fragment>\n${o.rough || ''}`)
      .replace('#include <metalnessmap_fragment>', o.tone ? 'float metalnessFactor = vMat.y;' : `#include <metalnessmap_fragment>\n${o.metal || ''}`)
      .replace('#include <emissivemap_fragment>', `vec3 neon = vBake + vAux.x * uClub + vAux.y * uRgb + spots(vP) * max(.15, vN.y * .7 + .3); totalEmissiveRadiance += diffuseColor.rgb * neon * (1. - metalnessFactor * .8);
 ${o.tone && !o.skin ? 'totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.5, .75, vMat.z) * 1.9;' : ''}
 ${o.glow ? `{ float l = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); totalEmissiveRadiance += diffuseColor.rgb * (smoothstep(.12, .8, l) * ${o.glow.toFixed(2)} + .06); }` : ''} ${o.shine || ''}`);
    if (o.mirror) mirror(s, o.mirror);
  }; m.customProgramCacheKey = () => 'ug' + JSON.stringify([o.each, o.skin, o.tone, o.glow, o.mirror, o.uv, o.paint, o.shine, o.rough, o.metal, o.head]); return m;
}

/* ---------- the plan (metres, x east, z south, the lift door is at 0,0) ---------- */
/** Where you may walk: [x0, x1, z0, z1]. Passages reach into both rooms. */
export const ROOMS = {
  cab:[-1.2, 1.2, -2.7, .75], lobby:[-5, 5, 0, 10], gate:[-2.4, 2.4, 9.3, 12.7], club:[-16, 16, 12, 44], westway:[-18.7, -15.3, 22, 30], casino:[-50, -18, 8, 44], eastway:[15.3, 18.7, 22, 30], pool:[18, 54, 8, 44],
  suiteway:[25, 28, 43.3, 46.7], suite:[18, 40, 46, 62], kartway:[-36.5, -31.5, 43.3, 49.7], pits:[-54, -8, 48, 54.9],
};
export const zoneAt = (x, z) => z < 11 && Math.abs(x) < 6 ? 'lobby' : z > 45 ? x > 16.5 ? 'suite' : 'kart' : x < -17 ? 'casino' : x > 17 ? 'pool' : 'club';
/** What can be seen from where. */
export const SEES = { lobby:['lobby', 'club'], club:['club', 'lobby', 'casino', 'pool'], casino:['casino', 'club', 'kart', 'pool'], pool:['pool', 'club', 'suite', 'casino'], suite:['suite', 'pool'], kart:['kart', 'casino'] };
/** The openings between rooms: [a, b, x, z, half width, side it runs along]. */
export const GAPS = [['lobby', 'club', 0, 11, 2.4, 'x', 1], ['casino', 'club', -17, 26, 4, 'z', 1], ['club', 'pool', 17, 26, 4, 'z', 1], ['pool', 'suite', 26.5, 45, 1.5, 'x', 1], ['casino', 'kart', -34, 46, 2.5, 'x', 2]];
/** Which rooms can be seen now, looking along lx, lz. */
export function seen(zone, x, z, lx, lz, out) {
  out.length = 0; out.push(zone); const ahead = (gx, gz) => { const dx = gx - x, dz = gz - z, d = Math.hypot(dx, dz); return d < 1.5 || dx * lx + dz * lz > .42 * d; };
  for (const [a, b, gx, gz, w, s, deep] of GAPS) if (a === zone || b === zone) { const X = s === 'x' ? w : 0, Z = s === 'z' ? w : 0; const t = s === 'x' ? z - gz : x - gx, c = s === 'x' ? gx : gz, o = s === 'x' ? x : z; if (Math.abs(t) > deep + .5) { const k = (Math.abs(t) + deep) / (Math.abs(t) - deep), e = o + (c - w - o) * k, f = o + (c + w - o) * k; if (Math.max(e, c - w) > Math.min(f, c + w)) continue; } if (ahead(gx, gz) || ahead(gx - X, gz - Z) || ahead(gx + X, gz + Z)) out.push(a === zone ? b : a); }
  // through the club from the casino to the pool, and back
  if ((zone === 'casino' || zone === 'pool') && out.includes('club')) { const s = zone === 'casino' ? 1 : -1, k = (17 * s - x) / (-17 * s - x), a = z + (22 - z) * k, b = z + (30 - z) * k; if (Math.max(a, 22) < Math.min(b, 30)) out.push(zone === 'casino' ? 'pool' : 'casino'); } return out;
}
export const HIGH = { lobby:4, club:9, casino:5.5, pool:7, suite:4.2, kart:8 };
const HALL = [-70, 16, 48, 112];

const PINK = [1, .12, .62], CYAN = [.08, .72, 1], AMBER = [1, .55, .16], GOLD = [1, .7, .32], VIOLET = [.5, .16, 1], WHITE = [1, .92, .82], AQUA = [.05, .85, .95];
/** Neon that lights the rooms: [zone, x, y, z, colour, strength, kind]. kind 1 moves with the show, 2 is the bedroom light. */
export function lamps(track) {
  const L = []; const add = (z, x, y, zz, c, s, k = 0) => L.push([z, x, y, zz, c, s, k]);
  for (const x of [-3.4, 3.4]) for (const z of [2, 5, 8]) add('lobby', x, 3.6, z, GOLD, 2.2); add('lobby', 0, 3.8, 4, WHITE, 2.4);
  for (const x of [-14.6, 14.6]) for (const z of [15, 21, 31, 38]) add('club', x, 3.2, z, x < 0 ? PINK : CYAN, 5); for (const [x, z] of [[-6, 24], [6, 24], [-6, 36], [6, 36], [0, 30]]) add('club', x, 7.4, z, WHITE, 6.5, 1); add('club', 0, 5, 41, VIOLET, 9); add('club', 0, 5, 40, WHITE, 6, 1); add('club', 0, 1.2, 30, WHITE, 1.3, 1); add('club', 0, 4.5, 15, AMBER, 3);
  for (const x of [-45, -37, -29, -22]) for (const z of [15, 24, 34]) add('casino', x, 3.9, z, GOLD, 6.4); for (const z of [12, 20, 32, 40]) add('casino', -49, 2.6, z, PINK, 2.6); for (const x of [-44, -36, -28]) add('casino', x, 2.4, 9.4, AMBER, 4.4); add('casino', -25, 2.4, 42.6, CYAN, 2.4); add('casino', -43, 2.4, 42.6, VIOLET, 2.6);
  for (const x of [27, 35, 43]) for (const z of [17, 25, 33]) add('pool', x, .5, z, AQUA, 5.4); for (const x of [20, 52]) for (const z of [12, 20, 28, 36, 42]) add('pool', x, 4.4, z, x < 30 ? AMBER : PINK, 3.4); for (const x of [28, 36, 44]) add('pool', x, 3.4, 9, AMBER, 3.2), add('pool', x, 3.8, 42.8, VIOLET, 3.2);
  for (const [x, z] of [[21, 48], [29, 48], [38, 48], [38, 60], [29, 60], [20, 60]]) add('suite', x, 3.6, z, WHITE, 5.5, 2); add('suite', 22, 1.5, 57, AMBER, 1.6); add('suite', 35, 3.6, 53, WHITE, 6); add('suite', 22.7, 3.4, 57, WHITE, 5); add('suite', 22, 3.4, 52, GOLD, 4); add('suite', 35.8, 2.8, 48.6, AMBER, 3.4); add('suite', 29, 3.4, 54, WHITE, 2.4); add('suite', 24, 1.4, 58, AMBER, 1.4);
  for (let x = -62; x <= 6; x += 11) for (let z = 57; z < 110; z += 11) add('kart', x, 6.6, z, (x + z & 1) ? WHITE : [.62, .8, 1], 15); for (const x of [-48, -34, -20]) add('kart', x, 3.4, 50, AMBER, 4);
  track.each((x, z, nx, nz, i) => { if (i % 9 === 0) { add('kart', x + nx * 4.4, .7, z + nz * 4.4, i / 9 % 2 ? CYAN : PINK, 1.5); add('kart', x - nx * 4.4, .7, z - nz * 4.4, i / 9 % 2 ? PINK : CYAN, 1.5); } });
  return L;
}
/** The neon at one spot: fills out[0..4] = rgb, show, bedroom. */
export function shine(L, zone, x, y, z, nx, ny, nz, out) {
  out[0] = out[1] = out[2] = .035; out[3] = out[4] = 0; for (const [zn, lx, ly, lz, c, s, k] of L) { if (zn !== zone) continue; const dx = lx - x, dy = ly - y, dz = lz - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 240) continue; const d = Math.sqrt(d2) + .01, f = nx || ny || nz ? Math.max(.1, .22 + .78 * (dx * nx + dy * ny + dz * nz) / d) : .6, p = s * f / (1.4 + d2 * .55) * (1 - d2 / 240); if (k === 1) out[3] += p * .8; else if (k === 2) out[4] += p; else { out[0] += c[0] * p; out[1] += c[1] * p; out[2] += c[2] * p; } } return out;
}

/** Collects flat pieces by material and room, then makes one mesh of each. */
export function builder(L) {
  const m = new Map(), get = k => { if (!m.has(k)) m.set(k, { p:[], n:[], u:[], i:[] }); return m.get(k); };
  const B = {
    get, m,
    /** A flat piece from corner o along a and b, cut in cells so the light can change over it. uv = [u0, v0, u1, v1]. */
    quad(zone, mat, o, a, b, uv = [0, 0, 1, 1], cell = 1.6) {
      const q = get(zone + '|' + mat), la = Math.hypot(...a), lb = Math.hypot(...b), na = cell ? Math.max(1, Math.round(la / cell)) : 1, nb = cell ? Math.max(1, Math.round(lb / cell)) : 1, n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n), s = q.p.length / 3;
      for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const f = i / na, g = j / nb; q.p.push(o[0] + a[0] * f + b[0] * g, o[1] + a[1] * f + b[1] * g, o[2] + a[2] * f + b[2] * g); q.n.push(n[0] / l, n[1] / l, n[2] / l); q.u.push(uv[0] + (uv[2] - uv[0]) * f, uv[1] + (uv[3] - uv[1]) * g); }
      for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const c = s + j * (na + 1) + i; q.i.push(c, c + 1, c + na + 2, c, c + na + 2, c + na + 1); }
    },
    /** A box standing at x, y (its foot), z. skip: faces left out, of 'xXzZyY'. */
    box(zone, mat, x, y, z, w, h, d, { a = 0, skip = 'y', uv = 1, cell = 1.6 } = {}) {
      const c = Math.cos(a), s = Math.sin(a), P = (px, py, pz) => [x + px * c + pz * s, y + py, z - px * s + pz * c], D = (px, py, pz) => [px * c + pz * s, py, -px * s + pz * c], W = w / 2, E = d / 2, t = uv;
      if (!skip.includes('Z')) B.quad(zone, mat, P(-W, 0, E), D(w, 0, 0), [0, h, 0], [0, 0, w * t, h * t], cell); if (!skip.includes('z')) B.quad(zone, mat, P(W, 0, -E), D(-w, 0, 0), [0, h, 0], [0, 0, w * t, h * t], cell);
      if (!skip.includes('X')) B.quad(zone, mat, P(W, 0, E), D(0, 0, -d), [0, h, 0], [0, 0, d * t, h * t], cell); if (!skip.includes('x')) B.quad(zone, mat, P(-W, 0, -E), D(0, 0, d), [0, h, 0], [0, 0, d * t, h * t], cell);
      if (!skip.includes('Y')) B.quad(zone, mat, P(-W, h, E), D(w, 0, 0), D(0, 0, -d), [0, 0, w * t, d * t], cell); if (!skip.includes('y')) B.quad(zone, mat, P(-W, 0, -E), D(w, 0, 0), D(0, 0, d), [0, 0, w * t, d * t], cell);
    },
    /** A round piece: a stage, a ring of light. */
    tube(zone, mat, x, y, z, r, h, { n = 40, top = true, uv = 1, out = 1 } = {}) {
      const q = get(zone + '|' + mat), s = q.p.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, c = Math.cos(a), e = Math.sin(a); for (const g of [0, 1]) { q.p.push(x + c * r, y + g * h, z + e * r); q.n.push(c * out, 0, e * out); q.u.push(i / n * r * 6.28 * uv, g * h * uv); } } for (let i = 0; i < n; i++) { const c = s + i * 2; if (out > 0) q.i.push(c, c + 1, c + 2, c + 2, c + 1, c + 3); else q.i.push(c, c + 2, c + 1, c + 2, c + 3, c + 1); }
      if (top) B.disc(zone, mat, x, y + h, z, r, { n, uv });
    },
    disc(zone, mat, x, y, z, r, { n = 40, uv = 1, r0 = 0 } = {}) { const q = get(zone + '|' + mat), s = q.p.length / 3; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, c = Math.cos(a), e = Math.sin(a); for (const k of [r0, r]) { q.p.push(x + c * k, y, z + e * k); q.n.push(0, 1, 0); q.u.push(c * k * uv, e * k * uv); } } for (let i = 0; i < n; i++) { const c = s + i * 2; q.i.push(c, c + 2, c + 1, c + 1, c + 2, c + 3); } },
    /** A wall with openings. side 'x' or 'z': the wall stands at that value; dir 1/-1: where it looks. holes: [[a0, a1, top]…]. */
    wall(zone, mat, side, at, dir, a0, a1, y0, y1, holes = [], uv = [.25, .25]) {
      const piece = (p, q, r, s) => { if (q - p < .01 || s - r < .01) return; const w = q - p, U4 = [p * uv[0], r * uv[1], q * uv[0], s * uv[1]]; if (side === 'z') dir > 0 ? B.quad(zone, mat, [p, r, at], [w, 0, 0], [0, s - r, 0], U4) : B.quad(zone, mat, [q, r, at], [-w, 0, 0], [0, s - r, 0], U4); else dir > 0 ? B.quad(zone, mat, [at, r, q], [0, 0, -w], [0, s - r, 0], U4) : B.quad(zone, mat, [at, r, p], [0, 0, w], [0, s - r, 0], U4); };
      let a = a0; for (const [h0, h1, top] of holes) { piece(a, h0, y0, y1); piece(h0, h1, Math.max(y0, top), y1); a = h1; } piece(a, a1, y0, y1);
    },
    /** A curtain in folds between two points. */
    drape(zone, mat, x0, z0, x1, z1, y0, y1) { const q = get(zone + '|' + mat), s = q.p.length / 3, l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(12, Math.round(l * 18)), dx = (x1 - x0) / l, dz = (z1 - z0) / l; for (let i = 0; i <= n; i++) { const u = i / n * l, a = u * 21 + Math.sin(u * 5) * .8, o = Math.sin(a) * .07, t = Math.cos(a) * 1.2, k = 1 / Math.hypot(1, t); for (const g of [0, .5, 1]) { q.p.push(x0 + dx * u + dz * o * (1.25 - g * .5), y0 + (y1 - y0) * g, z0 + dz * u - dx * o * (1.25 - g * .5)); q.n.push((dz - dx * t) * k, 0, (-dx - dz * t) * k); q.u.push(u * .8, (y1 - y0) * g * .8); } } for (let i = 0; i < n; i++) for (const g of [0, 1]) { const c = s + i * 3 + g; q.i.push(c, c + 1, c + 3, c + 3, c + 1, c + 4); } },
    floor(zone, mat, x0, x1, z0, z1, y, uv = .25, up = 1) { up > 0 ? B.quad(zone, mat, [x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], [x0 * uv, -z1 * uv, x1 * uv, -z0 * uv]) : B.quad(zone, mat, [x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], [x0 * uv, z0 * uv, x1 * uv, z1 * uv]); },
    done(M, groups) {
      const o = [0, 0, 0, 0, 0]; for (const [k, q] of m) { const [zone, mat] = k.split('|'), g = new THREE.BufferGeometry(), N = q.p.length / 3, bake = new Float32Array(N * 3), aux = new Float32Array(N * 2); const plain = M[mat].plain; if (!plain) for (let i = 0; i < N; i++) { shine(L, zone, q.p[i * 3], q.p[i * 3 + 1], q.p[i * 3 + 2], q.n[i * 3], q.n[i * 3 + 1], q.n[i * 3 + 2], o); bake.set([o[0], o[1], o[2]], i * 3); aux.set([o[3], o[4]], i * 2); }
        g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2)); if (!plain) { g.setAttribute('bake', new THREE.BufferAttribute(bake, 3)); g.setAttribute('aux', new THREE.BufferAttribute(aux, 2)); } g.setIndex(q.i); const mesh = new THREE.Mesh(g, M[mat]); mesh.name = k; mesh.matrixAutoUpdate = false; if (M[mat].transparent) mesh.renderOrder = 2; groups[zone].add(mesh); } m.clear();
    },
  }; return B;
}

/** Everything that is painted. S: the signs picture and where each sign is in it. */
export const SIGN = { mandiraya:[0, 0, 620, 480], stakes:[624, 0, 620, 400], jackpot:[1248, 0, 780, 440], club:[0, 490, 600, 600], bar:[624, 410, 620, 420], tv:[1250, 450, 640, 360], board:[1250, 820, 640, 300], book:[624, 840, 300, 640], vault:[0, 1100, 560, 600], fall:[940, 1130, 620, 560], rug:[1570, 1130, 420, 600], lift:[570, 1486, 360, 560], kbd:[940, 1700, 100, 400] };
export const signUv = (n, x0 = 0, x1 = 1) => { const [x, y, w, h] = SIGN[n]; return [(x + 1 + (w - 2) * x0) / 2048, 1 - (y + h - 1) / 2048, (x + 1 + (w - 2) * x1) / 2048, 1 - (y + 1) / 2048]; };
export async function materials() {
  const [floor, slats, dance, wave, caust, signs, atlas, carpet, cloth, parquet] = await Promise.all([pic('ug_floor'), pic('ug_slats'), pic('ug_dance'), pic('ug_wave', THREE.MirroredRepeatWrapping), pic('ug_caust', THREE.MirroredRepeatWrapping), pic('ug_signs', THREE.ClampToEdgeWrapping), pic('ug_atlas', THREE.ClampToEdgeWrapping), pic('carpet5'), pic('cloth5'), pic('parquet')]);
  slats.wrapS = THREE.MirroredRepeatWrapping; atlas.flipY = false; atlas.generateMipmaps = signs.generateMipmaps = true; const S = (c, r, e, m = 0, map = null) => new THREE.MeshStandardMaterial({ color:c, roughness:r, metalness:m, map, envMapIntensity:e }), wet = 'vN.y > .6 ? .16 + .1 * smoothstep(.02, .2, diffuseColor.r) : .0';
  const glow = (c, k = 2.4) => { const m = new THREE.MeshBasicMaterial({ color:new THREE.Color(...c).multiplyScalar(k), fog:true }); m.plain = true; return m; };
  const add = (frag, uniforms = {}, side = THREE.DoubleSide) => { const m = new THREE.ShaderMaterial({ uniforms:{ ...U, ...uniforms }, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side, vertexShader:'varying vec2 vU; varying vec3 vP; void main() { vU = uv; vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n p = modelMatrix * p; vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader:`uniform float uT, uBeat, uShow; uniform vec3 uClub, uRgb; varying vec2 vU; varying vec3 vP; ${frag}` }); m.plain = true; return m; };
  const M = {
    floor:lit(S(0xffffff, .16, .5, 0, floor), { rough:'roughnessFactor = mix(.24, .36, smoothstep(.05, .3, diffuseColor.r));', metal:'metalnessFactor = smoothstep(.1, .3, diffuseColor.r) * .8;', mirror:wet }),
    marble:lit(S(0xb8b8b8, .2, .8, 0, floor), { rough:'roughnessFactor = .2;', metal:'metalnessFactor = smoothstep(.1, .3, diffuseColor.r) * .8;' }),
    slats:lit(S(0xffffff, .6, .5, 0, slats), { glow:1.5 }), velvet:lit(S(0x8a1840, .95, .2, 0, cloth)), plum:lit(S(0x5a1a52, .8, .3)), wine:lit(S(0x7a0f2c, .8, .3)), navy:lit(S(0x34346e, .95, .2, 0, cloth)), carpet:lit(S(0x7a3040, 1, .1, 0, carpet)), wood:lit(S(0x80705e, .5, .5, 0, parquet)),
    dark:lit(S(0x0b0b0f, .55, .5)), black:lit(S(0x060608, .22, .9)), gold:lit(S(0xb8925e, .3, 1.5, .8)), stone:lit(S(0x55555f, .8, .3)), white:lit(S(0xc8c4bc, .6, .3)),
    asphalt:lit(S(0x17181c, .5, .6), { paint:'{ float q = fract(sin(dot(floor(vP.xz * 26.), vec2(12.9898, 78.233))) * 43758.5); diffuseColor.rgb *= .75 + q * .5; }', mirror:'vN.y > .6 ? .10 : 0.' }),
    tiles:lit(S(0x0a4a58, .2, .7), { paint:'{ vec2 g = abs(vN.y) > .5 ? vP.xz : abs(vN.x) > .5 ? vP.zy : vP.xy; vec2 c = floor(g * 9.), f = fract(g * 9.); float q = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5); diffuseColor.rgb *= (.55 + q * .9) * smoothstep(0., .09, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y))); if (q > .93) diffuseColor.rgb = vec3(.75, .5, .18); }', head:'uniform sampler2D uCau;\n', uniforms:{ uCau:{ value:caust } }, shine:'{ vec3 c = texture2D(uCau, vP.xz * .16 + uT * vec2(.012, .017)).rgb * texture2D(uCau, vP.xz * .13 - uT * vec2(.015, .01) + .4).rgb; totalEmissiveRadiance += c * vec3(.7, 1.3, 1.5) * 2.4 * step(vP.y, .02) + vec3(.0, .06, .075); }' }),
    ripple:lit(S(0x10161c, .6, .4), { head:'uniform sampler2D uCau;\n', uniforms:{ uCau:{ value:caust } }, shine:'{ vec3 c = texture2D(uCau, vP.xz * .11 + uT * vec2(.012, .017)).rgb * texture2D(uCau, vP.xz * .09 - uT * vec2(.015, .01) + .4).rgb; float d = smoothstep(18., 4., distance(vP.xz, vec2(35., 25.))); totalEmissiveRadiance += c * vec3(.1, .62, .7) * (.25 + d * 1.5); }' }),
    sign:lit(new THREE.MeshStandardMaterial({ map:signs, roughness:.4, envMapIntensity:.5, alphaTest:.4 }), { glow:2 }), paper:lit(new THREE.MeshStandardMaterial({ map:signs, roughness:.8, envMapIntensity:.3 }), { glow:.35 }),
    fall:lit(new THREE.MeshStandardMaterial({ map:signs, roughness:.3, envMapIntensity:.5 }), { glow:.55, shine:'{ vec2 q = vec2(vP.z * 5.5, vP.y * .55 + uT * 1.9); vec2 i = floor(q), f = fract(q); float a = fract(sin(i.x * 41.3 + i.y * 7.1) * 437.5), s = smoothstep(.5, 0., abs(f.x - .5)) * smoothstep(0., .3, f.y) * smoothstep(1., .5, f.y) * step(.55, a); totalEmissiveRadiance += diffuseColor.rgb * s * 1.6; }' }),
    dance:lit(S(0xffffff, .18, .7, 0, dance), { shine:'{ vec2 c = floor(vec2(vP.x + 6., vP.z - 24.) / 1.3333); float q = fract(sin(dot(c, vec2(3.17, 7.31)) + floor(uShow > .5 ? uT * 2.0667 : 0.) * 1.7) * 91.7), l = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); totalEmissiveRadiance += diffuseColor.rgb * (.18 + (q > .45 ? .85 : .16) * (.4 + uBeat * .8) * uShow) * smoothstep(.08, .7, l) + diffuseColor.rgb * .12; }', mirror:'.14' }),
    kerbr:lit(S(0x9c1420, .7, .3)), kerbw:lit(S(0xcfcac0, .7, .3)), cyan:glow([.1, .8, 1]), pink:glow([1, .12, .6]), amber:glow([1, .55, .16], 2), warm:glow([1, .74, .42], 1.7), violet:glow([.5, .2, 1]), red:glow([1, .08, .05]), lamp:glow([1, .95, .88], 1.8),
    show:add('void main() { gl_FragColor = vec4(uClub * 2.4 * (.3 + uBeat), 1.); }'), rgb:add('void main() { gl_FragColor = vec4(uRgb * 1.8, 1.); }'),
    // the wall of light behind the DJ: your wave picture, with bars that jump to the music
    screen:add(`uniform sampler2D uWave; void main() { vec2 u = vU; float b = uBeat * uShow; vec2 w = vec2(u.x * .9 + uT * .035, .5 + (u.y - .52) / (.8 + b * .55)); vec3 c = texture2D(uWave, w).rgb; c = pow(max(c - .1, 0.), vec3(1.25)) * 2.6; vec2 w2 = vec2(u.x * .7 - uT * .05 + .3, .5 - (u.y - .52) / (1.1 + b * .4)); c += pow(max(texture2D(uWave, w2).rgb - .12, 0.), vec3(1.4)) * 1.2;
 float n = 44., i = floor(u.x * n), m = abs(i / n - .5) * 2., h = uShow * (.1 + (.42 - .22 * m) * (.35 + .65 * b) * (.5 + .5 * sin(i * 1.9 + uT * 7.)) * (.6 + .4 * sin(i * .7 - uT * 4.3))); float y = u.y * 26.; float on = step(u.y, h) * step(.18, fract(u.x * n)) * step(.22, fract(y)); vec3 k = mix(vec3(.05, .8, 1.), vec3(1., .1, .6), u.y * 2.2); c += k * on * 1.5; vec2 d = fract(u * vec2(256., 96.)) - .5; c *= .75 + .5 * smoothstep(.5, .1, length(d)); gl_FragColor = vec4(c + vec3(.012, .01, .02), 1.); }`, { uWave:{ value:wave } }, THREE.FrontSide),
    beam:add('void main() { float a = pow(1. - vU.y, 1.5) * smoothstep(0., .12, 1. - vU.y); gl_FragColor = vec4(uClub * a * .16 * uShow * (.4 + uBeat), 1.); }'),
    haze:add('float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); } void main() { float a = n(vP.xz * .5 + uT * .16) * n(vP.xz * 1.1 - uT * .12 + 7.); float e = smoothstep(0., .18, vU.x) * smoothstep(1., .82, vU.x) * smoothstep(0., .18, vU.y) * smoothstep(1., .82, vU.y); gl_FragColor = vec4(mix(vec3(.3, .1, .4), uClub, .6) * a * e * .3, 1.); }'),
    glass:new THREE.MeshStandardMaterial({ color:0x20262c, roughness:.06, metalness:0, transparent:true, opacity:.24, envMapIntensity:2.2, side:THREE.DoubleSide, depthWrite:false }),
    // baked props: one material for all of them
    prop:lit(new THREE.MeshStandardMaterial({ map:atlas, envMapIntensity:1.05 }), { each:true, tone:true }), propGlass:lit(new THREE.MeshStandardMaterial({ map:atlas, envMapIntensity:2.4, transparent:true, opacity:.42, depthWrite:false }), { each:true, tone:true }),
  }; M.glass.plain = M.dance.plain = false; M.glass.plain = true; M.screen.transparent = false; M.screen.blending = THREE.NoBlending; M.screen.depthWrite = true; M.atlas = atlas; M.caust = caust; return M;
}
/** The same props, but the blue body gets another colour. */
export const painted = (M, c) => lit(new THREE.MeshStandardMaterial({ map:M.atlas, envMapIntensity:1.2 }), { each:true, tone:true, uniforms:{ uPaint:{ value:new THREE.Color(...c) } }, head:'uniform vec3 uPaint;\n', paint:'{ float b = diffuseColor.b - max(diffuseColor.r, diffuseColor.g) * 1.15; diffuseColor.rgb = mix(diffuseColor.rgb, uPaint * (.25 + diffuseColor.b), smoothstep(.02, .12, b)); }' });

/** Builds the fixed parts of all rooms. */
export function rooms(B, track) {
  const H = HIGH, up = [.25, .25];
  /* ---- the lobby in front of the lift ---- */
  B.floor('lobby', 'floor', -5, 5, 0, 10, 0); B.floor('lobby', 'dark', -5, 5, 0, 10, H.lobby, .25, -1); B.wall('lobby', 'marble', 'z', 0, 1, -5, 5, 0, H.lobby, [[-1.05, 1.05, 2.5]]); B.wall('lobby', 'slats', 'x', -5, 1, 0, 10, 0, H.lobby, [], [.5, .25]); B.wall('lobby', 'slats', 'x', 5, -1, 0, 10, 0, H.lobby, [], [.5, .25]); B.wall('lobby', 'marble', 'z', 10, -1, -5, 5, 0, H.lobby, [[-2.4, 2.4, 3.2]]);
  for (const x of [-4.9, 4.9]) B.box('lobby', 'warm', x, 3.88, 5, .06, .05, 9.8, { skip:'', cell:0 }); B.box('lobby', 'warm', 0, 3.88, .1, 9.8, .05, .06, { skip:'', cell:0 }); for (const x of [-1.16, 1.16]) B.box('lobby', 'gold', x, 0, .06, .22, 2.6, .14); B.box('lobby', 'gold', 0, 2.5, .06, 2.54, .22, .14, { skip:'' }); B.quad('lobby', 'carpet', [-1.3, .012, 9.9], [2.6, 0, 0], [0, 0, -9.5], [0, 0, 1.3, 4.6]);
  B.quad('lobby', 'sign', [-1.15, 1.2, 9.93].map((v, i) => i ? v : 4.7), [-1.75, 0, 0], [0, 1.36, 0], signUv('mandiraya'), 0); B.quad('lobby', 'sign', [-2.95, 1.2, 9.93], [-1.75, 0, 0], [0, 1.36, 0], signUv('mandiraya'), 0);
  // the gate between lobby and club
  B.floor('lobby', 'floor', -2.4, 2.4, 10, 12, 0); B.floor('lobby', 'dark', -2.4, 2.4, 10, 12, 3.2, .25, -1); B.wall('lobby', 'slats', 'x', -2.4, 1, 10, 12, 0, 3.2, [], [.5, .31]); B.wall('lobby', 'slats', 'x', 2.4, -1, 10, 12, 0, 3.2, [], [.5, .31]);
  /* ---- the club ---- */
  B.floor('club', 'floor', -16, 16, 12, 44, 0); B.floor('club', 'dark', -16, 16, 12, 44, H.club, .25, -1); B.wall('club', 'slats', 'z', 12, 1, -16, 16, 0, H.club, [[-2.4, 2.4, 3.2]], [.4, 1 / 9]); B.wall('club', 'slats', 'x', -16, 1, 12, 44, 0, H.club, [[22, 30, 4]], [.4, 1 / 9]); B.wall('club', 'slats', 'x', 16, -1, 12, 44, 0, H.club, [[22, 30, 4]], [.4, 1 / 9]); B.wall('club', 'dark', 'z', 44, -1, -16, 16, 0, H.club);
  B.box('club', 'gold', 0, 0, 30, 12.5, .1, 12.5); B.quad('club', 'dance', [-6, .125, 36], [12, 0, 0], [0, 0, -12], [0, 0, 3, 3]); for (const [x, z, w, d] of [[0, 23.8, 12.6, .07], [0, 36.2, 12.6, .07], [-6.27, 30, .07, 12.4], [6.27, 30, .07, 12.4]]) B.box('club', 'show', x, .02, z, w, .09, d, { cell:0 });
  // the DJ stage, its round front, and the wall of light
  B.box('club', 'black', 0, 0, 41.6, 13, 1.05, 4.8, { cell:1 }); B.box('club', 'gold', 0, 1.05, 39.22, 13, .05, .1, { skip:'' }); B.box('club', 'pink', 0, .3, 39.17, 12.6, .035, .03, { skip:'', cell:0 }); B.box('club', 'cyan', 0, .72, 39.17, 12.6, .035, .03, { skip:'', cell:0 }); { const n = 14, R = 17; for (let i = 0; i < n; i++) { const a = (i / n - .5) * .98, b = ((i + 1) / n - .5) * .98, x0 = -Math.sin(a) * R, x1 = -Math.sin(b) * R, z0 = 27 - .4 + Math.cos(a) * R, z1 = 27 - .4 + Math.cos(b) * R; B.quad('club', 'screen', [x0, 1.7, z0], [x1 - x0, 0, z1 - z0], [0, 5.6, 0], [i / n, 0, (i + 1) / n, 1], 0); } }
  for (const [x, z] of PODIUM) { B.tube('club', 'black', x, 0, z, 1.15, .62, { uv:.5 }); B.tube('club', 'show', x, .5, z, 1.17, .06, { top:false }); B.tube('club', 'gold', x, .6, z, 1.18, .05); B.disc('club', 'black', x, .655, z, 1.06, { uv:.5 }); }
  // roof beams with lamps, neon lines, the club sign
  for (const z of [18, 25, 32, 39]) { for (const y of [7.9, 8.3]) for (const d of [-.2, .2]) B.box('club', 'dark', 0, y, z + d, 30, .06, .06, { skip:'', cell:6 }); for (let x = -14; x < 15; x += 1) B.box('club', 'dark', x, 7.9, z, .04, .46, .04, { cell:0 }); } for (const [x, m] of [[-15.9, 'pink'], [15.9, 'cyan']]) for (const y of [4.3, 8.8]) B.box('club', m, x, y, 28, .05, .06, 31.6, { skip:'', cell:0 }); B.box('club', 'violet', 0, 8.8, 12.1, 31.6, .06, .05, { skip:'', cell:0 });
  B.quad('club', 'sign', [-1.9, 4.1, 12.12], [3.8, 0, 0], [0, 3.8, 0], signUv('club'), 0); for (const [x, d] of [[-15.88, 1], [15.88, -1]]) B.quad('club', 'sign', [x, 4.55, 26 + d * 1.6], [0, 0, -3.2 * d], [0, 1.9, 0], signUv(d > 0 ? 'stakes' : 'bar'), 0);
  for (const s of [-1, 1]) for (const [a, b] of [[13.2, 14.6], [18.4, 21.6], [30.5, 31.6], [35, 36.2], [39.8, 41.4]]) s < 0 ? B.drape('club', 'wine', -15.75, b, -15.75, a, 0, 4.2) : B.drape('club', 'wine', 15.75, a, 15.75, b, 0, 4.2);
  B.floor('club', 'haze', -12, 12, 20, 40, .42, .25); B.floor('club', 'haze', -14, 14, 16, 42, .95, .25);
  for (const [zone, x0, x1] of [['casino', -18, -16], ['pool', 16, 18]]) { B.floor(zone, 'floor', x0, x1, 22, 30, 0); B.floor(zone, 'dark', x0, x1, 22, 30, 4, .25, -1); B.wall(zone, 'marble', 'z', 22, 1, x0, x1, 0, 4); B.wall(zone, 'marble', 'z', 30, -1, x0, x1, 0, 4); for (const z of [22.08, 29.92]) B.box(zone, 'warm', (x0 + x1) / 2, 3.9, z, 2, .05, .06, { skip:'', cell:0 }); }
  /* ---- the casino ---- */
  B.floor('casino', 'floor', -50, -18, 8, 44, 0); B.quad('casino', 'carpet', [-47.5, .012, 40.5], [27, 0, 0], [0, 0, -26.5], [0, 0, 13.5, 13.2]); B.floor('casino', 'dark', -50, -18, 8, 44, H.casino, .25, -1); B.wall('casino', 'marble', 'z', 8, 1, -50, -18, 0, H.casino); B.wall('casino', 'velvet', 'x', -50, 1, 8, 44, 0, H.casino, [], [.5, .5]); B.wall('casino', 'velvet', 'x', -18, -1, 8, 44, 0, H.casino, [[22, 30, 4]], [.5, .5]); B.wall('casino', 'marble', 'z', 44, -1, -50, -18, 0, H.casino, [[-36.5, -31.5, 3.6]]);
  for (let z = 10; z < 44; z += 4) for (const x of [-49.9, -18.1]) if (x < -30 || z < 21 || z > 31) { B.box('casino', 'marble', x, 0, z, .3, H.casino, .7, { cell:1.4, uv:.4 }); for (const o of [-.38, .38]) B.box('casino', 'warm', x + (x < -30 ? .1 : -.1), .1, z + o, .05, H.casino - .5, .03, { skip:'', cell:0 }); } for (const [x0, x1, z0, z1] of [[-46, -22, 12, 40]]) { for (const [x, z, w, d] of [[(x0 + x1) / 2, z0, x1 - x0, .14], [(x0 + x1) / 2, z1, x1 - x0, .14], [x0, (z0 + z1) / 2, .14, z1 - z0], [x1, (z0 + z1) / 2, .14, z1 - z0]]) { B.box('casino', 'gold', x, 5.2, z, w, .3, d, { skip:'' }); B.box('casino', 'warm', x, 5.16, z, w, .035, d * .5, { skip:'', cell:0 }); } }
  for (const x of [-41, -28]) for (const z of [19, 34]) { B.box('casino', 'gold', x, 5.32, z, 5, .16, 5, { skip:'Y' }); B.box('casino', 'velvet', x, 5.3, z, 4.5, .04, 4.5, { skip:'Y' }); for (const [a, b, w, d] of [[0, 2.35, 4.7, .06], [0, -2.35, 4.7, .06], [2.35, 0, .06, 4.7], [-2.35, 0, .06, 4.7]]) B.box('casino', 'warm', x + a, 5.27, z + b, w, .04, d, { skip:'', cell:0 }); }
  B.quad('casino', 'sign', [-19.9 - 5, 3.05, 43.9].map((v, i) => i ? v : -42.6), [-3.6, 0, 0], [0, 2.02, 0], signUv('jackpot'), 0); B.quad('casino', 'sign', [-36.6, 3, 8.1], [3.2, 0, 0], [0, 2.1, 0], signUv('bar'), 0); B.quad('casino', 'sign', [-49.86, 2.5, 39.6], [0, 0, -3], [0, 1.95, 0], signUv('stakes'), 0); B.quad('casino', 'sign', [-31.7, 3.75, 43.9], [-4.6, 0, 0], [0, 1.6, 0], signUv('board'), 0);
  // the bottle walls: gold shelves lit from below
  for (const [zone, x0, x1, z, d] of BARS) { const w = x1 - x0; for (const y of [1.28, 1.72, 2.16]) { B.box(zone, 'gold', (x0 + x1) / 2, y, z, w, .035, .3, { skip:'' }); B.box(zone, 'warm', (x0 + x1) / 2, y + .036, z - .1 * d, w - .1, .012, .05, { skip:'', cell:0 }); } for (let i = 0; i <= Math.round(w / 2.1); i++) B.box(zone, 'gold', x0 + w * i / Math.round(w / 2.1), 1, z, .05, 1.7, .32, { skip:'', cell:0 }); B.box(zone, 'gold', (x0 + x1) / 2, 2.68, z, w + .1, .06, .36, { skip:'' }); }
  /* ---- the pool ---- */
  const P = POOL, ring = (y, x0, x1, z0, z1, X0, X1, Z0, Z1, mat, uv) => { B.floor('pool', mat, X0, X1, Z0, z0, y, uv); B.floor('pool', mat, X0, X1, z1, Z1, y, uv); B.floor('pool', mat, X0, x0, z0, z1, y, uv); B.floor('pool', mat, x1, X1, z0, z1, y, uv); };
  ring(0, P[0], P[1], P[2], P[3], 18, 54, 8, 44, 'floor', .25); B.floor('pool', 'ripple', 18, 54, 8, 44, H.pool, .25, -1); for (const x of [23.6, 35, 46.4]) B.box('pool', 'cyan', x, 6.9, 26, .07, .05, 30, { skip:'', cell:0 }); B.wall('pool', 'marble', 'z', 8, 1, 18, 54, 0, H.pool); B.wall('pool', 'marble', 'z', 44, -1, 18, 54, 0, H.pool, [[25, 28, 3]]); B.wall('pool', 'marble', 'x', 18, 1, 8, 44, 0, H.pool, [[22, 30, 4]]); B.wall('pool', 'stone', 'x', 54, -1, 8, 44, 0, H.pool);
  B.floor('pool', 'tiles', P[0], P[1], P[2], P[3], -1.3, .5); for (const [s, at, d, a, b] of [['z', P[2], 1, P[0], P[1]], ['z', P[3], -1, P[0], P[1]], ['x', P[0], 1, P[2], P[3]], ['x', P[1], -1, P[2], P[3]]]) B.wall('pool', 'tiles', s, at, d, a, b, -1.3, 0); for (let i = 0; i < 6; i++) B.box('pool', 'tiles', P[0] + .3 + i * .6, -1.3, 25, .6, 1.12 - i * .2, 8, { cell:1 });
  for (const [x, z, w, d] of [[(P[0] + P[1]) / 2, P[2] - .15, P[1] - P[0] + .6, .3], [(P[0] + P[1]) / 2, P[3] + .15, P[1] - P[0] + .6, .3], [P[0] - .15, 25, .3, 22], [P[1] + .15, 25, .3, 22]]) B.box('pool', 'gold', x, 0, z, w, .05, d); for (const [x, z, w, d] of [[(P[0] + P[1]) / 2, P[2] + .03, P[1] - P[0], .05], [(P[0] + P[1]) / 2, P[3] - .03, P[1] - P[0], .05], [P[0] + .03, 25, .05, 22], [P[1] - .03, 25, .05, 22]]) B.box('pool', 'cyan', x, -.24, z, w, .06, d, { skip:'', cell:0 });
  for (let i = 0; i < 4; i++) B.quad('pool', 'fall', [53.92, 0, 11 + i * 7.6], [0, 0, 7.6], [0, 6.4, 0], signUv('fall'), 1.6); B.box('pool', 'black', 53.4, 0, 26, 1, .42, 30.6); B.box('pool', 'gold', 52.9, .4, 26, .12, .05, 30.6, { skip:'' }); for (const y of [6.7]) for (const z of [8.15, 43.85]) B.box('pool', z < 20 ? 'amber' : 'violet', 36, y, z, 35, .06, .05, { skip:'', cell:0 });
  // the bar you swim to, open to the pool on the west side
  B.box('pool', 'black', 46.8, 0, 25, 1, 1.02, 7, { uv:.25 }); B.box('pool', 'gold', 46.7, 1.02, 25, 1.3, .06, 7.3, { skip:'' }); B.box('pool', 'cyan', 46.27, .16, 25, .03, .05, 6.8, { skip:'', cell:0 }); B.box('pool', 'pink', 46.27, .86, 25, .03, .04, 6.8, { skip:'', cell:0 }); B.quad('pool', 'sign', [49.8, 2.55, 23.3], [0, 0, 3.4], [0, 2.3, 0], signUv('bar'), 0); B.box('pool', 'black', 49.88, 2.5, 25, .1, 2.4, 3.5, { skip:'' }); for (const z of [22.4, 27.6]) B.box('pool', 'gold', 49.9, 0, z, .14, 5.1, .14); B.box('pool', 'gold', 49.9, 5, 25, .14, .12, 5.3, { skip:'' });
  /* ---- the king's bedroom ---- */
  B.floor('suite', 'floor', 25, 28, 44, 46, 0); B.floor('suite', 'dark', 25, 28, 44, 46, 3, .25, -1); B.wall('suite', 'gold', 'x', 25, 1, 44, 46, 0, 3); B.wall('suite', 'gold', 'x', 28, -1, 44, 46, 0, 3); B.floor('suite', 'wood', 18, 40, 46, 62, 0, .4); B.floor('suite', 'dark', 18, 40, 46, 62, H.suite, .25, -1); B.wall('suite', 'marble', 'z', 46, 1, 18, 40, 0, H.suite, [[25, 28, 3]]); B.wall('suite', 'marble', 'z', 62, -1, 18, 40, 0, H.suite); B.drape('suite', 'plum', 19.2, 61.6, 18.2, 61.6, 0, 4); B.drape('suite', 'plum', 28.6, 61.6, 27, 61.6, 0, 4); B.drape('suite', 'plum', 39.8, 61.6, 37.4, 61.6, 0, 4); B.drape('suite', 'plum', 18.3, 61.4, 18.3, 59.2, 0, 4); B.drape('suite', 'plum', 18.3, 48.6, 18.3, 46.3, 0, 4); B.wall('suite', 'slats', 'x', 18, 1, 46, 62, 0, H.suite, [], [.5, 1 / 4.2]); B.wall('suite', 'marble', 'x', 40, -1, 46, 62, 0, H.suite);
  B.box('suite', 'dark', 29, 3.75, 54, 18, .12, 12, { skip:'Y' }); for (const [x, z, w, d] of [[29, 47.9, 18.4, .06], [29, 60.1, 18.4, .06], [19.9, 54, .06, 12.2], [38.1, 54, .06, 12.2]]) B.box('suite', 'rgb', x, 3.84, z, w, .07, d, { skip:'', cell:0 });
  B.quad('suite', 'paper', [20, .015, 60.6], [5.4, 0, 0], [0, 0, -7.6], signUv('rug'), 1.4); B.box('suite', 'black', 23, 0, 61.7, 7, 2.6, .3, { uv:.25 }); for (const x of [19.7, 26.3]) B.box('suite', 'rgb', x, .1, 61.5, .05, 2.4, .05, { skip:'', cell:0 }); B.quad('suite', 'sign', [18.12, 1.2, 55.2], [0, 0, -3.5], [0, 1.97, 0], signUv('tv'), 0);
  B.tube('suite', 'black', 34.6, 0, 55, 2.9, .3, { uv:.25, n:56 }); B.tube('suite', 'gold', 34.6, .27, 55, 2.93, .05, { top:false, n:56 }); B.tube('suite', 'rgb', 34.6, .08, 55, 2.92, .06, { top:false, n:56 }); B.tube('suite', 'gold', 34.6, 3.4, 55, 1.7, .1, { top:false }); B.tube('suite', 'gold', 34.6, 3.4, 55, 1.6, .1, { top:false, out:-1 }); B.disc('suite', 'gold', 34.6, 3.5, 55, 1.7, { r0:1.6 }); B.tube('suite', 'lamp', 34.6, 3.38, 55, 1.65, .03, { top:false });
  /* ---- the race hall ---- */
  B.floor('kart', 'floor', -36.5, -31.5, 44, 48, 0); B.floor('kart', 'dark', -36.5, -31.5, 44, 48, 3.6, .25, -1); B.wall('kart', 'gold', 'x', -36.5, 1, 44, 48, 0, 3.6); B.wall('kart', 'gold', 'x', -31.5, -1, 44, 48, 0, 3.6);
  const [x0, x1, z0, z1] = HALL; B.floor('kart', 'dark', x0, x1, z0, z1, -.02, .25); B.floor('kart', 'stone', -54, -8, 48, 55.7, 0, .25); B.floor('kart', 'dark', x0, x1, z0, z1, H.kart, .25, -1); B.wall('kart', 'stone', 'z', z0, 1, x0, x1, 0, H.kart, [[-36.5, -31.5, 3.6]]); B.wall('kart', 'stone', 'z', z1, -1, x0, x1, 0, H.kart); B.wall('kart', 'stone', 'x', x0, 1, z0, z1, 0, H.kart); B.wall('kart', 'stone', 'x', x1, -1, z0, z1, 0, H.kart);
  for (const [y, c] of [[1.2, 'pink'], [5.6, 'cyan']]) { B.box('kart', c, -27, y, z1 - .08, 85.6, .07, .05, { skip:'', cell:0 }); B.box('kart', c, x0 + .08, y, 80, .05, .07, 63.6, { skip:'', cell:0 }); B.box('kart', c, x1 - .08, y, 80, .05, .07, 63.6, { skip:'', cell:0 }); } for (let x = -64; x < 12; x += 11) { B.box('kart', 'dark', x, 7.3, 80, .3, .5, 64, { skip:'', cell:5 }); B.box('kart', 'lamp', x + 5.5, 7.55, 80, .16, .05, 58, { skip:'', cell:0 }); }
  for (const [x, z, a] of [[-30, 111.8, 0], [-58, 111.8, 0], [-4, 111.8, 0]]) B.quad('kart', 'sign', [x + 4, 2, z], [-8, 0, 0], [0, 3, 0], signUv('board'), 0), void a; B.quad('kart', 'sign', [-69.85, 2, 84], [0, 0, -7], [0, 2.8, 0], signUv('board'), 0);
  for (const x of [-54, -8]) B.box('kart', 'black', x, 0, 51.6, .2, 1.1, 7.2);
  track.build(B); void up;
}
/** Bottle walls: [room, x0, x1, z, looks to +z or -z]. */
export const BARS = [['casino', -41.6, -29, 8.28, 1], ['suite', 33.4, 38.2, 46.28, 1]];
export const PODIUM = [[-9, 38], [9, 38], [-9.4, 24.6], [9.4, 24.6]];
export const POOL = [24, 46, 14, 36];
