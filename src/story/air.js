// Flying the plane, falling, and hanging under a parachute.
import * as THREE from 'three';
import { makePlane, makeChute, makePack } from './machines.js';
import { water, outside } from './south.js';
import { far as city, FAR, CX } from './far.js';
import { wind } from './wind.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (r, dt) => 1 - Math.exp(-dt * r);
/** Where the plane waits: on the strip, looking along it. */
export const HOME0 = [-26, 176, PI / 2];

export function createAir(k) {
  const { P, S, land, camera, motion, audio, hud, fx, sound, hurt, explode, group, onEvent, me, look } = k, solid = land.solid, a = V(), b = V(), e = V(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const made = makePlane(), g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(land.lit(made.mesh)); group.add(g);
  const plane = { ...made, kind:'plane', label:'Fly', g, yaw:0, pitch:0, roll:0, v:0, vy:0, thr:0, spin:0, fly:false, lost:false, gone:0, driver:me, steer:0, seat:[-.1, .66, .27], best:0, q:{ push:7.2, brake:5, lift:16.5, slow:15, pull:9, drag:.0078, agile:1.45, eye:1.9, far:9.6, hit:[[2.2, 0, .8, .1], [-3, 0, .5, .9], [.4, 4.6, .4, 2], [.4, -4.6, .4, 2]], tips:[[0, 1.3, 2.6], [0, 1.4, -3.4], [4.9, 2.3, .4], [-4.9, 2.3, .4], [0, 1, 0]] } }, all = [plane];
  const chute = makeChute(); group.add(land.lit(chute.mesh)); chute.mesh.rotation.order = 'YXZ'; const pack = land.lit(makePack()); group.add(pack); pack.visible = false; let old = 0, told = 0;
  const floor = (x, z, y) => Math.max(land.height(x, z), solid.top(x, z, y)), wet = (x, z, y) => water(x, z) > Math.max(land.height(x, z), y === undefined ? -99 : solid.top(x, z, y)) + .15;

  function home(t) { const HOME = t.home || (P.x > FAR && city.city ? city.city.green : HOME0); Object.assign(t, { yaw:HOME[2], pitch:0, roll:0, v:0, vy:0, thr:0, fly:false, lost:false, gone:0, steer:0 }); t.g.position.set(HOME[0], HOME[0] > FAR ? land.height(HOME[0], HOME[1]) : 0, HOME[1]); t.g.rotation.set(0, HOME[2], 0); t.g.visible = true; if (t.blur) { t.blur.visible = false; t.prop.visible = true; } if (t.gear) t.gear.visible = true; }
  /** The end of a plane: fire, smoke, and a new one on the strip a little later. */
  function wreck(t) { const p = t.g.position, mine = S.drive === t; t.g.visible = false; t.gone = 14; t.lost = t.fly = false; t.v = t.thr = 0; explode(p.clone().setY(p.y + 1), 9); fx.explosion(a.copy(p).add(b.set(2, 1.5, 1)), 1.6); if (mine) { P.set(p.x, Math.max(p.y, floor(p.x, p.z, p.y + 1)), p.z); k.lose('The plane is broken. Pull up earlier next time.'); } }
  function ditch(t) { const p = t.g.position; sound('splash', p, 1.6, .7); fx.splash(p.x, water(p.x, p.z), p.z, 5); ring(p.x, p.z, 5); ring(p.x + 1, p.z, 3); if (S.drive === t) { k.leave(); P.set(p.x, water(p.x, p.z) - 1.2, p.z); onEvent({ type:'note', text:'The plane is in the water. Swim!' }); } t.g.visible = false; t.gone = 14; t.lost = t.fly = false; }

  /* ---------- planes ---------- */
  function fly(t, dt, mine) {
    if (t.craft === 'heli') return hover(t, dt, mine); const K = t.q;
    const p = t.g.position, mx = mine ? S.mx : t.lost ? .22 : 0, my = mine ? S.my : t.lost ? -.25 : 0, up = mine && S.up, dn = mine && S.dn, s0 = t.yaw, mouse = mine && t.fly && hud.mouse;
    if (!t.fly) { t.rr = t.pr = t.yr = t.g0 = 0;                                                 // wheels on the ground
      const gas = up || my > .3, stop = dn || my < -.3; t.thr = clamp(t.thr + (gas ? .75 : stop ? -2 : mine ? 0 : -1) * dt, 0, 1); const v = t.v; t.v = Math.max(0, v + (t.thr * K.push - .11 * v - (t.thr < .06 ? 3.6 : .2) - (stop ? K.brake : 0)) * dt);
      t.steer += (mx - t.steer) * ease(5, dt); t.yaw -= t.steer * Math.min(1, v / 3) * 1.15 / (1 + v * .055) * dt; const sx = Math.sin(t.yaw), cz = Math.cos(t.yaw); p.x += sx * t.v * dt; p.z += cz * t.v * dt; let bump = 0;
      for (const [f, side, r, y] of K.hit) { a.set(p.x + sx * f + cz * side, p.y, p.z + cz * f - sx * side); const x = a.x, z = a.z; if (solid.push(a, r, p.y + y)) { p.x += a.x - x; p.z += a.z - z; bump = 1; } }
      if (bump) { if (v > 9) return wreck(t); if (v > 3) sound('crash', p, .6); t.v *= .4; }
      const f0 = floor(p.x + sx * 2.4, p.z + cz * 2.4, p.y + .3), f1 = floor(p.x, p.z, p.y + .3), y = Math.max(f1, (f0 + f1) / 2); if (p.y - y > .6 && t.v > 6) { t.fly = true; t.vy = 0; } else p.y += (y - p.y) * ease(10, dt);
      if (wet(p.x, p.z) && p.y < water(p.x, p.z) - .3) return ditch(t); t.pitch += (Math.atan2(f0 - f1, 2.4) * .8 + (my > .2 && v > 12 ? .09 : 0) - t.pitch) * ease(4, dt); t.roll += (t.steer * v * .004 - t.roll) * ease(6, dt); t.g.rotation.set(-t.pitch + Math.sin(k.T * 31) * .002 * Math.min(1, v / 5), t.yaw, t.roll + Math.sin(k.T * 27) * .0025 * Math.min(1, v / 5));
      if (t.v > K.lift && (my > .25 || up || t.v > K.lift * 1.4)) { t.fly = true; t.vy = 1.5; t.pitch = Math.max(t.pitch, .1); if (mine) onEvent({ type:'fly' }); }
    } else {
      t.thr = clamp(t.thr + (up ? .6 : dn ? -.6 : 0) * dt, t.lost ? 0 : .12, 1); if (t.lost) t.thr = .35; const v = t.v, inCity = p.x > FAR, out = outside(p.x, p.z, inCity ? 140 : 60); let rx = mx * .95, py = my * .5;
      if (out) { const w = wrap(Math.atan2((inCity ? CX : 0) - p.x, (inCity ? 0 : 60) - p.z) - t.yaw); rx = clamp(-w * 1.4, -.9, .9); if (mine && k.T > told) { told = k.T + 9; onEvent({ type:'note', text:inCity ? city.city?.key === 'isle' ? 'Turning back to the island' : 'Turning back to the city' : 'Turning back to the town' }); } }
      const alt0 = p.y - floor(p.x, p.z, p.y + 1), top = inCity ? city.city?.roof || 330 : 135; if (p.y > top) py = Math.min(py, (top + 20 - p.y) * .02);
      if (mouse && !out) { const aim = Math.asin(clamp(look.y, -1, 1)) + .15, d = wrap(k.yaw - t.yaw); if (!mx) rx = clamp(-d * 1.7, -1.05, 1.05); if (!my) py = clamp(aim, -.62, .62); }      // the nose follows the mouse
      // the air holds only a wing that is fast enough: slow, it shakes, a wing drops, the nose falls
      const stall = clamp((K.slow - v) / 4, 0, 1), bite = clamp(v / (K.slow * 1.5), .25, 1); if (stall > 0) { py -= stall * .5; rx += Math.sin(k.T * 1.3 + (t.best || 0)) * stall * .5; if (mine && stall > .5 && k.T > told) { told = k.T + 7; onEvent({ type:'warn', text:'Too slow! Nose down, more power.' }); } }
      const load = Math.abs(t.v * (t.yr || 0)) / 9.8 + Math.max(0, t.pr || 0) * v / 14; t.g0 = lerp(t.g0 || 0, load, ease(5, dt)); const rough = (.35 + wind.uWind.value.z * .9) * clamp(alt0 / 25, .15, 1) * clamp(28 / v, .3, 1);
      const gx = (Math.sin(k.T * 1.7) + Math.sin(k.T * 2.9 + 1)) * rough, gz = (Math.sin(k.T * 1.1 + 2) + Math.sin(k.T * 3.7)) * rough;
      // it takes time to start a roll and to stop it
      t.rr = (t.rr || 0) + ((rx - t.roll) * 13 * bite - (t.rr || 0) * 5.4 + gz * .5) * dt; t.pr = (t.pr || 0) + ((py - t.pitch) * 9.5 * bite - (t.pr || 0) * 5 + gx * .22) * dt; t.roll += t.rr * dt; t.pitch += t.pr * dt;
      const cushion = clamp(1 - alt0 / 7, 0, 1); t.v = Math.max(5, v + (t.thr * K.pull - K.drag * v * v * (1 - cushion * .25) - 9.8 * Math.sin(t.pitch) * .62 - Math.min(5, load * load * .32)) * dt); const yr = -Math.tan(clamp(t.roll, -1.25, 1.25)) * 9.8 / Math.max(t.v, 14) * K.agile; t.yr = lerp(t.yr || 0, yr, ease(3.5, dt)); t.yaw += t.yr * dt;
      const c = Math.cos(t.pitch), sx = Math.sin(t.yaw), cz = Math.cos(t.yaw), slip = (t.yr - yr) * t.v * .35, buf = stall * .02 + clamp(load - 2.2, 0, 2) * .006;
      t.vy += (t.v * Math.sin(t.pitch) - stall * 5.5 + (t.vy < -1 ? cushion * 1.6 : 0) - (1 - Math.cos(t.roll)) * 1.6 + gx * .5 - t.vy) * ease(3.4, dt); p.x += (sx * c * t.v + cz * slip) * dt; p.z += (cz * c * t.v - sx * slip) * dt; p.y += t.vy * dt; const jig = Math.sin(k.T * 53) * buf; t.g.rotation.set(-t.pitch + jig, t.yaw, t.roll + Math.sin(k.T * 47) * buf * 1.6); t.g.updateMatrixWorld(); if (mine && buf > .006) fx.shake(buf * 6);
      for (const [x, y, z] of K.tips) { a.set(x, y, z).applyMatrix4(t.g.matrixWorld); if (solid.at(a.x, a.y, a.z, .15) || a.y < land.height(a.x, a.z) - .1 && y > 1.05) return wreck(t); }
      const f = floor(p.x, p.z, p.y + 1); if (wet(p.x, p.z, p.y + 1)) { if (p.y < water(p.x, p.z) - .2) return ditch(t); } else if (p.y <= f) { if (t.lost || t.vy < -7 || Math.abs(t.roll) > .55 || t.pitch < -.32) return wreck(t); p.y = f; const hard = -t.vy; t.fly = false; t.thr = 0; sound('land', p, 1.2, .8); audio.play('skid', { volume:.5 }); if (mine) { fx.shake(clamp(hard * .08, .05, .5)); if (hard > 4.5) onEvent({ type:'note', text:'Hard landing' }); else if (hard < 1.6) onEvent({ type:'note', text:'Smooth landing!' }); } fx.dust(p.x, p.y, p.z, 2.4, 0xb9b0a0, .4); if (mine) onEvent({ type:'landed', v:t.v }); }
    }
    if (t.prop) { t.spin += dt * (t.thr * 46 + (mine ? 13 : 0)); t.prop.rotation.z = t.spin; t.blur.visible = t.thr > .12 || t.fly; } if (t.gear) t.gear.visible = !t.fly || p.y - land.height(p.x, p.z) < 11; if (t.flame) { t.flame.visible = t.thr > .25; t.flame.scale.set(1, 1, t.thr * (.85 + .15 * Math.sin(k.T * 61))); }
    if (!mine) return; P.copy(p); S.speed = t.v; const turn = wrap(t.yaw - s0); if (mouse) S.lookAt = k.T; else motion.nudge(turn, 0); audio.engine(.12 + t.thr * .75 + clamp(t.v / 90, 0, .3), t.snd || 'plane');
    if (t.seat) pose(t, dt); else me.root.visible = false; camAt(e.set(p.x, p.y + K.eye + Math.min(1, t.v / 20) * .5, p.z), K.far + t.v * .05 + (t.g0 || 0) * .35, dt, t.yaw, t.pitch * .7 - (t.fly ? .15 : .2), t.v > 2 ? 1.1 : 9); if (t.fly) { camera.rotateZ(-t.roll * .3); S.rush = clamp((t.v - 30) / 50, 0, .85); trails(t, dt); } else S.rush = 0; k.stage.wide = clamp((t.v - 18) / 60, 0, 1) * 13;
    hud.gauge(t.v * 3.6, p.y - Math.max(land.height(p.x, p.z), water(p.x, p.z)), t.thr);
  }
  /** The helicopter: arrows go up and down, the stick leans it, it stands still in the air when you let go. */
  function hover(t, dt, mine) {
    const p = t.g.position, mx = mine ? S.mx : t.lost ? 1 : 0, my = mine ? S.my : 0, up = mine && S.up, dn = mine && S.dn, s0 = t.yaw, inCity = p.x > FAR; t.thr = clamp(t.thr + (mine ? .55 : t.fly ? -.25 : -.3) * dt, 0, 1);
    if (!t.fly) { if (Math.abs(t.v) < .02) t.v = 0; const f = floor(p.x, p.z, p.y + .5); p.y += (f - p.y) * ease(10, dt); t.v *= Math.exp(-dt * 4); t.pitch *= Math.exp(-dt * 5); t.roll *= Math.exp(-dt * 5); if (up && t.thr > .8) { t.fly = true; t.vy = 1; if (mine) onEvent({ type:'fly' }); } }
    else {
      const top = inCity ? city.city?.roof || 330 : 135, out = outside(p.x, p.z, inCity ? 110 : 40), f = floor(p.x, p.z, p.y + 1), alt = p.y - f, low = clamp(alt / 5, .15, 1), want = t.lost ? -14 : up ? 8.5 : dn ? -Math.min(8, 1.6 + alt * .5) : 0; t.vy += (want - t.vy) * ease(t.lost ? .8 : 2.2, dt); if (p.y > top) t.vy = Math.min(t.vy, (top - p.y) * .4);
      let go = my * (my > 0 ? 34 : 12) * low, rx = mx; if (hud.mouse && mine && !mx) rx = clamp(-wrap(k.yaw - t.yaw) * 1.5, -1, 1); if (out) { const w = wrap(Math.atan2((inCity ? CX : 0) - p.x, (inCity ? 0 : 60) - p.z) - t.yaw); rx = clamp(-w * 1.4, -1, 1); go = Math.abs(w) > 1 ? 5 : 16; if (mine && k.T > told) { told = k.T + 9; onEvent({ type:'note', text:inCity ? city.city?.key === 'isle' ? 'Turning back to the island' : 'Turning back to the city' : 'Turning back to the town' }); } }
      const a0 = (go - t.v) * ease(.9, dt); t.v += a0; t.dr = (t.dr || 0) + (-t.steer * Math.abs(t.v) * .55 - (t.dr || 0)) * ease(1.1, dt); t.steer += (rx - t.steer) * ease(3.2, dt); t.yaw -= t.steer * (t.lost ? 4 : 1.25) * dt; t.pitch += (-clamp(a0 / dt * .035 + t.v * .0045, -.34, .34) - t.pitch) * ease(3, dt); t.roll += (t.steer * (.06 + Math.abs(t.v) * .013) - t.roll) * ease(3, dt);
      const sx = Math.sin(t.yaw), cz = Math.cos(t.yaw), sp = Math.hypot(t.v, t.vy); p.x += (sx * t.v - cz * (t.dr - -t.steer * Math.abs(t.v) * .55)) * dt; p.z += (cz * t.v + sx * (t.dr - -t.steer * Math.abs(t.v) * .55)) * dt; p.y += (t.vy + Math.sin(k.T * 1.3) * .16) * dt;
      for (const [f1, side, r, y] of t.q.hit) { a.set(p.x + sx * f1 + cz * side, p.y, p.z + cz * f1 - sx * side); const x = a.x, z = a.z; if (solid.push(a, r, p.y + y)) { if (Math.abs(t.v) > 11 || t.lost) return wreck(t); p.x += a.x - x; p.z += a.z - z; if (sp > 3) sound('crash', p, .4); t.v *= -.3; } }
      if (wet(p.x, p.z, p.y + 1)) { if (p.y < water(p.x, p.z) - .1) return ditch(t); } else { const g1 = floor(p.x, p.z, p.y + 1); if (p.y <= g1) { if (t.vy < -10 || Math.abs(t.v) > 17) return wreck(t); p.y = g1; t.fly = false; t.vy = 0; sound('land', p, 1, .8); if (mine) onEvent({ type:'landed', v:t.v }); } else if (alt < 9 && Math.random() < dt * 14 * t.thr) { const r = Math.random() * 6.28; fx.dust(p.x + Math.sin(r) * 5, g1 + .2, p.z + Math.cos(r) * 5, 2.2, 0xb9a98a, .22); } }
    }
    t.g.rotation.set(-t.pitch + Math.sin(k.T * 33) * .002 * t.thr, t.yaw, t.roll + Math.sin(k.T * 29) * .002 * t.thr); t.spin += dt * t.thr * 34; if (t.rotor) { t.rotor.rotation.y = t.spin; t.tail.rotation.x = t.spin * 2.3; t.disc.visible = t.thr > .55; }
    if (!mine) return; P.copy(p); S.speed = Math.abs(t.v); if (t.fly && hud.mouse) S.lookAt = k.T; else motion.nudge(wrap(t.yaw - s0), 0); audio.engine(t.thr * (.55 + clamp((Math.abs(t.v) + Math.abs(t.vy)) / 60, 0, .45)), 'heli'); if (t.seat) pose(t, dt); else me.root.visible = false;
    camAt(e.set(p.x, p.y + t.q.eye, p.z), t.q.far + Math.abs(t.v) * .08, dt, t.yaw, -.2, t.v > 3 ? 1.3 : 9); if (t.fly) camera.rotateZ(-t.roll * .22); k.stage.wide = clamp(Math.abs(t.v) / 34, 0, 1) * 7; hud.gauge(Math.abs(t.v) * 3.6, p.y - Math.max(land.height(p.x, p.z), water(p.x, p.z)), t.thr);
  }
  /** Puts the driver on the seat, whatever way the machine leans. */
  function pose(t, dt) { const h = me, r = h.root, G = t.spec?.grip; h.want.sit = h.want.wheel = 1; h.want.fall = h.want.hang = 0; r.rotation.order = 'YXZ'; r.rotation.copy(t.g.rotation); r.position.set(t.seat[2], t.seat[1], t.seat[0]).applyEuler(t.g.rotation).add(t.g.position); h.update(dt, 0, { far:false, skip:false });
    if (G) { const s = Math.abs(t.v), x = t.seat, K = t.spec, y = x[1], g = t.hold ||= { grip:[G[0] - x[0], G[1] - y, G[2]], peg:[K.peg[0] - x[0], K.peg[1] - y, K.peg[2]], foot:[.12, -y, .34], bend:K.bend }; t.stand = (t.stand || 0) + ((s < 1.6 ? 1 : 0) - (t.stand || 0)) * ease(7, dt); const u = t.stand, q0 = t.toe ||= [0, 0, 0]; for (let i = 0; i < 3; i++) q0[i] = lerp(g.peg[i], g.foot[i], u); q0[1] += Math.sin(u * PI) * .1; g.drop = u > .02 ? q0 : null; if (K.crank) { const a = t.turn || 0, r = K.crank, y0 = K.peg[1] - y, f0 = K.peg[0] - x[0], up = Math.cos(a) * r, on = Math.sin(a) * r; g.peg[0] = f0 + on; g.peg[1] = y0 + up; const L = [f0 - on, y0 - up, K.peg[2]]; for (let i = 0; i < 3; i++) q0[i] = lerp(L[i], g.foot[i], u); g.drop = q0; } h.mount(g, clamp(t.steer * s * .05, -1, 1), -t.steer); }
  }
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
    const falling = s.mode === 'fall'; camAt(e.set(P.x, P.y + (falling ? .9 : lerp(1, 4.5, s.open)), P.z), falling ? 5.2 : lerp(5.2, 12.6, s.open), dt, s.yaw, falling ? -.75 : -.2, falling ? 99 : 1.4); S.rush = falling ? clamp(-s.vy / 30, 0, 1) : .3; hud.gauge(Math.hypot(s.vx, s.vy, s.vz) * 3.6, alt, null); S.speed = Math.hypot(s.vx, s.vz); k.stage.wide = falling ? clamp(-s.vy / 36, 0, 1) * 15 : 3; camera.rotateZ((falling ? s.side * .12 : -s.roll * .3)); if (falling) { fx.shake(clamp(-s.vy / 36, 0, 1) * .035); streaks(dt, s.vx, s.vy, s.vz); }
    if (P.y <= Math.max(floor(P.x, P.z, P.y - s.vy * dt + .1), w)) touch(s);
  }
  function touch(s) {
    P.y = Math.max(floor(P.x, P.z, P.y + 1), wet(P.x, P.z, P.y + 1) ? water(P.x, P.z) - 1.15 : -99); const inWater = wet(P.x, P.z, P.y + 1); S.air = null; S.rush = 0; k.stage.wide = 0; S.vx = s.vx * .5; S.vz = s.vz * .5; S.vy = 0; S.ground = true; S.dip = .1; me.root.visible = false; pack.visible = false; hud.drive(false); hud.fly(false); if (!S.dead) k.stage.gun.show(true); onEvent({ type:'drive', on:false }); motion.face(s.yaw - PI, -.02);
    if (inWater) { sound('splash', P, 1.3); fx.splash(P.x, water(P.x, P.z), P.z, 2); ring(P.x, P.z, 3); } else { audio.play('land'); fx.dust(P.x, P.y, P.z, 1.6, 0xb9a98a, .35); if (s.vy < -13) hurt(Math.round((-s.vy - 11) * 7)); }
    if (s.mode === 'chute') { old = 5; chute.mesh.position.x -= Math.sin(s.yaw) * 1.5; chute.mesh.position.z -= Math.cos(s.yaw) * 1.5; chute.lines.visible = chute.straps.visible = false; } else chute.mesh.visible = false; onEvent({ type:'touch' }); k.landed?.();
  }

  /* ---------- wind you can see ---------- */
  const SN = 46, sPos = new Float32Array(SN * 6), sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage)); const lines = new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ color:0xffffff, transparent:true, opacity:.2, depthWrite:false })); lines.frustumCulled = false; lines.visible = false; group.add(lines); const seeds = Array.from({ length:SN }, () => V(Math.random() * 24 - 12, Math.random() * 16 - 8, Math.random() * 24 - 12)); let windy = 0;
  /** Thin lines of air rush past you. */
  function streaks(dt, x, y, z) { const v = Math.hypot(x, y, z); windy = .12; lines.visible = v > 24; if (!lines.visible) return; lines.material.opacity = clamp((v - 24) / 60, .04, .2); const l = .022; for (let i = 0; i < SN; i++) { const s = seeds[i]; s.x -= x * dt; s.y -= y * dt; s.z -= z * dt; if (Math.abs(s.x) > 12) s.x -= Math.sign(s.x) * 24; if (Math.abs(s.y) > 8) s.y -= Math.sign(s.y) * 16; if (Math.abs(s.z) > 12) s.z -= Math.sign(s.z) * 24; const o = i * 6, c = camera.position; sPos[o] = c.x + s.x; sPos[o + 1] = c.y + s.y; sPos[o + 2] = c.z + s.z; sPos[o + 3] = c.x + s.x + x * l; sPos[o + 4] = c.y + s.y + y * l; sPos[o + 5] = c.z + s.z + z * l; } sGeo.attributes.position.needsUpdate = true; }
  /* white trails from the wing tips in a hard turn */
  const TN = 44, tGeo = new THREE.BufferGeometry(), tPos = new Float32Array(TN * 4 * 3), tA = new Float32Array(TN * 4 * 4).fill(1), ti = []; for (let w = 0; w < 2; w++) for (let i = 0; i < TN - 1; i++) { const o = (w * TN + i) * 2; ti.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3).setUsage(THREE.DynamicDrawUsage)); tGeo.setAttribute('color', new THREE.BufferAttribute(tA, 4).setUsage(THREE.DynamicDrawUsage)); tGeo.setIndex(ti);
  const trail = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide })); trail.frustumCulled = false; trail.visible = false; group.add(trail); let tAt = 0, tLive = 0; const tp = [...Array(TN * 2)].map(() => ({ p:V(), a:0 }));
  function trails(t, dt) {
    streaks(dt, Math.sin(t.yaw) * t.v, t.vy, Math.cos(t.yaw) * t.v); const m = trail.material, hard = clamp(((t.g0 || 0) - 1.1) * .5, 0, .55); tAt += dt; const step = tAt > .035; if (step) tAt = 0; tLive = hard > .02 ? 2 : tLive - dt; trail.visible = tLive > 0; if (!trail.visible) { for (const o of tp) o.a = 0; return; } void m;
    for (let w = 0; w < 2; w++) { const at = w * TN; if (step) for (let i = TN - 1; i > 0; i--) { const x = tp[at + i], y = tp[at + i - 1]; x.p.copy(y.p); x.a = y.a * .955; } const tip = t.q.tips[2 + w], o = tp[at]; o.p.set(tip[0], tip[1], tip[2] - 1).applyMatrix4(t.g.matrixWorld); if (!step && !tp[at + 1].a) tp[at + 1].p.copy(o.p); o.a = hard; for (let i = 0; i < TN; i++) { const x = tp[at + i], n = (at + i) * 2, h = .03 + i * .004; for (let u = 0; u < 2; u++) { const z = (n + u) * 3; tPos[z] = x.p.x; tPos[z + 1] = x.p.y + (u ? h : -h); tPos[z + 2] = x.p.z; tA[(n + u) * 4 + 3] = x.a; } } }
    tGeo.attributes.position.needsUpdate = tGeo.attributes.color.needsUpdate = true;
  }

  /* ---------- rings on water ---------- */
  const RN = 14, rings = new THREE.InstancedMesh(new THREE.RingGeometry(.86, 1, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color:0xdfeaf0, transparent:true, opacity:.34, depthWrite:false }), RN), rs = [...Array(RN)].map(() => ({ t:9, x:0, z:0, s:1, y:0 })); rings.frustumCulled = false; rings.renderOrder = 4; group.add(rings); let ri = 0;
  function ring(x, z, s = 1) { const r = rs[ri++ % RN], y = water(x, z); if (y < -50) return; r.t = 0; r.x = x; r.z = z; r.s = s; r.y = y + .03; }

  /* ---------- rockets of the fighter ---------- */
  const shell = new THREE.CylinderGeometry(.05, .09, 1.5, 8).rotateX(PI / 2), steel = new THREE.MeshStandardMaterial({ color:0xd9dcd8, metalness:.5, roughness:.4 }), shots = [...Array(6)].map(() => { const m = new THREE.Mesh(shell, steel); m.visible = false; group.add(m); return { m, v:V(), t:0 }; }); let wing = 1, again = 0;
  function rocket() {
    const t = S.drive; if (!t?.rockets || !t.fly || k.T < again || S.dead) return false; const s = shots.find(o => o.t <= 0); if (!s) return false; again = k.T + .38; wing *= -1;
    s.t = 3.2; s.v.set(0, -.035, 1).applyEuler(t.g.rotation).multiplyScalar(t.v + 105); s.m.position.set(wing * 2.7, 1.5, 1.5).applyEuler(t.g.rotation).add(t.g.position); s.m.rotation.copy(t.g.rotation); s.m.visible = true; audio.play('throw', { volume:.9, rate:.7 }); audio.play('boom', { volume:.22, rate:2.1 }); return true;
  }
  function rocketStep(dt) {
    for (const s of shots) if (s.t > 0) { const p = s.m.position, l = s.v.length() * dt; s.t -= dt; a.copy(s.v).normalize(); const r = solid.ray(p, a, l + .3), hit = r < l + .25; p.addScaledVector(a, hit ? Math.max(0, r - .4) : l); if (Math.random() < dt * 50) fx.dust(p.x, p.y, p.z, 1.1, 0xe8e4dc, .3); const sea = water(p.x, p.z), f = Math.max(land.height(p.x, p.z), sea); if (hit || p.y < f || s.t <= 0) { s.t = 0; s.m.visible = false; if (p.y < f) p.y = f + .3; if (k.quiet(p.x, p.z)) continue; if (sea > land.height(p.x, p.z) && p.y < sea + 1) { ring(p.x, p.z, 7); sound('splash', p, 1.8, .6); } explode(p, 8); } }
  }

  home(plane);
  return {
    plane, all, chute, home, fly, rocket,
    /** One more machine that flies. */
    add(t) { t.g.rotation.order = 'YXZ'; Object.assign(t, { kind:'plane', yaw:0, pitch:0, roll:0, v:0, vy:0, thr:0, spin:0, fly:false, lost:false, gone:0, driver:me, steer:0, best:0 }); all.push(t); home(t); return t; },
    drift, fall, pull, pose, camAt, ring, floor, wet, wreck,
    /** Every frame, whoever flies. */
    update(dt) {
      rocketStep(dt); if (windy > 0 && (windy -= dt) <= 0) lines.visible = false; if (S.drive?.kind !== 'plane') { trail.visible = false; if (!S.air) k.stage.wide = Math.max(0, S.drive ? clamp((S.speed - 12) / 40, 0, 1) * 9 : 0); }
      for (const t of all) if (t.gone > 0) { if ((t.gone -= dt) <= 0) home(t); } else if (S.drive !== t && (t.fly || t.v > 0 || t.thr > 0)) fly(t, dt, false);
      if (old > 0) { old -= dt; const m = chute.mesh, t = clamp((5 - old) / 1.1, 0, 1), f = floor(m.position.x, m.position.z, m.position.y); m.position.y += (Math.max(f, water(m.position.x, m.position.z)) + .25 - m.position.y) * ease(2.6, dt); chute.top.scale.y = lerp(1, .12, t); m.rotation.x += (-.12 - m.rotation.x) * ease(2, dt); if (old <= 0) m.visible = false; else if (old < .6) m.scale.setScalar(old / .6); }
      let on = false; for (let i = 0; i < RN; i++) { const r = rs[i]; r.t += dt; const u = r.t / 1.5; if (u < 1) { on = true; const s = r.s * (.15 + u * .9); m4.makeScale(s, 1, s); m4.setPosition(r.x, r.y - (u > .7 ? (u - .7) * .12 : 0), r.z); } else m4.makeScale(0, 0, 0); rings.setMatrixAt(i, m4); } rings.visible = on; rings.instanceMatrix.needsUpdate = on;
    },
    /** You were shot in the air. */
    camAt, ring,
    drop() { k.stage.wide = 0; hud.swim(false); S.air = null; S.rush = 0; me.root.visible = pack.visible = chute.mesh.visible = false; hud.fly(false); },
    clear() { k.stage.wide = 0; hud.swim(false); old = 0; chute.mesh.visible = pack.visible = false; S.air = null; S.rush = 0; all.forEach(home); for (const s of shots) { s.t = 0; s.m.visible = false; } hud.fly(false); },
  };
}
