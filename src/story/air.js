// Flying the plane, falling, and hanging under a parachute.
import * as THREE from 'three';
import { makePlane, makeChute, makePack } from './machines.js';
import { water, outside } from './south.js';
import { far as city, FAR, CX } from './far.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (r, dt) => 1 - Math.exp(-dt * r);
/** Where the plane waits: on the strip, looking along it. */
export const HOME0 = [-26, 176, PI / 2];

export function createAir(k) {
  const { P, S, land, camera, motion, audio, hud, fx, sound, hurt, explode, group, onEvent, me, look } = k, solid = land.solid, a = V(), b = V(), e = V(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const made = makePlane(), g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(land.lit(made.mesh)); group.add(g);
  const plane = { ...made, kind:'plane', label:'Fly', g, yaw:0, pitch:0, roll:0, v:0, vy:0, thr:0, spin:0, fly:false, lost:false, gone:0, driver:me, steer:0, seat:[-.1, .66, .27], best:0 };
  const chute = makeChute(); group.add(land.lit(chute.mesh)); chute.mesh.rotation.order = 'YXZ'; const pack = land.lit(makePack()); group.add(pack); pack.visible = false; let old = 0, told = 0;
  const floor = (x, z, y) => Math.max(land.height(x, z), solid.top(x, z, y)), wet = (x, z, y) => water(x, z) > Math.max(land.height(x, z), y === undefined ? -99 : solid.top(x, z, y)) + .15;

  function home() { const HOME = P.x > FAR && city.city ? city.city.green : HOME0; Object.assign(plane, { yaw:HOME[2], pitch:0, roll:0, v:0, vy:0, thr:0, fly:false, lost:false, gone:0, steer:0 }); g.position.set(HOME[0], 0, HOME[1]); g.rotation.set(0, HOME[2], 0); g.visible = true; made.blur.visible = false; made.prop.visible = true; }
  /** The end of the plane: fire, smoke, and a new one on the strip a little later. */
  function wreck() { const p = g.position, mine = S.drive === plane; g.visible = false; plane.gone = 14; plane.lost = plane.fly = false; plane.v = plane.thr = 0; explode(p.clone().setY(p.y + 1), 9); fx.explosion(a.copy(p).add(b.set(2, 1.5, 1)), 1.6); if (mine) { P.set(p.x, Math.max(p.y, floor(p.x, p.z, p.y + 1)), p.z); k.lose('The plane is broken. Pull up earlier next time.'); } }
  function ditch() { const p = g.position; sound('splash', p, 1.6, .7); ring(p.x, p.z, 5); ring(p.x + 1, p.z, 3); if (S.drive === plane) { k.leave(); P.set(p.x, water(p.x, p.z) - 1.2, p.z); onEvent({ type:'note', text:'The plane is in the water. Swim!' }); } g.visible = false; plane.gone = 14; plane.lost = plane.fly = false; }

  /* ---------- the plane ---------- */
  function fly(t, dt, mine) {
    const p = g.position, mx = mine ? S.mx : plane.lost ? .22 : 0, my = mine ? S.my : plane.lost ? -.25 : 0, up = mine && S.up, dn = mine && S.dn, s0 = plane.yaw;
    if (!plane.fly) {                                                 // wheels on the ground
      const gas = up || my > .3, stop = dn || my < -.3; plane.thr = clamp(plane.thr + (gas ? .75 : stop ? -2 : mine ? 0 : -1) * dt, 0, 1); const v = plane.v; plane.v = Math.max(0, v + (plane.thr * 7.2 - .11 * v - (plane.thr < .06 ? 3.6 : .2) - (stop ? 5 : 0)) * dt);
      plane.steer += (mx - plane.steer) * ease(5, dt); plane.yaw -= plane.steer * Math.min(1, v / 3) * 1.15 / (1 + v * .055) * dt; const sx = Math.sin(plane.yaw), cz = Math.cos(plane.yaw); p.x += sx * plane.v * dt; p.z += cz * plane.v * dt; let bump = 0;
      for (const [f, side, r, y] of [[2.2, 0, .8, .1], [-3, 0, .5, .9], [.4, 4.6, .4, 2], [.4, -4.6, .4, 2]]) { a.set(p.x + sx * f + cz * side, p.y, p.z + cz * f - sx * side); const x = a.x, z = a.z; if (solid.push(a, r, p.y + y)) { p.x += a.x - x; p.z += a.z - z; bump = 1; } }
      if (bump) { if (v > 9) return wreck(); if (v > 3) sound('crash', p, .6); plane.v *= .4; }
      const f0 = floor(p.x + sx * 2.4, p.z + cz * 2.4, p.y + .3), f1 = floor(p.x, p.z, p.y + .3), y = Math.max(f1, (f0 + f1) / 2); if (p.y - y > .6 && plane.v > 6) { plane.fly = true; plane.vy = 0; } else p.y += (y - p.y) * ease(10, dt);
      if (wet(p.x, p.z) && p.y < water(p.x, p.z) - .3) return ditch(); plane.pitch += (Math.atan2(f0 - f1, 2.4) * .8 + (my > .2 && v > 12 ? .09 : 0) - plane.pitch) * ease(4, dt); plane.roll += (plane.steer * v * .004 - plane.roll) * ease(6, dt); g.rotation.set(-plane.pitch + Math.sin(k.T * 31) * .002 * Math.min(1, v / 5), plane.yaw, plane.roll + Math.sin(k.T * 27) * .0025 * Math.min(1, v / 5));
      if (plane.v > 16.5 && (my > .25 || up || plane.v > 23)) { plane.fly = true; plane.vy = 1.5; plane.pitch = Math.max(plane.pitch, .1); if (mine) onEvent({ type:'fly' }); }
    } else {
      plane.thr = clamp(plane.thr + (up ? .6 : dn ? -.6 : 0) * dt, plane.lost ? 0 : .12, 1); if (plane.lost) plane.thr = .35; const v = plane.v, inCity = p.x > FAR, out = outside(p.x, p.z, inCity ? 140 : 60); let rx = mx * .95, py = my * .5;
      if (out) { const w = wrap(Math.atan2((inCity ? CX : 0) - p.x, (inCity ? 0 : 60) - p.z) - plane.yaw); rx = clamp(-w * 1.4, -.9, .9); if (mine && k.T > told) { told = k.T + 9; onEvent({ type:'note', text:inCity ? 'Turning back to the city' : 'Turning back to the town' }); } }
      if (v < 15) py -= (15 - v) * .085; { const top = inCity ? 330 : 135; if (p.y > top) py = Math.min(py, (top + 20 - p.y) * .02); }
      plane.pitch += (py - plane.pitch) * ease(2.7, dt); plane.roll += (rx - plane.roll) * ease(3, dt); plane.v = Math.max(5, v + (plane.thr * 9 - .0078 * v * v - 9.8 * Math.sin(plane.pitch) * .5) * dt); plane.yaw -= Math.tan(plane.roll) * 9.8 / Math.max(plane.v, 14) * 1.45 * dt;
      const c = Math.cos(plane.pitch), sx = Math.sin(plane.yaw), cz = Math.cos(plane.yaw); plane.vy += (plane.v * Math.sin(plane.pitch) - Math.max(0, 15 - plane.v) * .6 - plane.vy) * ease(5, dt); p.x += sx * c * plane.v * dt; p.z += cz * c * plane.v * dt; p.y += plane.vy * dt; const shake = Math.sin(k.T * 2.3) * .006 + Math.sin(k.T * 5.1) * .003; g.rotation.set(-plane.pitch + shake, plane.yaw, plane.roll + shake * 1.3); g.updateMatrixWorld();
      for (const [x, y, z] of [[0, 1.3, 2.6], [0, 1.4, -3.4], [4.9, 2.3, .4], [-4.9, 2.3, .4], [0, 1, 0]]) { a.set(x, y, z).applyMatrix4(g.matrixWorld); if (solid.at(a.x, a.y, a.z, .15) || a.y < land.height(a.x, a.z) - .1 && y > 1.05) return wreck(); }
      const f = floor(p.x, p.z, p.y + 1); if (wet(p.x, p.z, p.y + 1)) { if (p.y < water(p.x, p.z) - .2) return ditch(); } else if (p.y <= f) { if (plane.lost || plane.vy < -6 || Math.abs(plane.roll) > .55 || plane.pitch < -.32) return wreck(); p.y = f; plane.fly = false; plane.thr = 0; sound('land', p, 1.2, .8); fx.dust(p.x, p.y, p.z, 2.4, 0xb9b0a0, .4); if (mine) onEvent({ type:'landed', v:plane.v }); }
    }
    plane.spin += dt * (plane.thr * 46 + (mine ? 13 : 0)); made.prop.rotation.z = plane.spin; const fast = plane.thr > .12 || plane.fly; made.blur.visible = fast; made.prop.children[0].visible = true; made.prop.rotation.z = plane.spin;
    if (!mine) return; P.copy(p); S.speed = plane.v; const turn = wrap(plane.yaw - s0); motion.nudge(turn, 0); audio.engine(.12 + plane.thr * .75 + clamp(plane.v / 90, 0, .3), 'plane');
    pose(plane, dt); camAt(e.set(p.x, p.y + 1.9 + Math.min(1, plane.v / 20) * .5, p.z), 9.6 + plane.v * .05, dt, plane.yaw, plane.pitch * .55 - (plane.fly ? .15 : .2), plane.v > 2 ? 1.1 : 9);
    hud.gauge(plane.v * 3.6, p.y - Math.max(land.height(p.x, p.z), water(p.x, p.z)), plane.thr);
  }
  /** Puts the driver on the seat, whatever way the machine leans. */
  function pose(t, dt) { const h = me, r = h.root; h.want.sit = h.want.wheel = 1; h.want.fall = h.want.hang = 0; r.rotation.order = 'YXZ'; r.rotation.copy(t.g.rotation); r.position.set(t.seat[2], t.seat[1], t.seat[0]).applyEuler(t.g.rotation).add(t.g.position); h.update(dt, 0, { far:false, skip:false }); }
  /** The camera on its arm. It swings back behind you when you leave the view alone. */
  function camAt(at, far, dt, yaw, pitch, wait) {
    if (k.T - S.lookAt > wait) motion.nudge(wrap(yaw - k.yaw) * ease(2.4, dt), (pitch - Math.asin(clamp(look.y, -1, 1))) * ease(1.8, dt));
    b.copy(look).multiplyScalar(-1); const wall = Math.max(2, Math.min(far, solid.ray(at, b, far + .5) - .4)); S.arm = (S.arm || far) + (wall - (S.arm || far)) * (wall < S.arm ? 1 : ease(3, dt)); camera.position.copy(at).addScaledVector(b, S.arm); camera.position.y = Math.max(camera.position.y, Math.max(land.height(camera.position.x, camera.position.z), water(camera.position.x, camera.position.z)) + .5);
  }

  /* ---------- falling and the parachute ---------- */
  function fall(vx, vz, vy, open) {
    S.air = { mode:'fall', vx, vy, vz, yaw:k.yaw, roll:0, tip:0, open:0, t:0, side:0 }; S.ground = false; k.duck(false); me.reset(); me.root.rotation.order = 'YXZ'; me.root.visible = true; pack.visible = true; old = 0; chute.mesh.visible = false; S.arm = 0; S.lookAt = -9; k.stage.gun.show(false); hud.drive(true); hud.fly(false); onEvent({ type:'drive', on:true }); if (open) pull();
  }
  function pull() { const s = S.air; if (!s || s.mode !== 'fall') return; s.mode = 'chute'; s.t = 0; chute.mesh.visible = true; chute.mesh.scale.set(1, 1, 1); chute.lines.visible = chute.straps.visible = true; pack.visible = false; s.yaw = k.yaw; sound('throw', P, 1.8, .55); k.later(.28, () => S.air === s && sound('bounce', P, 1.6, .4)); S.lookAt = k.T - 1; }
  function drift(dt) {
    const s = S.air, h = me; s.t += dt; const f = floor(P.x, P.z, P.y), w = wet(P.x, P.z, P.y) ? water(P.x, P.z) - 1.15 : -99, low = Math.max(f, w), alt = P.y - low; s.side += (S.mx - s.side) * ease(3.5, dt); const box = outside(P.x, P.z, P.x > FAR ? 25 : 0) ? 0 : 1;
    if (s.mode === 'fall') {
      s.vy += (-9.8 + 9.8 * (s.vy / 36) ** 2 * (s.vy < 0 ? 1 : -1)) * dt; const sn = Math.sin(k.yaw), c = Math.cos(k.yaw), wx = (sn * S.my * 14 - c * S.mx * 10) * box, wz = (c * S.my * 14 + sn * S.mx * 10) * box, r = ease(1.1, dt); s.vx += (wx - s.vx) * r; s.vz += (wz - s.vz) * r; s.yaw += wrap(k.yaw - s.yaw) * ease(3, dt); s.tip += (1.32 + S.my * .22 - s.tip) * ease(2.4, dt); s.roll += (-s.side * .45 - s.roll) * ease(4, dt);
      if (alt < Math.max(15, -s.vy * 1.25)) pull();
    } else {
      s.open = clamp(s.t / .75, 0, 1); const turn = -s.side * 1.2 * dt * s.open; s.yaw += turn; motion.nudge(turn, 0); const go = (7.6 + S.my * 3.6) * s.open * box, sn = Math.sin(s.yaw), c = Math.cos(s.yaw), r = ease(1.5, dt); s.vx += (sn * go - s.vx) * r; s.vz += (c * go - s.vz) * r; const sink = S.my < -.25 ? -2.7 : S.my > .3 ? -6.4 : -4.5; s.vy += (sink - s.vy) * ease(s.vy < -9 ? 4.6 : 2.2, dt); s.roll += (s.side * .5 - s.roll) * ease(2.5, dt); s.tip += (-.12 - S.my * .16 + (1 - s.open) * -.5 - s.tip) * ease(3, dt);
    }
    const ox = P.x, oz = P.z; P.x += s.vx * dt; P.z += s.vz * dt; P.y += s.vy * dt; if (solid.push(P, .5, P.y, .4)) { s.vx = (P.x - ox) / dt * .5; s.vz = (P.z - oz) / dt * .5; }
    h.want.sit = h.want.wheel = 0; h.want.fall = s.mode === 'fall' ? 1 : 0; h.want.hang = s.mode === 'chute' ? 1 : 0; const R = h.root; R.position.copy(P); R.rotation.set(s.mode === 'fall' ? s.tip : -s.tip * .6 + Math.sin(k.T * 1.6) * .05, s.yaw, s.roll); if (s.mode === 'fall') { a.set(0, .95, 0).applyEuler(R.rotation); R.position.sub(a).y += .6; } h.update(dt, 0, {});
    if (pack.visible) { R.updateMatrixWorld(true); a.setFromMatrixPosition(h.b.chest.matrixWorld); pack.quaternion.setFromRotationMatrix(m4.extractRotation(h.b.chest.matrixWorld)); pack.position.copy(a).add(b.set(0, .1, -.2).applyQuaternion(pack.quaternion)); }
    if (s.mode === 'chute') { const m = chute.mesh, o = s.open, pop = o < 1 ? Math.sin(o * PI * .5) ** 2 * (1 + .18 * Math.sin(o * PI)) : 1; m.rotation.set(-s.tip * .5, s.yaw, s.roll); a.set(0, chute.drop, 0).applyEuler(m.rotation); m.position.copy(P).add(a); const br = 1 + Math.sin(k.T * 3.1) * .012; chute.top.scale.set(Math.max(.06, pop) * br, lerp(2.4, 1, pop), Math.max(.12, pop)); chute.lines.scale.set(Math.max(.1, pop), 1, 1); }
    const falling = s.mode === 'fall'; camAt(e.set(P.x, P.y + (falling ? .9 : lerp(1, 4.5, s.open)), P.z), falling ? 5.2 : lerp(5.2, 12.6, s.open), dt, s.yaw, falling ? -.75 : -.2, falling ? 99 : 1.4); S.rush = falling ? clamp(-s.vy / 30, 0, 1) : .3; hud.gauge(Math.hypot(s.vx, s.vy, s.vz) * 3.6, alt, null); S.speed = Math.hypot(s.vx, s.vz);
    if (P.y <= Math.max(floor(P.x, P.z, P.y - s.vy * dt + .1), w)) touch(s);
  }
  function touch(s) {
    P.y = Math.max(floor(P.x, P.z, P.y + 1), wet(P.x, P.z, P.y + 1) ? water(P.x, P.z) - 1.15 : -99); const inWater = wet(P.x, P.z, P.y + 1); S.air = null; S.rush = 0; S.vx = s.vx * .5; S.vz = s.vz * .5; S.vy = 0; S.ground = true; S.dip = .1; me.root.visible = false; pack.visible = false; hud.drive(false); hud.fly(false); if (!S.dead) k.stage.gun.show(true); onEvent({ type:'drive', on:false }); motion.face(s.yaw - PI, -.02);
    if (inWater) { sound('splash', P, 1.3); ring(P.x, P.z, 3); } else { audio.play('land'); fx.dust(P.x, P.y, P.z, 1.6, 0xb9a98a, .35); if (s.vy < -13) hurt(Math.round((-s.vy - 11) * 7)); }
    if (s.mode === 'chute') { old = 5; chute.mesh.position.x -= Math.sin(s.yaw) * 1.5; chute.mesh.position.z -= Math.cos(s.yaw) * 1.5; chute.lines.visible = chute.straps.visible = false; } else chute.mesh.visible = false; onEvent({ type:'touch' }); k.landed?.();
  }

  /* ---------- rings on water ---------- */
  const RN = 14, rings = new THREE.InstancedMesh(new THREE.RingGeometry(.86, 1, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color:0xdfeaf0, transparent:true, opacity:.34, depthWrite:false }), RN), rs = [...Array(RN)].map(() => ({ t:9, x:0, z:0, s:1, y:0 })); rings.frustumCulled = false; rings.renderOrder = 4; group.add(rings); let ri = 0;
  function ring(x, z, s = 1) { const r = rs[ri++ % RN], y = water(x, z); if (y < -50) return; r.t = 0; r.x = x; r.z = z; r.s = s; r.y = y + .03; }

  home();
  return {
    plane, chute, home, fly, drift, fall, pull, pose, camAt, ring, floor, wet, wreck,
    /** Every frame, whoever flies. */
    update(dt) {
      if (plane.gone > 0 && (plane.gone -= dt) <= 0) home(); else if (!plane.gone && S.drive !== plane && (plane.fly || plane.v > 0)) fly(plane, dt, false);
      if (old > 0) { old -= dt; const m = chute.mesh, t = clamp((5 - old) / 1.1, 0, 1), f = floor(m.position.x, m.position.z, m.position.y); m.position.y += (Math.max(f, water(m.position.x, m.position.z)) + .25 - m.position.y) * ease(2.6, dt); chute.top.scale.y = lerp(1, .12, t); m.rotation.x += (-.12 - m.rotation.x) * ease(2, dt); if (old <= 0) m.visible = false; else if (old < .6) m.scale.setScalar(old / .6); }
      let on = false; for (let i = 0; i < RN; i++) { const r = rs[i]; r.t += dt; const u = r.t / 1.5; if (u < 1) { on = true; const s = r.s * (.15 + u * .9); m4.makeScale(s, 1, s); m4.setPosition(r.x, r.y - (u > .7 ? (u - .7) * .12 : 0), r.z); } else m4.makeScale(0, 0, 0); rings.setMatrixAt(i, m4); } rings.visible = on; rings.instanceMatrix.needsUpdate = on;
    },
    /** You were shot in the air. */
    drop() { S.air = null; S.rush = 0; me.root.visible = pack.visible = chute.mesh.visible = false; hud.fly(false); },
    clear() { old = 0; chute.mesh.visible = pack.visible = false; S.air = null; S.rush = 0; home(); hud.fly(false); },
  };
}
