// People: walk, run, aim, talk, duck and fall. All movement is worked out live from how human legs really bend, so feet never slide.
import * as THREE from 'three';
import { wind } from './wind.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const D = Math.PI / 180, ONE = Q(), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const SIDES = ['L', 'R'];
const a = V(), b = V(), c = V(), d = V(), q = Q(), r = Q(), s = Q(), m = new THREE.Matrix4(), e = new THREE.Euler();

/** A closed smooth curve through [phase, degrees] points, stored as 64 steps. */
function curve(p) {
  const n = p.length, o = new Float32Array(65);
  for (let i = 0; i <= 64; i++) {
    const t = i / 64 % 1; let k = 0; while (k < n - 1 && p[k + 1][0] <= t) k++;
    const P = j => { const w = Math.floor(j / n), v = p[(j % n + n) % n]; return [v[0] + w, v[1]]; }, [x1, y1] = P(k), [x2, y2] = P(k + 1), y0 = P(k - 1)[1], y3 = P(k + 2)[1], u = (t - x1) / (x2 - x1 || 1);
    o[i] = (.5 * (2 * y1 + (y2 - y0) * u + (2 * y0 - 5 * y1 + 4 * y2 - y3) * u * u + (3 * y1 - y0 - 3 * y2 + y3) * u * u * u)) * D;
  }
  return o;
}
const at = (f, t) => { t = (t - Math.floor(t)) * 64; const i = t | 0; return f[i] + (f[i + 1] - f[i]) * (t - i); };
// Joint angles over one step cycle, from published measurements of people walking and running.
const WALK = { hip:curve([[0, 30], [.12, 25], [.3, 8], [.5, -10], [.62, 0], [.75, 24], [.88, 33]]), knee:curve([[0, 4], [.15, 18], [.4, 5], [.5, 9], [.6, 37], [.72, 60], [.86, 28], [.97, 2]]), foot:curve([[0, 0], [.07, -5], [.3, 5], [.48, 10], [.62, -18], [.76, 0], [.9, 2]]) };
const RUN = { hip:curve([[0, 38], [.15, 24], [.38, -12], [.5, -4], [.7, 38], [.84, 50]]), knee:curve([[0, 20], [.15, 42], [.36, 19], [.5, 55], [.68, 102], [.84, 62], [.95, 20]]), foot:curve([[0, 5], [.17, 20], [.38, -24], [.55, -10], [.75, 4], [.9, 6]]) };

export class Human {
  /** near / far: loaded GLB scenes. gun: a mesh that points along +z with its grip at 0,0,0. */
  constructor({ near, far, gun = null, scale = 1 }) {
    this.root = new THREE.Group(); this.root.scale.setScalar(scale); this.scale = scale;
    const B = this.b = {}, src = near.getObjectByName('hips'), copy = o => { const n = new THREE.Bone(); n.name = o.name; n.position.copy(o.position); B[o.name] = n; for (const k of o.children) if (k.isBone) n.add(copy(k)); return n; };
    this.root.add(copy(src)); this.meshes = [near, far].map(g => {
      let f; g.traverse(o => { if (o.isSkinnedMesh) f = o; });
      const n = new THREE.SkinnedMesh(f.geometry, cloth(f.material)); n.frustumCulled = false;
      n.bind(new THREE.Skeleton(f.skeleton.bones.map(o => B[o.name]), f.skeleton.boneInverses), new THREE.Matrix4()); this.root.add(n); return n;
    });
    this.meshes[1].visible = false; this.meshes[0].castShadow = this.meshes[1].castShadow = true;
    // sizes
    const len = n => B[n].position.length(); this.L1 = len('shinL'); this.L2 = len('footL'); this.hipY = B.hips.position.y; this.legY = -B.thighL.position.y; this.ankle = this.hipY - this.legY - this.L1 - this.L2; this.toe = Math.max(.08, B.toeL.position.z);
    this.ankle = Math.max(.05, this.ankle); this.rest = B.hips.position.clone();
    this.arms = {}; for (const w of SIDES) this.arms[w] = this.armSetup(w);
    this.gun = gun; if (gun) { B.handR.add(gun); this.fitGun(); }
    this.phase = Math.random(); this.speed = 0; this.turn = 0; this.w = { aim:0, low:0, cover:0, duck:0, sit:0, wheel:0, talk:0, fall:0, hang:0, bike:0, swim:0 }; this.want = { ...this.w }; this.pitch = 0; this.kick = 0; this.flinch = 0; this.look = 0; this.lookNow = 0; this.t = Math.random() * 99; this.seed = Math.random() * 6.28;
    this.sway = this.meshes[0].material.userData.sway; this.meshes[1].material.userData.sway.value = this.sway.value; this.vel = V(); this.old = V(); this.lag = V(); this.dead = false; this.doll = null; this.on = true; this.tilt = V(); this.tiltV = V(); this.buckle = 0; this.mix = 0; this.was = null; this.calm = 0;
  }
  armSetup(w) {
    const B = this.b, sx = w === 'L' ? 1 : -1, o = { sx, sh:B['clav' + w].position.clone().add(B['arm' + w].position), l1:B['fore' + w].position.length(), l2:B['hand' + w].position.length(), d1:B['fore' + w].position.clone().normalize(), d2:B['hand' + w].position.clone().normalize() };
    const hang = V(sx * .1, -1, .03).normalize(); o.a0 = Q().setFromUnitVectors(o.d1, hang); o.f0 = Q().setFromUnitVectors(o.d2, hang); o.a0i = o.a0.clone().invert();
    const f = B['fing' + w].position.clone().normalize(), palm = V(0, -1, 0).addScaledVector(f, f.y).normalize(); o.curl = Q().setFromAxisAngle(V().crossVectors(f, palm).normalize(), 1.15); o.loose = Q().slerp(o.curl, .28);
    // Hands on things, measured from the middle of the chest. Forward is +z.
    const k = (o.l1 + o.l2) / .5;
    o.aim = this.ik(o, w === 'R' ? V(-.1, .19, .3 * k) : V(.06, .18, .47 * k), V(sx * .8, -1, -.1));
    o.low = this.ik(o, w === 'R' ? V(-.17, -.12, .24 * k) : V(.14, .02, .33 * k), V(sx, -.7, -.5));
    o.cover = this.ik(o, V(sx * .1, .44, .1), V(sx * .8, .1, 1));
    o.wheel = this.ik(o, V(sx * .22, .02, .42 * k), V(sx, -1, -.2));
    o.fall = this.ik(o, V(sx * .46 * k, .3, -.02), V(sx * .4, -.4, -1)); o.hang = this.ik(o, V(sx * .25, .5 * k, .14), V(sx, -.6, .2));
    return o;
  }
  /** Two-bone reach. Returns local turns for upper arm and forearm. */
  ik(o, target, pole) {
    const dir = target.clone().sub(o.sh); let L = dir.length(); dir.normalize(); L = Math.min(L, (o.l1 + o.l2) * .985);
    const x = (o.l1 * o.l1 - o.l2 * o.l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, o.l1 * o.l1 - x * x)), p = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = dir.clone().multiplyScalar(x).addScaledVector(p, h), A = Q().setFromUnitVectors(o.d1, elbow.clone().normalize()), F = Q().setFromUnitVectors(o.d2, dir.clone().multiplyScalar(L).sub(elbow).normalize());
    return { a:A, f:A.clone().invert().multiply(F), w:F, hand:o.sh.clone().add(dir.multiplyScalar(L)) };
  }
  fitGun() {
    const R = this.arms.R, L = this.arms.L, fing = this.b.fingR.position; const palm = V().copy(fing).multiplyScalar(.75);
    this.gun.position.copy(palm); this.gun.quaternion.copy(R.aim.w).invert();                          // in the aim pose the barrel looks straight ahead
    const want = Q().setFromUnitVectors(Z, V().subVectors(L.low.hand, R.low.hand).normalize());       // carried across the body: barrel follows the left hand
    R.low.h = R.low.w.clone().invert().multiply(want).multiply(R.aim.w);
  }
  place(x, y, z, yaw) { this.root.position.set(x, y, z); this.root.rotation.y = yaw; this.old.copy(this.root.position); this.vel.set(0, 0, 0); this.lag.set(0, 0, 0); return this; }
  reset() { this.dead = false; this.doll = null; this.b.hips.position.copy(this.rest); for (const k in this.b) this.b[k].quaternion.identity(); for (const k in this.want) this.want[k] = this.w[k] = 0; this.root.visible = true; this.kick = this.flinch = this.buckle = this.mix = 0; this.tilt.set(0, 0, 0); this.tiltV.set(0, 0, 0); if (this.gun) this.gun.visible = true; }

  /** speed in m/s along the way it faces; far: draw the light body; skip: too far or behind, no posing. */
  update(dt, speed, { far = false, skip = false } = {}) {
    const B = this.b, w = this.w; this.t += dt; this.meshes[0].visible = !far && !skip; this.meshes[1].visible = far && !skip; this.root.visible = !skip;
    a.copy(this.root.position).sub(this.old); if (dt > 0) a.multiplyScalar(1 / dt); this.old.copy(this.root.position); if (a.lengthSq() < 200) this.vel.lerp(a, 1 - Math.exp(-dt * 14));
    this.lag.lerp(this.vel, 1 - Math.exp(-dt * 5)); this.sway.value.copy(this.vel).multiplyScalar(-.045).addScaledVector(a.subVectors(this.lag, this.vel), .05).clampLength(0, w.bike + w.wheel > .3 ? .035 : w.fall > .3 ? .16 : .2);   // cloth is sewn to the body: it can only trail so far
    if (this.doll) { if (this.doll.step(dt)) this.doll.pose(); return; }
    for (const k in w) w[k] += (this.want[k] - w[k]) * (1 - Math.exp(-dt * (k === 'aim' ? 11 : 7)));
    this.speed += (speed - this.speed) * (1 - Math.exp(-dt * 9)); this.kick *= Math.exp(-dt * 13); this.flinch *= Math.exp(-dt * 7); this.buckle *= Math.exp(-dt * 4.5); { const n = dt > .02 ? 2 : 1, h = dt / n, T = this.tilt, U = this.tiltV; for (let i = 0; i < n; i++) { U.addScaledVector(T, -120 * h).multiplyScalar(Math.exp(-11 * h)); T.addScaledVector(U, h); } } this.lookNow += (this.look - this.lookNow) * (1 - Math.exp(-dt * 6));
    const v = Math.abs(this.speed), leg = (this.L1 + this.L2) / .82; this.phase += this.speed * dt / ((.72 + .47 * v) * leg); if (skip) return;
    const go = clamp(v / 1.1, 0, 1), run = clamp((v - 1.9) / 1.5, 0, 1), amp = lerp(clamp(.55 + v * .35, 0, 1.06), 1, run) * go, breath = Math.sin(this.t * 1.9 + this.seed), shift = Math.sin(this.t * .43 + this.seed);
    let top = 0;
    for (let i = 0; i < 2; i++) {
      const S = SIDES[i], p = this.phase + i * .5; let hip = lerp(at(WALK.hip, p), at(RUN.hip, p), run) * amp, knee = lerp(at(WALK.knee, p), at(RUN.knee, p), run) * amp, foot = lerp(at(WALK.foot, p), at(RUN.foot, p), run) * amp;
      const st = (1 - go) * (1 - w.sit); knee += st * (.06 + w.aim * .3); hip += st * ((i ? -.1 : .14) * w.aim + .03 + w.aim * .12); foot += st * (.03 + w.aim * .16 * (i ? 1.6 : 1));
      hip = lerp(hip, i ? .5 : 1.45, w.duck); knee = lerp(knee, i ? 2.0 : 1.75, w.duck); foot = lerp(foot, i ? -.35 : .32, w.duck);
      { const k = this.buckle * (this.weak === 2 ? .55 : this.weak === i ? 1 : .35); hip += k * .55; knee += k * 1.15; foot += k * .3; } hip = lerp(hip, 1.5, w.sit); knee = lerp(knee, 1.45, w.sit); foot = lerp(foot, 0, w.sit); const fly = Math.sin(this.t * (i ? 7.3 : 6.1)) * .05; hip = lerp(hip, -.12 + fly, w.fall); knee = lerp(knee, .95 + fly * 2, w.fall); foot = lerp(foot, -.7, w.fall); hip = lerp(hip, (i ? .3 : .5) + Math.sin(this.t * 1.3 + i * 2) * .08, w.hang); knee = lerp(knee, i ? .4 : .75, w.hang); foot = lerp(foot, -.45, w.hang);
      if (w.swim > .004) { const g = this.prone || 0, f = Math.sin(this.t * 11 + i * Math.PI), c = this.t * 3.2 + i * Math.PI; hip = lerp(hip, lerp(.62 + Math.sin(c) * .34, f * .2 - .04, g), w.swim); knee = lerp(knee, lerp(.95 + Math.cos(c) * .5, .22 - f * .2, g), w.swim); foot = lerp(foot, lerp(-.3, -1, g), w.swim); }
      const out = (i ? -1 : 1) * (.035 + .07 * (1 - go) * (1 + w.aim) + .1 * w.duck + .06 * w.sit + .3 * w.fall + .05 * w.hang + .22 * w.swim * (1 - (this.prone || 0)));
      B['thigh' + S].quaternion.setFromEuler(e.set(-hip, (i ? -1 : 1) * .06, out)); B['shin' + S].quaternion.setFromAxisAngle(X, knee); B['foot' + S].quaternion.setFromEuler(e.set(-foot, 0, -out));
      const tip = -hip + knee - foot, low = Math.max(this.ankle * Math.cos(tip) + this.toe * Math.sin(tip), this.ankle * Math.cos(tip) - .05 * Math.sin(tip)); B['toe' + S].quaternion.setFromAxisAngle(X, -clamp(tip, 0, .9) * .8);
      top = Math.max(top, this.L1 * Math.cos(hip) + this.L2 * Math.cos(hip - knee) + low);
    }
    const p2 = this.phase * 6.2832, air = run * .035 * Math.max(0, -Math.cos(p2 * 2 + .6));
    B.hips.position.set(this.rest.x + shift * .02 * (1 - go) + Math.sin(p2) * .018 * go, lerp(lerp(top + this.legY + air, .52, w.sit), this.rest.y, Math.max(w.fall, w.hang, w.swim)), this.rest.z);
    const lean = .04 * go + .2 * run * (1 - w.aim * .5) + .08 * w.aim, yaw = Math.sin(p2 + 1.2) * .1 * go;
    B.hips.quaternion.setFromEuler(e.set(lean * .35 + w.duck * .15, yaw, Math.cos(p2) * .035 * go + shift * .025 * (1 - go)));
    const hold = Math.max(w.aim, w.low), pitch = this.pitch * w.aim;
    const tx = this.tilt.x, tz = this.tilt.z, ty = this.tilt.y; B.spine.quaternion.setFromEuler(e.set(tx * .45 + lean * .4 + w.duck * .45 * (1 - w.aim) + pitch * .45 - this.flinch * .3 + w.wheel * .1 - w.fall * .22, ty * .4 - yaw * .8 + this.turn * .5 * w.aim, tz * .45));
    B.chest.quaternion.setFromEuler(e.set(tx * .5 + lean * .3 + breath * .012 + w.duck * .4 * (1 - w.aim) + pitch * .55 - this.flinch * .35 - this.kick * .09, -yaw * (1.3 - hold * 1.1) + this.turn * .5 * w.aim + ty * .5 + this.flinch * .25, tz * .5));
    B.neck.quaternion.setFromEuler(e.set(-tx * .35 - lean * .5 - pitch * .1 - w.swim * (this.prone || 0) * .5, this.lookNow * .4, -tz * .3));
    B.head.quaternion.setFromEuler(e.set(-w.fall * .55 - w.swim * (this.prone || 0) * .72 + w.hang * .12 - lean * .4 + w.duck * .25 * (1 - w.aim) + w.aim * .1 + Math.sin(this.t * 2.6) * .05 * w.talk, this.lookNow * .6 + Math.sin(this.t * .37 + this.seed * 2) * .25 * (1 - go) * (1 - hold) * (1 - w.talk) * (1 - w.duck), w.aim * -.16));
    for (let i = 0; i < 2; i++) {
      const S = SIDES[i], o = this.arms[S], A = B['arm' + S], F = B['fore' + S], H = B['hand' + S], ph = p2 + (i ? 0 : Math.PI), sw = Math.sin(ph + 1.35);
      const talk = w.talk * (.5 + .5 * Math.sin(this.t * (i ? 2.1 : 1.7) + this.seed * (i + 1))), swing = -(lerp(.36, .75, run) * sw - lerp(.06, .1, run)) * go - talk * .45, bend = -(lerp(.18 + .22 * (.5 + .5 * sw) * go, 1.5 + .25 * sw, run) + talk * 1.25);
      q.setFromEuler(e.set(swing, 0, o.sx * (.05 + .1 * run + breath * .01))); A.quaternion.copy(q).multiply(o.a0); F.quaternion.copy(o.a0i).multiply(r.setFromAxisAngle(X, bend)).multiply(o.f0); H.quaternion.identity(); B['fing' + S].quaternion.copy(o.loose);
      for (const k of ['low', 'aim', 'cover', 'wheel', 'fall', 'hang']) { const u = w[k]; if (u < .004) continue; const z = o[k]; A.quaternion.slerp(z.a, u); F.quaternion.slerp(z.f, u); if (z.h) H.quaternion.slerp(z.h, u); else if (k === 'aim') H.quaternion.slerp(ONE, u); if (k !== 'cover' && k !== 'fall') B['fing' + S].quaternion.slerp(o.curl, u); }
      if (w.swim > .004) {   // the crawl: reach out, pull down under the chest, lift the elbow over the water. Standing still the hands only scull
        const g = this.prone || 0, p = ((this.stroke || 0) + i * .5) % 1, pull = p < .56, h = pull ? p / .56 : (p - .56) / .44, turn = pull ? -2.95 + 2.75 * h * h * (3 - 2 * h) : -.2 + 3.53 * h, el = pull ? -.15 - .75 * Math.sin(h * Math.PI) : -.35 - 1.25 * Math.sin(h * Math.PI), wide = pull ? .12 + .1 * Math.sin(h * Math.PI) : .2 + .5 * Math.sin(h * Math.PI), sc = Math.sin(this.t * 3.4);
        q.setFromEuler(e.set(-.75, 0, o.sx * (.62 + sc * .3))); r.setFromEuler(e.set(turn, 0, o.sx * wide)); q.slerp(r, g); const el2 = lerp(-.85 + sc * .2, el, g); s.copy(q).multiply(o.a0); A.quaternion.slerp(s, w.swim); s.copy(o.a0i).multiply(r.setFromAxisAngle(X, el2)).multiply(o.f0); F.quaternion.slerp(s, w.swim);
      }
      if (this.kick > .01) A.quaternion.premultiply(r.setFromAxisAngle(X, -this.kick * .1));
      if (this.armHit === i && this.buckle > .02) { const u = Math.min(1, this.buckle * 1.3); q.setFromEuler(e.set(.35, 0, o.sx * .22)); A.quaternion.slerp(r.copy(q).multiply(o.a0), u); F.quaternion.slerp(r.copy(o.a0i).multiply(s.setFromAxisAngle(X, -.5)).multiply(o.f0), u); }
    }
    if (this.mix > 0) this.mixPose(dt);
  }
  /** Hands on the bars, feet on the pegs, back bent: a rider who holds on. grip, peg: [forward, up, side] from the seat point. */
  mount({ grip, peg, bend = .7, drop = null }, side = 0, look = 0) {
    const B = this.b; B.hips.position.set(0, .52, 0); B.hips.quaternion.setFromEuler(e.set(bend * .5, 0, 0)); B.spine.quaternion.setFromEuler(e.set(bend * .28 + this.tilt.x * .3, side * .1, side * .12)); B.chest.quaternion.setFromEuler(e.set(bend * .26 + this.tilt.x * .3 + Math.sin(this.t * 1.9) * .01, side * .1, side * .1)); B.neck.quaternion.setFromEuler(e.set(-bend * .42, look * .3 - side * .2, -side * .1)); B.head.quaternion.setFromEuler(e.set(-bend * .48, look * .5 - side * .3, -side * .15));
    q.copy(B.hips.quaternion).multiply(B.spine.quaternion).multiply(B.chest.quaternion); s.copy(q).invert(); a.copy(B.chest.position).applyQuaternion(r.copy(B.hips.quaternion).multiply(B.spine.quaternion)).add(b.copy(B.spine.position).applyQuaternion(B.hips.quaternion)).add(B.hips.position);
    for (let i = 0; i < 2; i++) {
      const S = SIDES[i], sx = i ? -1 : 1, o = this.arms[S], k = this.scale; b.set(sx * (grip[2] - side * 0), grip[1], grip[0] + sx * side * .1).multiplyScalar(1 / k).sub(a).applyQuaternion(s); c.set(sx * .9, -.55, -.45).applyQuaternion(s);
      reach(o.sh, o.d1, o.d2, o.l1, o.l2, b, c, B['arm' + S].quaternion, B['fore' + S].quaternion); B['hand' + S].quaternion.setFromAxisAngle(X, -.25); B['fing' + S].quaternion.copy(o.curl);
      const p = drop && i === 0 ? drop : peg; q.copy(B.hips.quaternion).invert(); d.set(sx * p[2], p[1] + .07, p[0]).multiplyScalar(1 / k).sub(B.hips.position).applyQuaternion(q); c.set(sx * .28, .35, 1).applyQuaternion(q); const T = B['thigh' + S], K = B['shin' + S];
      reach(T.position, m1.copy(K.position).normalize(), m2.copy(B['foot' + S].position).normalize(), this.L1, this.L2, d, c, T.quaternion, K.quaternion); q.copy(B.hips.quaternion).multiply(T.quaternion).multiply(K.quaternion).invert(); B['foot' + S].quaternion.copy(q).multiply(r.setFromEuler(e.set(.12, sx * .1, 0))); B['toe' + S].quaternion.identity(); q.copy(B.hips.quaternion).multiply(B.spine.quaternion).multiply(B.chest.quaternion);
    }
  }
  /** Gets up from where the body lies. */
  rise(y, yaw) {
    const B = this.b; this.root.updateMatrixWorld(true); a.setFromMatrixPosition(B.hips.matrixWorld); B.hips.getWorldQuaternion(q); const keep = this.was ||= {}, hips = keep.pos ||= V(); hips.copy(a); for (const k in B) (keep[k] ||= Q()).copy(B[k].quaternion);
    const ph = this.phase; this.reset(); this.phase = ph; this.root.rotation.set(0, yaw, 0); this.root.position.set(a.x, y, a.z); this.old.copy(this.root.position); this.vel.set(0, 0, 0); this.lag.set(0, 0, 0); this.root.updateMatrixWorld(true); this.root.worldToLocal(hips); keep.hips.copy(r.copy(this.root.quaternion).invert().multiply(q)); this.w.duck = 1; this.want.duck = 0; this.mix = 1;
  }
  mixPose(dt) {
    this.mix = Math.max(0, this.mix - dt / 1.45); const B = this.b, k = Math.max(0, (this.mix - .4) / .6), u = k * k * (3 - 2 * k), roll = Math.sin(k * Math.PI) * (k < 1 ? 1 : 0); if (this.mix > .38) this.w.duck = 1;   // first onto the knees, then up
    for (const n in B) B[n].quaternion.slerp(this.was[n], u); B.hips.position.lerp(this.was.pos, u); if (roll < .01) return; B.spine.quaternion.multiply(q.setFromAxisAngle(X, roll * .5)); B.chest.quaternion.multiply(q); B.hips.position.y += roll * .1;
    for (let i = 0; i < 2; i++) { const S = SIDES[i], g = roll * (i ? .75 : 1.1); B['thigh' + S].quaternion.multiply(q.setFromAxisAngle(X, -g)); B['shin' + S].quaternion.multiply(q.setFromAxisAngle(X, g * 1.35)); B['arm' + S].quaternion.multiply(q.setFromAxisAngle(X, i ? .5 * roll : -.4 * roll)); }
    this.root.updateMatrixWorld(true); let low = 9; for (const n of ['footL', 'footR', 'hips']) low = Math.min(low, a.setFromMatrixPosition(B[n].matrixWorld).y - (n === 'hips' ? .06 : 0)); low -= this.root.position.y + .09; if (low > 0) B.hips.position.y -= low / this.scale;
  }
  fire() { this.kick = 1; }
  /** Struck: the body gives way on the side that was hit. dir: which way the shot flies (world), power 1 = one rifle bullet. */
  hit(dir, part = 'body', power = 1) {
    this.flinch = .25; if (!dir) { this.flinch = 1; return; } const y = this.root.rotation.y, f = dir.x * Math.sin(y) + dir.z * Math.cos(y), l = dir.x * Math.cos(y) - dir.z * Math.sin(y), k = Math.min(2.2, power) * (part === 'head' ? 1.5 : part === 'limb' ? .7 : 1), t = Math.random() - .5;
    this.tiltV.x += f * 6.5 * k; this.tiltV.z -= l * 5.5 * k; this.tiltV.y += (t * 7 + l * 2) * k; this.armHit = -1; this.weak = 2; if (part === 'limb') { if (Math.random() < .5) this.armHit = Math.random() < .5 ? 0 : 1; else this.weak = Math.random() < .5 ? 0 : 1; } this.buckle = Math.min(1, Math.max(this.buckle, (part === 'limb' ? .8 : .3) * Math.min(1.4, power)));
  }
  /** Where the bullet leaves the barrel. */
  muzzle(out) { if (!this.gun) return this.head(out); this.gun.updateWorldMatrix(true, false); return out.set(0, .04, this.gun.userData.tip || .55).applyMatrix4(this.gun.matrixWorld); }
  head(out) { const h = this.b.head; return out.set(0, .09, .02).applyMatrix4(h.matrixWorld); }
  /** Ray test. Returns the distance or -1 and leaves the part in this.part. */
  ray(o, dir, fat = 0) {
    const B = this.b; let best = -1; this.part = '';
    const cap = (A, C, rad, name) => { const t = rayCap(o, dir, A, C, rad + fat); if (t >= 0 && (best < 0 || t < best)) { best = t; this.part = name; } };
    this.head(a); b.copy(a); a.y -= .03; b.y += .04; cap(a, b, .115 * this.scale, 'head');
    a.setFromMatrixPosition(B.neck.matrixWorld); b.setFromMatrixPosition(B.hips.matrixWorld); a.y -= .06; cap(a, b, .2 * this.scale, 'body');
    for (const S of SIDES) { a.setFromMatrixPosition(B['thigh' + S].matrixWorld); b.setFromMatrixPosition(B['shin' + S].matrixWorld); cap(a, b, .1, 'limb'); a.setFromMatrixPosition(B['foot' + S].matrixWorld); cap(b, a, .08, 'limb'); a.setFromMatrixPosition(B['arm' + S].matrixWorld); b.setFromMatrixPosition(B['fore' + S].matrixWorld); cap(a, b, .07, 'limb'); }
    return best;
  }
  /** Turns the body over to gravity. push: how hard and which way the shot threw it. */
  die(push, high, world, at = null) { this.dead = true; this.mix = 0; this.root.updateMatrixWorld(true); this.doll = new Doll(this, push, high, world, at); }
}

const m1 = V(), m2 = V(), u1 = V(), u2 = V(), g1 = Q(), DOWN = V(0, -1, 0);
/** Two bones that reach for a point. All in the space of the parent; the elbow or knee goes towards `pole`. */
function reach(from, d1, d2, l1, l2, to, pole, A, F) {
  u1.subVectors(to, from); let L = u1.length() || 1e-4; u1.multiplyScalar(1 / L); L = Math.min(L, (l1 + l2) * .992); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); u2.copy(pole).addScaledVector(u1, -pole.dot(u1)).normalize();
  const ex = u1.x * x + u2.x * h, ey = u1.y * x + u2.y * h, ez = u1.z * x + u2.z * h; u1.multiplyScalar(L); u1.x -= ex; u1.y -= ey; u1.z -= ez; u1.normalize(); u2.set(ex, ey, ez).normalize(); A.setFromUnitVectors(d1, u2); F.setFromUnitVectors(d2, u1); F.premultiply(g1.copy(A).invert());
}

function rayCap(o, d0, p, q2, rad) {
  c.subVectors(q2, p); d.subVectors(o, p); const uu = c.dot(c), uv = c.dot(d0), uw = c.dot(d), vw = d0.dot(d), den = uu - uv * uv; let k = den > 1e-7 ? (uw - uv * vw) / den : 0; k = clamp(k, 0, 1);
  const t = Math.max(0, (c.x * k - d.x) * d0.x + (c.y * k - d.y) * d0.y + (c.z * k - d.z) * d0.z), x = d.x + d0.x * t - c.x * k, y = d.y + d0.y * t - c.y * k, z = d.z + d0.z * t - c.z * k, g = x * x + y * y + z * z;
  return g > rad * rad ? -1 : Math.max(0, t - Math.sqrt(rad * rad - g));
}

/** Clothes: COLOR.a is how loose the cloth is. Loose points trail behind the body and catch the wind. */
function cloth(src) {
  const mat = src.clone(); mat.vertexColors = true; mat.transparent = false; mat.roughness = .86; mat.metalness = 0; mat.side = THREE.DoubleSide; mat.envMapIntensity = .8; mat.shadowSide = THREE.FrontSide; const sway = mat.userData.sway = { value:V() };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSway = sway; sh.uniforms.uWind = wind.uWind;
    sh.vertexShader = 'uniform vec3 uSway; uniform vec4 uWind;\n' + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n float loose = vColor.a; vColor.a = 1.;')
      .replace('#include <project_vertex>', `vec4 wp = modelMatrix * vec4(transformed, 1.); { float tt = uWind.w, w1 = sin(tt * 5.2 + wp.x * 6. + wp.z * 5. + wp.y * 4.), w2 = sin(tt * 8.7 + wp.y * 11. + wp.x * 3.);
        vec2 gust = uWind.xy * uWind.z * (.05 + .045 * w1); wp.xyz += loose * (uSway * (1. + .25 * w2) + vec3(gust.x, .012 * w2, gust.y)); }
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
  };
  mat.customProgramCacheKey = () => 'cloth'; return mat;
}

/* ---------- falling bodies: 15 points held together by sticks ---------- */
const PT = ['head', 'neck', 'hips', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'], IX = Object.fromEntries(PT.map((n, i) => [n, i]));
const ST = [['head', 'neck'], ['neck', 'armL'], ['neck', 'armR'], ['armL', 'armR'], ['neck', 'hips'], ['armL', 'thighL'], ['armR', 'thighR'], ['armL', 'thighR'], ['armR', 'thighL'], ['hips', 'thighL'], ['hips', 'thighR'], ['thighL', 'thighR'], ['armL', 'foreL'], ['armR', 'foreR'], ['foreL', 'handL'], ['foreR', 'handR'], ['thighL', 'shinL'], ['thighR', 'shinR'], ['shinL', 'footL'], ['shinR', 'footR'], ['head', 'armL'], ['head', 'armR']];
const LIM = [['thighL', 'footL', .55], ['thighR', 'footR', .55], ['armL', 'handL', .5], ['armR', 'handR', .5], ['head', 'hips', .8], ['shinL', 'shinR', .3], ['footL', 'footR', .25]];   // never closer than this part of the standing distance
const RAD = [.1, .08, .12, .09, .09, .05, .05, .05, .05, .1, .1, .07, .07, .06, .06];
class Doll {
  constructor(h, push, high, world, at) {
    this.h = h; this.world = world; this.p = PT.map(n => V().setFromMatrixPosition(h.b[n].matrixWorld)); this.p[0].y += .06; this.acc = 0; this.t = 0; this.still = 0;
    this.o = this.p.map((p, i) => { const up = clamp((p.y - h.root.position.y) / 1.6, 0, 1), k = high === 'legs' ? 1.15 - .5 * up : at ? .3 + 1.5 * Math.exp(-p.distanceToSquared(at) * 7) : high ? up * up * 1.3 : .35 + .65 * up; return p.clone().addScaledVector(h.vel, -1 / 60).addScaledVector(push, -k / 60); });
    const wild = high === 'legs' ? push.length() * .3 : push.length() * .1; for (let i = 5; i < this.o.length; i++) if (i < 9 || i > 10) this.o[i].add(V(Math.random() - .5, (Math.random() - .5) * .8, Math.random() - .5).multiplyScalar(-wild / 60));      // arms and legs fly about
    this.s = ST.map(([x, y]) => [IX[x], IX[y], this.p[IX[x]].distanceTo(this.p[IX[y]])]); const full = { thighL:h.L1 + h.L2, thighR:h.L1 + h.L2, armL:h.arms.L.l1 + h.arms.L.l2, armR:h.arms.R.l1 + h.arms.R.l2 };
    this.l = LIM.map(([x, y, k]) => [IX[x], IX[y], k * (full[x] || (x === 'head' ? this.p[0].distanceTo(this.p[2]) : .4)) * h.scale]);
    this.neck = h.b.head.position.clone().normalize(); this.base = h.root.quaternion.clone(); this.basei = this.base.clone().invert(); h.root.updateMatrixWorld(true);
  }
  step(dt) {
    if (this.still > .6 || this.t > 7) { this.rested = true; return false; } this.acc = Math.min(this.acc + dt, .06); let did = false;
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60; this.t += 1 / 60; did = true; const { p, o } = this; let move = 0;
      for (let i = 0; i < p.length; i++) { const x = p[i], y = o[i]; a.copy(x); const k = .985; x.x += (x.x - y.x) * k; x.y += (x.y - y.y) * k - 9.8 / 3600; x.z += (x.z - y.z) * k; y.copy(a); }
      for (let n = 0; n < 7; n++) {
        for (const [i, j, L] of this.s) { a.subVectors(p[j], p[i]); const g = a.length() || 1e-5; a.multiplyScalar((g - L) / g * .5); p[i].add(a); p[j].sub(a); }
        for (const [i, j, L] of this.l) { a.subVectors(p[j], p[i]); const g = a.length() || 1e-5; if (g < L) { a.multiplyScalar((g - L) / g * .5); p[i].add(a); p[j].sub(a); } }
        for (let i = 0; i < p.length; i++) { const x = p[i], f = this.world.height(x.x, x.z, x.y) + RAD[i]; if (x.y < f) { const y = o[i]; if (i === 2 && n === 0 && y.y - x.y > .035) this.world.thud?.(x, (y.y - x.y) * 60); x.y = f; y.x += (x.x - y.x) * .16; y.z += (x.z - y.z) * .16; y.y = x.y; } if (n === 6) this.world.push(x, RAD[i]); }
      }
      for (let i = 0; i < p.length; i++) move = Math.max(move, p[i].distanceToSquared(o[i])); if (move < 4e-6) this.still += 1 / 60; else this.still = 0;
    }
    return did;
  }
  pose() {
    const { p, h } = this, B = h.b, w = this.W ||= { hips:Q(), chest:Q(), head:Q(), aL:Q(), aR:Q(), fL:Q(), fR:Q(), tL:Q(), tR:Q(), sL:Q(), sR:Q() };
    const base = (out, l, rr, low, high) => { a.subVectors(p[l], p[rr]).normalize(); b.subVectors(p[high], p[low]).normalize(); c.crossVectors(a, b).normalize(); a.crossVectors(b, c); m.makeBasis(a, b, c); out.setFromRotationMatrix(m); };
    base(w.hips, 9, 10, 2, 1); base(w.chest, 3, 4, 2, 1);
    const swing = (out, par, dir, i, j) => { a.copy(dir).applyQuaternion(par); b.subVectors(p[j], p[i]).normalize(); out.setFromUnitVectors(a, b).multiply(par); };
    const bone = (n, par, world) => B[n].quaternion.copy(q.copy(par).invert()).multiply(world);
    a.copy(p[2]); h.root.worldToLocal(a); B.hips.position.copy(a); B.hips.quaternion.copy(this.basei).multiply(w.hips); B.spine.quaternion.identity(); bone('chest', w.hips, w.chest);
    swing(w.head, w.chest, this.neck, 1, 0); B.neck.quaternion.identity(); bone('head', w.chest, w.head);
    for (let i = 0; i < 2; i++) {
      const S = SIDES[i], o = h.arms[S], A = w['a' + S], F = w['f' + S], T = w['t' + S], K = w['s' + S];
      swing(A, w.chest, o.d1, 3 + i, 5 + i); bone('arm' + S, w.chest, A); swing(F, A, o.d2, 5 + i, 7 + i); bone('fore' + S, A, F); B['hand' + S].quaternion.identity(); B['fing' + S].quaternion.copy(o.loose);
      swing(T, w.hips, d.copy(B['shin' + S].position).normalize(), 9 + i, 11 + i); bone('thigh' + S, w.hips, T); swing(K, T, d.copy(B['foot' + S].position).normalize(), 11 + i, 13 + i); bone('shin' + S, T, K); B['foot' + S].quaternion.setFromAxisAngle(X, .35); B['toe' + S].quaternion.identity();
    }
  }
}
