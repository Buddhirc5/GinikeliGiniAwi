// Hard knocks. Vehicles are boxes with real weight: they pass on speed and spin when they meet, slide on their tyres and come to rest.
// People who are hit fly over the bonnet, roll, and get up again when they can. You too.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (r, dt) => 1 - Math.exp(-dt * r), rnd = (a, b) => a + Math.random() * (b - a);
/** Kilograms. */
const MASS = { moto:190, scooter:170, bike:240, tuk:430, car:1350, jeep:1700, van:1800, lorry:6500, bus:8500, bus2:9000 };
const mass = t => t.kind === 'plane' || t.kind === 'boat' ? 1e7 : (MASS[t.kind] || 1300), inertia = (t, m) => m * (t.hl * t.hl + t.hw * t.hw) / 3, fixed = t => t.kind === 'plane' || t.kind === 'boat';
/** Every vehicle may slide: k is its speed besides the wheels, w its spin. */
export const loosen = t => { if (!t.k) { t.k = { x:0, z:0 }; t.w = 0; t.harm = 0; t.sp = t.sv = t.rp = t.rv = 0; t.ends ||= t.spec?.pts?.map(p => p[0]) || (t.hl > t.hw * 1.3 ? [t.hl - t.hw, 0, t.hw - t.hl] : [0]); } return t; };

export function createCrash({ P, S, cars, fx, sound, me, camera, hurt, onEvent, stage, walkers, foes, beasts, near2, time, height, hitFoe, say, solid, floor, ground }) {
  const a = V(), b = V(), c = V(), n = V(), q = new THREE.Quaternion(), hit = { x:0, z:0, d:0, nx:0, nz:0 };

  /* ---------- where two of them touch ---------- */
  /** A round part of one vehicle against the box of another. Fills hit: the place, how deep, and the way out. */
  function touch(o, x, z, y, r) {
    const p = o.g.position, dx = x - p.x, dz = z - p.z, R = o.hl + r + .3; if (dx * dx + dz * dz > R * R || y > p.y + o.h || y < p.y - 1.8) return false;
    const s = Math.sin(o.yaw), k = Math.cos(o.yaw), f = dx * s + dz * k, l = dx * k - dz * s, cf = clamp(f, -o.hl, o.hl), cl = clamp(l, -o.hw, o.hw); let nf = f - cf, nl = l - cl, d = Math.hypot(nf, nl);
    if (d > r) return false; if (d > 1e-4) { nf /= d; nl /= d; hit.d = r - d; } else { const ef = o.hl - Math.abs(f), el = o.hw - Math.abs(l); if (ef < el * .7) { nf = Math.sign(f) || 1; nl = 0; hit.d = ef + r; } else { nf = 0; nl = Math.sign(l) || 1; hit.d = el + r; } }
    hit.nx = nf * s + nl * k; hit.nz = nf * k - nl * s; hit.x = p.x + cf * s + cl * k; hit.z = p.z + cf * k - cl * s; return true;
  }
  const vx = t => Math.sin(t.yaw) * t.v + t.k.x, vz = t => Math.cos(t.yaw) * t.v + t.k.z;
  /** Gives a vehicle a push at a place: speed along the wheels, speed across them, and spin. */
  function shove(t, jx, jz, rx, rz, m, I) { const X = vx(t) + jx / m, Z = vz(t) + jz / m, s = Math.sin(t.yaw), k = Math.cos(t.yaw), f = X * s + Z * k; t.v = f; t.k.x = X - s * f; t.k.z = Z - k * f; t.w = clamp(t.w + (rz * jx - rx * jz) / I * .8, -4.5, 4.5); }
  /** Two vehicles meet at `hit`. Returns how hard, in m/s. */
  function meet(t, o) {
    loosen(t); loosen(o); const mt = mass(t), mo = o === S.drive ? mass(o) : fixed(o) ? 1e7 : mass(o), It = inertia(t, mt), Io = inertia(o, mo), tp = t.g.position, op = o.g.position, { nx, nz, x, z } = hit, ax = x - tp.x, az = z - tp.z, bx = x - op.x, bz = z - op.z;
    const share = mo / (mt + mo), go = fixed(o) ? 1 : share; tp.x += nx * hit.d * go; tp.z += nz * hit.d * go; if (go < 1 && !o.zone) { op.x -= nx * hit.d * (1 - go); op.z -= nz * hit.d * (1 - go); }
    const rx = vx(t) + t.w * az - vx(o) - o.w * bz, rz = vz(t) - t.w * ax - vz(o) + o.w * bx, vn = rx * nx + rz * nz; if (vn >= -.05) return 0;
    const cta = az * nx - ax * nz, cob = bz * nx - bx * nz, e = vn < -3 ? .22 : 0, j = -(1 + e) * vn / (1 / mt + 1 / mo + cta * cta / It + cob * cob / Io), tx = -nz, tz = nx, vt = rx * tx + rz * tz, jt = clamp(-vt / (1 / mt + 1 / mo), -j * .35, j * .35), X = nx * j + tx * jt, Z = nz * j + tz * jt;
    shove(t, X, Z, ax, az, mt, It); if (!fixed(o)) { shove(o, -X, -Z, bx, bz, mo, Io); if (o !== S.drive && -vn * mt / (mt + mo) > .5) { o.loose = time(); o.calm = 0; } } return -vn;
  }
  /** Sound, sparks, glass and a shake, by how hard it was. */
  function noise(v, x, y, z, mine) {
    if (v < 1.2) return; a.set(x, y, z); sound('crash', a, clamp(v / 9, .12, 1.15), clamp(1.18 - v * .022, .72, 1.1)); if (v > 2.5) { for (let i = 0, m = Math.min(6, 1 + v / 3 | 0); i < m; i++) { b.set(x + rnd(-.3, .3), y + rnd(-.2, .35), z + rnd(-.3, .3)); fx.impact(b, 'spark'); } if (v > 6) { fx.dust(x, y, z, 1.6, 0xcfd6d8, .3); fx.dust(x, y - .3, z, 2.2, 0x8f857a, .28); } if (v > 9) sound('shell', a, .8, .6); }
    if (mine) fx.shake(clamp(v * .055, .08, .8));
  }
  /** A ride against all the others. Returns the hardest knock. */
  function against(t, y = .5) {
    let most = 0; const s = Math.sin(t.yaw), k = Math.cos(t.yaw), p = t.g.position, r = t.spec?.r || t.hw; loosen(t);
    for (const o of cars) { if (o === t || !o.g.visible || o.fly) continue; const dx = o.g.position.x - p.x, dz = o.g.position.z - p.z, R = o.hl + t.hl + 1; if (dx * dx + dz * dz > R * R) continue; for (const f of t.ends) if (touch(o, p.x + s * f, p.z + k * f, p.y, r)) { const X = hit.x, Z = hit.z, v = meet(t, o); if (v) { most = Math.max(most, v); noise(v, X, p.y + y, Z, t === S.drive || o === S.drive); o.harm += v * mass(t) / (mass(t) + mass(o)); t.harm += v * mass(o) / (mass(t) + mass(o)); } } }
    return most;
  }

  /** Walls: it bounces off and scrapes along. Returns how hard. */
  function wall(t, more) {
    const p = t.g.position, s = Math.sin(t.yaw), k = Math.cos(t.yaw), r = t.spec?.r || t.hw; let knock = 0; for (const f of t.ends) {
      a.set(p.x + s * f, p.y, p.z + k * f); const x = a.x, z = a.z; let on = solid.push(a, r, p.y, .16); if (more?.(a)) on = true; if (!on) continue; const nx = a.x - x, nz = a.z - z, l = Math.hypot(nx, nz); if (l < 1e-4) continue; p.x += nx; p.z += nz; const X = vx(t) + t.w * k * f, Z = vz(t) - t.w * s * f, vn = (X * nx + Z * nz) / l; if (vn >= -.05) continue;
      const m = mass(t), I = inertia(t, m), rx = s * f - nx / l * r, rz = k * f - nz / l * r, ct = rz * nx / l - rx * nz / l, j = -(vn < -3 ? 1.18 : 1) * vn / (1 / m + ct * ct / I); shove(t, nx / l * j, nz / l * j, rx, rz, m, I); if (-vn > knock) { knock = -vn; hit.x = x - nx / l * r; hit.z = z - nz / l * r; } t.harm += -vn > 2 ? -vn * .6 : 0;
    } if (knock > 1.2) noise(knock, hit.x, p.y + .5, hit.z, t === S.drive); return knock;
  }
  /** A broken engine smokes. */
  const smoke = t => { const p = t.g.position, f = t.hl * .7; fx.dust(p.x + Math.sin(t.yaw) * f, p.y + t.h * .55, p.z + Math.cos(t.yaw) * f, 1.3 + t.harm * .008, t.harm > 80 ? 0x2a2a2a : 0x8a8d8f, .34); };

  /** Puts the wheels on the ground: the body tips with a hill, forward and to the side. hold: a bike keeps its own lean. */
  function lie(t, dt, hold = false) {
    const p = t.g.position, s = Math.sin(t.yaw), k = Math.cos(t.yaw), B = (t.spec?.base || t.hl * 1.24) / 2, W = t.hw * .85, y = p.y, f = floor(p.x + s * B, p.z + k * B, y), r = floor(p.x - s * B, p.z - k * B, y); let to = Math.max((f + r) / 2, floor(p.x, p.z, y));
    t.pitch = (t.pitch || 0) + (clamp(Math.atan2(r - f, B * 2), -.75, .75) - (t.pitch || 0)) * ease(12, dt);
    if (!hold) { const l = floor(p.x + k * W, p.z - s * W, y), g = floor(p.x - k * W, p.z + s * W, y); to = Math.max(to, (l + g) / 2); t.roll = (t.roll || 0) + (clamp(Math.atan2(l - g, W * 2), -.75, .75) - (t.roll || 0)) * ease(12, dt); }
    p.y += (to - p.y) * ease(12, dt); if (p.y < to - .1) p.y = to - .1;
  }

  /* ---------- a vehicle nobody steers for a moment ---------- */
  function slide(t, dt) {
    loosen(t); const p = t.g.position, s = Math.sin(t.yaw), k = Math.cos(t.yaw); p.x += (s * t.v + t.k.x) * dt; p.z += (k * t.v + t.k.z) * dt; t.yaw += t.w * dt;
    const side = Math.hypot(t.k.x, t.k.z), grip = 7.2 * dt; if (side > grip) { t.k.x *= 1 - grip / side; t.k.z *= 1 - grip / side; } else t.k.x = t.k.z = 0; t.v -= clamp(t.v, -5.5 * dt, 5.5 * dt); t.w *= Math.exp(-dt * (1.5 + 3 / (1 + side))); if (Math.abs(t.w) < .05) t.w = 0;
    wall(t); against(t); mow(t, dt); if (t.harm > 26 && Math.random() < dt * 9) smoke(t);
    if (side + Math.abs(t.w) > 1.5 && Math.random() < dt * 30) fx.dust(p.x + rnd(-.6, .6), p.y, p.z + rnd(-.6, .6), 1.5, 0xb8b2aa, .25); if (t.spec) lie(t, dt, !!t.fallen || !!t.spec.grip); else p.y += (floor(p.x, p.z, p.y) - p.y) * ease(12, dt); springs(t, dt); if (t.fallen) t.roll += (t.fallen * 1.34 - (t.roll || 0)) * ease(6, dt); if (t.spec) t.g.rotation.set((t.pitch || 0) + t.sp, t.yaw, (t.roll || 0) + t.rp, 'YXZ');
    if (Math.abs(t.v) + side + Math.abs(t.w) < .15) t.calm = (t.calm || 0) + dt; else t.calm = 0; if (t.calm > (t.spec ? .2 : 1.1 + (t.pace || 0) % 1 * 1.6)) { t.loose = 0; t.calm = 0; t.v = 0; t.rested = true; if (t.spec) t.sp = t.rp = 0; }
  }
  /** The body sits on springs: it dips when you brake and leans when you turn. */
  function springs(t, dt, along = 0, across = 0) { const h = Math.min(dt, .033); t.sv += (-130 * t.sp - 13 * t.sv - along * 1.25) * h; t.sp = clamp(t.sp + t.sv * h, -.09, .09); t.rv += (-110 * t.rp - 11 * t.rv + across * 1.1) * h; t.rp = clamp(t.rp + t.rv * h, -.12, .12); }

  /* ---------- people in the way ---------- */
  /** The ground for a falling body, with the car that hit it: it can roll over the bonnet and the roof. */
  const world = (y, t) => { let till = time() + 1.6; const G = (x, z) => ground(x, z, y); return { height(x, z, h) { let g = G(x, z); if (t && time() < till && h !== undefined) { const p = t.g.position, s = Math.sin(t.yaw), k = Math.cos(t.yaw), f = (x - p.x) * s + (z - p.z) * k, l = (x - p.x) * k - (z - p.z) * s; if (Math.abs(f) < t.hl && Math.abs(l) < t.hw) { const top = p.y + (t.h < 1.25 && t.hw < .5 ? .7 : t.hl > 3 ? t.h : f > t.hl * .4 ? t.h * .58 : f < -t.hl * .75 ? t.h * .62 : t.h * .92); if (h > top - .38) g = Math.max(g, top); } } return g; }, push(p, r) { solid.push(p, r); if (t && time() < till && touch(t, p.x, p.z, p.y, r) && p.y < t.g.position.y + t.h * .5) { p.x += hit.nx * hit.d; p.z += hit.nz * hit.d; } }, thud(p, v) { if (v > 2.2) { sound('land', p, clamp(v * .13, .2, .9), .8); fx.dust(p.x, p.y, p.z, 1.2, 0xb9a98a, .2); } } }; };
  /** How a body flies: legs first, then over the bonnet, or aside when only clipped. */
  function throwOf(t, x, z, out) { const X = vx(t), Z = vz(t), v = Math.hypot(X, Z), p = t.g.position, side = Math.sign((x - p.x) * Math.cos(t.yaw) - (z - p.z) * Math.sin(t.yaw)) || 1, off = clamp(Math.abs((x - p.x) * Math.cos(t.yaw) - (z - p.z) * Math.sin(t.yaw)) / (t.hw + .3), 0, 1), f = .9 - off * .3, s = off * v * .38; return out.set(X * f + Math.cos(t.yaw) * side * s, clamp(v * .3, .8, 5.5) * (t.h > 2 ? .35 : 1), Z * f - Math.sin(t.yaw) * side * s); }
  /** Runs over whoever stands in front. mine: you are driving. */
  function mow(t, dt, mine = false) {
    const v = Math.hypot(vx(t), vz(t)); if (v < 2.6) return; const p = t.g.position, s = Math.sin(t.yaw), k = Math.cos(t.yaw), R = t.hl + 1.2;
    const over = (x, y, z, g = .3) => { const dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz > R * R || Math.abs(y - p.y) > 1.6) return false; return Math.abs(dx * s + dz * k) < t.hl + g && Math.abs(dx * k - dz * s) < t.hw + g; };
    const thump = (x, y, z, e) => { a.set(x, y + .8, z); sound('hit', a, clamp(v * .11, .4, 1.3), .55); sound('crash', a, clamp(v * .045, .1, .6), .8); if (v > 7) fx.impact(a, 'blood'); if (mine) { fx.shake(clamp(v * .03, .1, .5)); S.thump = 1; } t.v *= 1 - clamp(75 / mass(t), 0, .3) * e; };
    for (const f of foes) if (f.on && !f.down && over(f.p.x, f.p.y, f.p.z)) { throwOf(t, f.p.x, f.p.z, n); thump(f.p.x, f.p.y, f.p.z, 1); const dmg = v > 7.5 ? 999 : v * 11; if (!hitFoe(f, f.boss ? v * 16 : dmg, n.clone().normalize(), 'body', mine ? t.kind === 'tuk' ? 'tuk' : 'car' : 'car', { push:n.clone(), world:world(f.p.y, t) })) lay(f, n, t); }
    for (const w of walkers.list) if (w.on && over(w.x, w.y, w.z, .22)) { const h = walkers.grab(w); if (!h) { w.on = false; continue; } throwOf(t, w.x, w.z, n); thump(w.x, w.y, w.z, 1); h.dead = time(); h.up = v < 13 ? time() + rnd(3.2, 5.5) : 0; h.h.vel.set(0, 0, 0); h.h.die(n, 'legs', world(w.y, t)); walkers.scare?.(w.x, w.z, 16); if (mine) say(v); }
    for (const b0 of beasts) if (!b0.fall && !b0.wild && b0.kind !== 'elephant' && b0.root.visible && over(b0.root.position.x, b0.root.position.y, b0.root.position.z, .2)) { const o = b0.root.position; a.set(o.x, o.y, o.z); if (touch(t, a.x, a.z, a.y, .5)) { o.x += hit.nx * hit.d; o.z += hit.nz * hit.d; } if (b0.kind === 'cow') { t.v *= .3; if (mine && v > 5) { noise(v * .6, o.x, o.y + .8, o.z, true); hurt(Math.round(v * .7)); } } b0.rush = time() + 6; b0.tx = o.x + hit.nx * 12; b0.tz = o.z + hit.nz * 12; }
  }
  /** Knocks a gang man over without ending him. */
  function lay(f, push, t = null, how = 'legs') { if (!f.on || f.down) return; f.down = time(); f.up = time() + rnd(2, 3); f.left = 0; f.aimAt = 0; f.h.die(push.clone(), how, world(f.p.y, t)); }
  /** Whoever lies there: rolls, waits, stands up. Returns true while it does. */
  function down(f, dt) { const h = f.h; h.update(dt, 0, { skip:f.p.distanceTo(P) > 90 }); if (time() < f.up || h.doll && !h.doll.rested && time() < f.up + 3) return true; a.copy(h.doll ? h.doll.p[2] : f.p); h.rise(ground(a.x, a.z, f.p.y + .5), Math.atan2(P.x - a.x, P.z - a.z)); f.down = 0; f.stun = 1.1; f.yaw = h.root.rotation.y; f.speed = 0; f.h.want.low = 1; return false; }

  /* ---------- you ---------- */
  /** Throws you off your feet. The view goes outside, follows you, and comes back when you stand. */
  function fling(push, { t = null, how = 'legs', dead = false, at = null } = {}) {
    if (S.down) { S.down.dead ||= dead; return; } S.down = { t:0, dead, up:0 }; camera.getWorldDirection(b); me.reset(); me.root.rotation.order = 'YXZ'; me.root.rotation.set(0, Math.atan2(b.x, b.z), 0); me.place(P.x, P.y, P.z, Math.atan2(b.x, b.z)); me.speed = Math.min(5, S.speed); me.root.visible = true; me.update(.001, S.speed, {}); me.vel.set(S.vx * .8, 0, S.vz * .8); me.die(push, how, world(P.y, t), at);
    S.arm = .4; S.lookAt = -9; near2(true); if (!dead) onEvent({ type:'drive', on:true }); stage.gun.show(false); c.set(P.x, P.y + 1.4, P.z);
  }
  /** Every frame while you are down. Returns true as long as the camera is outside. */
  function tumble(dt) {
    const d = S.down, h = me; d.t += dt; h.update(dt, 0, {}); const o = h.doll; if (o) a.copy(o.p[2]).add(b.set(0, .55, 0)); else h.head(a).add(b.set(0, .1, 0)); c.lerp(a, ease(7, dt)); if (o) { P.x = o.p[2].x; P.z = o.p[2].z; P.y += (ground(P.x, P.z, o.p[2].y + .4) - P.y) * ease(12, dt); S.vx = S.vz = S.vy = 0; }
    camera.getWorldDirection(b); b.y = Math.min(b.y, -.22); b.normalize().negate(); const far = d.up ? THREE.MathUtils.lerp(3.4, .1, clamp((d.t - d.up) / 1.25, 0, 1) ** 2) : THREE.MathUtils.lerp(1.2, d.dead ? 4.4 : 3.6, clamp(d.t * 1.6, 0, 1)), wall = Math.max(.15, Math.min(far, solid.ray(c, b, far + .4) - .3)); S.arm += (wall - S.arm) * (wall < S.arm ? 1 : ease(6, dt)); camera.position.copy(c).addScaledVector(b, S.arm); camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z) + .25); S.speed = 0; q.copy(camera.quaternion); camera.lookAt(c.x, c.y + .1, c.z); if (d.up) camera.quaternion.slerp(q, clamp((d.t - d.up) / 1.1, 0, 1) ** 2);
    if (d.dead) return true; if (o && !d.up && d.t > 1.3 && (o.rested || o.still > .1 || d.t > 3.4)) { camera.getWorldDirection(b); h.rise(ground(P.x, P.z, P.y + .4), Math.atan2(b.x, b.z)); d.up = d.t; }
    if (d.up && d.t - d.up > 1.25) { stand(); return false; } return true;
  }
  /** Back on your feet, looking out of your own eyes. */
  function stand() { if (!S.down) return; const dead = S.down.dead; S.down = null; me.reset(); me.root.visible = false; near2(false); S.arm = 0; S.eye = 1.5; S.ground = true; S.vx = S.vz = S.vy = 0; if (!dead) { stage.gun.show(true); onEvent({ type:'drive', on:false }); } }
  /** A vehicle ran into you. */
  function struck(t) { loosen(t); const v = Math.hypot(vx(t), vz(t)); throwOf(t, P.x, P.z, n); a.set(P.x, P.y + .8, P.z); sound('hit', a, 1.2, .5); sound('crash', a, clamp(v * .05, .2, .7), .8); fx.shake(clamp(v * .07, .2, .9)); t.v *= .5; const dmg = Math.round(clamp((v - 2.5) * 5.2, 4, 95)); if (v > 3.4) fling(n.clone(), { t }); hurt(dmg, t.g.position); }
  /** Off the bike, over the bars. */
  function thrown(t, v) { const s = Math.sin(t.yaw), k = Math.cos(t.yaw); n.set(vx(t) * .4 + s * v * .62, clamp(v * .26, 1.4, 5), vz(t) * .4 + k * v * .62); return n.clone(); }

  return { lie, wall, smoke, touch, against, slide, springs, mow, lay, down, fling, tumble, stand, struck, thrown, noise, world, loosen };
}
