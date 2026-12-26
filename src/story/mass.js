// A busy town drawn in a few strokes: every look of person is one instanced mesh whose steps are stored in a picture, and every kind of vehicle is one instanced mesh.
import * as THREE from 'three';
import { photoCar } from './photocar.js';
import { wind } from './wind.js';

const PI = Math.PI, half = THREE.DataUtils.toHalfFloat;
/** Name of the pose: [first picture, how many]. */
const POSE = { walk:[0, 16], run:[16, 12], talk:[28, 10], idle:[38, 5], duck:[43, 1], sit:[44, 1], drive:[45, 1] }, ROWS = 46;
/** Colours of clothes. null keeps the real picture. */
export const DYE = [null, 0xe9e6dc, 0x9db8d4, 0x7f2f33, 0x2f5d50, 0xc98a2e, 0x34466e, 0xd7a7b0, 0x5b4a7a, null, 0x8fa36b, 0x24272c].map(h => h === null ? null : new THREE.Color(h));

/** What the police wear. */
const KHAKI = new THREE.Color(0xa89464);

/** How much of each point is shirt or dress, from the bones that move it. */
export function dyeable(g, bones, all) {
  if (g.attributes.aDye) return; if (g.attributes._dye) { g.setAttribute('aDye', g.attributes._dye); return; } const J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = J.count, o = new Float32Array(n), top = /chest|spine|clav|arm/, low = /hips|thigh|shin/, ok = bones.map(b => top.test(b.name) ? 1 : all && low.test(b.name) ? 1 : 0);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) s += W.getComponent(i, k) * ok[J.getComponent(i, k)]; o[i] = s; } g.setAttribute('aDye', new THREE.BufferAttribute(o, 1));
}
/** Dye that leaves skin alone. */
const cloths = { value:null };
/** Printed cloth: checks (green), leaves (blue) and golden flowers (red) in one picture. Each dye has its own print. */
export const printed = () => { if (!cloths.value) { const t = cloths.value = new THREE.Texture(); new THREE.ImageLoader().load('/story/cloth5.webp', i => { t.image = i; t.needsUpdate = true; }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 2; } return cloths; };
export const PRINTV = 'varying vec3 vPa; varying vec3 vPn;\n', PRINTF = PRINTV + 'uniform sampler2D uCloth;\n';
export const DYES = `{ vec3 c0 = diffuseColor.rgb; float up = max(c0.r, max(c0.g, c0.b)), lo = min(c0.r, min(c0.g, c0.b)), sat = (up - lo) / max(up, .001), skin = step(c0.g * 1.3, c0.r) * step(c0.b * 1.05, c0.g) * smoothstep(.36, .5, sat);
  vec2 pq = (abs(vPn.x) > abs(vPn.z) ? vPa.zy : vPa.xy) / .42; vec3 pr = texture2D(uCloth, pq).rgb; float pk = floor(fract(dot(vDye.rgb, vec3(7.3, 13.7, 23.1))) * 4.);
  float L = dot(c0, vec3(.3, .55, .15)); diffuseColor.rgb = mix(c0, (pk < .5 ? vDye.rgb * (.45 + pr.g) : pk < 1.5 ? mix(vDye.rgb, vec3(.05, .13, .05), pr.b * .75) : pk < 2.5 ? mix(vDye.rgb, vec3(.62, .42, .12), pr.r * .8) : vDye.rgb) * clamp(.28 + L * 1.7, .2, 1.15), vDye.a * (1. - skin)); }`;

/** Plays one body through all its poses and writes down where every point goes. */
function bake(h, woman) {
  const m = h.meshes[1], g = m.geometry, P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, pos = new Uint16Array(n * ROWS * 4), nor = new Int8Array(n * ROWS * 4), head = {}, v = new THREE.Vector3(), sk = m.skeleton, was = { t:h.t, seed:h.seed, phase:h.phase };
  dyeable(g, sk.bones, woman); h.reset(); h.root.position.set(0, 0, 0); h.root.rotation.set(0, 0, 0); h.root.scale.setScalar(1); h.seed = 1.1; const p0 = new Float32Array(n * 3), n0 = new Float32Array(n * 3), ji = new Uint16Array(n * 4), wi = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { p0[i * 3] = P.getX(i); p0[i * 3 + 1] = P.getY(i); p0[i * 3 + 2] = P.getZ(i); n0[i * 3] = N.getX(i); n0[i * 3 + 1] = N.getY(i); n0[i * 3 + 2] = N.getZ(i); for (let k = 0; k < 4; k++) { ji[i * 4 + k] = J.getComponent(i, k); wi[i * 4 + k] = W.getComponent(i, k); } }
  for (const [k, [at, count]] of Object.entries(POSE)) for (let f = 0; f < count; f++) {
    const w = { aim:0, low:0, cover:0, duck:0, sit:0, wheel:0, talk:0, fall:0, hang:0 }; if (k === 'duck') w.duck = w.cover = 1; if (k === 'sit' || k === 'drive') w.sit = 1; if (k === 'drive') w.wheel = 1; if (k === 'talk') w.talk = 1;
    h.speed = k === 'walk' ? 1.3 : k === 'run' ? 4.2 : 0; h.phase = k === 'walk' || k === 'run' ? f / count : 0; h.t = k === 'talk' ? f * .42 : k === 'idle' ? f * .9 : 3; Object.assign(h.want, w); Object.assign(h.w, w); h.look = h.lookNow = 0; h.update(0, h.speed, { far:true }); h.root.updateMatrixWorld(true); sk.update();
    const B = sk.boneMatrices; let o = (at + f) * n * 4; h.head(v); head[k] = v.toArray();
    for (let i = 0; i < n; i++, o += 4) {
      let x = 0, y = 0, z = 0, a = 0, b = 0, c = 0; const X = p0[i * 3], Y = p0[i * 3 + 1], Z = p0[i * 3 + 2], A = n0[i * 3], E = n0[i * 3 + 1], C = n0[i * 3 + 2];
      for (let q = 0; q < 4; q++) { const s = wi[i * 4 + q]; if (!s) continue; const j = ji[i * 4 + q] * 16; x += s * (B[j] * X + B[j + 4] * Y + B[j + 8] * Z + B[j + 12]); y += s * (B[j + 1] * X + B[j + 5] * Y + B[j + 9] * Z + B[j + 13]); z += s * (B[j + 2] * X + B[j + 6] * Y + B[j + 10] * Z + B[j + 14]); a += s * (B[j] * A + B[j + 4] * E + B[j + 8] * C); b += s * (B[j + 1] * A + B[j + 5] * E + B[j + 9] * C); c += s * (B[j + 2] * A + B[j + 6] * E + B[j + 10] * C); }
      const l = 127 / (Math.hypot(a, b, c) || 1); pos[o] = half(x); pos[o + 1] = half(y); pos[o + 2] = half(z); pos[o + 3] = 15360; nor[o] = a * l; nor[o + 1] = b * l; nor[o + 2] = c * l;
    }
  }
  h.root.scale.setScalar(h.scale); h.reset(); Object.assign(h, was); h.speed = 0; h.root.visible = false;
  const tex = (d, t, f) => { const x = new THREE.DataTexture(d, n, ROWS, THREE.RGBAFormat, t); x.internalFormat = f; x.needsUpdate = true; return x; }; return { pos:tex(pos, THREE.HalfFloatType, 'RGBA16F'), nor:tex(nor, THREE.ByteType, 'RGBA8_SNORM'), head, n };
}

/** people: { look: Human }. The bodies are only borrowed for a moment. */
export function createPeople({ people, group, land, max = 90 }) {
  const kinds = {}, sway = { uWind:wind.uWind };
  for (const [look, h] of Object.entries(people)) {
    const b = bake(h, /woman|aunty/.test(look)), src = h.meshes[1].geometry, g = new THREE.BufferGeometry(), id = new Float32Array(b.n), anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3), dye = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); for (let i = 0; i < b.n; i++) id[i] = i;
    for (const k of ['position', 'normal', 'uv', 'color', 'aDye']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.setAttribute('aId', new THREE.BufferAttribute(id, 1)); anim.setUsage(THREE.DynamicDrawUsage); dye.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAnim', anim); g.setAttribute('aTint', dye);
    const uni = { tPos:{ value:b.pos }, tNor:{ value:b.nor }, ...sway }, head = 'uniform highp sampler2D tPos; uniform highp sampler2D tNor; uniform vec4 uWind; attribute float aId; attribute vec3 aAnim;\n', where = `vec3 transformed = mix(texelFetch(tPos, ivec2(int(aId + .5), int(aAnim.x + .5)), 0).xyz, texelFetch(tPos, ivec2(int(aId + .5), int(aAnim.y + .5)), 0).xyz, aAnim.z);`;
    const mat = new THREE.MeshStandardMaterial({ map:h.meshes[0].material.map, vertexColors:!!src.attributes.color, roughness:.86, metalness:0, side:THREE.DoubleSide, shadowSide:THREE.FrontSide, envMapIntensity:.8 });
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, uni, { uCloth:printed() }); s.vertexShader = head + PRINTV + 'attribute vec4 aTint; attribute float aDye; varying vec4 vDye;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vDye = vec4(aTint.rgb, min(aTint.a, 1.) * max(smoothstep(.35, .7, aDye), step(1.5, aTint.a) * step(-.84, position.y) * step(position.y, .06))); vPa = position; vPn = normal; float loose = 0.;\n#ifdef USE_COLOR_ALPHA\n loose = vColor.a; vColor.a = 1.;\n#endif')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(texelFetch(tNor, ivec2(int(aId + .5), int(aAnim.x + .5)), 0).xyz, texelFetch(tNor, ivec2(int(aId + .5), int(aAnim.y + .5)), 0).xyz, aAnim.z));')
      .replace('#include <begin_vertex>', where + ' transformed.xz += uWind.xy * loose * uWind.z * (.03 + .04 * sin(uWind.w * 5.2 + transformed.y * 7. + instanceMatrix[3].x));'); s.fragmentShader = PRINTF + 'varying vec4 vDye;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + DYES); }; mat.customProgramCacheKey = () => 'mass';
    const depth = new THREE.MeshDepthMaterial(); depth.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', where); }; depth.customProgramCacheKey = () => 'massdepth';
    const m = new THREE.InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = depth; m.castShadow = true; m.frustumCulled = false; m.count = 0; group.add(m); const K = kinds[look] = { m, anim, dye, n:0, near:0, head:b.head, move(a, b) { for (const [l, w] of [[m.instanceMatrix.array, 16], [anim.array, 3], [dye.array, 4]]) l.copyWithin(b * w, a * w, a * w + w); } }; shadeNear(m, K);
  }
  // helmets for the riders
  const hat = new THREE.InstancedMesh(new THREE.SphereGeometry(.142, 12, 8, 0, PI * 2, 0, PI * .62), new THREE.MeshStandardMaterial({ roughness:.3, metalness:.1, side:THREE.DoubleSide }), 40), c = new THREE.Color(); hat.frustumCulled = false; hat.count = 0; group.add(hat); let hats = 0; for (let i = 0; i < 40; i++) hat.setColorAt(i, c.setHex(0xffffff)); land.lit(group);
  return {
    looks:Object.keys(kinds), kinds, begin() { for (const k in kinds) kinds[k].n = kinds[k].near = 0; hats = 0; },
    /** t: where in the pose, 0..1 for steps, seconds for the rest. */
    add(look, pose, t, x, y, z, yaw, s = 1, tint = 0, near = false) {
      const K = kinds[look]; if (!K || K.n >= max) return; const i = slot(K, near, K.move), [at, count] = POSE[pose], M = K.m.instanceMatrix.array, o = i * 16, sn = Math.sin(yaw) * s, cs = Math.cos(yaw) * s; M[o] = cs; M[o + 1] = 0; M[o + 2] = -sn; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = sn; M[o + 9] = 0; M[o + 10] = cs; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
      let a = 0, b = 0, f = 0; if (pose === 'walk' || pose === 'run') { const u = (t - Math.floor(t)) * count; a = Math.floor(u) % count; b = (a + 1) % count; f = u - Math.floor(u); } else if (count > 1) { const L = count - 1, u = t / (pose === 'talk' ? .42 : .9) % (L * 2), w = u < L ? u : L * 2 - u; a = Math.min(L - 1, Math.floor(w)); b = a + 1; f = w - a; } const A = K.anim.array; A[i * 3] = at + a; A[i * 3 + 1] = at + b; A[i * 3 + 2] = f;
      const D = K.dye.array, q = tint < 0 ? KHAKI : DYE[tint % DYE.length]; if (q) { D[i * 4] = q.r; D[i * 4 + 1] = q.g; D[i * 4 + 2] = q.b; } D[i * 4 + 3] = q ? tint < 0 ? 2 : 1 : 0;
    },
    helmet(look, x, y, z, yaw, s, hex) { if (hats >= 40) return; const h = kinds[look].head.drive, i = hats++, M = hat.instanceMatrix.array, o = i * 16, sn = Math.sin(yaw), cs = Math.cos(yaw); M.fill(0, o, o + 16); M[o] = cs; M[o + 2] = -sn; M[o + 5] = 1; M[o + 8] = sn; M[o + 10] = cs; M[o + 12] = x + sn * h[2] * s; M[o + 13] = y + (h[1] + .005) * s; M[o + 14] = z + cs * h[2] * s; M[o + 15] = 1; hat.setColorAt(i, c.setHex(hex)); },
    end() { for (const k in kinds) { const K = kinds[k]; K.m.count = K.n; K.m.visible = K.n > 0; if (K.n) { K.m.instanceMatrix.needsUpdate = K.anim.needsUpdate = K.dye.needsUpdate = true; } } hat.count = hats; hat.visible = hats > 0; if (hats) { hat.instanceMatrix.needsUpdate = true; hat.instanceColor.needsUpdate = true; } },
  };
}

/** The clear lacquer on a car: a sharp picture of the sky over the paint, faint from the front and strong at the edges, and a small spark of the sun. k: where, as GLSL. */
export const lacquer = (s, k = '1.') => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #ifdef USE_ENVMAP
  { vec3 lqN = normalize(mix(normal, nonPerturbedNormal, .6)); float lqF = (.08 + .92 * pow(1. - clamp(dot(geometryViewDir, lqN), 0., 1.), 4.)) * clamp(${k}, 0., 1.);
    reflectedLight.directDiffuse *= 1. - lqF * .7; reflectedLight.indirectDiffuse *= 1. - lqF * .7; // the street hides the low part of the sky: a soft dark band, and dark ground under it
    float lqU = (vec4(reflect(-geometryViewDir, lqN), 0.) * viewMatrix).y, lqS = mix(.22, 1.55, smoothstep(.02, .34, lqU + sin(lqU * 3. + lqN.x * 5.) * .04));
    reflectedLight.indirectSpecular += getIBLRadiance(geometryViewDir, lqN, .05) * lqF * lqS; }
  #endif`); return s; };
/** Lacquer for a car from a file: rubber, cloth and grilles are rough and stay dull. */
export function lacquered(m) {
  if (m.userData.lacquer || m.transparent || !m.isMeshStandardMaterial) return m; m.userData.lacquer = true; const was = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); lacquer(s, '1. - smoothstep(.62, .85, roughnessFactor)'); }; m.customProgramCacheKey = () => 'lacquer' + was.toString().length; m.needsUpdate = true; return m;
}
/** Paint for the photo cars: the alpha of the picture says where the paint is. */
export function carPaint(map) {
  const coat = new THREE.MeshStandardMaterial({ map, vertexColors:true, roughness:.34, metalness:.12, envMapIntensity:1 });
  coat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 pic = texture2D(map, vMapUv);').replace('#include <color_fragment>', 'diffuseColor.rgb *= pic.rgb * mix(vec3(1.), vColor.rgb, clamp((pic.a - .4)/.55, 0., 1.));'); lacquer(s, 'mix(.6, 1., clamp((pic.a - .4) / .55, 0., 1.)) * smoothstep(-.75, -.35, normalize((vec4(normal, 0.) * viewMatrix).xyz).y)'); }; return coat;
}
/** Only the first `near` of them throw a shadow: the shadow picture covers just the street around you. */
const shadeNear = (m, K) => { let all = 0; m.onBeforeShadow = () => { all = m.count; m.count = K.near; }; m.onAfterShadow = () => { m.count = all; }; };
/** Room for one more. A near one swaps places with the first far one. */
const slot = (K, near, move) => { let i = K.n++; if (near) { if (K.near < i) move(K.near, i); i = K.near++; } return i; };
/** Sizes in metres (half length, half width, height) and how they behave. */
export const KINDS = {
  car:{ hl:1.75, hw:.76, h:1.5 }, van:{ hl:2.25, hw:.85, h:2 }, bus:{ hl:4.1, hw:1.18, h:3, big:true }, bus2:{ hl:4.3, hw:1.2, h:3, big:true }, lorry:{ hl:3.4, hw:.98, h:2.6, big:true }, tuk:{ hl:1.3, hw:.6, h:1.65 }, moto:{ hl:.95, hw:.36, h:1.15 },
};
const COLORS = { car:[0xffffff, 0xffffff, 0xd8dcde, 0xb9c2c8, 0x55585c, 0xd8564e, 0x6f8fc4, 0xffeed0], van:[0xffffff, 0xffffff, 0xb9c2c8, 0xe8dfc8], bus:[0xffffff], bus2:[0xffffff], lorry:[0xffffff], tuk:[0xc4312a, 0x2b8f4e, 0x2a5fb4, 0xe0a91c, 0xc4312a, 0x2f9e58, 0x23262b, 0x2c6fc4], moto:[0xffffff, 0xff9a8a, 0x9ab4ff, 0xc8c8c8] };
const HAT = [0xc7ccd0, 0x1d1f22, 0x1d1f22, 0x9c2b26, 0x2b4a8c, 0xe8e6df];
export const paintOf = (k, r) => { const l = COLORS[k]; return l[r * l.length | 0]; };

/** Every vehicle of the traffic. models: loaded files of the light three-wheeler and scooter. */
export function createFleet({ group, land, map, tuk, scooter, tukPaint, people, max = 80 }) {
  const M = {}, dummy = new THREE.Object3D(), m4 = new THREE.Matrix4(), col = new THREE.Color(), coat = carPaint(map);
  const put = (k, geo, mat, fix, n = max) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, col.setHex(0xffffff)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; group.add(m); const K = M[k] ||= { n:0, near:0, max:n, l:[], move(a, b) { for (const [q] of K.l) { q.instanceMatrix.array.copyWithin(b * 16, a * 16, a * 16 + 16); q.instanceColor.array.copyWithin(b * 3, a * 3, a * 3 + 3); } } }; K.l.push([m, fix]); shadeNear(m, K); return m; };
  for (const k of ['car', 'van', 'bus']) { const p = photoCar(k, 0xffffff, coat); Object.assign(KINDS[k], { hl:p.hl, hw:p.hw, h:p.h }); put(k, p.mesh.geometry, coat, null); }
  for (const k of ['bus', 'lorry']) { const v = land.car(k), n = k === 'bus' ? 'bus2' : k; Object.assign(KINDS[n], { hl:v.hl, hw:v.hw, h:v.h }); put(n, v.mesh.geometry, v.mesh.material, null, 14); }
  const flat = (o, fix, k, mat, n) => { o.updateMatrixWorld(true); o.traverse(q => { if (q.isMesh) put(k, q.geometry, mat(q.material), new THREE.Matrix4().multiplyMatrices(fix, q.matrixWorld), n); }); };
  flat(tuk, new THREE.Matrix4().compose(new THREE.Vector3(0, .864, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -PI / 2), new THREE.Vector3(2.7, 2.7, 2.7)), 'tuk', m => { const q = tukPaint(m, 0xffffff, tuk); return q; });
  flat(scooter, new THREE.Matrix4(), 'moto', m => { const q = m.clone(); q.side = THREE.DoubleSide; return q; }); land.lit(group);
  return {
    kinds:M, begin() { for (const k in M) M[k].n = M[k].near = 0; },
    /** o: { kind, g.position, yaw, roll, hex, crew:[[look, tint, helmet], …] }. close: draw who sits inside. near: throws a shadow. */
    add(o, close, near) {
      const K = M[o.kind]; if (K.n >= K.max) return; const p = o.g.position, i = slot(K, near, K.move); dummy.position.copy(p); dummy.rotation.set((o.pitch || 0) + (o.flat && o.sp || 0), o.yaw, (o.roll || 0) + (o.flat && o.rp || 0), 'YXZ'); dummy.updateMatrix(); col.setHex(o.hex);
      for (const [m, fix] of K.l) { m.setMatrixAt(i, fix ? m4.multiplyMatrices(dummy.matrix, fix) : dummy.matrix); m.setColorAt(i, col); }
      if (!close || !o.crew) return; const s = Math.sin(o.yaw), c = Math.cos(o.yaw), r = o.roll || 0;
      for (let j = 0; j < o.crew.length; j++) { const [look, tint, hat] = o.crew[j], [f, u, w] = SEAT[o.kind][j], x = p.x + s * f + c * (w - r * u), z = p.z + c * f - s * (w - r * u), y = p.y + u; people.add(look, j ? 'sit' : 'drive', 0, x, y, z, o.yaw, .97, tint, near); if (hat >= 0) people.helmet(look, x, y, z, o.yaw, .97, HAT[hat]); }
    },
    end() { for (const k in M) for (const [m] of M[k].l) { m.count = M[k].n; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } } },
  };
}
const SEAT = { tuk:[[.1, .24, 0], [-.52, .3, .24], [-.52, .3, -.24]], moto:[[-.1, .3, 0], [-.52, .36, 0]] };
/** Who sits on it. */
export function crewOf(kind, R = Math.random) {
  const men = ['man3', 'man', 'uncle'], all = ['woman', 'woman2', 'man', 'aunty', 'man3'], one = l => l[R() * l.length | 0], t = () => R() * DYE.length | 0;
  if (kind === 'tuk') return [[one(men), t(), -1], ...R() < .55 ? [[one(all), t(), -1]] : [], ...R() < .25 ? [[one(all), t(), -1]] : []]; if (kind === 'moto') return [[one(men), t(), R() * 6 | 0], ...R() < .35 ? [[one(['woman', 'woman2', 'man']), t(), R() * 6 | 0]] : []]; return null;
}
