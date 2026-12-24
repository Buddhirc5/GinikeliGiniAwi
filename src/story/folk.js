// The people in the street. Many light walkers; the few next to you borrow a full body, so they can look at you, talk, duck and fall.
import * as THREE from 'three';
import { DYE, DYES, PRINTF, PRINTV, dyeable, printed } from './mass.js';

const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (r, dt) => 1 - Math.exp(-dt * r), rnd = (a, b) => a + Math.random() * (b - a);
const LOOKS = ['man', 'man', 'man3', 'man3', 'uncle', 'woman', 'woman', 'woman2', 'woman2', 'aunty'], NEAR = 13;
/** Lets the full bodies wear the same colours as the walkers. */
export function wearable(h, woman) {
  for (const m of h.meshes) {
    dyeable(m.geometry, m.skeleton.bones, woman); const mat = m.material, was = mat.onBeforeCompile, u = h.dye ||= { value:new THREE.Vector4() };
    mat.onBeforeCompile = s => { was(s); s.uniforms.uDye = u; s.uniforms.uCloth = printed(); s.vertexShader = PRINTV + 'attribute float aDye; uniform vec4 uDye; varying vec4 vDye;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDye = vec4(uDye.rgb, uDye.a * smoothstep(.35, .7, aDye)); vPa = position; vPn = normal;'); s.fragmentShader = PRINTF + 'varying vec4 vDye;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + DYES); }; mat.customProgramCacheKey = () => 'clothdye';
  }
}
const spot = { x:0, z:0, yaw:0 }, v = new THREE.Vector3();

/** crowd: the full bodies [{ look, h }]. seen(x, z, r): on the screen. */
export function createFolk({ people, crowd, P, S, land, seen, time, noise, calm, danger, over, max = 130 }) {
  const list = Array.from({ length:max }, (_, i) => ({ on:false, look:'man', tint:0, s:0, d:1, o:0, to:0, x:0, y:0, z:0, yaw:0, v:0, pace:1.3, phase:0, t:rnd(0, 20), stop:0, fear:0, chat:0, size:1, body:null, daze:0, i })), crossing = []; let R = null, first = true, tick = 0;
  /** A walk the place allows: R.walk(out) fills { e, o, s } or { x, z, x2, z2 }. */
  function where(a, s) { const w = a.w; if (w.e) return R.spot(w.e, a.d, a.d > 0 ? s : w.e.l - s, a.o * a.d, spot); const t = clamp(s / w.l, 0, 1), dx = (w.x2 - w.x) / w.l, dz = (w.z2 - w.z) / w.l; spot.x = w.x + (w.x2 - w.x) * t + dz * a.o; spot.z = w.z + (w.z2 - w.z) * t - dx * a.o; spot.yaw = Math.atan2(dx * a.d, dz * a.d); return spot; }
  function place(a, look) {
    for (let n = 0; n < (first ? 14 : 3); n++) {
      const w = R.walk(); if (!w) continue; a.w = w; a.d = Math.random() < .5 ? 1 : -1; a.o = a.to = (w.o || 0) + rnd(-.55, .55); a.s = w.s ?? rnd(0, w.l); where(a, a.s); const d = Math.hypot(spot.x - P.x, spot.z - P.z); if (d < 4 || d > R.reach || !first && seen(spot.x, spot.z, 1) && d < R.reach * .72 || !R.free(spot.x, spot.z) || danger(spot.x, spot.z, 24)) continue;
      a.look = look || LOOKS[Math.random() * LOOKS.length | 0]; a.tint = Math.random() * DYE.length | 0; a.size = rnd(.94, 1.05) * (/^w|^a/.test(a.look) ? .97 : 1); a.pace = rnd(1.05, 1.55) * (a.look === 'uncle' || a.look === 'aunty' ? .85 : 1); a.x = spot.x; a.z = spot.z; a.y = land.ground(a.x, a.z, (R.y ?? .5) + (R.floor?.(a.x, a.z) ?? 0)); if (a.y - (R.floor?.(a.x, a.z) ?? 0) > (R.top ?? 1.3)) continue; a.yaw = spot.yaw; a.v = 0; a.stop = a.fear = a.chat = a.daze = 0; a.on = true; a.phase = Math.random(); return true;
    } return false;
  }
  /** Friends who stand and talk, face to face. */
  function pair(a, b) { const u = rnd(0, 6.28), x = a.x + Math.sin(u) * .95, z = a.z + Math.cos(u) * .95; if (!R.free(x, z)) return; Object.assign(b, { w:a.w, d:a.d, o:a.o, to:a.to, s:a.s, x, z, y:a.y, v:0, stop:0, fear:0, on:true, look:LOOKS[Math.random() * LOOKS.length | 0], tint:Math.random() * DYE.length | 0, size:rnd(.95, 1.03), pace:rnd(1.1, 1.5), phase:Math.random() }); a.chat = b.chat = rnd(25, 90); a.yaw = u; b.yaw = u + PI; }
  const up = (c, a, T) => { const h = c.h, p = h.doll ? h.doll.p[2] : h.root.position, y = land.ground(p.x, p.z, p.y + .4); a.x = p.x; a.z = p.z; a.y = a.gy = y; a.yaw = Math.atan2(p.x - P.x, p.z - P.z); a.v = a.over = a.chat = a.stop = 0; a.fear = 12; a.daze = 1.5; a.on = true; a.body = c; c.agent = a; c.dead = c.up = 0; c.keep = null; h.rise(y, a.yaw); void T; }, free = c => { if (c.agent) c.agent.body = null; c.agent = null; }, off = a => { a.on = false; if (a.body) { a.body.h.root.visible = false; free(a.body); } };
  function lend(c, a) { free(c); c.agent = a; a.body = c; const h = c.h; h.reset(); h.place(a.x, a.y, a.z, a.yaw); h.phase = a.phase; h.speed = a.v; h.root.scale.setScalar(h.scale = a.size); const q = DYE[a.tint]; h.dye.value.set(q?.r || 0, q?.g || 0, q?.b || 0, q ? 1 : 0); c.dead = 0; if (a.fear > 0 && a.v < .3) for (const o of [h.w, h.want]) o.duck = o.cover = 1; }
  const api = {
    list, crossing, get region() { return R; },
    /** Moves the whole crowd to another place, or sends it home (null). */
    enter(r) { if (r === R) return; R = r; first = true; for (const a of list) off(a); for (const c of crowd) { free(c); c.dead = c.up = 0; c.keep = null; c.h.root.visible = false; } crossing.length = 0; }, fresh() { const r = R; R = null; api.enter(r); },
    step(dt, share = 1) {
      if (!R) return; const T = time(), hear = T - noise() < .3, quiet = T - noise() > 7 && calm(), N = Math.min(max, Math.round(R.count * share)); tick++;
      if (quiet || first) for (let i = 0, k = first ? N : 3; i < N && k; i++) if (!list[i].on) { k--; if (place(list[i]) && Math.random() < .3) { const b = list.find((q, j) => j < N && j > i && !q.on); if (b) pair(list[i], b); } } first = false; crossing.length = 0;
      for (const a of list) {
        if (!a.on) continue; const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz), vis = seen(a.x, a.z, 1.2); if (d > R.reach + 14 || a.i >= N && !vis) { off(a); continue; }
        a.t += dt; if (!a.fear && (tick + a.i) % 20 === 0 && danger(a.x, a.z, 15)) { a.fear = rnd(6, 10); a.chat = a.stop = 0; if (!vis) { off(a); continue; } } if (hear && d < 48) { a.fear = Math.max(a.fear, rnd(6, 11)); a.chat = a.stop = 0; } let speed = a.pace; const talk = a.chat > 0 && a.fear <= 0;
        if (a.fear > 0) { a.fear -= dt; if (!calm() && a.fear < 1) a.fear = 1; speed = d < 5 && a.fear > 1 ? 0 : 4.6; if (!quiet && (d > 10 && !vis || d > 42)) { off(a); continue; } if (hear && speed) { where(a, a.s); if (Math.sin(spot.yaw) * dx + Math.cos(spot.yaw) * dz < 0) a.d *= -1; } }
        else if (talk) { speed = 0; if ((a.chat -= dt) <= 0) a.chat = 0; } else if (a.stop > 0) { a.stop -= dt; speed = 0; } else if (Math.random() < dt * .03 && d > 3.5) a.stop = rnd(2, 7); else if (a.w.e && a.w.cross && Math.random() < dt * .02 && R.clear?.(a)) { a.to = -a.o; a.over = 1; }
        if (a.daze > 0) { a.daze -= dt; speed = 0; } const duck = a.fear > 0 && !speed && a.daze <= 0; if (S.drive && d < 5 && S.speed > 1 && !duck && a.daze <= 0) { speed = 4; a.chat = a.stop = 0; } a.v += (speed - a.v) * ease(5, dt); let face = a.yaw;
        if (a.over) { crossing.push(a); const go = a.pace * 1.15 * dt, l = a.to - a.o; if (Math.abs(l) < go) { a.o = a.to; a.over = 0; } else a.o += Math.sign(l) * go; where(a, a.s); const x = spot.x - a.x, z = spot.z - a.z; face = Math.atan2(x, z); a.x = spot.x; a.z = spot.z; a.v = a.pace * 1.15; }
        else if (a.v > .06) {
          const step = a.v * dt; a.s += a.d * step; if (a.s < 0 || a.s > a.w.l) { if (a.fear > 0 && d > 12) { off(a); continue; } a.d *= -1; a.s = clamp(a.s, 0, a.w.l); } where(a, clamp(a.s + a.d * 1.2, 0, a.w.l)); let x = spot.x - a.x, z = spot.z - a.z; if (d < 3.2 && !S.drive) { const f = -dx * Math.sin(spot.yaw) - dz * Math.cos(spot.yaw), l = -dx * Math.cos(spot.yaw) + dz * Math.sin(spot.yaw); if (f > -.2 && Math.abs(l) < .95) { const go = l > 0 ? -1 : 1; x += Math.cos(spot.yaw) * go * 1.5; z -= Math.sin(spot.yaw) * go * 1.5; } }   // round you, not into you
          const m = Math.hypot(x, z) || 1; if (m > .1) { x /= m; z /= m; face = Math.atan2(x, z); a.x += x * step; a.z += z * step; }
          if ((tick + a.i) % (d < 30 ? 2 : 5) === 0) { v.set(a.x, a.y, a.z); if (land.solid.push(v, .3, a.y, .52)) { a.block = (a.block || 0) + 1; a.x = v.x; a.z = v.z; if (a.block > 16) { a.block = 0; a.d *= -1; } } else a.block = 0; a.gy = land.ground(a.x, a.z, a.y); } a.y += ((a.gy ?? a.y) - a.y) * ease(10, dt);
        } if (d < .8 && d > .01 && P.y < a.y + 2) { a.x += dx / d * (.8 - d) * .6; a.z += dz / d * (.8 - d) * .6; }
        if (a.stop > 0 && d < 6) face = Math.atan2(-dx, -dz); if (!talk) a.yaw += clamp(wrap(face - a.yaw), -dt * 5, dt * 5);
        if (vis && d < 45 && !a.fear) over?.(a.i, a.x, a.y, a.z, a.yaw); a.phase += a.v * dt / (.72 + .47 * a.v); const body = a.body; if (body && (d > NEAR + 2.5 || !vis) && !(body.h.mix > 0)) { body.h.root.visible = false; free(body); }
        if (!a.body && vis && d < NEAR) { const c = crowd.find(q => !q.agent && !q.dead && q.look === a.look); if (c) lend(c, a); }
        if (a.body) { const h = a.body.h; h.root.position.set(a.x, a.y, a.z); h.root.rotation.y = a.yaw; h.want.duck = h.want.cover = duck ? 1 : 0; h.want.talk = talk || a.stop > 0 && d < 9 ? .7 : 0; h.look = clamp(wrap(Math.atan2(-dx, -dz) - a.yaw), -.9, .9) * (d < 7 && !talk ? 1 : 0); h.update(dt, a.v, { far:d > 7 }); a.phase = h.phase; }
        else if (vis || d < 9) people.add(a.look, duck ? 'duck' : a.v > 2.4 ? 'run' : a.v > .28 ? 'walk' : talk ? 'talk' : 'idle', a.v > .28 && !duck ? a.phase : a.t, a.x, a.y, a.z, a.yaw, a.size, a.tint, d < 21);
      }
      for (const c of crowd) if (c.dead) { const p = c.h.root.position, d = Math.hypot(p.x - P.x, p.z - P.z), vis = seen(p.x, p.z, 2); if (c.agent) { c.agent.on = false; if (c.up) c.keep = c.agent; free(c); } c.h.update(dt, 0, { skip:!vis || d > 80 }); if (c.up && T > c.up && c.keep && !c.keep.on && d < 60 && (c.h.doll?.rested || T > c.up + 3)) { up(c, c.keep, T); continue; } if (T - c.dead > 14 && !vis) { c.dead = 0; c.h.reset(); c.h.root.visible = false; } } else if (!c.agent) c.h.root.visible = false;
    },
    /** Something bad happened here. */
    scare(x, z, r) { for (const a of list) if (a.on && Math.hypot(a.x - x, a.z - z) < r) { a.fear = Math.max(a.fear, rnd(5, 9)); a.chat = a.stop = 0; } },
    /** The walker without a full body that this ray meets first. */
    ray(o, dir, best) { let who = null; for (const a of list) if (a.on && !a.body) { const x = o.x - a.x, z = o.z - a.z, A = dir.x * dir.x + dir.z * dir.z, B = x * dir.x + z * dir.z, C = x * x + z * z - .0625, q = B * B - A * C; if (q < 0 || A < 1e-6) continue; const t = (-B - Math.sqrt(q)) / A; if (t < 0 || t > best) continue; const y = o.y + dir.y * t - a.y; if (y > 0 && y < 1.72 * a.size) { best = t; who = a; } } return who && { t:best, who }; },
    /** A full body for this walker, now. */
    grab(a) { if (a.body) return a.body; const c = crowd.find(q => !q.dead && !q.agent && q.look === a.look) || crowd.find(q => !q.dead && q.look === a.look) || crowd.find(q => !q.dead && !q.agent) || crowd.find(q => !q.dead); if (!c) return null; lend(c, a); c.h.root.visible = true; c.h.update(.001, a.v, {}); c.h.root.updateMatrixWorld(true); return c; },
  };
  return api;
}
