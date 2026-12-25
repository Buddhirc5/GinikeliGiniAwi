// Swimming: deep water carries you. Push the stick and you swim, let go and you tread water, reach the shore and you walk out.
import * as THREE from 'three';
import { water } from './south.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (r, dt) => 1 - Math.exp(-dt * r);
const DEEP = 1.15, STAND = .95, LOW = 1.18, CHEST = 1.27;

/** k: what the story lends (see createAir), with air.camAt and air.ring. */
export function createSwim(k) {
  const { P, S, land, motion, audio, hud, fx, sound, me, onEvent, outside } = k, solid = land.solid, a = V(), e = V(); let told = 0;
  const depth = (x, z, y) => water(x, z) - land.ground(x, z, y);

  /** Call it while you walk. True when the water has taken you. */
  function enter() {
    const w = water(P.x, P.z); if (w < -90 || P.y > w - .9 || depth(P.x, P.z, P.y + .4) < DEEP) return false;
    S.air = { mode:'swim', yaw:k.yaw, v:0, tip:0, roll:0, t:0, beat:0, push:0, vx:S.vx * .4, vz:S.vz * .4 }; S.vx = S.vz = S.vy = 0; S.ground = true; S.wade = 0; S.lookAt = -9; S.arm = 1.2; k.duck(false); k.near2(true);
    me.reset(); me.root.rotation.order = 'YXZ'; me.root.visible = true; me.stroke = 0; me.prone = 0; k.stage.gun.show(false); hud.drive(true); hud.fly(false); hud.swim(true); onEvent({ type:'drive', on:true }); k.air.ring(P.x, P.z, 2.6); if (told < 2) { told++; onEvent({ type:'note', text:'Deep water. You swim now. Push the stick to the shore.' }); } return true;
  }
  /** Feet on the ground again. */
  function out(y) { const s = S.air; S.air = null; if (y !== undefined) P.y = y; S.vx = s.vx * .6; S.vz = s.vz * .6; S.vy = 0; S.ground = true; S.dip = .08; me.root.visible = false; me.want.swim = me.w.swim = 0; k.near2(false); hud.swim(false); hud.drive(false); if (!S.dead) k.stage.gun.show(true); onEvent({ type:'drive', on:false }); }

  function step(dt) {
    const s = S.air, w = water(P.x, P.z), ml = Math.min(1, Math.hypot(S.mx, S.my)), sn = Math.sin(k.yaw), c = Math.cos(k.yaw); s.t += dt; if (w < -90) return out(Math.max(land.ground(P.x, P.z, 9), -9));
    const wx = sn * S.my - c * S.mx, wz = c * S.my + sn * S.mx, fast = S.sprint || ml > .9, top = ml < .12 ? 0 : fast ? 3.6 : 1.9; if (top) { const d = wrap(Math.atan2(wx, wz) - s.yaw), y0 = s.yaw; s.yaw += clamp(d, -2.6 * dt, 2.6 * dt); s.turn = (s.yaw - y0) / dt; } else s.turn = 0;
    // every arm stroke gives a push, then you glide
    s.v += (top - s.v) * ease(top > s.v ? 1.6 : 1.1, dt); const surge = 1 + .16 * Math.sin((me.stroke || 0) * 4 * PI) * clamp(s.v / 2, 0, 1), r = ease(3.2, dt); s.vx += (Math.sin(s.yaw) * s.v * surge - s.vx) * r; s.vz += (Math.cos(s.yaw) * s.v * surge - s.vz) * r;
    const ox = P.x, oz = P.z; P.x += s.vx * dt; P.z += s.vz * dt; P.y = w - LOW; let hit = solid.push(P, .42, P.y, .5); if (outside(P.x, P.z, 4)) { P.x = ox; P.z = oz; s.v *= .5; } const w2 = water(P.x, P.z);
    // a wall, a pier or a boat in front: hold on and climb up
    if (w2 < -90 || !hit && land.height(P.x, P.z) > w2 + .7) { P.x = ox; P.z = oz; hit = true; } s.push = hit && top ? s.push + dt : 0;
    if (s.push > .35) { s.push = 0; for (const d of [.7, 1.1, 1.6, 2.2]) { const x = P.x + Math.sin(s.yaw) * d, z = P.z + Math.cos(s.yaw) * d, y = land.ground(x, z, w + 1.7); if (y > w - .9 && y < w + 1.7 && !solid.at(x, y + .9, z, .3)) { sound('splash', P, .7, 1.2); P.x = x; P.z = z; return out(y); } } }
    if (w2 > -90 && depth(P.x, P.z, P.y + .4) < STAND) return out(Math.max(land.ground(P.x, P.z, P.y + .5), w2 - LOW));
    S.speed = Math.hypot(P.x - ox, P.z - oz) / dt; const go = clamp((s.v - .5) / 1.3, 0, 1), swell = Math.sin(s.t * 1.7) * .035 + Math.sin(s.t * .9 + 1) * .03;
    me.prone += (go - me.prone) * ease(2.6, dt); me.stroke += dt * (.32 + go * .42 * clamp(s.v / 3, .5, 1.1)); me.want.swim = 1; me.w.swim = Math.max(me.w.swim, Math.min(1, s.t * 5)); s.tip += (go * 1.27 + (1 - go) * .12 - s.tip) * ease(3, dt); s.roll += (Math.sin(me.stroke * 2 * PI) * .36 * go - s.turn * .12 - s.roll) * ease(7, dt);
    const R = me.root, y = w + swell - .1 + go * .2; R.rotation.set(s.tip, s.yaw, 0); R.rotateY(-s.roll); a.set(0, CHEST, 0).applyEuler(R.rotation); R.position.set(P.x - a.x, y - a.y, P.z - a.z); me.update(dt, 0, {});
    // hands in, feet kicking: rings, drops and sound
    const beat = Math.floor(me.stroke * 2); if (beat !== s.beat) { s.beat = beat; const e1 = beat & 1 ? 1 : -1, f = go * .75, x = P.x + Math.sin(s.yaw) * f + Math.cos(s.yaw) * .28 * e1, z = P.z + Math.cos(s.yaw) * f - Math.sin(s.yaw) * .28 * e1; k.air.ring(x, z, .8 + go * .7); if (go > .4) { sound('splash', P, .2, 1.5 + Math.random() * .3); fx.dust(x, w + .06, z, .35, 0xf2f8fa, .3); } }
    if (go > .5 && Math.random() < dt * 9) fx.dust(P.x - Math.sin(s.yaw) * 1.05, w + .08, P.z - Math.cos(s.yaw) * 1.05, .5 + Math.random() * .3, 0xf4f9fb, .32); if (go > .5 && (s.wake = (s.wake || 0) - s.v * dt) < 0) { s.wake = 2.2; k.air.ring(P.x - Math.sin(s.yaw) * .9, P.z - Math.cos(s.yaw) * .9, 1.7); }
    k.air.camAt(e.set(P.x, w + .55, P.z), 4.3, dt, s.yaw, -.2, S.my > .5 && Math.abs(S.mx) < .4 ? 1.6 : 99);
  }
  return { enter, step, out };
}
