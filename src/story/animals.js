// Street cattle, dogs, the elephant and birds. Walking of the cattle and elephants is worked out live, one leg at a time.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), e = new THREE.Euler(), q = new THREE.Quaternion(), t1 = V(), t2 = V(), t1c = new THREE.Color(), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const KIND = {
  cow:{ stride:1.25, swing:.36, lift:.8, order:[0, .5, .75, .25], tail:.35, health:260, nod:.05 },
  elephant:{ stride:2.3, swing:.3, lift:.55, order:[0, .5, .75, .25], tail:.4, health:9e9, nod:.04 },
};
/** Real skin photographed from a scan, laid on from three sides, with bumps worked out from the same picture. */
function skin(mat, tex, kind) {
  const m = mat.clone(); m.vertexColors = true; m.roughness = .82; m.metalness = 0; m.envMapIntensity = .8;
  const s = 1.7, ch = 'r', bump = .016, tone = '.7, .62';
  m.onBeforeCompile = sh => {
    sh.uniforms.uHide = { value:tex }; sh.vertexShader = 'varying vec3 vP; varying vec3 vN0;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vN0 = normal;');
    sh.fragmentShader = `uniform sampler2D uHide; varying vec3 vP; varying vec3 vN0; float hide(){ vec3 w = pow(abs(normalize(vN0)), vec3(4.)); w /= w.x + w.y + w.z; vec3 p = vP * ${s.toFixed(2)}; return texture2D(uHide, p.zy).${ch} * w.x + texture2D(uHide, p.xz).${ch} * w.y + texture2D(uHide, p.xy).${ch} * w.z; }\n` +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n float hd = hide(); { vec2 k = vec2(${tone}); diffuseColor.rgb *= k.x + k.y * hd; }`)
        .replace('#include <normal_fragment_maps>', `{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1) * faceDirection; vec3 g = sign(dt) * (dFdx(hd) * r1 + dFdy(hd) * r2) * ${bump}; normal = normalize(abs(dt) * normal - g); }`);
  }; m.customProgramCacheKey = () => 'hide' + kind; return m;
}

export class Beast {
  constructor(scene, kind, hide) {
    this.kind = kind; this.k = KIND[kind]; this.root = new THREE.Group(); const g = clone(scene); this.root.add(g); this.b = {}; this.rest = {};
    g.traverse(o => { if (o.isBone) { this.b[o.name] = o; this.rest[o.name] = o.quaternion.clone(); } if (o.isSkinnedMesh) { o.material = kind === 'cow' ? o.material : skin(o.material, hide, kind); if (kind === 'cow') { o.material.envMapIntensity = .8; } o.castShadow = true; o.frustumCulled = false; this.mesh = o; } });
    this.root.updateMatrixWorld(true); this.lean = {}; for (const n of ['FL', 'FR', 'BL', 'BR']) { t1.setFromMatrixPosition(this.b[n + '1'].matrixWorld); t2.setFromMatrixPosition(this.b[n + '3'].matrixWorld); this.lean[n] = kind === 'cow' ? Math.atan2(t2.z - t1.z, t1.y - t2.y) : 0; }
    this.phase = Math.random(); this.speed = 0; this.t = Math.random() * 50; this.seed = Math.random() * 6; this.graze = 0; this.look = 0; this.health = this.full = this.k.health; this.fall = 0; this.trunk = 0;
  }
  turn(n, x, y = 0, z = 0) { const b = this.b[n]; if (b) b.quaternion.copy(this.rest[n]).premultiply(q.setFromEuler(e.set(x, y, z))); }
  update(dt, speed) {
    const k = this.k; this.t += dt; this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 5)); const v = this.speed, go = clamp(v / .5, 0, 1), fast = clamp((v - 2.5) / 2.5, 0, 1); this.phase += v * dt / (k.stride * (1 + fast * .9 + v * .12)); const t = this.t, w = Math.sin(t * .7 + this.seed);
    if (this.fall) { this.fall = Math.min(1.4, this.fall + dt * 1.3); const f = Math.min(1, this.fall * this.fall); this.root.rotation.z = f * 1.5; for (const n of ['FL', 'FR', 'BL', 'BR']) this.turn(n + '1', Math.sin(this.seed + n.charCodeAt(0)) * .3 * f); return; }
    ['FL', 'FR', 'BL', 'BR'].forEach((n, i) => {
      const p = this.phase + lerp(k.order[i], i < 2 ? 0 + i * .12 : .5 + i * .06, fast), u = p - Math.floor(p), a = k.swing * (1 + fast * .5) * go, st = .62; let hip, bend;                       // 62% of the time a foot is on the ground
      if (u < st) { hip = lerp(-1, 1, u / st); bend = 0; } else { const s = (u - st) / (1 - st); hip = Math.cos(s * Math.PI); bend = Math.sin(s * Math.PI); }
      const lift = bend * k.lift * go * (1 + fast * .4), front = i < 2, un = this.lean[n] * go; this.turn(n + '1', hip * a + un + (front ? 0 : -lift * .25)); this.turn(n + '2', front ? lift : -lift * .1 + lift * .55); this.turn(n + '3', front ? lift * .5 : -lift * .4);
    });
    const bob = Math.sin(this.phase * 12.566) * go; this.turn('body', bob * .012, 0, Math.sin(this.phase * 6.283) * .02 * go); this.turn('chest', -bob * .012 + Math.sin(t * 1.5) * .006);
    this.turn('neck', this.graze * (this.kind === 'cow' ? .75 : .35) + bob * k.nod + w * .04, this.look * .5 + w * .12); this.turn('head', this.graze * .45 - bob * k.nod * .6, this.look * .5 + Math.sin(t * .53) * .1);
    const wag = 1.7; this.turn('tail1', 0, Math.sin(t * wag) * k.tail * .5, 0); this.turn('tail2', 0, Math.sin(t * wag - 1) * k.tail * .6, 0);
    if (this.b.tr1) { const T = this.trunk; for (let i = 1; i < 5; i++) this.turn('tr' + i, Math.sin(t * .9 - i * .7) * .07 - T * [0, .7, .55, .45, .4][i], 0, Math.sin(t * .6 - i * .6) * .07); const f = Math.pow(.5 + .5 * Math.sin(t * 1.1), 2) * .5; this.turn('earL', 0, -f, 0); this.turn('earR', 0, f, 0); }
  }
  /** Rough body test for bullets. */
  ray(o, d) { const s = { cow:[.42, 1.0, .95], dog:[.16, .5, .35], elephant:[.9, 1.7, 1.4] }[this.kind], p = this.root.position; let best = -1; for (let i = -1; i <= 1; i++) { t1.set(Math.sin(this.root.rotation.y) * i * s[2] * .6, s[1], Math.cos(this.root.rotation.y) * i * s[2] * .6).add(p).sub(o); const b = t1.dot(d), h = t1.lengthSq() - b * b; if (b > 0 && h < s[0] * s[0]) { const t = b - Math.sqrt(s[0] * s[0] - h); if (best < 0 || t < best) best = t; } } return best; }
  dispose() { this.mesh.skeleton.dispose(); if (this.kind !== 'cow') this.mesh.material.dispose(); }
}

/** Street dog with a real skeleton and its own clips: idle, walk, trot, run, sit and bark. Same handles as Beast. */
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, PACE = { Walk:.95, Trot:2.3, Run:5 };
export class Dog {
  constructor(scene, clips, tint = 0xffffff, scale = 1) {
    this.kind = 'dog'; this.root = new THREE.Group(); const g = clone(scene); g.scale.multiplyScalar(scale); this.root.add(g); this.mats = []; this.skins = [];
    g.traverse(o => { if (!o.isSkinnedMesh) return; if (/^Fur/.test(o.material.name)) { o.material = o.material.clone(); o.material.color.multiply(t1c.set(tint)); this.mats.push(o.material); } o.material.envMapIntensity = .7; o.castShadow = true; o.frustumCulled = false; this.skins.push(o); });
    this.mixer = new THREE.AnimationMixer(g); this.act = {}; for (const c of clips) { const a = this.act[c.name] = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(c.name === 'Idle' ? 1 : 0); a.time = Math.random() * c.duration; }
    this.speed = 0; this.t = Math.random() * 50; this.seed = Math.random() * 6; this.graze = this.look = this.trunk = this.fall = this.rest = this.bark = 0; this.health = this.full = 60;
  }
  update(dt, speed) {
    this.t += dt; if (this.fall) { this.fall = Math.min(1.4, this.fall + dt * 1.3); this.root.rotation.z = Math.min(1, this.fall * this.fall) * 1.5; return; }
    this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 6)); const v = this.speed, go = smooth(.05, .4, v), run = smooth(2.8, 4, v), trot = smooth(1.2, 2, v) * (1 - run), sit = go < .1 && Math.sin(this.t * .13 + this.seed) > .2 ? 1 : 0;
    this.rest += (sit - this.rest) * (1 - Math.exp(-dt * 3)); this.bark = Math.max(0, this.bark - dt); const b = Math.min(1, this.bark * 3) * (1 - go), s = this.rest * (1 - go) * (1 - b), A = this.act;
    A.Run.setEffectiveWeight(go * run); A.Trot.setEffectiveWeight(go * trot); A.Walk.setEffectiveWeight(go * (1 - run - trot)); A.Sit.setEffectiveWeight(s); A.Bark.setEffectiveWeight(b); A.Idle.setEffectiveWeight(Math.max(0, 1 - go - s - b));
    for (const n in PACE) A[n].timeScale = clamp(v / PACE[n], .5, 1.6); this.mixer.update(dt);
  }
  ray(o, d) { return Beast.prototype.ray.call(this, o, d); }
  dispose() { this.mixer.stopAllAction(); for (const s of this.skins) s.skeleton.dispose(); for (const m of this.mats) m.dispose(); }
}

/** Birds that sit about and burst into the air when a gun goes off. */
export class Flock {
  constructor(scene, at, n, spread = 5, size = 1) {
    this.group = new THREE.Group(); this.birds = []; this.home = at.clone(); this.up = 0;
    for (let i = 0; i < n; i++) { const g = clone(scene); g.scale.multiplyScalar(size); const p = V(at.x + (Math.random() - .5) * spread, at.y, at.z + (Math.random() - .5) * spread); g.position.copy(p); g.rotation.y = Math.random() * 6; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.group.add(g); const wings = []; g.traverse(o => { if (/wing/i.test(o.name)) wings.push(o); }); this.birds.push({ g, home:p, vel:V(), t:Math.random() * 9, wings }); }
  }
  scare(p) { if (this.up <= 0 && p.distanceToSquared(this.home) < 900) { this.up = 9 + Math.random() * 5; for (const b of this.birds) b.vel.set((Math.random() - .5) * 7, 4 + Math.random() * 3, (Math.random() - .5) * 7); return true; } return false; }
  update(dt) {
    if (this.up > 0) this.up -= dt; for (const b of this.birds) { b.t += dt; const g = b.g; if (this.up > 0) { b.vel.y += (((this.home.y + 11) - g.position.y) * .5 - b.vel.y) * dt; const a = b.t * .7; b.vel.x += Math.cos(a) * dt * 5; b.vel.z += Math.sin(a) * dt * 5; b.vel.clampLength(0, 8); g.position.addScaledVector(b.vel, dt); g.rotation.set(0, Math.atan2(b.vel.x, b.vel.z), Math.sin(b.t * 24) * .22); g.position.y += Math.sin(b.t * 24) * .02; }
      else { t1.subVectors(b.home, g.position); const d = t1.length(); if (d > .05) { g.position.addScaledVector(t1, Math.min(1, dt * 1.6)); g.rotation.set(0, Math.atan2(t1.x, t1.z), d > .4 ? Math.sin(b.t * 22) * .2 : 0); } else { const h = Math.sin(b.t * 2.3); g.rotation.x = h > .75 ? .5 : 0; if (Math.sin(b.t * .9) > .995) g.rotation.y += .6; } } }
  }
}
