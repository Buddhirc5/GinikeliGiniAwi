// Life in Colombo: traffic that keeps left, queues at the lights and stops for people, parked vehicles, crowds, and the way shown on the small map.
import * as THREE from 'three';
import { KINDS, paintOf, crewOf } from './mass.js';
import { Kit } from './machines.js';
import { CX, above } from './far.js';

const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (r, dt) => 1 - Math.exp(-dt * r), rnd = (a, b) => a + Math.random() * (b - a);
const hash = (a, b) => { let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** One vehicle of the fleet, without a picture of its own. */
export const vehicle = (kind, R = Math.random) => ({ kind, ...KINDS[kind], g:new THREE.Object3D(), yaw:0, v:0, roll:0, steer:0, driver:null, honk:0, hex:paintOf(kind, R()), crew:crewOf(kind, R) });
const FLOW = { tuk:32, moto:20, car:23, van:8, bus:5, bus2:6, lorry:3 }, CYCLE = 27;
export function createLife({ crash, city, group, land, P, S, cars, fleet, folk, sound, seen, time, noise, weak }) {
  const list = [], parked = [], q = { x:0, z:0, yaw:0 }, q2 = { x:0, z:0, yaw:0 };
  for (const k in FLOW) for (let i = 0; i < FLOW[k]; i++) { const o = vehicle(k); Object.assign(o, { way:true, city:true, i:list.length, lane:Math.random(), pace:rnd(7.5, 11.5) * (o.big ? .8 : k === 'moto' ? 1.1 : 1) }); o.g.visible = false; list.push(o); cars.push(o); } list.sort((a, b) => hash(a.i, 3) - hash(b.i, 3));
  for (let i = 0; i < 40; i++) { const o = vehicle('car'); o.g.visible = false; o.parked = true; parked.push(o); cars.push(o); }

  /* ---------- every road as points in squares, to find one near you quickly ---------- */
  const SQ = 40, squares = new Map(), key = (x, z) => Math.floor(x / SQ) * 4096 + Math.floor(z / SQ) + 2048; city.edges.forEach((e, n) => { e.n = n; if (e.l > 12 && e.w >= 5) for (let s = 4; s < e.l - 3; s += 7) { city.spot(e, 1, s, 0, q); const k = key(q.x, q.z); (squares.get(k) || squares.set(k, []).get(k)).push({ e, s, x:q.x, z:q.z }); } });
  const near = (r, min = 5) => { for (let i = 0; i < 24; i++) { const l = squares.get(key(P.x + rnd(-r, r), P.z + rnd(-r, r))); if (!l) continue; const p = l[Math.random() * l.length | 0]; if (p.e.w >= min && Math.hypot(p.x - P.x, p.z - P.z) < r) return p; } return null; };

  /* ---------- traffic lights ---------- */
  const ends = new Map(), first2 = new Map(), J = []; for (const e of city.edges) { first2.set(e.a, e.p[0]); first2.set(e.b, e.p[e.p.length - 1]); if (e.w > 8) for (const n of [e.a, e.b]) (ends.get(n) || ends.set(n, []).get(n)).push(e); }
  for (const [n, l] of ends) { if (l.length < 3 || l.some(e => /roundabout|circus/i.test(e.name || ''))) continue; const [x, z] = first2.get(n); let j = J.find(o => Math.hypot(o.x - x, o.z - z) < 34); if (!j) J.push(j = { x, z, n:[], off:hash(n, 9) * CYCLE, axis:null, arms:[] }); j.n.push(n); for (const e of l) if (e.l > 28) { const d = e.b === n ? 1 : -1, wide = Math.max(...l.filter(o => o !== e).map(o => o.w)), stop = e.l - wide / 2 - 3.2; if (stop < 12) continue; city.spot(e, d, stop, 0, q); j.axis ??= q.yaw; const arm = { j, e, d, stop, set:Math.abs(Math.cos(q.yaw - j.axis)) > .7 ? 0 : 1 }; (e.stop ||= {})[d] = arm; city.spot(e, d, stop + .8, e.w / 2 + .75, q); arm.x = q.x; arm.z = q.z; arm.yaw = q.yaw; j.arms.push(arm); } }
  /** 0 green, 1 amber, 2 red */
  const light = a => { const t = (time() + a.j.off + (a.set ? CYCLE / 2 : 0)) % CYCLE; return t < CYCLE / 2 - 3.2 ? 0 : t < CYCLE / 2 - 1.4 ? 1 : 2; };
  const SIG = 44, sig = new THREE.Group(), poles = [], lampAt = [3.62, 3.3, 2.98]; let bulbs; {
    const k = new Kit(), dark = 0x1b1d1f; k.rod([0, 0, 0], [0, 3.9, 0], .065, 0x70767a); k.box(0, 3.3, -.12, .34, 1.06, .2, dark, { r:.04 }); k.rod([0, 3.86, 0], [-2.9, 4.75, 0], .045, 0x70767a); k.box(-2.9, 4.6, -.1, .34, 1.06, .2, dark, { r:.04 }); for (const [x, y] of [[0, 3.3], [-2.9, 4.6]]) for (const o of [.32, 0, -.32]) k.box(x, y + o + .13, -.27, .24, .025, .14, dark, { r:0 });
    const g = k.mesh(new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.6, metalness:.2 })), pole = new THREE.InstancedMesh(g.geometry, g.material, SIG); pole.castShadow = true; bulbs = new THREE.InstancedMesh(new THREE.CircleGeometry(.115, 14).rotateY(PI), new THREE.MeshBasicMaterial({ toneMapped:false }), SIG * 6); for (const m of [pole, bulbs]) { m.frustumCulled = false; m.count = 0; sig.add(m); } const c = new THREE.Color(); for (let i = 0; i < SIG * 6; i++) bulbs.setColorAt(i, c.setHex(0x222222)); poles.push(pole); land.lit(sig); group.add(sig);
  }
  const m4 = new THREE.Matrix4(), v1 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), qa = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), col = new THREE.Color(), LIT = [[0x3a0a08, 0x3a2606, 0x25ff7a], [0x3a0a08, 0xffb020, 0x08301a], [0xff2a1c, 0x3a2606, 0x08301a]]; let shown = [], sx = 1e9, sz = 1e9;
  function signals() {
    if (Math.hypot(P.x - sx, P.z - sz) > 14) { sx = P.x; sz = P.z; shown = J.filter(j => Math.hypot(j.x + CX - P.x, j.z - P.z) < 170).flatMap(j => j.arms).filter(a => city.free(a.x, a.z)).slice(0, SIG); shown.forEach((a, i) => { qa.setFromAxisAngle(UP, a.yaw); m4.compose(v1.set(a.x, city.height(a.x, a.z), a.z), qa, one); poles[0].setMatrixAt(i, m4); const s = Math.sin(a.yaw), c = Math.cos(a.yaw), y = v1.y; for (let k = 0; k < 6; k++) { const x = k < 3 ? 0 : -2.9, h = lampAt[k % 3] + (k < 3 ? 0 : 1.3); m4.compose(v1.set(a.x + c * x - s * .23, y + h, a.z - s * x - c * .23), qa, one); bulbs.setMatrixAt(i * 6 + k, m4); } a.was = -1; }); poles[0].count = shown.length; bulbs.count = shown.length * 6; poles[0].instanceMatrix.needsUpdate = bulbs.instanceMatrix.needsUpdate = true; }
    let hit = false; shown.forEach((a, i) => { const l = light(a); if (l === a.was) return; a.was = l; hit = true; for (let k = 0; k < 6; k++) bulbs.setColorAt(i * 6 + k, col.setHex(LIT[l][k % 3])); }); if (hit) bulbs.instanceColor.needsUpdate = true;
  }

  /* ---------- traffic ---------- */
  const side = o => { const w = o.e.w, two = w > 11 && !o.halt; let x = o.halt ? w / 2 - o.hw - .25 : two ? w * (o.lane < .5 ? .145 : .35) : Math.max(1.35, w * .21); if (o.kind === 'moto') x = two ? w * (.09 + .31 * o.lane) : Math.max(.8, x - .7 + o.lane * 1.5); return Math.min(x, w / 2 - o.hw - .15); };
  const spawn = (o, start) => { for (let i = 0; i < 5; i++) { const p = near(start ? 120 : 145, o.big || Math.random() < .5 ? 8.5 : 5); if (!p) return; const d = Math.random() < .5 ? 1 : -1, s = d > 0 ? p.s : p.e.l - p.s; o.e = p.e; o.d = d; o.halt = 0; city.spot(p.e, d, s, side(o), q); const far = Math.hypot(q.x - P.x, q.z - P.z); if (far < 12 || !start && far < 105 && seen(q.x, q.z, 4) || !start && far < 45) { o.e = null; continue; } let bad = false; for (const b of cars) if (b !== o && b.g.visible) { const x = b.g.position.x - q.x, z = b.g.position.z - q.z; if (x * x + z * z < (o.hl + b.hl + 2.5) ** 2) { bad = true; break; } } if (bad) { o.e = null; continue; } o.s = s; o.g.position.set(q.x, o.gy = city.height(q.x, q.z), q.z); o.pitch = 0; o.yaw = q.yaw; o.v = o.pace * .5; o.wait = 0; o.g.visible = true; return; } };
  const away = o => { o.loose = 0; if (o.k) { o.k.x = o.k.z = o.w = o.harm = 0; } o.g.visible = false; o.e = null; o.wait = 0; };
  let nextHorn = 3;
  function drive(o, dt) {
    if (o.loose) { crash.slide(o, dt); o.wait = 0; return; } if (!o.e) { spawn(o); return; } const p = o.g.position, far = Math.hypot(p.x - P.x, p.z - P.z); if (far > 185) return away(o);
    // a point runs ahead on the lane and the car steers to it; at a red light the point waits on the stop line
    const ahead = o.big ? 8 : o.kind === 'moto' ? 3.6 : 5.2, arm = o.e.stop?.[o.d], stop = arm ? arm.stop + o.hl : 1e9, red = arm && o.s <= stop && light(arm) > (o.v > 6 ? 1 : 0); let held = false, lane = side(o); for (let k = 0; k < 4; k++) { city.spot(o.e, o.d, o.s, lane, q); if (Math.hypot(q.x - p.x, q.z - p.z) > ahead) break; if (red && o.s + 1.2 > stop) { held = true; break; } o.s += 1.2; if (o.s > o.e.l) { o.s -= o.e.l; [o.e, o.d] = city.next(o.e, o.d, o.big); lane = side(o); if (Math.random() < .3) o.lane = Math.random(); break; } }
    const gap = Math.hypot(q.x - p.x, q.z - p.z), a = wrap(Math.atan2(q.x - p.x, q.z - p.z) - o.yaw), sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), hurry = time() - noise() < 2 && far < 60; let want = o.pace * (hurry ? 1.35 : 1) * (1 - Math.min(.74, Math.abs(a) * .9)), who = null; if (held) want = Math.min(want, Math.max(0, gap - o.hl - .4) * 1.1);
    const stuck = o.wait > 5 && !held, see = (x, z, hl, hw, by) => { const dx = x - p.x, dz = z - p.z, f = dx * sn + dz * cs; if (f <= 0) return; const room = o.hl + hl; if (f > room + 1 + o.v * 1.15) return; const r = Math.abs(dx * cs - dz * sn); if (r < o.hw + hw + (o.kind === 'moto' ? .12 : .28)) { const w = Math.max(0, f - room - (o.kind === 'moto' ? .5 : .9)) * 1.15; if (w < want) { want = w; who = by; } } };
    for (const b of cars) { if (b === o || !b.g.visible) continue; const bp = b.g.position; if (Math.abs(bp.x - p.x) > 22 || Math.abs(bp.z - p.z) > 22) continue; const c = Math.cos(b.yaw - o.yaw); if (b.city && (c < -.4 || stuck && c < .75)) continue; const k = Math.abs(c); see(bp.x, bp.z, b.hl * k + b.hw * (1 - k), b.hw * k + b.hl * (1 - k), b); }
    if (above(P) < 3) see(P.x, P.z, 1.2, .55, P); for (const w of folk.crossing) see(w.x, w.z, .9, .5, w);
    // buses stop for people
    if (o.halt > 0) { o.halt -= dt; if (o.halt < 6) want = 0; if (o.halt <= 0) o.halt = 0; } else if (/^bus/.test(o.kind) && !held && o.s > 15 && o.s < o.e.l - 45 && Math.random() < dt * .03) o.halt = rnd(9, 13);
    const idle = o.v < .4; o.wait = idle && !held && !o.halt ? (o.wait || 0) + dt : 0; if (o.wait > 2.2 && far < 45 && time() > nextHorn && Math.random() < dt * (who === P ? 2 : .6)) { nextHorn = time() + rnd(.7, 2.5); sound('horn', p, who === P ? .8 : .4, o.big ? .62 : o.kind === 'moto' ? 1.35 : rnd(.95, 1.2)); } if (o.wait > 13 && (far > 35 && !seen(p.x, p.z, 4) || far > 110)) return away(o);
    o.v += clamp(want - o.v, -10 * dt, (o.kind === 'moto' ? 4 : o.big ? 2 : 3) * dt); if (o.v < .02) o.v = 0; const turn = clamp(a * 2.4, -1.4, 1.4) * Math.min(1, o.v / 3) * dt; o.yaw += turn; p.x += sn * o.v * dt; p.z += cs * o.v * dt; if ((o.i + tick) % 3 === 0) { o.gy = city.height(p.x, p.z); if (city.busy) { const f = o.hl * .8, m = Math.atan2(city.height(p.x - sn * f, p.z - cs * f) - city.height(p.x + sn * f, p.z + cs * f), f * 2); o.pitch = (o.pitch || 0) + (m - (o.pitch || 0)) * .3; } } p.y += ((o.gy || 0) - p.y) * ease(12, dt); o.roll += ((o.kind === 'moto' ? turn * .055 : -turn * .006) / dt * o.v - o.roll) * ease(5, dt);
  }
  let tick = 0, px = 1e9, pz = 1e9;
  /** The same vehicles stand at the same kerbs every time you come by. */
  function park() {
    px = P.x; pz = P.z; let n = 0; const all = []; for (let x = -110; x <= 110; x += SQ) for (let z = -110; z <= 110; z += SQ) for (const p of squares.get(key(P.x + x, P.z + z)) || []) { const r = hash(p.e.n, p.s | 0); if (r > .34 || p.s < 14 || p.s > p.e.l - 16) continue; all.push([Math.hypot(p.x - P.x, p.z - P.z), p, r / .34]); } all.sort((a, b) => a[0] - b[0]);
    for (const [, p, r] of all) { if (n >= parked.length) break; const big = p.e.w >= 9, R = hash(p.e.n + 5000, p.s | 0), kind = big ? R < .4 ? 'car' : R < .55 ? 'van' : R < .85 ? 'tuk' : 'moto' : R < .7 ? 'tuk' : 'moto', K = KINDS[kind], d = r < .5 ? 1 : -1; city.spot(p.e, d, d > 0 ? p.s : p.e.l - p.s, big ? p.e.w / 2 - K.hw - .12 : p.e.w / 2 + .1, q); if (!city.free(q.x, q.z) || !city.free(q.x + Math.sin(q.yaw) * 2, q.z + Math.cos(q.yaw) * 2) || p.e.stop && Object.values(p.e.stop).some(a => Math.hypot(a.x - q.x, a.z - q.z) < 14)) continue; let bad = false; for (const b of cars) if (b.g.visible && (b.parked ? parked.indexOf(b) < n : !b.city) && Math.hypot(b.g.position.x - q.x, b.g.position.z - q.z) < b.hl + K.hl + .6) { bad = true; break; } if (bad) continue; const o = parked[n++]; if (o.kind !== kind) Object.assign(o, KINDS[kind], { kind, big:false }); o.hex = paintOf(kind, hash(p.s | 0, p.e.n)); o.yaw = q.yaw + (R - .5) * .06; o.g.position.set(q.x, city.height(q.x, q.z), q.z); o.g.visible = true; o.loose = 0; if (o.k) o.k.x = o.k.z = o.w = o.v = o.harm = 0; o.crew = null; o.roll = kind === 'moto' ? -.13 : 0; }
    for (; n < parked.length; n++) parked[n].g.visible = false;
  }
  const show = o => { const p = o.g.position, d = Math.hypot(p.x - P.x, p.z - P.z); if (d < 235 && (d < 12 || seen(p.x, p.z, o.hl + 1))) fleet.add(o, d < 75, d < 28); };

  /* ---------- people ---------- */
  const open = (x, z) => { const k = city.kind(x - CX, z); return k !== 3 && k !== 9 && city.free(x, z); };
  const region = {
    get count() { return city.crowd ? 150 * Math.min(1, city.crowd(P.x, P.z)) | 0 : 150; }, reach:64, top:1.4, floor:city.busy ? city.height : undefined, spot:city.spot, free:(x, z) => city.free(x, z) && city.kind(x - CX, z) !== 9,
    /** Most walk along the roads, some across the open places. */
    walk() {
      if (Math.random() < .3) { const r = rnd(6, 58), a = rnd(0, 6.28), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, b = rnd(0, 6.28), l = rnd(9, 26); for (let t = 0; t <= 1; t += .2) if (!open(x + Math.sin(b) * l * t, z + Math.cos(b) * l * t)) return null; return { x, z, x2:x + Math.sin(b) * l, z2:z + Math.cos(b) * l, l }; }
      const p = near(64); if (!p) return null; const o = (Math.random() < .5 ? 1 : -1) * (p.e.w / 2 + 1.25); city.spot(p.e, 1, p.s, o, q2); if (!city.paved(q2.x, q2.z)) return null; return { e:p.e, l:p.e.l, s:p.s, o, cross:p.e.w < 17 };
    },
    clear:a => !list.some(o => o.g.visible && o.v > 3 && Math.hypot(o.g.position.x - a.x, o.g.position.z - a.z) < 17),
  };
  // the way to the goal, along the roads
  const nodes = new Map(); for (const e of city.edges) for (const [n, m] of [[e.a, e.b], [e.b, e.a]]) (nodes.get(n) || nodes.set(n, []).get(n)).push([m, e]); const at = new Map(); for (const e of city.edges) { at.set(e.a, e.p[0]); at.set(e.b, e.p[e.p.length - 1]); }
  /** The road next to a point: { e, i, x, z, s } with s the way along it from its start. */
  function onRoad(x, z) {
    let b = null, d = 1e9; for (const e of city.edges) { let s = 0; for (let i = 0; i + 1 < e.p.length; i++) { const [ax, az] = e.p[i], dx = e.p[i + 1][0] - ax, dz = e.p[i + 1][1] - az, m = Math.hypot(dx, dz) || 1e-6, u = clamp(((x - ax) * dx + (z - az) * dz) / m / m, 0, 1), l = (ax + dx * u - x) ** 2 + (az + dz * u - z) ** 2; if (l < d) { d = l; b = { e, i, x:ax + dx * u, z:az + dz * u, s:s + m * u }; } s += m; } if (b && b.e === e) b.l = s; } return b;
  }
  /** From the goal back to the player, always starting on the road the player is on. */
  function route(gx, gz) {
    const A = onRoad(P.x - CX, P.z), B = onRoad(gx - CX, gz), tail = [[gx, gz], [B.x + CX, B.z]], here = [A.x + CX, A.z], part = (o, end) => { const p = o.e.p; return (end ? p.slice(o.i + 1) : p.slice(0, o.i + 1).reverse()).map(([x, z]) => [x + CX, z]); };
    if (A.e === B.e) { const p = A.e.p, mid = A.i <= B.i ? p.slice(A.i + 1, B.i + 1).reverse() : p.slice(B.i + 1, A.i + 1); return [...tail, ...mid.map(([x, z]) => [x + CX, z]), here]; }
    const D = new Map([[A.e.a, A.s]]), from = new Map(), open = new Set([A.e.a, A.e.b]), H = n => { const p = at.get(n); return Math.hypot(p[0] - B.x, p[1] - B.z); }; if (!(D.get(A.e.b) < A.l - A.s)) D.set(A.e.b, A.l - A.s); let safe = 0, n = null, best = 1e9;
    const goal = m => { for (const [k, w] of [[B.e.a, B.s], [B.e.b, B.l - B.s]]) if (m === k && D.get(m) + w < best) { best = D.get(m) + w; n = m; } };
    while (open.size && safe++ < 1200) { let c = null, f = 1e9; for (const k of open) { const v = D.get(k) + H(k); if (v < f) { f = v; c = k; } } if (f >= best) break; open.delete(c); goal(c); for (const [m, e] of nodes.get(c)) { const v = D.get(c) + e.l; if (v < (D.get(m) ?? 1e9)) { D.set(m, v); from.set(m, [c, e]); open.add(m); } } }
    if (n === null) return [...tail, here]; const out = [...tail, ...part(B, n === B.e.b)]; while (from.has(n)) { const [m, e] = from.get(n), p = e.b === n ? [...e.p].reverse() : e.p; for (const [x, z] of p) out.push([x + CX, z]); n = m; }
    return [...out, ...part(A, n === A.e.b).reverse(), here];
  }
  let first = true; const hide = () => { for (const o of [...list, ...parked]) { o.g.visible = false; o.e = null; } first = true; px = 1e9; sig.visible = false; };
  return {
    list, parked, region, route, J, light,
    step(dt) {
      tick++; if (first) { first = false; sig.visible = true; park(); for (const o of list) spawn(o, true); } if (Math.hypot(P.x - px, P.z - pz) > 16) park(); const n = list.length * (weak() ? .6 : 1) * (city.busy ? city.busy(P.x, P.z) : 1) | 0;
      for (let i = 0; i < list.length; i++) { const o = list[i]; if (i < n) drive(o, dt); else if (o.e) away(o); if (o.g.visible) show(o); } for (const o of parked) if (o.g.visible) { if (o.loose) crash.slide(o, dt); show(o); } signals(); void S;
      if (time() > nextHorn) { nextHorn = time() + rnd(2, 6); const o = list[Math.random() * list.length | 0]; if (o.g.visible) sound('horn', o.g.position, .5, o.big ? .62 : o.kind === 'moto' ? 1.35 : rnd(.92, 1.25)); }
    }, fresh:hide, hide,
    dispose() { hide(); const mine = new Set([...list, ...parked]); for (let i = cars.length; i--;) if (mine.has(cars[i])) cars.splice(i, 1); group.remove(sig); poles[0].dispose(); bulbs.dispose(); },
  };
}
