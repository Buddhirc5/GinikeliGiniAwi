// The guests of level B14. Every body has the usual humanoid bones (Unity names here, Mixamo names in the moves), so
// clothes and moves can be changed freely: put another body in ug_folk.glb (tools/people) or another move in ug_moves and it fits.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { lit, shine, V } from './build.js';
import DATA from '../ug_moves.json';
import FAR from '../ug_far.json';

const BASE = import.meta.env?.BASE_URL ?? '/', Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
/** Mixamo joint -> bone of our bodies. Other rigs: add their names behind. */
const BONES = { Hips:['hips', 'Hips'], Spine:['spine', 'Spine'], Spine2:['chest', 'Chest', 'Spine2', 'UpperChest'], Neck:['neck', 'Neck'], Head:['head', 'Head'], LeftArm:['armL', 'UpperArm_L', 'LeftUpperArm', 'LeftArm'], LeftForeArm:['foreL', 'LowerArm_L', 'LeftLowerArm', 'LeftForeArm'], LeftHand:['handL', 'Hand_L', 'LeftHand'], RightArm:['armR', 'UpperArm_R', 'RightUpperArm', 'RightArm'], RightForeArm:['foreR', 'LowerArm_R', 'RightLowerArm', 'RightForeArm'], RightHand:['handR', 'Hand_R', 'RightHand'], LeftUpLeg:['thighL', 'UpperLeg_L', 'LeftUpperLeg', 'LeftUpLeg'], LeftLeg:['shinL', 'LowerLeg_L', 'LeftLowerLeg', 'LeftLeg'], LeftFoot:['footL', 'Foot_L', 'LeftFoot'], RightUpLeg:['thighR', 'UpperLeg_R', 'RightUpperLeg', 'RightUpLeg'], RightLeg:['shinR', 'LowerLeg_R', 'RightLowerLeg', 'RightLeg'], RightFoot:['footR', 'Foot_R', 'RightFoot'] };
const J = DATA.joints, NJ = J.length, W = NJ * 4 + 4, UP = J.map(n => ({ Hips:-1, Spine:0, Spine2:1, Neck:2, Head:3, LeftArm:2, LeftForeArm:5, LeftHand:6, RightArm:2, RightForeArm:8, RightHand:9, LeftUpLeg:0, LeftLeg:11, LeftFoot:12, RightUpLeg:0, RightLeg:14, RightFoot:15 })[n]);

/** Colours over the cloth: [cloth, second cloth, trousers or zip, shoes, fabric]. Fabric 0 plain, 1 sequins, 2 satin, 3 velvet. null keeps the picture. */
export const WEAR = {
  own:[null, null, null, null, 0], gold:[0xd9a441, 0xd9a441, 0x111111, 0xc99a48, 1], ruby:[0x9c0f24, 0x9c0f24, 0x111111, 0xc99a48, 2], night:[0x101014, 0x101014, 0x111111, 0xc99a48, 3], silver:[0xaab3bd, 0xaab3bd, 0x111111, 0xb4b8bc, 1], emerald:[0x07573b, 0x07573b, 0x111111, 0xc99a48, 2], violet:[0x4a1878, 0x4a1878, 0x111111, 0x999999, 1], rose:[0xc4557a, 0xc4557a, 0x111111, 0xc99a48, 2], navy:[0x13204c, 0x13204c, 0x111111, 0x8a8f98, 1],
  palm:[null, null, null, 0xc8a468, 0], robe:[null, 0xe8694a, null, 0xc8a468, 0], sun:[0xf2b233, null, null, 0xc8a468, 0], tier:[null, null, null, 0xe0788c, 0],
  race:[0x16161a, 0xc9963e, 0x0c0c0c, 0x555555, 0], racered:[0xb0141f, 0x18181a, 0x0c0c0c, 0x555555, 0], raceblue:[0x10539a, 0xe8e8e8, 0x0c0c0c, 0xffffff, 0], racewhite:[0xe0e0e4, 0xc82464, 0x202020, 0xffffff, 0],
  midnight:[0x232a48, null, null, null, 0], polo:[0x1f8276, null, 0xb8a888, 0x8a6a4c, 0],
};

export async function createCast(M, L, home) {
  const { loadStory } = await import('../land.js'); const [glb, bin, far] = await Promise.all([loadStory('ug_folk'), fetch(`${BASE}story/ug_moves.bin`).then(r => r.arrayBuffer()), fetch(`${BASE}story/ug_far.bin`).then(r => r.arrayBuffer())]), D = new Int16Array(bin);
  glb.traverse(o => { if (o.isSkinnedMesh) { o.geometry.computeBoundingSphere(); } });
  // the same corners with fewer triangles, for people further away
  const slim = new Map(); glb.traverse(o => { const list = o.isSkinnedMesh && FAR[o.name.replace('_body', '')]; if (!list) return; slim.set(o.geometry, [o.geometry, ...list.map(([at, n]) => { const g = new THREE.BufferGeometry(); for (const k in o.geometry.attributes) g.setAttribute(k, o.geometry.attributes[k]); g.setIndex(new THREE.BufferAttribute(new Uint16Array(far, at * 2, n), 1)); g.boundingSphere = o.geometry.boundingSphere; return g; })]); });
  const roots = {}; for (const c of glb.children.slice()) { let n = null; c.traverse(o => { if (o.isSkinnedMesh) n = o.name.replace('_body', ''); }); if (n) roots[n] = c; }
  const frag = { head:'uniform vec3 uWear[4]; uniform float uFab;\n float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5); }\n', paint:`{ int part = int(floor(vMat.z * 255. / 30. + .5)); if (part > 2 && part < 7) { diffuseColor.rgb *= uWear[part - 3]; } }`,
    shine:`{ int part = int(floor(vMat.z * 255. / 30. + .5)); if (part == 3 && uFab > .5) { if (uFab < 1.5) { vec2 c = floor(vR.xy * 95. + vec2(vR.z * 40., 0.)); float q = hash(c), t = pow(max(0., sin(q * 40. + uT * (1.5 + q * 3.) + dot(normal, vec3(9., 6., 4.)) * 3.)), 9.); totalEmissiveRadiance += (uWear[0] * .8 + .2) * (neon * .8 + .12) * t * 2.2; } else { float r = pow(1. - abs(dot(normal, normalize(vViewPosition))), uFab < 2.5 ? 2. : 3.); totalEmissiveRadiance += uWear[0] * (neon + .06) * r * (uFab < 2.5 ? 1.8 : 2.6) + (uFab > 2.5 ? neon * r * .07 : vec3(0.)); } } if (part == 1) { float r = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5); totalEmissiveRadiance += (neon + .03) * r * vec3(.22, .11, .08); } }` };
  const make = (wear, map) => {
    const w = WEAR[wear] || WEAR.own, m = new THREE.MeshStandardMaterial({ map, alphaTest:.45, side:THREE.DoubleSide, envMapIntensity:.75 }), u = { uWear:{ value:w.slice(0, 4).map(c => new THREE.Color(c ?? 0xffffff)) }, uFab:{ value:w[4] }, uBk:{ value:V(.3, .3, .3) }, uAx:{ value:new THREE.Vector2(0, 0) } };
lit(m, { tone:true, skin:true, uniforms:u, head:frag.head, paint:frag.paint, shine:frag.shine }); m.u = u; return m;
  };
  /** How a limb of the body has to turn to lie like the T pose of the moves. */
  const aim = b => { const p = n => b[n].getWorldPosition(V()), dir = (a, c) => p(c).sub(p(a)).normalize(), T = (a, c, t) => Q().setFromUnitVectors(dir(a, c), t), l = T(5, 6, X), l2 = T(6, 7, X), nx = V(-1, 0, 0), r = T(8, 9, nx), r2 = T(9, 10, nx); return J.map((_, i) => i === 5 ? l : i === 6 || i === 7 ? l2 : i === 8 ? r : i === 9 || i === 10 ? r2 : Q()); };
  const g = J.map(Q), q1 = Q(), q2 = Q(), q3 = Q(), o5 = [0, 0, 0, 0, 0], v1 = V(), v2 = V();
  /** Poses made by hand: where every limb points. */
  const dir = (x, y, z) => V(x, y, z).normalize(), POSE = {
    lounge:{ hips:[0, -.52, 0], tilt:-.95, ul:[dir(.12, .22, 1), dir(-.1, .1, 1)], ll:[dir(.05, -.45, .9), dir(-.05, -.06, 1)], ua:[dir(.75, -.35, -.55), dir(-.55, -.75, .1)], la:[dir(.25, .5, -.85), dir(.25, -.35, .9)], head:.5 },
    drive:{ hips:[0, -.66, 0], tilt:-.3, ul:[dir(.14, .24, 1), dir(-.14, .24, 1)], ll:[dir(.02, -.42, .9), dir(-.02, -.42, .9)], ua:[dir(.16, -.62, .76), dir(-.16, -.62, .76)], la:[dir(-.18, .22, .96), dir(.18, .22, .96)], head:.22 },
    ride:{ hips:[0, -.66, 0], tilt:-.3, ul:[dir(.12, .26, 1), dir(-.12, .26, 1)], ll:[dir(.02, -.42, .9), dir(-.02, -.42, .9)], ua:[dir(.5, -.8, .3), dir(-.5, -.8, .3)], la:[dir(.1, -.2, .97), dir(-.1, -.2, .97)], head:.22 },
    cheer:{ hips:[0, -.66, 0], tilt:-.24, ul:[dir(.12, .26, 1), dir(-.12, .26, 1)], ll:[dir(.02, -.42, .9), dir(-.02, -.42, .9)], ua:[dir(.45, .85, .15), dir(-.5, .8, .2)], la:[dir(.1, 1, .1), dir(-.05, 1, .15)], head:.1 },
  };
  function people(P, body, root) {
    const b = J.map(n => { for (const k of BONES[n]) { let r = null; root.traverse(o => { if (!r && o.isBone && (o.name === k || o.name.replace(/^mixamorig:?/, '') === k || o.name.startsWith(k + '_') && /^\d+$/.test(o.name.slice(k.length + 1)))) r = o; }); if (r) return r; } return null; });
    root.updateMatrixWorld(true); const R = aim(b), rest = b[0].position.clone(), h0 = b[0].getWorldPosition(V()).y, bindDir = [[11, 12], [12, 13], [14, 15], [15, 16], [5, 6], [6, 7], [8, 9], [9, 10]].map(([a, c]) => b[c].getWorldPosition(V()).sub(b[a].getWorldPosition(V())).normalize());
    P.b = b; P.R = R; P.rest = rest; P.h = h0; P.dirs = bindDir; P.off = V();
    P.sample = (name, t, out, off) => { const m = DATA.moves[name], f = ((t / m.sec) % 1 + 1) % 1 * m.n, i = Math.floor(f) % m.n, k = f - Math.floor(f), a = m.at + i * W, c = m.at + (i + 1) % m.n * W; for (let j = 0; j < NJ; j++) { q1.set(D[a + j * 4], D[a + j * 4 + 1], D[a + j * 4 + 2], D[a + j * 4 + 3]).normalize(); q2.set(D[c + j * 4], D[c + j * 4 + 1], D[c + j * 4 + 2], D[c + j * 4 + 3]).normalize(); out[j].copy(q1.slerp(q2, k)).multiply(R[j]); } const e = NJ * 4; off.set(D[a + e] + (D[c + e] - D[a + e]) * k, D[a + e + 1] + (D[c + e + 1] - D[a + e + 1]) * k, D[a + e + 2] + (D[c + e + 2] - D[a + e + 2]) * k).multiplyScalar(h0 / 16000); };
    P.posed = (name, out, off, turn = 0, lean = 0) => { const p = POSE[name], tilt = q3.setFromAxisAngle(X, p.tilt); off.fromArray(p.hips); for (let j = 0; j < 3; j++) out[j].copy(tilt); q1.setFromAxisAngle(Z, lean); out[1].premultiply(q1); out[2].premultiply(q1).premultiply(q1); out[3].setFromAxisAngle(X, p.tilt * .4 ); out[4].setFromAxisAngle(Y, turn).multiply(q1.setFromAxisAngle(X, p.tilt * .4 + p.head * .4)); const limb = (j, k, d) => out[j].setFromUnitVectors(bindDir[k], d); limb(11, 0, p.ul[0]); limb(12, 1, p.ll[0]); limb(14, 2, p.ul[1]); limb(15, 3, p.ll[1]); out[13].setFromAxisAngle(X, -.9); out[16].copy(out[13]); const s = Math.sin(P.steer || 0) * .3; limb(5, 4, v1.copy(p.ua[0]).addScaledVector(Y, -s)); limb(6, 5, v2.copy(p.la[0]).addScaledVector(Y, -s)); out[7].copy(out[6]); limb(8, 6, v1.copy(p.ua[1]).addScaledVector(Y, s)); limb(9, 7, v2.copy(p.la[1]).addScaledVector(Y, s)); out[10].copy(out[9]); };
    P.apply = (G, off) => { for (let j = 0; j < NJ; j++) { const u = UP[j]; if (u < 0) b[j].quaternion.copy(G[j]); else b[j].quaternion.copy(q1.copy(G[u]).invert()).multiply(G[j]); } b[0].position.copy(rest).add(off); };
  }
  const A = J.map(Q), C = J.map(Q), oa = V(), oc = V(), all = [];
  const cast = {
    all, WEAR,
    /** Puts somebody somewhere. moves: names from ug_moves (they change now and then), or a pose name. */
    add({ body, wear, zone, x, y = 0, z, a = 0, moves = ['idle'], pose = null, beat = false, scale = 1, light = zone }) {
      const src = roots[body]; if (!src) throw new Error('no body ' + body); const root = clone(src), P = { root, zone, moves, pose, beat, k:0, now:moves[0], was:null, t:Math.random() * 9, mix:1, next:3 + Math.random() * 6, a, walk:null, on:true, steer:0, lean:0, turn:0 };
      let map = null; root.traverse(o => { if (o.isSkinnedMesh) map = o.material.map; }); map.anisotropy = 4; const m = make(wear, map); root.traverse(o => { if (o.isSkinnedMesh) { o.material = m; o.frustumCulled = false; P.mesh = o; P.geo = slim.get(o.geometry); o.geometry.attributes._tone || console.warn('no tone'); } }); people(P, body, root); const h = new THREE.Group(); h.add(root); h.position.set(x, y, z); h.rotation.y = a; h.scale.setScalar(scale); P.g = h; P.m = m;
      P.relight = () => { shine(L, light, h.position.x, h.position.y + 1.2, h.position.z, 0, 0, 0, o5); { const l = (o5[0] + o5[1] + o5[2]) / 3; m.u.uBk.value.set(o5[0] + (l - o5[0]) * .55, o5[1] + (l - o5[1]) * .55, o5[2] + (l - o5[2]) * .55).multiplyScalar(.95).addScalar(.05); } m.u.uAx.value.set(o5[3], o5[4]); }; P.relight(); all.push(P); home.add(h); return P;
    },
    /** The beat runs in whole beats so every dance keeps to the music. */
    step(dt, beatNow, sees, eye, look) {
      for (const P of all) {
        const p = P.g.parent === home ? P.g.position : P.g.parent.position, on = P.on && sees.includes(P.zone), dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz), back = d > 3 && dx * look.x + dz * look.z < -.1 * d; P.g.visible = on && !back; if (!on) continue; if (!back && P.geo) { const l = d > 17 ? 2 : d > 7.5 ? 1 : 0; if (l !== P.lod) { P.lod = l; P.mesh.geometry = P.geo[l]; } } if (P.think) P.think(P, dt, d); if (back) continue; P.skip = (P.skip || 0) + dt; if (d > 22 && P.skip < .045) continue; const dd = P.skip; P.skip = 0;
        if (P.pose) { P.posed(P.pose, A, oa, P.turn, P.lean); if (P.was !== P.pose) { P.from = P.last && P.last.map(q => q.clone()); P.fo = P.lo?.clone(); P.mix = P.was ? 0 : 1; P.was = P.pose; } P.mix = Math.min(1, P.mix + dd * 4); if (P.mix < 1 && P.from) { for (let j = 0; j < NJ; j++) A[j].copy(q2.copy(P.from[j]).slerp(A[j], P.mix)); oa.lerpVectors(P.fo, oa, P.mix); } if (P.mix >= 1 || !P.last) { P.last ||= J.map(Q); for (let j = 0; j < NJ; j++) P.last[j].copy(A[j]); P.lo = (P.lo || V()).copy(oa); } P.apply(A, oa); continue; }
        P.t += dd; if ((P.next -= dd) < 0 && P.moves.length > 1 && !P.walk) { P.next = P.beat ? 5 + Math.random() * 7 : 6 + Math.random() * 9; const n = P.moves[Math.random() * P.moves.length | 0]; if (n !== P.now) cast.move(P, n); }
        const time = n => { const m = DATA.moves[n]; if (!P.beat) return P.t; const beats = Math.max(1, Math.round(m.sec / .4839)); return (beatNow + P.k) / beats * m.sec; };
        P.sample(P.now, time(P.now), A, oa); if (P.mix < 1) { P.mix = Math.min(1, P.mix + dd * 2.6); P.sample(P.old, time(P.old), C, oc); const k = P.mix * P.mix * (3 - 2 * P.mix); for (let j = 0; j < NJ; j++) A[j].copy(q2.copy(C[j]).slerp(A[j], k)); oa.lerpVectors(oc, oa, k); } P.apply(A, oa);
      } void g;
    },
    move(P, n) { if (P.now === n) return; P.old = P.now; P.now = n; P.mix = 0; },
    ready:J.length,
  }; return cast;
}
