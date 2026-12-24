// Life in Colombo: cars that keep left and follow the real roads, people on the pavements, and the way shown on the small map.
import * as THREE from 'three';
import { photoCar } from './photocar.js';
import { CX } from './far.js';

const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (r, dt) => 1 - Math.exp(-dt * r), rnd = (a, b) => a + Math.random() * (b - a);
export function createLife({ city, group, land, P, S, crowd, cars, tukAt, sound, hurt, inView, time, noise, onEvent }) {
  const list = [], q = {}, add = (o, big) => { o.way = true; o.big = big; o.v = 0; o.pace = rnd(7, 11) * (big ? .8 : 1); o.g.visible = false; list.push(o); cars.push(o); };
  const wrapUp = m => { const g = new THREE.Group(); g.add(m.mesh); group.add(g); return { g, b:m.mesh, yaw:0, roll:0, steer:0, driver:null, hl:m.hl, hw:m.hw, h:m.h, city:true }; }, coat = new THREE.MeshStandardMaterial({ map:city.carMap, vertexColors:true, roughness:.34, metalness:.12, envMapIntensity:1 }), paint = (coat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 pic = texture2D(map, vMapUv);').replace('#include <color_fragment>', 'diffuseColor.rgb *= pic.rgb * mix(vec3(1.), vColor.rgb, clamp((pic.a - .4)/.55, 0., 1.));'); }, land.lit(new THREE.Mesh(undefined, coat)).material), models = [['car', 0xffffff], ['van', 0xffffff], ['car', 0xd8564e], ['car', 0x6f8fc4], ['van', 0xb9c2c8], ['car', 0x55585c], ['car', 0xffeed0]].map(([k, c]) => photoCar(k, c, paint));
  for (const m of models) add(wrapUp(m), false); for (const i of [0, 2, 4]) { const m = models[i], c = m.mesh.clone(); add(wrapUp({ ...m, mesh:c }), false); }
  { const m = photoCar('bus', 0xffffff, paint); add(wrapUp(m), true); add(wrapUp({ ...m, mesh:m.mesh.clone() }), true); } for (const k of ['bus', 'lorry']) { const m = land.car(k); land.lit(m.mesh); add(wrapUp(m), true); } for (const hex of [0xc4312a, 0x2b8f4e, 0x2a5fb4, 0xe0a91c]) { const t = tukAt(CX, 0, 0, hex); t.city = true; add(t, false); }
  const spawn = (o, first) => { const l = city.roadsNear(P.x, P.z, first ? 15 : 95, first ? 200 : 230, o.big ? 8 : 5); if (!l.length) return; for (let i = 0; i < 6; i++) { const e = l[Math.random() * l.length | 0], d = Math.random() < .5 ? 1 : -1; o.e = e; o.d = d; o.s = rnd(3, e.l - 6); city.spot(e, d, o.s, lane(o), q); if (Math.hypot(q.x - P.x, q.z - P.z) < 14 || list.some(b => b !== o && b.e && Math.hypot(b.g.position.x - q.x, b.g.position.z - q.z) < 11)) { o.e = null; continue; } o.g.position.set(q.x, 0, q.z); o.yaw = q.yaw; o.v = o.pace * .6; o.g.visible = true; return; } };
  const lane = o => o.e.w > 11 ? o.e.w * .25 : Math.max(1.3, o.e.w * .24);
  function drive(o, dt) {
    if (!o.e) { spawn(o); return; } const p = o.g.position, far = Math.hypot(p.x - P.x, p.z - P.z); if (far > 260) { o.g.visible = false; o.e = null; return; }
    // a point runs ahead on the lane and the car steers to it
    const ahead = o.big ? 8 : 5.2; for (let k = 0; k < 4; k++) { city.spot(o.e, o.d, o.s, lane(o), q); if (Math.hypot(q.x - p.x, q.z - p.z) > ahead) break; o.s += 1.2; if (o.s > o.e.l) { o.s -= o.e.l; [o.e, o.d] = city.next(o.e, o.d, o.big); } }
    const a = wrap(Math.atan2(q.x - p.x, q.z - p.z) - o.yaw), sn = Math.sin(o.yaw), cs = Math.cos(o.yaw); let want = o.pace * (1 - Math.min(.72, Math.abs(a) * .9)); const see = (x, z, room) => { const dx = x - p.x, dz = z - p.z, f = dx * sn + dz * cs, r = Math.abs(dx * cs - dz * sn); if (f > 0 && f < room + o.v * 1.1 && r < o.hw + 1) want = Math.min(want, Math.max(0, (f - room) * 1.1)); };
    for (const b of cars) if (b !== o && (b.g.visible) && Math.abs(b.g.position.x - p.x) < 24) { if (Math.abs(wrap(b.yaw - o.yaw)) < 2 || Math.abs(b.v) < .5 && !b.city) see(b.g.position.x, b.g.position.z, o.hl + b.hl + 1.2); } if (P.y < 3) see(P.x, P.z, o.hl + 1.8); if (time() - noise() < 2 && far < 60) want = o.pace * 1.35;
    o.wait = o.v < .4 ? (o.wait || 0) + dt : 0; if (o.wait > 2.5 && far < 30 && Math.random() < dt * .5) sound('horn', p, .35, o.big ? .7 : 1.1); if (o.wait > 9 && far > 30) { o.g.visible = false; o.e = null; o.wait = 0; return; }
    o.v += clamp(want - o.v, -9 * dt, 3 * dt); const turn = clamp(a * 2.4, -1.4, 1.4) * Math.min(1, o.v / 3) * dt; o.yaw += turn; p.x += Math.sin(o.yaw) * o.v * dt; p.z += Math.cos(o.yaw) * o.v * dt; p.y += (city.height(p.x, p.z) - p.y) * ease(12, dt); o.roll += (-turn / dt * o.v * .006 - o.roll) * ease(5, dt); o.g.rotation.set(0, o.yaw, o.roll); o.g.visible = far < 220; if (o.driver) o.driver.root.visible = false;
  }
  // people
  const place = (c, first) => { const l = city.roadsNear(P.x, P.z, 0, 90, 5); for (let i = 0; i < 12 && l.length; i++) { const e = l[Math.random() * l.length | 0], side = Math.random() < .5 ? 1 : -1, s = rnd(1, e.l - 1); city.spot(e, 1, s, side * (e.w / 2 + 1.25), q); const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < 5 || d > 62 || !first && d < 26 && inView(q, 1) || !city.paved(q.x, q.z) || !city.free(q.x, q.z)) continue; c.e = e; c.o = side * (e.w / 2 + 1.25); c.s = s; c.d = Math.random() < .5 ? 1 : -1; c.h.reset(); c.h.place(q.x, .13, q.z, q.yaw); c.yaw = q.yaw; c.fear = c.stop = c.dead = 0; c.city = 'colombo'; return; } c.e = null; c.h.root.visible = false; };
  const t = new THREE.Vector3();
  function walk(c, dt) {
    if (c.city !== 'colombo') { c.e = null; place(c, true); } if (!c.e) { if (Math.random() < dt * 2) place(c); return; } const h = c.h, p = h.root.position, d = Math.hypot(p.x - P.x, p.z - P.z), see = inView(p, 1.5); if (d > 85) return place(c); if (c.dead) { h.update(dt, 0, { skip:!see || d > 80 }); if (time() - c.dead > 14 && !see) place(c); return; }
    let speed = c.pace; if (time() - noise() < .3 && d < 45) c.fear = Math.max(c.fear, rnd(5, 9)); if (c.fear > 0) { c.fear -= dt; speed = d < 12 ? 0 : 4.3; } else if (c.stop > 0) { c.stop -= dt; speed = 0; } else if (Math.random() < dt * .04) c.stop = rnd(2, 6); const scared = c.fear > 0 && !speed; h.want.duck = h.want.cover = scared ? 1 : 0; h.want.talk = c.stop > 0 && d < 12 ? .6 : 0;
    c.speed += (speed - c.speed) * ease(5, dt); c.s += c.d * c.speed * dt; if (c.s < 0 || c.s > c.e.l) { c.d *= -1; c.s = clamp(c.s, 0, c.e.l); } city.spot(c.e, 1, clamp(c.s + c.d * 1.2, 0, c.e.l), c.o, q); const dx = q.x - p.x, dz = q.z - p.z, m = Math.hypot(dx, dz) || 1; if (c.speed > .05) { p.x += dx / m * c.speed * dt; p.z += dz / m * c.speed * dt; } t.copy(p); if (land.solid.push(p, .3, p.y, .52) && Math.hypot(p.x - t.x, p.z - t.z) > .2) { c.d *= -1; } const face = c.stop > 0 && d < 6 ? Math.atan2(P.x - p.x, P.z - p.z) : Math.atan2(dx, dz); c.yaw += clamp(wrap(face - c.yaw), -dt * 4, dt * 4); p.y += (land.ground(p.x, p.z, p.y) - p.y) * ease(10, dt); h.root.rotation.y = c.yaw; h.update(dt, c.speed, { far:d > 14, skip:!see || d > 70 });
  }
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
  let first = true;
  return { list, route, step(dt) { if (first) { first = false; for (const o of list) spawn(o, true); } for (const o of list) drive(o, dt); for (const c of crowd) walk(c, dt); void hurt; void onEvent; void S; }, fresh() { first = true; for (const o of list) { o.e = null; o.g.visible = false; } }, hide() { for (const o of list) { o.g.visible = false; o.e = null; } first = true; } };
}
