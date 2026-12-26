// Everything with an engine at Mandiraya: super cars, old cars, bikes, jets, a helicopter and boats.
// A model is fetched when you come near. Close by you see the full car, far away a light one, very far nothing.
import * as THREE from 'three';
import { loadStory } from './land.js';
import { lacquered } from './mass.js';
import { GARAGE, APRON, SHED, HELI, DOCK } from './ground.js';

const PI = Math.PI, G = GARAGE[0], bay = (i, s) => [G + 4 + i * 8 + s * 1.95, -110.6, 0];
/** Closed cars have dark glass, so nobody is seen inside. seat: forward, up, side. */
const car = (label, top, acc, hl, hw, h, home, o = {}) => ({ kind:'car', snd:'super', label, home, hl, hw, h, top, acc, turn:1.45, pts:[[hl - hw, 0], [0, 0], [-(hl - hw), 0]], r:hw - .02, seat:null, eye:1.45, arm:5.9, base:hl * 1.24, tilt:-.2, ...o });
const bike = (label, top, acc, hl, home, o) => ({ kind:'bike', snd:'bike', label, home, hl, hw:.36, h:1.1, top, acc, turn:1.8, pts:[[hl - .4, 0], [-(hl - .4), 0]], r:.36, eye:1.5, arm:4.6, base:1.4, tilt:-.2, lean:.024, ...o });
export const FLEET = {
  kotiya:car('Kotiya', 47, .34, 2.24, 1.07, 1.16, bay(0, -1)),
  makara:car('Makara V12', 44, .32, 2.4, 1.04, 1.33, bay(0, 1)),
  hansa:car('Hansa', 42, .4, 2.3, 1.05, 1.4, bay(1, -1), { snd:'electric' }),
  raja:car('Rathu Raja', 43, .34, 2.17, .97, 1.24, bay(1, 1), { seat:[-.42, .02, -.36] }),
  nila:car('Nila', 37, .28, 2.52, 1, 1.36, bay(2, -1), { seat:[-.3, .1, -.38] }),
  radala:car('Radala 1930', 29, .24, 2.3, .87, 1.11, bay(2, 1), { snd:'jeep', seat:[-.62, .1, -.3] }),
  monara:car('Monara', 31, .24, 2.97, 1.07, 1.25, bay(3, -1), { snd:'jeep', seat:[-.1, .08, -.42] }),
  kandy:car('Kandy GT', 35, .28, 2.34, .87, 1.12, bay(3, 1), { seat:[-.42, .02, -.32] }),
  mahathaya:car('Loku Mahaththaya', 38, .26, 2.75, 1.12, 1.64, bay(4, -1), { snd:'electric' }),
  nona:car('Nona', 37, .28, 2.6, 1.12, 1.85, bay(4, 1)),
  aliya:car('Aliya', 30, .3, 2.86, 1.12, 2.08, bay(5, -1), { snd:'jeep', eye:1.9, arm:6.8, soft:1 }),
  weli:car('Weli Kukula', 33, .42, 2.24, 1.08, 1.75, bay(5, 1), { snd:'bike', eye:1.7, arm:6, soft:1, seat:[-.28, .34, -.36] }),
  pulinga:bike('Pulinga', 45, .42, 1.02, [GARAGE[1] + 4, -103, .35], { seat:[-.36, .5, 0], grip:[.44, .97, .3], peg:[-.38, .4, .2], bend:.95 }),
  lokka:bike('Lokka', 31, .34, 1.4, [GARAGE[1] + 6.4, -103, .35], { seat:[-.62, .28, 0], base:1.7, grip:[.27, 1.17, .4], peg:[.42, .3, .28], bend:.22 }),
  gurula:{ kind:'plane', snd:'jet', label:'Gurula', home:[(SHED[0] + SHED[1]) / 2, -180.5, PI], hl:7.2, hw:2.2, h:3, seat:[3.2, 1.62, 0], flame:[-6.9, 1.9, .62], rockets:1, q:{ push:16, brake:15, lift:27, slow:23, pull:27, drag:.0066, agile:4.4, eye:3.3, far:16.5, hit:[[5.6, 0, 1, 1.6], [-5.4, 0, 1.2, 1.6], [-2, 4.4, .5, 1.9], [-2, -4.4, .5, 1.9]], tips:[[0, 1.9, 7], [0, 2, -6.4], [5.2, 2, -2], [-5.2, 2, -2], [0, 1.1, 0]] } },
  sudda:{ kind:'plane', snd:'jet', label:'Sudu Hansaya', home:[APRON[0] + 17, -182, PI], hl:7, hw:1.6, h:3, seat:null, q:{ push:12, brake:14, lift:25, slow:21, pull:17, drag:.0054, agile:3.4, eye:3.4, far:17.5, hit:[[5.4, 0, 1, 1.5], [-6.4, 0, .8, 2], [0, 6.9, .5, 1.2], [0, -6.9, .5, 1.2]], tips:[[0, 1.7, 6], [0, 3.6, -7.4], [7.2, 1.2, -.5], [-7.2, 1.2, -.5], [0, .9, 0]] } },
  kurulla:{ kind:'plane', craft:'heli', snd:'heli', label:'Kurulla', home:[HELI[0], HELI[1], 0], hl:2.6, hw:1.3, h:2.6, seat:[.95, .82, -.36], q:{ eye:2.6, far:12.5, hit:[[.8, 0, 3.4, 2.9], [-5.6, 0, .9, 2.2], [1.4, 0, 1.1, .9]] } },
  samudra:{ kind:'boat', snd:'yacht', label:'Samudra Devi', home:[DOCK[0] - 3.35, -162, 0], hl:13.2, hw:3.05, h:7, top:13, acc:.16, turn:.38, pts:[[9.5, 0], [4, 0], [-3, 0], [-10, 0]], r:2.7, seat:null, eye:6.5, arm:25, base:18, tilt:-.2, sink:1.62, len:12.5, draft:1, calm:.25, wash:2.6 },
  thora:{ kind:'boat', snd:'speedboat', label:'Thora', home:[DOCK[1] + 1.8, -170, PI], hl:3.8, hw:1.28, h:1.7, top:27, acc:.42, turn:1.05, pts:[[2.4, 0], [0, 0], [-2.4, 0]], r:1.2, seat:[-.32, .5, -.42], eye:1.9, arm:8.6, base:5, tilt:-.16, sink:.72, len:3.6, draft:.6, calm:.7, wash:1.2 },
};

export function createGarage({ land, group, stage, P, S, ride, air, cars }) {
  const got = {}, all = [], FLAME = new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, opacity:.8, blending:THREE.AdditiveBlending, depthWrite:false }), none = () => new THREE.Object3D();
  const fetch1 = k => got[k] ||= loadStory('v_' + k).then(g => { land.lit(g); const m = {}; g.traverse(o => { if (!o.isMesh) return; m[o.name] = o; lacquered(o.material); o.castShadow = o.name !== 'glass'; o.receiveShadow = true; }); return m; });
  /** A mesh of the file again, in its place. */
  const copy = (o, into, y = 0) => { const c = new THREE.Mesh(o.geometry, o.material); c.name = o.name; c.castShadow = o.castShadow; c.receiveShadow = true; c.renderOrder = o.name === 'glass' ? 2 : 0; o.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.position.y += y; into.add(c); return c; };
  /** Something that turns round its own middle. */
  const hub = (o, into, y = 0) => { const h = new THREE.Group(), i = new THREE.Group(), c = copy(o, i, y); h.position.copy(c.position); c.position.set(0, 0, 0); h.add(i); into.add(h); return { o:h, w:i, c }; };
  async function dress(t) {
    const m = await fetch1(t.key), y = -(t.spec.sink || 0), n = t.near, F = t.spec; copy(m.far, t.b, y); t.away = t.b.children.at(-1); t.b.add(n);
    for (const k of ['body', 'glass']) if (m[k]) copy(m[k], n, y);
    if (t.dressed) for (const o of [t.away, ...n.children]) if (o.name === 'body' || o.name === 'far') o.material = t.dressed(o);
    if (m.gear) t.gear = copy(m.gear, n);
    if (F.kind === 'car') { t.wheels = []; for (const k of ['Wheel_FL', 'Wheel_RL']) for (const s of [0, 1]) { const w = hub(m[k], n); w.front = k === 'Wheel_FL'; t.wr = w.o.position.y; if (s) { w.o.position.x *= -1; w.c.rotation.y += PI; } t.wheels.push(w); } }
    if (F.kind === 'bike') t.wheels = ['Wheel_Rear', 'Wheel_Front'].map(k => { const w = hub(m[k], n); t.wr = w.o.position.y; return w; });
    if (m.motor) { const h = hub(m.motor, n, y); t.motor = h.o; } if (m.screw) t.screw = hub(m.screw, n, y).w;
    if (m.rotor) { t.rotor = hub(m.rotor, n).o; t.tail = hub(m.tail, n).o; t.disc = new THREE.Mesh(new THREE.CircleGeometry(5.1, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color:0x20262a, transparent:true, opacity:.16, depthWrite:false, side:THREE.DoubleSide })); t.disc.position.copy(t.rotor.position); t.disc.position.y += .06; t.disc.visible = false; t.b.add(t.disc); }
    if (F.flame) { const [z, h, x] = F.flame, g = new THREE.ConeGeometry(.4, 3.6, 16, 6, true).rotateX(-PI / 2).translate(0, 0, -1.8), at = g.attributes.position, c0 = []; for (let i = 0; i < at.count; i++) { const u = 1 + at.getZ(i) / 3.6; c0.push(u * .95, u * u * .5, u ** 4 * .35); } g.setAttribute('color', new THREE.Float32BufferAttribute(c0, 3)); t.flame = new THREE.Group(); for (const s of [-1, 1]) { const c = new THREE.Mesh(g, FLAME); c.position.x = x * s; t.flame.add(c); } t.flame.position.set(0, h, z); t.flame.visible = false; t.b.add(t.flame); }
    try { n.visible = t.away.visible = true; await stage.ready(t.b); } catch (e) { console.warn('garage', e); } t.ready = true;
  }
  /** One more of a kind. It is a ride at once, but nobody sees it before the model is here. */
  function make(key, home, own = false) {
    const F = FLEET[key], g = new THREE.Group(), b = new THREE.Group(); g.add(b); g.visible = false; group.add(g); const t = { g, b, key, near:new THREE.Group(), yaw:0, v:0, roll:0, steer:0, hl:F.hl, hw:F.hw, h:F.h, snd:F.snd, motor:none(), screw:none(), ready:false, asked:false };
    if (F.kind === 'plane') { Object.assign(t, { home:home || F.home, spec:F, seat:F.seat, q:F.q, craft:F.craft, label:F.label, rockets:F.rockets }); air.add(t); t.air = true; } else { ride(F.kind, t, own ? null : home || F.home, F); cars.push(t); } g.visible = false; all.push(t); return t;
  }
  for (const k in FLEET) make(k); let busy = 0;
  return {
    all, make,
    update() {
      let best = null, bd = 260; for (const t of all) {
        const p = t.g.position, mine = S.drive === t, d = t.want && !t.ready ? -1 : Math.hypot(p.x - P.x, p.z - P.z) - t.hl; if (!t.asked && d < bd) { bd = d; best = t; } if (!t.ready || t.gone > 0) { t.g.visible = false; continue; }
        t.g.visible = mine || d < (t.hl > 5 ? 330 : 170); if (!t.g.visible) continue; const n = mine || d < (t.near.visible ? 17 : 15) + t.hl * 1.6; t.near.visible = n; t.away.visible = !n;
      }
      if (best && busy < 2) { best.asked = true; busy++; dress(best).catch(e => { console.warn('garage', e); delete got[best.key]; setTimeout(() => best.asked = false, 6000); }).finally(() => busy--); }
    },
    dispose() { FLAME.dispose(); },
  };
}
