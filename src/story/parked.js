// Whatever stands at the kerb without a driver is yours to take: cars, vans, three-wheelers, scooters, bicycles, and super cars in the towns.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vehicle } from './life.js';

const AXLE = [[.55, .35], [-.53, .35]], CRANK = [-.08, .29], BIKES = [null, 0xb8342c, 0x24272b, 0x2f5fa8, 0xd9a11e];
export const PARKED = {
  car:{ top:23, acc:.4, turn:1.4, pts:[[1, 0], [-1, 0]], r:.74, seat:null, eye:1.5, arm:5.6, label:'Drive', base:2.3, tilt:-.2 },
  van:{ top:19, acc:.32, turn:1.2, pts:[[1.4, 0], [-1.4, 0]], r:.84, seat:null, eye:1.9, arm:6.8, label:'Drive', base:2.7, tilt:-.2 },
  bicycle:{ top:8.6, acc:.62, turn:2.1, pts:[[.55, 0], [-.55, 0]], r:.3, seat:[-.26, .44, 0], grip:[.33, 1.0, .29], peg:[-.08, .3, .13], crank:.17, bend:.42, eye:1.6, arm:4.1, label:'Ride the bicycle', base:1.08, lean:.045 },
};
/** Cuts the bicycle into what turns and what does not: two wheels, the pedals, and the rest. */
function takeApart(model) {
  model.updateMatrixWorld(true); const lots = [[], [], [], []], v = new THREE.Vector3(), nm = new THREE.Matrix3();
  model.traverse(o => {
    if (!o.isMesh) return; const G = o.geometry, n = G.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3).fill(1), up = new Int32Array(n).map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, same = new Map(), ix = G.index; nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(G.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(G.attributes.normal, i).applyMatrix3(nm).normalize().toArray(N, i * 3); const c = G.attributes.color, m = o.material.color; C.set([(c ? c.getX(i) : 1) * m.r, (c ? c.getY(i) : 1) * m.g, (c ? c.getZ(i) : 1) * m.b], i * 3); const k = `${Math.round(P[i * 3] * 2000)},${Math.round(P[i * 3 + 1] * 2000)},${Math.round(P[i * 3 + 2] * 2000)}`; if (same.has(k)) up[root(i)] = root(same.get(k)); else same.set(k, i); }
    for (let i = 0; i < ix.count; i += 3) { up[root(ix.getX(i))] = root(ix.getX(i + 1)); up[root(ix.getX(i + 2))] = root(ix.getX(i + 1)); }
    const far = new Map(); for (let i = 0; i < n; i++) { const r = root(i), q = far.get(r) || far.set(r, [0, 0, 0, 0, 9]).get(r), x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2]; AXLE.forEach(([a, b], k) => { q[k] = Math.max(q[k], Math.hypot(z - a, y - b)); }); q[2] = Math.max(q[2], Math.hypot(z - CRANK[0], y - CRANK[1])); q[3] = Math.max(q[3], x); q[4] = Math.min(q[4], x); }
    const part = r => { const q = far.get(r); return q[0] < .362 && q[3] < .06 ? 0 : q[1] < .362 && q[3] < .06 ? 1 : q[2] < .23 && q[4] > .035 ? 2 : 3; }, idx = [[], [], [], []]; for (let i = 0; i < ix.count; i += 3) idx[part(root(ix.getX(i)))].push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
    idx.forEach((l, k) => { if (!l.length) return; const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(l.flatMap(i => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]])), 3)); lots[k].push(g); });
  });
  return lots.map((l, k) => { const g = mergeGeometries(l), at = [...AXLE, CRANK][k]; if (at) g.translate(0, -at[1], -at[0]); return g; });
}

export function createParked({ land, group, ride, park, rides, cars, M, fleet, garage, P, S, tukAt, shell, time }) {
  const stock = [], taken = [], MAX = 7, mat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.42, metalness:.35, envMapIntensity:.9 }), bits = takeApart(M.bicycle), dyed = new Map(); let bikes = 0;
  /** The frame in another colour: only the green paint changes. */
  const frame = hex => { if (!hex) return bits[3]; if (!dyed.has(hex)) { const g = bits[3].clone(), c = g.attributes.color, q = new THREE.Color(hex); for (let i = 0; i < c.count; i++) if (c.getY(i) > c.getX(i) * 1.6 && c.getY(i) > .05) c.setXYZ(i, q.r, q.g, q.b); dyed.set(hex, g); } return dyed.get(hex); };
  const mesh = g => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };
  const add = (t, reach) => { t.reach = reach; stock.push(t); if (!cars.includes(t)) cars.push(t); return t; };
  function bicycle(home) {
    const b = new THREE.Group(), hub = (g, [z, y]) => { const o = new THREE.Group(), w = mesh(g); o.position.set(0, y, z); o.add(w); b.add(o); return { o, w }; }; b.add(mesh(frame(BIKES[bikes++ % BIKES.length]))); const f = hub(bits[0], AXLE[0]), r = hub(bits[1], AXLE[1]), c = hub(bits[2], CRANK);
    const t = ride('bicycle', shell(b, { hl:.9, hw:.28, h:1.1, wheels:[f, r], wr:.35, crank:c.w }), home, PARKED.bicycle); land.lit(b); return add(t, 60);
  }
  const scooter = home => { const m = M.scooter.clone(true); m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return add(ride('scooter', shell(m, { hl:.95, hw:.34, h:1.15 }), home), 70); };
  /** A car or van of the traffic: drawn together with the others. */
  const flat = (kind, hex, home) => { const o = vehicle(kind); Object.assign(o, { hex, crew:null, flat:true, snd:'jeep' }); group.add(o.g); return add(ride(kind, o, home, PARKED[kind]), 160); };
  for (const [kind, x, z, yaw] of land.idle) { const home = [x, z, yaw], t = kind === 'bicycle' ? bicycle(home) : kind === 'scooter' ? scooter(home) : flat('car', [0xffffff, 0xd8564e, 0x6f8fc4, 0xb9c2c8, 0xffeed0][stock.length % 5], home); t.g.position.set(x, 0, z); t.yaw = yaw; }
  for (const [key, home] of [['monara', [52.6, -14, 0]], ['kandy', [-47.4, -13, Math.PI]], ['raja', [2.6, -19, 0]]]) garage.make(key, home);
  const set = (t, [x, z, a], y) => { park(t, x, z, a); t.g.position.y = y; };
  let n = 0;
  return {
    stock,
    /** Super cars and bicycles for a town of a far world. spots: [kind, [x, z, yaw]]. */
    town(key, spots, height) { return spots.map(([k, h]) => { const t = k === 'bicycle' ? bicycle(null) : garage.make(k, h); if (k === 'bicycle') rides.push(t); set(t, h, height(h[0], h[1])); Object.assign(t, { world:key, at:h, home:null }); return t; }); },
    /** The parked vehicle o of the street becomes yours. It leaves the street; the one you took longest ago goes home. */
    take(o, world) {
      const p = o.g.position, home = [p.x, p.z, o.yaw]; let t = o.kind === 'tuk' ? tukAt(p.x, p.z, o.yaw, o.hex) : null; if (t) { ride('tuk', t, null); add(t, 90); } else t = o.kind === 'moto' ? scooter(null) : flat(o.kind, o.hex, null); if (!rides.includes(t)) rides.push(t); set(t, home, p.y); t.world = world; t.at = home; t.short = true; o.g.visible = false; if (o.spot) o.gone.set(o.spot, time());
      taken.push(t); if (taken.length > MAX) { let far = -1, d = 40; taken.forEach((q, i) => { const l = Math.hypot(q.g.position.x - P.x, q.g.position.z - P.z); if (q !== S.drive && q !== t && l > d) { d = l; far = i; } }); if (far >= 0) drop(taken[far]); } return t;
    },
    /** Leaving a world: what was taken there is gone. */
    leave(world) { for (const t of [...taken]) if (t.world === world && t !== S.drive) drop(t); },
    step() { if (++n % 12 === 0) for (const t of stock) { const p = t.g.position; if (p.y < -400) { t.g.visible = false; continue; } t.g.visible = t === S.drive || Math.abs(p.x - P.x) < t.reach && Math.abs(p.z - P.z) < t.reach; } for (const t of stock) if (t.flat && t.g.visible) fleet.add(t, false, Math.hypot(t.g.position.x - P.x, t.g.position.z - P.z) < 28); },
    dispose() { for (const g of [...bits, ...dyed.values()]) g.dispose(); mat.dispose(); },
  };
  function drop(t) { for (const l of [taken, stock, rides, cars]) { const i = l.indexOf(t); if (i >= 0) l.splice(i, 1); } group.remove(t.g); }
}
