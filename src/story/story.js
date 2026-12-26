// Story mode: walking, driving, people with guns, people without guns, animals and missions in one place.
import * as THREE from 'three';
import { createLand, loadStory, height, CAMP, RUINS } from './land.js';
import { Human } from './human.js';
import { tukPaint, streetPhoto } from './tuk.js';
import { Beast, Dog, Flock } from './animals.js';
import { wind, wet, blow } from './wind.js';
import { createStoryHud } from './hud.js';
import { createMap } from './map.js';
import { createRide, CITIES, cityAt } from './rail.js';
import { makeJeep, makeBoat } from './machines.js';
import { createSwim } from './swim.js';
import { createAir } from './air.js';
import { water, outside, LAKE, ROCK, STRIP, MARK, SEA } from './south.js';
import { far as away, FAR, CX, above } from './far.js';
import { createLife, vehicle } from './life.js';
import { createPeople, createFleet } from './mass.js';
import { createFolk, wearable } from './folk.js';
import { createHoles } from './marks.js';
import { mirrors } from './mirrors.js';
import { createWeather } from './weather.js';
import { STILTS } from './beach.js';
import { createUnder } from './under/index.js';
import { createHome } from './home.js';
import { createGarage } from './garage.js';
import { createParked } from './parked.js';
import { createPolice } from './police.js';
import { createSignals } from './signals.js';
import { createWild } from './wild.js';
import { createCrash } from './crash.js';
import { AXIS, DOORSTEP, DOCK, GARAGE, inEstate } from './ground.js';
import { LOTUS as LIFT } from './lotus.js';
import { CHAPTERS } from './missions.js';
import { createPhysics, rayBody } from '../physics.js';
import { resolveGun, damage } from '../../shared/guns.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, UP = V(0, 1, 0);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (r, dt) => 1 - Math.exp(-dt * r);
/** The gangs. see: how far they notice, hit: how well they shoot, dmg: per bullet. */
const FOE = {
  thug1:{ hp:85, gun:'klb', burst:[2, 4], hit:.3, dmg:8, near:9, far:30, run:3.9 },
  thug2:{ hp:70, gun:'smg', burst:[4, 7], hit:.22, dmg:5, near:5, far:17, run:4.7 },
  thug3:{ hp:120, gun:'shot', burst:[1, 1], hit:.62, dmg:21, near:4, far:11, run:4.1 },
  boss:{ hp:950, gun:'lmg', burst:[8, 14], hit:.24, dmg:7, near:8, far:32, run:3.3 },
};
const GUN = { klb:['gun_klb', .57, 'klb56', 95], smg:['gun_smg', .38, 'bambara', 70], shot:['gun_shot', .62, 'mama12', 900], lmg:['gun_lmg', .67, 'kadala', 85] };
/** Who plays whom: the names of the files. All made with tools/people. */
const PORTRAIT = { man:'p_man', man3:'p_man3', woman:'p_woman', woman2:'p_woman2', police:'p_police', uncle:'uncle2', aunty:'p_aunty', man2:'kasun', boss:'redsarong' };
const PEOPLE = ['thug1', 'thug2', 'thug3', 'boss', 'uncle', 'aunty', 'man', 'man2', 'man3', 'woman', 'woman2', 'police'];
/** Shirts of the gang; null: the black one he came in. All plain. */
const GANG = [null, 0x66252a, 0x3c4530, null, 0x2e3654, 0x575251, 0x6b3a1e];
const TUK_Y = .864, TUK = 2.7;

/** Rounded loop of road for the three-wheelers, one point every metre. */
function loop(x0, x1, z0, z1, back) {
  const r = 5, p = [], arc = (cx, cz, a) => { for (let i = 0; i <= 6; i++) p.push([cx + Math.cos(a + i / 6 * PI / 2) * r, cz + Math.sin(a + i / 6 * PI / 2) * r]); };
  arc(x1 - r, z0 + r, -PI / 2); arc(x1 - r, z1 - r, 0); arc(x0 + r, z1 - r, PI / 2); arc(x0 + r, z0 + r, PI); if (back) p.reverse();
  const out = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l)); for (let k = 0; k < n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }
  return out;
}

export async function createStory({ stage, audio, motion, play, onEvent, report = () => {} }) {
  const { scene, camera, fx } = stage, land = await createLand(stage, v => report(v * .55)), { solid, way } = land;
  let got = 0; const once = new Map(), load = (n, base) => once.get(n) || once.set(n, (base || loadStory)(n).then(g => { report(.55 + .3 * ++got / 40); return land.lit(g); })).get(n), M = {};
  await Promise.all([...PEOPLE.flatMap(n => [n, n + '-far']), 'cow', 'streetdog', 'elephant', 'crow', 'bomb', 'drum', 'crate', 'carton', ...Object.values(GUN).map(g => g[0])].map(async n => { M[n] = await load(n.replace(/^(uncle|aunty|man|man2|man3|woman|woman2|police|boss)(?=-far|$)/, k => PORTRAIT[k])); }).concat([load('tuk', stage.loadModel).then(g => { mirrors(g, 'tuk'); M.tuk = g; }), load('scooter').then(g => { mirrors(g, 'scooter'); M.scooter = g; }), load('tuk-lite').then(g => { mirrors(g, 'tuk', false); M.tuks = g; }), load('bicycle').then(g => { M.bicycle = g; }), load('scooter-lite').then(g => { mirrors(g, 'scooter', false); M.scooters = g; }), new THREE.TextureLoader().loadAsync('/story/cars2.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; M.cars = t; }), new THREE.TextureLoader().loadAsync('/story/hide.webp').then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; M.hide = t; })]));
  const under = (x, z, y) => Math.max(height(x, z), solid.top(x, z, y), water(x, z) - .25), rest = y => ({ height:(x, z) => under(x, z, y), push:(p, r) => solid.push(p, r), thud(p, v) { if (v > 1.6) { sound('land', p, clamp(v * .13, .15, .8), .8); if (v > 2.6) fx.dust(p.x, p.y, p.z, 1.1, 0xb9a98a, .2); } } }), group = new THREE.Group(); scene.add(group);
  const t1 = V(), t2 = V(), t3 = V(), eye = V(), look = V(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), one = V(1, 1, 1);

  /* ---------- bodies ---------- */
  const gunFor = k => { const [file, tip] = GUN[k], o = new THREE.Group(), g = M[file].clone(true); g.rotation.y = PI; g.traverse(m => { if (m.isMesh) m.castShadow = true; }); o.add(g); o.userData.tip = tip; return o; };
  const person = (n, gun, scale = 1) => { const h = new Human({ near:M[n], far:M[n + '-far'], gun:gun ? gunFor(gun) : null, scale }); h.root.visible = false; group.add(h.root); return h; };
  const wear = (h, hex) => { wearable(h, false); if (hex !== null) { const c = new THREE.Color(hex); h.dye.value.set(c.r, c.g, c.b, 1); } }, foes = []; for (const [n, c] of [['thug1', 4], ['thug2', 3], ['thug3', 3], ['boss', 1]]) for (let i = 0; i < c; i++) { const k = n === 'thug1' && i === 3 ? 'smg' : FOE[n].gun; foes.push({ type:n, h:person(n, k, rnd(.97, 1.03)), kind:FOE[n], gun:k, on:false, dead:false, p:null, t:0 }); }
  foes.forEach((f, i) => { f.p = f.h.root.position; if (f.type !== 'boss') wear(f.h, GANG[i % GANG.length]); });
  report(.9);
  const folk = {}; for (const [k, n, s] of [['uncle', 'uncle'], ['aunty', 'aunty'], ['kasun', 'man2']]) folk[k] = { key:k, h:person(n, k === 'kasun' ? 'klb' : null, s), on:false, x:0, z:0, yaw:0, speed:0, next:0, burst:0 };
  // the full bodies for the people next to you; everybody else is drawn as one of many
  const crowd = ['man', 'woman', 'man3', 'woman2', 'man', 'aunty', 'uncle', 'man3', 'police'].map(n => { const h = person(n); wearable(h, /woman|aunty/.test(n)); return { look:n, h, dead:0, agent:null }; }), busy = new THREE.Group(); group.add(busy);
  const people = createPeople({ people:Object.fromEntries(crowd.map(c => [c.look, c.h])), group:busy, land }), fleet = createFleet({ group:busy, land, map:M.cars, tuk:M.tuks, scooter:M.scooters, tukPaint, people });

  /* ---------- three-wheelers ---------- */
  audio.step(false, 0);   // fetch the footsteps now
  const tukAt = (x, z, yaw, hex) => { const g = new THREE.Group(), b = M.tuk.clone(true); b.scale.setScalar(TUK); b.position.y = TUK_Y; b.rotation.y = -PI / 2; b.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = tukPaint(o.material, hex); } }); g.add(b); g.position.set(x, 0, z); g.rotation.y = yaw; group.add(g); return { g, b, yaw, v:0, roll:0, steer:0, driver:null, honk:0, hl:1.3, hw:.6, h:1.65 }; };
  /** Gap between a spot and the side of a vehicle. */
  const beside = (o, x, z) => { const p = o.g.position, sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), dx = x - p.x, dz = z - p.z, f = Math.max(0, Math.abs(dx * sn + dz * cs) - o.hl), r = Math.max(0, Math.abs(dx * cs - dz * sn) - o.hw); return Math.hypot(f, r); };
  /** A clear line between two spots: no wall, and no bus or lorry driving through. */
  const cut = (t, a, b) => { const p = t.g.position, sn = Math.sin(t.yaw), cs = Math.cos(t.yaw), ax = a.x - p.x, az = a.z - p.z, dx = b.x - a.x, dz = b.z - a.z; let lo = 0, hi = 1; for (const [o, d, h] of [[ax * sn + az * cs, dx * sn + dz * cs, t.hl], [ax * cs - az * sn, dx * cs - dz * sn, t.hw]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) return false; continue; } const u = (-h - o) / d, v = (h - o) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } return lo < hi; };
  const sight = (a, b) => land.sight(a, b) && !traffic.some(t => t.h > 2 && t.g.visible && cut(t, a, b));
  /** Pushes a round body out of a vehicle. */
  const bumpCar = (t, p, r0) => { const x = p.x - t.g.position.x, z = p.z - t.g.position.z; if (!t.g.visible && !t.way || Math.abs(p.y - t.g.position.y) > t.h) return false; if (x * x + z * z > (t.hl + 2) ** 2) return false; const sn = Math.sin(t.yaw), cs = Math.cos(t.yaw), f = x * sn + z * cs, r = x * cs - z * sn, a = t.hl + r0 - Math.abs(f), b = t.hw + r0 - Math.abs(r); if (a <= 0 || b <= 0) return false; if (a < b) { p.x += sn * a * Math.sign(f); p.z += cs * a * Math.sign(f); } else { p.x += cs * b * Math.sign(r); p.z -= sn * b * Math.sign(r); } return true; };
  const loops = [loop(-52, 52, -2.5, 50.2, false), loop(-48, 48, 2.5, 45.8, true)];
  /** A narrow road up and down one street: three-wheelers and scooters turn round at both ends. */
  const lap = c => { const p = [], a = c.z + 23, b = c.z + 90, r = 1.65; for (let z = a; z < b; z++) p.push([c.x + r, z]); for (let i = 1; i < 5; i++) p.push([c.x + Math.cos(i * PI / 5) * r, b + Math.sin(i * PI / 5) * r]); for (let z = b; z > a; z--) p.push([c.x - r, z]); for (let i = 1; i < 5; i++) p.push([c.x - Math.cos(i * PI / 5) * r, a - Math.sin(i * PI / 5) * r]); return p; };
  const traffic = [], drive2 = (kind, way, s, zone, pace) => { const t = vehicle(kind); t.way = way; t.s = s; t.zone = zone; t.pace = pace; group.add(t.g); traffic.push(t); };
  [['tuk', 'car', 'tuk', 'moto', 'van', 'tuk', 'moto', 'car', 'tuk', 'bus', 'moto', 'tuk'], ['bus2', 'tuk', 'moto', 'car', 'tuk', 'lorry', 'moto', 'tuk', 'car', 'tuk', 'moto', 'van']].forEach((l, k) => l.forEach((kind, i) => drive2(kind, loops[k], i / l.length * loops[k].length + rnd(-3, 3) + 8, 'town', kind === 'bus2' || kind === 'lorry' ? 6.5 : rnd(6.4, 8))));
  for (const c of CITIES) if (c.id === 'beach' || c.id === 'hills') { const w = lap(c); ['tuk', 'moto', 'tuk', 'moto', 'tuk', 'tuk', 'moto'].forEach((k, i) => drive2(k, w, i / 7 * w.length, c.id, rnd(4.4, 5.6))); }
  const me = person('man', null, .97), mine = tukAt(-14, -4.3, PI / 2, 0xe0a91c); wear(me, 0x1f5a45);
  /** What you can drive. pts: [along, side] spots that touch walls, r: how wide each is, seat: forward, up, side. */
  const SPEC = {
    tuk:{ top:12.5, acc:.75, turn:1.5, pts:[[.85, 0], [-.75, 0]], r:.68, seat:[.1, .24, 0], eye:1.5, arm:5.3, label:'Drive', base:2 },
    jeep:{ top:21, acc:.62, turn:1.35, pts:[[1, 0], [-1, 0]], r:.86, seat:[-.12, .62, -.34], eye:1.7, arm:6.2, label:'Drive', base:2.8 },
    scooter:{ top:17, acc:.95, turn:2, pts:[[.6, 0], [-.5, 0]], r:.36, seat:[-.22, .3, 0], grip:[.42, .98, .29], peg:[.16, .3, .13], bend:.12, eye:1.6, arm:4.3, label:'Ride', base:1.4 },
    boat:{ top:17, acc:.5, turn:1.15, pts:[[2.3, 0], [0, 0], [-2.3, 0]], r:.8, seat:[-1.95, .27, .12], eye:1.7, arm:7.4, label:'Take the boat', base:4, tilt:-.15 },
    bus:{ top:14, acc:.34, turn:.85, pts:[[3, 0], [0, 0], [-3, 0]], r:1.2, seat:null, eye:3, arm:10.5, label:'Drive', base:6 },
  };
  const ride = (kind, o, home, spec = SPEC[kind]) => { const t = Object.assign(o, { kind, spec, seat:spec.seat, driver:me, home, pitch:0, lean:0 }); if (home) rides.push(t); return t; }, rides = [];
  const shell = (mesh, o) => { const g = new THREE.Group(); g.add(land.lit(mesh)); group.add(g); return { g, b:mesh, yaw:0, v:0, roll:0, steer:0, ...o }; };
  ride('tuk', mine, null); rides.push(mine);
  for (const [hex, home] of [[0x5c6b3c, [2.3, 63, 0]], [0xa8895a, [31, 158, PI / 2]], [0x7a3326, [308.4, 124, 0]], [0x2f6f8a, [-315.6, 128, 0]], [0x14181c, [GARAGE[0] - 6, -99, .5]], [0xf4f1e8, [GARAGE[0] - 10, -99, .5]]]) { const j = makeJeep(hex); ride('jeep', shell(j.mesh, { wheels:j.wheels, wr:j.r, hl:j.hl, hw:j.hw, h:j.h }), home); }
  { const m = M.scooter.clone(true); m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); ride('scooter', shell(m, { hl:.95, hw:.34, h:1.15 }), [25, -5.55, PI / 2]); const v = land.car('bus'); ride('bus', shell(v.mesh, { hl:v.hl, hw:v.hw, h:v.h }), [50, 160.5, -PI / 2]); }
  const lakes = [[0x1f7fb0, 0xf2c230, [-412.5, 124, -PI / 2]], [0xc8402a, 0xf4efe0, [-412.5, 136, -PI / 2]], [0x2c8a5a, 0xf2c230, [-413, 74, -PI / 2]], [0x2f6f9a, 0xe86a1c, [-52, 129.5, -1.9]], [0xf4f1e8, 0xb8862c, [-430, -163.4, PI / 2]], [0x14181c, 0xb8862c, [DOCK[1] + 2, -151, PI]]], addBoat = (hex, band, home) => { const b = makeBoat(hex, band); return ride('boat', shell(b.mesh, { motor:b.motor, screw:b.screw, hl:b.hl, hw:b.hw, h:b.h }), home); }; for (const l of lakes) addBoat(...l);
  const park = (t, x, z, a) => { t.yaw = a; t.v = t.steer = t.roll = t.pitch = 0; t.loose = t.fallen = 0; if (t.k) t.k.x = t.k.z = t.w = t.harm = t.sp = t.rp = 0; t.g.position.set(x, Math.max(height(x, z), onPave(x, z) ? .12 : -9), z); t.g.rotation.set(0, a, 0); t.g.visible = true; if (t.kind === 'boat') t.g.position.y = water(x, z); else if (x > FAR && away.city && t.kind !== 'plane') { crash.lie(t, 1, !!t.spec?.grip); t.g.rotation.set(t.pitch, a, t.roll, 'YXZ'); } };
  let cars = [...traffic, ...rides];                             // the plane joins below

  /* ---------- animals ---------- */
  let street = null;
  let dogs = 0; const COAT = [0xffffff, 0x8a5a3c, 0xfff1dc, 0x4a3a32];
  const beast = (k, x, z, yaw, s = 1) => { const b = k === 'dog' ? new Dog(M.streetdog, M.streetdog.clips, COAT[dogs++ % COAT.length], s) : new Beast(M[k], k, M.hide); land.lit(b.root); if (k !== 'dog') b.root.scale.setScalar(s); b.root.position.set(x, height(x, z), z); b.root.rotation.y = yaw; b.home = [x, z]; b.tx = x; b.tz = z; b.wait = rnd(0, 5); b.v = 0; group.add(b.root); return b; };
  const beasts = [beast('cow', -18, -31, 1.2), beast('cow', 27, -32, 4), beast('dog', -8, -6.2, 1, .9), beast('dog', 12, 7, 2.4, .84), beast('dog', -70, 26, .4, .95), beast('dog', 24, 40.6, 2, .8), beast('elephant', -30, -74, PI / 2), beast('elephant', -35, -75.5, PI / 2, .52)];
  const [mother, calf] = beasts.filter(b => b.kind === 'elephant');
  const birds = [new Flock(M.crow, V(8, .3, -6.2), 5, 5, .2), new Flock(M.crow, V(-30, .3, 30), 5, 7, .2), new Flock(M.crow, V(-22, .25, -88), 5, 8, .2)]; for (const f of birds) { group.add(f.group); for (const b of f.birds) { b.home.y = land.ground(b.home.x, b.home.z, .4) + .1; b.g.position.y = b.home.y; } }

  /* ---------- loose things with real weight ---------- */
  const near = []; const heaps = [['crate', -84, 15.5], ['crate', -83.4, 16.6], ['carton', -72, 21], ['carton', -71.4, 21.3], ['carton', -71.7, 21.1, 1], ['carton', -64, 31], ['drum', -79, 26], ['drum', -78.2, 26.5], ['drum', -66, 14], ['drum', -86, 31], ['carton', 9, -6], ['carton', 9.6, -6.3], ['carton', 9.3, -6.1, 1], ['drum', 6.2, 7], ['crate', -2.2, -27.5], ['crate', 2.2, -28.6], ['drum', -3, -25.6], ['drum', 3.1, -26], ['drum', CAMP[0] + 5, CAMP[1] + 3], ['drum', CAMP[0] + 5.7, CAMP[1] + 2.6], ['drum', CAMP[0] - 7, CAMP[1] - 5], ['crate', CAMP[0] + 9, CAMP[1] - 4], ['carton', CAMP[0] + 2, CAMP[1] + 9], ['drum', RUINS[0] - 10, RUINS[1] + 1], ['drum', RUINS[0] + 10, RUINS[1] + 3], ['crate', RUINS[0] + 4, RUINS[1] + 9]];
  for (const o of solid.b) if (o.h > .15 && heaps.some(h => h[1] > o.x0 - 9 && h[1] < o.x1 + 9 && h[2] > o.z0 - 9 && h[2] < o.z1 + 9)) near.push({ min:[o.x0, Math.max(-1, o.low), o.z0], max:[o.x1, o.h, o.z1] });
  const phys = createPhysics({ floorY:0, boxes:near }), kinds = {}, things = [];
  for (const k of ['crate', 'carton', 'drum']) {
    const n = heaps.filter(h => h[0] === k).length; let mesh; M[k].traverse(o => { if (o.isMesh) mesh = o; }); const b = new THREE.Box3().setFromObject(M[k]), c = b.getCenter(V()), s = b.getSize(V()), im = new THREE.InstancedMesh(mesh.geometry, mesh.material, n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; group.add(im);
    kinds[k] = { im, half:[s.x / 2, s.y / 2, s.z / 2], fix:new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z).multiply(mesh.matrixWorld), mass:{ crate:26, carton:3, drum:34 }[k], n:0 };
  }
  for (const [k, x, z, up = 0] of heaps) { const d = kinds[k]; things.push({ k, d, i:d.n++, x, z, up, body:null, hp:40, fuse:0 }); }
  function stack() { phys.clear(); for (const o of things) { const h = o.d.half; o.hp = 40; o.fuse = 0; o.body = phys.add(o.k, o.k === 'drum' ? 'can' : 'box', o.k === 'drum' ? [h[0], h[1] * 2] : h, o.d.mass, o.x, h[1] + .13 + o.up * h[1] * 2.05, o.z, { sleep:!o.up, angular:.3 }); phys.turn(o.body, o.k === 'drum' ? 0 : (o.x * 7.3) % 3); o.body.onThud = (b, v) => sound('crate', b.position, Math.min(.7, v * .08), o.k === 'carton' ? 1.5 : 1); } }

  /* ---------- the player ---------- */
  const P = V(), S = { hp:100, up:false, dn:false, air:null, rush:0, wade:0, arm:0, lookAt:-9, vy:0, ground:true, duck:false, eye:1.62, bob:0, speed:0, vx:0, vz:0, mx:0, my:0, sprint:false, hurtAt:-9, dead:0, drive:null, foot:0, jumpT:0, trig:0 }; let T = 0, yaw = 0, score = 0, kills = 0, streak = 0, streakAt = -9, bombs = 3, noise = -99, calm = true, tokens = 0, wayX = 1e9, wayZ = 0, running = false, shame = 0, chapter = 0, stepI = 0, step = null, steps = [], ended = false, goal = null, slowT = 0;
  const gone = [], fly = [];                                   // timed jobs, thrown bombs
  const later = (s, f) => gone.push([T + s, f]);
  function sound(name, p, volume = 1, rate = 1) { t1.subVectors(p, P); const d = Math.hypot(t1.x, t1.z); if (d > 70) return; audio.play(name, { volume:volume / (1 + d * .13), rate, pan:clamp((t1.x * Math.cos(yaw) - t1.z * Math.sin(yaw)) * -1 / Math.max(3, d), -.8, .8) }); }
  const panOf = p => { const d = Math.max(3, Math.hypot(p.x - P.x, p.z - P.z)); return clamp(-((p.x - P.x) * Math.cos(yaw) - (p.z - P.z) * Math.sin(yaw)) / d, -.8, .8); };
  /** Eye height from the body itself: bones of somebody off screen are not up to date. */
  const eyes = (h, out) => out.set(h.root.position.x, h.root.position.y + (h.want.duck > .5 ? 1.02 : 1.6), h.root.position.z);
  const chest = () => eye.set(P.x, P.y + (S.duck ? .8 : 1.25), P.z);
  const free = (x, z) => { for (let r = 0; r < 9; r += .8) for (let a = 0; a < (r ? 8 : 1); a++) { const X = x + Math.cos(a * .785) * r, Z = z + Math.sin(a * .785) * r; if (way.free(X, Z)) return [X, Z]; } return [x, z]; };

  const hud = createStoryHud(play, {
    move(x, y, run) { S.mx = x; S.my = y; S.sprint = !!run; }, look(x, y, mouse) { const k = (mouse ? .00118 : 2.1 / Math.max(innerWidth, innerHeight)) * motion.sensitivity; motion.nudge(-x * k, -y * k); S.lookAt = T; },
    hold(k, on) { S[k] = on && (k === 'brake' ? S.below?.racing || !!S.drive && S.drive.kind !== 'plane' : S.drive?.kind === 'plane'); },
    mode:() => S.below?.racing ? 'car' : S.air ? S.air.mode === 'swim' ? 'swim' : 'air' : !S.drive ? 'walk' : S.drive.kind !== 'plane' ? 'car' : S.drive.craft === 'heli' ? 'heli' : 'plane', busy:() => bigMap?.on || b14?.film || S.ride || S.lift || ended,
    jump() { if (S.below || S.drive || S.air || S.dead || S.down) return; if (S.duck) { duck(false); return; } if (S.ground) { S.vy = 4.7; S.ground = false; } }, duck() { if (!S.below && !S.drive && !S.air && !S.dead && !S.down) duck(!S.duck); },
    use() { if (!S.dead) useNow?.(); },
    skip() { if (S.below) b14.skip(); else train.skip(); },
    map() { if (S.below || S.dead || S.down || S.ride || S.lift || ended || hud.picking) return; onEvent({ type:'map', on:true }); hud.free(); S.mx = S.my = 0; bigMap.open(); },
  }); let useNow = null;
  function duck(on) { S.duck = on; hud.duck(on); }
  const air = createAir({ P, S, land, camera, motion, audio, hud, fx, sound, hurt:n => hurt(n), explode:(p, n) => explode(p, n), group, onEvent, me, look, stage, duck, later, lose:t => lose(t), leave:() => leaveRide(), quiet:(x, z) => Math.hypot(x - 75, z - 25) < 34 || x > FAR && !!away.city?.famous.calm(x - CX, z), get T() { return T; }, get yaw() { return yaw; },
    landed() { near2(false); const d = Math.hypot(P.x - MARK[0], P.z - MARK[1]); if (d < 7) { const n = Math.round(300 - d * 30); score += n; onEvent({ type:'note', text:`On the mark!  +${n}` }); } } }), plane = air.plane;
  cars = [...cars, plane]; const garage = createGarage({ land, group, stage, P, S, ride, air, cars }); for (const t of air.all) { rides.push(t); if (t !== plane) cars.push(t); } const parked = createParked({ land, group, ride, park, rides, cars, M, fleet, garage, P, S, tukAt, shell, time:() => T });
  const wild = createWild({ land, group, P, solid, free:(x, z) => way.free(x, z), noisy:() => T - noise < 1 });
  const swim = createSwim({ P, S, land, stage, motion, audio, hud, fx, sound, me, onEvent, outside, duck, air, near2:on => near2(on), get yaw() { return yaw; } });
  /** Far away things need a near plane that is not too near, or they flicker. */
  function near2(on) { camera.near = on ? .35 : P.x > FAR ? .1 : .05; camera.updateProjectionMatrix(); }

  /* ---------- gangs ---------- */
  /** Brings one in. o: { alert, patrol:[[x,z]..], yaw } */
  function spawn(type, x, z, o = {}) {
    const f = foes.find(f => !f.on && !f.dead && f.type === type) || foes.filter(f => !f.on && f.type === type).sort((a, b) => a.t - b.t)[0] || foes.filter(f => !f.on && f.type !== 'boss').sort((a, b) => a.t - b.t)[0]; if (!f) return null; if (o.y == null) [x, z] = free(x, z);
    f.h.reset(); const y = land.ground(x, z, (o.y || 0) + .4); f.h.place(x, y, z, o.yaw ?? Math.atan2(P.x - x, P.z - z)); Object.assign(f, { on:true, dead:false, hp:o.hp || f.kind.hp, alert:!!o.alert, sees:false, seeAt:rnd(0, .2), seen:0, lost:o.alert ? 3 : 0, mode:'hold', tx:x, tz:z, modeT:rnd(.2, .8), cover:null, aimAt:0, left:0, next:0, missed:false, patrol:o.patrol || null, leg:0, yaw:f.h.root.rotation.y, speed:0, stuck:0, down:0, stun:0, sum:0, sx:0, sz:0, boss:type === 'boss', post:o.y != null, fresh:true, turnTo:null }); f.h.want.low = 1; return f;
  }
  function wake(p, r) { for (const f of foes) if (f.on && !f.alert && f.p.distanceTo(p) < r) { f.alert = true; f.modeT = rnd(.1, .6); f.lost = 0; f.seen = 1; } }
  const alive = () => foes.reduce((n, f) => n + (f.on ? 1 : 0), 0);
  /** Low walls and crates to hide behind: the box must stand between the two of us. */
  function findCover(f) {
    let best = null, bd = 15; for (const o of solid.b) {
      if (!o.on || o.h < .75 || o.low > .5) continue; const cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2; if (Math.abs(cx - f.p.x) > 14 + o.x1 - cx || Math.abs(cz - f.p.z) > 14 + o.z1 - cz) continue; const gy = height(cx, cz); if (o.h - gy < .7) continue;
      const w = o.x1 - o.x0, d = o.z1 - o.z0; if (w * d > 60) continue; const dx = cx - P.x, dz = cz - P.z, l = Math.hypot(dx, dz); if (l < 6 || l > f.kind.far * 1.25) continue;
      let x, z; if (Math.abs(dx) * d > Math.abs(dz) * w) { x = dx > 0 ? o.x1 + .55 : o.x0 - .55; z = clamp(f.p.z, o.z0 + .2, o.z1 - .2); } else { z = dz > 0 ? o.z1 + .55 : o.z0 - .55; x = clamp(f.p.x, o.x0 + .2, o.x1 - .2); }
      const go = Math.hypot(x - f.p.x, z - f.p.z); if (go > bd || !way.free(x, z) || foes.some(g => g !== f && g.on && Math.hypot(g.tx - x, g.tz - z) < 1.1)) continue; bd = go; best = { x, z, low:o.h - gy < 1.35 };
    } return best;
  }
  function decide(f, d) {
    f.aimAt = 0; f.left = 0; f.cover = null; const k = f.kind; if (f.post) { f.mode = f.sees && Math.random() < .35 ? 'hide' : 'hold'; f.modeT = f.mode === 'hide' ? rnd(.6, 1.3) : rnd(1.6, 3.2); return; }
    if (f.lost > 2.5 || d > k.far) { f.mode = 'advance'; f.modeT = rnd(1.2, 2.6); return; }
    if (d < k.near * .6 && Math.random() < .6) { f.mode = 'back'; f.modeT = rnd(.8, 1.4); return; }
    const c = !f.boss && Math.random() < .72 && findCover(f); if (c) { f.mode = 'go'; f.tx = c.x; f.tz = c.z; f.cover = c; f.modeT = 5; return; }
    if (Math.random() < .5) { const s = Math.random() < .5 ? 1 : -1, a = Math.atan2(P.x - f.p.x, P.z - f.p.z) + s * rnd(1.1, 1.8), l = rnd(1.8, 4.5), x = f.p.x + Math.sin(a) * l, z = f.p.z + Math.cos(a) * l; if (way.free(x, z) && way.free((x + f.p.x) / 2, (z + f.p.z) / 2)) { f.mode = 'go'; f.tx = x; f.tz = z; f.modeT = 3; return; } }
    f.mode = 'hold'; f.modeT = rnd(1.6, 3.2);
  }
  function foeShot(f, d) {
    const h = f.h; h.fire(); h.muzzle(t1); fx.bang(t1, f.gun === 'shot' ? 1.5 : 1); audio.gun(GUNS[f.gun], .62 / (1 + d * .055), false, panOf(f.p)); f.left--; f.next = T + GUN[f.gun][3] / 1000;
    const k = f.kind, move = S.drive || S.air ? 2.4 : clamp(S.speed / 4, 0, 1.5), odds = k.hit * .72 * hard * clamp(13 / d, .3, 1.25) * (1 - .42 * Math.min(1, move)) * (S.duck ? .7 : 1) * (S.drive || S.air ? .55 : 1); chest(); t2.copy(eye);
    const hit = f.missed && Math.random() < odds && sight(t1, eye); f.missed = true;                                   // the first bullet always goes past you
    if (!hit) { t2.x += rnd(-1, 1) * (1 + d * .04); t2.y += rnd(-.5, .9); t2.z += rnd(-1, 1) * (1 + d * .04); t3.subVectors(t2, t1).normalize(); const r = solid.ray(t1, t3, 60); t2.copy(t1).addScaledVector(t3, r); if (r < 58) fx.impact(t2, 'dust'); }
    fx.tracer(t1, t2, undefined, 3); if (hit) hurt(Math.round(k.dmg * (.7 + hard * .2) * (f.gun === 'shot' ? clamp(9 / d, .35, 1.2) : 1) * rnd(.85, 1.15)), f.p);
  }
  function foeStep(f, dt) {
    if (f.down) { crash.down(f, dt); return; } f.sum = (f.sum || 0) * Math.exp(-dt * 2.2);
    const h = f.h, p = f.p, w = h.want, dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz), k = f.kind; let speed = 0, face = f.yaw, aim = 0;
    if ((f.seeAt -= dt) < 0) {
      f.seeAt = .22 + d * .003; const a = Math.abs(wrap(Math.atan2(dx, dz) - f.yaw)); f.sees = false;
      if (!S.dead && d < (f.alert ? 62 : S.duck ? 15 : 27) && (f.alert || a < 1.05 || d < 3.5)) { eyes(h, t1); chest(); eye.y += .2; f.sees = sight(t1, eye); }
      if (f.sees && !f.alert) { f.seen += .22 * (d < 10 ? 3 : 1.1); if (f.seen > 1) { f.alert = true; wake(p, 16); decide(f, d); f.modeT = Math.min(f.modeT, .6); } }
    }
    f.lost = f.sees ? 0 : f.lost + dt; f.modeT -= dt;
    if (!f.alert) {                                                // nothing going on: walk the round
      if (f.patrol) { const [x, z] = f.patrol[f.leg % f.patrol.length], l = Math.hypot(x - p.x, z - p.z); if (l < .8) { if (f.modeT < 0) { if (f.rest) { f.leg++; f.rest = 0; f.modeT = 9; } else { f.rest = 1; f.modeT = rnd(1.5, 4); } } } else { speed = 1.35; face = Math.atan2(x - p.x, z - p.z); if (f.modeT < -14) f.leg++; } }
      else if (f.modeT < 0) { f.modeT = rnd(3, 7); f.turnTo = f.yaw + rnd(-1.1, 1.1); } if (f.turnTo != null && !speed) face = f.turnTo;
    } else {
      const to = Math.atan2(dx, dz); face = to;
      if (f.modeT < 0) { if (f.mode === 'hide') { f.mode = 'peek'; f.modeT = rnd(1.8, 3); f.aimAt = 0; } else if (f.mode === 'peek' && Math.random() < .6 && f.sees) { f.mode = 'hide'; f.modeT = rnd(.7, 1.7); } else decide(f, d); }
      if (f.mode === 'advance' || f.mode === 'back') { if (way.step(p.x, p.z, t1, f.mode === 'back' ? -1 : 1)) { f.mvx = t1.x; f.mvz = t1.z; speed = k.run; } else if (way.at(p.x, p.z) === 65535) { f.mvx = dx / d; f.mvz = dz / d; speed = k.run; } if (f.mode === 'advance' && f.sees && d < k.far * .8 && f.modeT < 1.2) decide(f, d); }
      else if (f.mode === 'go') { const x = f.tx - p.x, z = f.tz - p.z, l = Math.hypot(x, z); if (l < .35) { if (f.cover) { f.mode = 'hide'; f.modeT = rnd(.3, 1); } else { f.mode = 'hold'; f.modeT = rnd(1.4, 2.6); } } else { f.mvx = x / l; f.mvz = z / l; speed = k.run; } }
      else if (f.mode === 'peek' && f.cover && !f.sees && f.modeT < 1.6) decide(f, d);
      const canShoot = f.sees && !S.dead && d < k.far * 1.35 && f.mode !== 'hide' && (speed === 0 || f.boss || d < 12);
      if (canShoot) { aim = 1; if (!f.aimAt) f.aimAt = T + rnd(.45, .85) * (f.fresh ? 1.5 : 1); if (T > f.aimAt && !f.left && T > f.next) { if (tokens < (hard < 1 ? 2 : 3)) { f.left = Math.round(rnd(...k.burst)); f.fresh = false; } else f.next = T + .3; } if (f.left > 0) { tokens++; if (T > f.next && Math.abs(wrap(to - f.yaw)) < .35) { foeShot(f, d); if (!f.left) f.next = T + rnd(.7, 1.5) * (f.gun === 'shot' ? 1.3 : 1); } } } else { f.left = 0; if (!f.sees) f.aimAt = 0; }
      if (f.post) speed = 0; if (speed && !aim) face = Math.atan2(f.mvx, f.mvz);
      if (speed) {                                                   // keep apart, slide round corners
        for (const g of foes) if (g !== f && g.on) { const x = p.x - g.p.x, z = p.z - g.p.z, l = x * x + z * z; if (l < 1.2 && l > 1e-4) { const q = .5 / Math.sqrt(l); f.mvx += x * q; f.mvz += z * q; } }
        const l = Math.hypot(f.mvx, f.mvz) || 1; f.mvx /= l; f.mvz /= l; if (aim) speed = Math.min(speed, 2.6);
      }
    }
    if (f.stun > 0) { f.stun -= dt; speed = 0; aim = 0; f.left = 0; f.aimAt = 0; f.next = Math.max(f.next, T + .25); face = f.yaw; const k = Math.exp(-dt * 5); f.sx *= k; f.sz *= k; t1.copy(p); t1.x += f.sx * dt; t1.z += f.sz * dt; solid.push(t1, .32, p.y, .52); p.x = t1.x; p.z = t1.z; }
    if (speed && !f.alert) { f.mvx = Math.sin(face); f.mvz = Math.cos(face); }
    f.speed += (speed - f.speed) * ease(7, dt); f.yaw += clamp(wrap(face - f.yaw), -dt * 9, dt * 9);
    if (f.speed > .05 && f.mvx !== undefined) { const ox = p.x, oz = p.z; t1.copy(p); t1.x += f.mvx * f.speed * dt; t1.z += f.mvz * f.speed * dt; solid.push(t1, .32, p.y, .52); p.x = t1.x; p.z = t1.z; if (speed) { f.stuck = Math.hypot(p.x - ox, p.z - oz) < f.speed * dt * .3 ? f.stuck + dt : 0; if (f.stuck > .7) { f.stuck = 0; if (f.alert) { f.mode = 'advance'; f.modeT = 1.5; } else f.leg++; } } }
    const g = land.ground(p.x, p.z, p.y); p.y += (g - p.y) * ease(12, dt); h.root.rotation.y = f.yaw;
    const covered = f.mode === 'hide', low = covered || f.mode === 'peek' && f.cover?.low; w.aim = aim; w.low = 1 - aim; w.duck = covered ? 1 : low && f.sees === false ? .6 : 0; if (aim) { eyes(h, t1); chest(); h.pitch = -Math.atan2(eye.y - t1.y, d); }
    const back = f.mvx !== undefined && f.mvx * Math.sin(f.yaw) + f.mvz * Math.cos(f.yaw) < -.3; const seen = inView(p, 1.5), reel = f.stun > 0 ? Math.hypot(f.sx, f.sz) : 0; h.update(dt, reel > .25 ? (f.sx * Math.sin(f.yaw) + f.sz * Math.cos(f.yaw) < 0 ? -reel : reel) : back ? -f.speed : f.speed, { far:d > 17, skip:!seen || d > 120 });
  }
  /** On the screen, or nearly. */
  const seen = (x, z, r) => { const dx = x - camera.position.x, dz = z - camera.position.z, l = Math.hypot(look.x, look.z), f = dx * look.x + dz * look.z; if (l < .5) return true; return f / l > Math.abs(dx * look.z - dz * look.x) / l * .62 - r * 1.7; };
  const inView = (p, r) => { const x = p.x - camera.position.x, z = p.z - camera.position.z; return x * x + z * z < 40 || x * look.x + z * look.z > -r; };
  function killFoe(f, dir, head, how, o) {
    f.on = false; f.dead = true; f.t = T; const push = t2.copy(dir).multiplyScalar(how === 'boom' ? 6.5 : how === 'tuk' || how === 'car' ? 7 : head ? 2.4 : 3.1).setY(how ? 3.4 : .7); f.down = 0; f.h.root.visible = true; if (o?.push) f.h.die(o.push, 'legs', o.world); else f.h.die(push.clone(), head, rest(f.p.y), o?.at); kills++;
    streak = T - streakAt < 4.5 ? streak + 1 : 1; streakAt = T; const pts = (f.boss ? 1000 : 100) + (head ? 50 : 0) + (streak > 1 ? 25 * streak : 0); score += pts; if (kills % 4 === 0 && bombs < 3) { bombs++; onEvent({ type:'bombs', n:bombs }); }
    onEvent({ type:'kill', kills, score, points:pts, head, streak, text:f.boss ? P.x > FAR ? 'Gang boss is down' : 'Red Sarong is down' : head ? 'Headshot' : how === 'boom' ? 'Blown up' : how === 'tuk' ? 'Hit by a three-wheeler' : how === 'car' ? 'Run over' : 'Gang man down' });
    sound('kill', f.p, .4); wake(f.p, 13);
  }
  function hitFoe(f, dmg, dir, part, how, o) { if (!f.on) return false; f.hp -= dmg; const w = dmg / 32 * (f.boss ? .3 : 1); f.sum = (f.sum || 0) + dmg;
    if (!f.down && f.hp > 0) { f.h.hit(dir, part, w); if (!f.boss) { f.stun = Math.max(f.stun || 0, clamp(.16 + w * .22 + (part === 'limb' ? .2 : 0), .15, .9)); f.sx += dir.x * 1.5 * w; f.sz += dir.z * 1.5 * w; if (f.sum > 78 || how === 'boom' || part === 'limb' && Math.random() < .13) { f.sum = 0; crash.lay(f, t2.set(dir.x * (how === 'boom' ? 6 : 2.6), how === 'boom' ? 3.6 : .5, dir.z * (how === 'boom' ? 6 : 2.6)), null, how === 'boom' ? 'legs' : false); } } } if (!f.alert) { f.alert = true; decide(f, 10); } wake(f.p, 18); f.fresh = false; if (f.boss) step?.boss?.(f); if (f.hp > 0) return false; killFoe(f, dir, part === 'head', how, o); return true; }

  /* ---------- player gets hurt ---------- */
  let hard = 1;
  function hurt(n, from) {
    if (S.dead || ended) return; S.hp = Math.max(0, S.hp - n); S.hurtAt = T; onEvent({ type:'hurt', hp:S.hp }); if (from) { t3.set(P.x - from.x, 0, P.z - from.z).normalize(); S.hx = t3.x; S.hz = t3.z; const k = clamp(n / 14, .35, 1.6), f = t3.x * Math.sin(yaw) + t3.z * Math.cos(yaw), l = t3.x * Math.cos(yaw) - t3.z * Math.sin(yaw); S.pv = (S.pv || 0) + f * 1.5 * k + rnd(-.4, .4); S.qv = (S.qv || 0) + l * 2.1 * k; if (!S.drive && !S.air) { S.vx += t3.x * 1.1 * k; S.vz += t3.z * 1.1 * k; S.slow = .4; } } if (from) hud.hurtFrom(wrap(yaw - Math.atan2(from.x - P.x, from.z - P.z))); if (S.hp <= 0) lose('They got you. Have some tea and try again.');
  }
  function lose(text) { if (S.dead || ended) return; S.dead = .001; leaveRide(); if (S.air) { air.drop(); hud.drive(false); } crash.fling(V((S.hx || 0) * 2.4, .5, (S.hz || 0) * 2.4), { dead:true, how:false, at:V(P.x, P.y + 1.2, P.z) }); S.brake = S.up = S.dn = false; near2(false); hud.use(''); hud.hush(); hud.free(); S.mx = S.my = 0; onEvent({ type:'dead', text }); later(3.4, () => { restart(); onEvent({ type:'back', hp:100 }); }); }

  /* ---------- explosions ---------- */
  function explode(p, r = 6, by) {
    p = p.clone(); fx.explosion(p, r / 3.4); { const g = under(p.x, p.z, p.y + .6), w = water(p.x, p.z); if (w > height(p.x, p.z) + .1) fx.splash(p.x, w, p.z, 4); else if (p.y - g < 2.5) { holes.burn(t2.set(p.x, g, p.z), r * .95); for (let i = 0; i < 7; i++) flames.push([p.x + rnd(-1, 1) * r * .3, g, p.z + rnd(-1, 1) * r * .3, T + rnd(3, 7), 0, rnd(.35, .8)]); } } sound('boom', p, 1.7); noise = T; phys.blast(p.x, p.y, p.z, r * 1.2, 9); const mine = Math.hypot(P.x - p.x, P.z - p.z); fx.shake(clamp(1.4 - mine / 22, 0, 1)); if (mine < r) { if (mine < r * .6 && !S.drive && !S.air && !S.ride && !S.lift && !S.dead) crash.fling(t3.set(P.x - p.x, 0, P.z - p.z).normalize().multiplyScalar(7 * (1 - mine / r) + 1.5).setY(4.2).clone()); hurt(Math.round(70 * (1 - mine / r)), p); } wake(p, 50); for (const b of birds) b.scare(p);
    for (const f of foes) if (f.on) { const d = f.p.distanceTo(p); if (d < r) hitFoe(f, 190 * (1 - d / r * .75) * (f.boss ? .9 : 1), t3.subVectors(f.p, p).setY(0).normalize().clone(), 'body', 'boom'); }
    for (const o of things) if (o !== by && o.body && o.k === 'drum' && !o.fuse && o.body.position.distanceTo(p) < r) o.fuse = rnd(.12, .4); let first = true; for (const a of walkers.list) if (a.on && Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) < r * .5) { const c = walkers.grab(a); if (c) { downed(c, t3.set(a.x - p.x, 0, a.z - p.z).normalize(), !first); first = false; } } step?.blast?.(p, r);
  }
  function burst(o) { const p = V().copy(o.body.position); phys.remove(o.body); o.body = null; o.fuse = 0; explode(p, 5.5, o); }
  const crash = createCrash({ P, S, cars, fx, sound, me, camera, hurt:(n, p) => hurt(n, p), onEvent, stage, walkers:{ get list() { return walkers.list; }, grab:a => walkers.grab(a), scare:(x, z, r) => walkers.scare(x, z, r) }, foes, beasts, near2, time:() => T, height, hitFoe, solid, floor:(x, z, y) => curb(x, z, y), ground:under, say(v) { score = Math.max(0, score - 50); onEvent({ type:'warn', text:v > 13 ? 'That was too fast! Look out for the people.' : 'Careful! People are on the road.' }); if (CHAPTERS[chapter].free && v > 5) police.call(2, 'The police saw that. Stop, or get away!'); } });
  const police = createPolice({ group, land, garage, cars, crash, P, S, people, sound, onEvent, fine(n) { score = Math.max(0, score - n); }, floor:(x, z, y) => curb(x, z, y), time:() => T });
  // the lights at the two big crossings of the town
  const lights = createSignals({ group, land, P, time:() => T, height:(x, z) => curb(x, z), paint:false }); for (const [z, off] of [[0, 0], [48, 17]]) { const j = { x:0, z, off, arms:[] }; for (const [yaw, w, far] of [[PI / 2, 10, 7.6], [-PI / 2, 10, 7.6], [0, 8, 8.4], [PI, 8, 8.4]]) { const s = Math.sin(yaw), c = Math.cos(yaw), o = w / 2 + .5; j.arms.push({ j, yaw, w, cx:-s * far, cz:z - c * far, x:-s * (far - .8) + c * o, z:z - c * (far - .8) - s * o }); } lights.turns(j); lights.J.push(j); }
  for (const l of loops) { l.arms = []; for (const j of lights.J) for (const a of j.arms) { let b = -1, d = 3.4; l.forEach((p, i) => { const n = l[(i + 2) % l.length], k = Math.hypot(p[0] - a.cx, p[1] - a.cz); if (k < d && Math.cos(Math.atan2(n[0] - p[0], n[1] - p[1]) - a.yaw) > .8) { d = k; b = i; } }); if (b >= 0) l.arms.push([b, a]); } }
  /** more: another one of the same blast, already counted. */
  function downed(c, dir, more, at) { c.dead = T; c.up = 0; c.h.die(V(dir.x * 2.4, .6, dir.z * 2.4), false, rest(c.h.root.position.y), at); if (more) return; shame++; score = Math.max(0, score - 200); if (shame >= 4) lose('You hurt your own people. Aim at the gang only.'); else onEvent({ type:'warn', text:'That was not the gang! Protect the people.' }); }

  /* ---------- bullets ---------- */
  const holy = (x, z) => x > 53.5 && x < 97 && z > -5 && z < 53 && Math.hypot(x - 75, z - 25) < 31 || Math.hypot(x - 5757, z + 1652) < 60;              // no marks on the temple and the mosque
  const holes = createHoles({ T:land.T, group, ray:(o, d, l) => solid.ray(o, d, l) });
  function trace(o, d, fat) {
    let best = solid.ray(o, d, 140), what = best < 139.9 ? 'wall' : null, who = null, part = 'prop';
    for (const f of foes) if (f.on) { t1.subVectors(f.p, o); const b = t1.x * d.x + t1.z * d.z; if (b < -2 || b > best + 2) continue; const t = f.h.ray(o, d, fat * Math.min(1, b / 9)); if (t >= 0 && t < best) { best = t; what = 'foe'; who = f; part = f.h.part; } }
    for (const c of crowd) if (!c.dead && c.h.root.visible) { const t = c.h.ray(o, d); if (t >= 0 && t < best) { best = t; what = 'man'; who = c; part = 'prop'; } }
    { const w = walkers.ray(o, d, best); if (w) { best = w.t; what = 'man'; who = w.who; part = 'prop'; } }
    for (const k in folk) if (folk[k].on) { const t = folk[k].h.ray(o, d); if (t >= 0 && t < best) { best = t; what = 'friend'; who = folk[k]; part = 'prop'; } }
    for (const b of beasts) if (!b.fall && b.root.visible) { const t = b.ray(o, d); if (t >= 0 && t < best) { best = t; what = 'beast'; who = b; part = 'prop'; } }
    for (const x of things) if (x.body) { const h = x.d.half, t = rayBody(o, d, x.body, h[0], h[1], h[2]); if (t >= 0 && t < best) { best = t; what = 'thing'; who = x; part = 'prop'; } }
    for (const t0 of cars) { if (S.drive === t0 || !t0.g.visible) continue; const p = t0.g.position; tmp.position.x = p.x; tmp.position.y = p.y + t0.h / 2; tmp.position.z = p.z; tmp.quaternion.setFromAxisAngle(yAxis, t0.yaw); const t = rayBody(o, d, tmp, t0.hw, t0.h / 2 - .05, t0.hl); if (t >= 0 && t < best) { best = t; what = 'tuk'; who = t0; part = 'prop'; } }
    return { t:best, what, who, part };
  }
  const tmp = phys.add('tmp', 'box', [.1, .1, .1], 1, 0, -50, 0), yAxis = tmp.position.clone(); yAxis.set(0, 1, 0); phys.remove(tmp);
  const GUNS = Object.fromEntries(Object.entries(GUN).map(([k, g]) => [k, resolveGun(g[2])]));

  /* ---------- Mandiraya, your home ---------- */
  const place = createHome({ land, group, stage, hud, P, S, onEvent, audio, rides, calm:() => calm, rest() { game.heal(); fill(); audio.play('respawn'); onEvent({ type:'note', text:'You slept well' }); }, fill });
  const b14 = createUnder({ group, stage, hud, audio, motion, S, P, onEvent, near2, loadStory, calm:() => calm && !S.dead && !S.drive && !S.air, yaw:() => yaw, st:() => ST });
  function fill(quiet) { bombs = 5; onEvent({ type:'bombs', n:5 }); if (!quiet) onEvent({ type:'ammo' }); }

  /* ---------- the train and the other cities ---------- */
  const train = createRide({ group, land, camera, hud, audio, P, S, me, extras:crowd.map(c => c.h), stage, onEvent, time:() => T, loadCity:w => loadCity(w), arrive(c) { if (c.far) life?.fresh(); else life?.hide(); flyer(); const x = c.x - 1, z = c.z + c.side * 3.4; P.set(x, .95, z); { const y = land.height(x, z); P.y = land.ground(x, z, Math.max(0, y) + 1.4); } S.wade = 0; S.ground = true; S.speed = 0; near2(false); motion.face((c.id === 'nuwara' ? PI / 2 : c.side > 0 ? 0 : PI) - PI); walkers.fresh(); hud.ribbon('Welcome to', c.name); onEvent({ type:'city', id:c.id }); } });
  /** Colombo is big, so it is fetched and built only when somebody goes there: while the film of the ride runs. */
  let life = null, cityP = null, cityK = '', routeT = 0, path = null; const homes = {}, WORLDS = { city:() => import('./colombo.js').then(m => m.createColombo), isle:() => import('./lanka.js').then(m => m.createLanka) };
  /** One far world at a time: Colombo ('city') or the whole island ('isle'). The other one makes room. */
  const loadCity = (key = 'city') => {
    if (cityK === key && cityP) return cityP; const was = cityP; cityK = key; return cityP = (async () => { if (was) await was.catch(() => {}); leaveCity(true); return build(key); })().catch(e => { if (cityK === key) { cityP = null; cityK = ''; } throw e; });
  };
  /** The far world leaves the memory: a phone cannot hold two worlds. It is built again on the next trip. */
  function leaveCity(next) { if (!away.city) return; walkers.enter(null); life?.dispose(); life = null; path = null; police.gone(); parked.leave(away.city.key); for (const r of rides) if (r.world) { r.g.visible = false; r.g.position.set(-9e4, -500, 0); } if (next) train.stand(CITIES[1]); away.city.dispose(); if (!next) { cityP = null; cityK = ''; } }
  land.home = () => { if (away.city?.done) leaveCity(); };
  /** Super cars and bicycles at the kerbs of the towns. */
  function fancy(c, key) {
    const K = ['kotiya', 'hansa', 'monara', 'raja', 'makara', 'nila', 'kandy', 'mahathaya', 'weli', 'nona', 'radala'], out = [], at = (k, x, z, min) => { const h = c.curb(x, z, min); if (Math.hypot(h[0] - CX - x, h[1] - z) < 60 && !out.some(o => Math.hypot(o[1][0] - h[0], o[1][1] - h[1]) < 7)) out.push([k, h]); };
    if (key === 'isle') { let i = 0; for (const id in c.places) { const q = c.places[id], x = q.x ?? q[0], z = q.z ?? q[1]; if (!(c.crowd(x + CX, z) > .4)) continue; at(K[i++ % K.length], x + 26, z + 14, 5); at('bicycle', x - 18, z + 22, 5); at('bicycle', x + 9, z - 30, 5); } } else [[-1000, -300], [-390, -1080], [40, -760], [300, 120], [-620, 420], [700, 640], [LIFT.door[0] - 30, LIFT.door[1] + 10], [900, 1240]].forEach(([x, z], i) => { at(K[(i * 3) % K.length], x, z, 8); at('bicycle', x + 24, z + 20, 5); at('bicycle', x - 40, z - 20, 5); }); return out;
  }
  async function build(key) {
    const c = await (await WORLDS[key]())({ stage, land, group:land.group }), homeOf = (x, z, min) => c.curb(x, z, min); c.key = key; if (homes[key]) for (const o of homes[key]) { o.g.visible = true; o.v = 0; park(o, ...o.at); } else { const list = homes[key] = [], spots = key === 'isle' ? c.homes.map(([k, x, z]) => [k, homeOf(x, z, 5)]) : [['jeep', homeOf(-395, -1165, 6)], ['tuk', homeOf(-300, -1010, 6)], ['jeep', homeOf(...LIFT.door, 6)], ['scooter', homeOf(LIFT.door[0] + 25, LIFT.door[1] + 25, 5)], ['jeep', homeOf(985, 1345, 6)], ['jeep', homeOf(-1000, -420, 6)]];
    for (const [k, h] of spots) { let o; if (k === 'jeep') { const j = makeJeep([0x2f6f8a, 0x7a3326, 0x5c6b3c, 0xa8895a][rides.length % 4]); o = shell(j.mesh, { wheels:j.wheels, wr:j.r, hl:j.hl, hw:j.hw, h:j.h }); } else if (k === 'tuk') o = tukAt(CX, 0, 0, 0x2f9e58); else { const m = M.scooter.clone(true); m.traverse(q => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); o = shell(m, { hl:.95, hw:.34, h:1.15 }); } ride(k, o, h); park(o, ...h); cars.push(o); o.world = key; o.at = h; o.home = null; list.push(o); } list.push(...parked.town(key, fancy(c, key), (x, z) => c.height(x, z))); }
    life = createLife({ crash, city:c, group, land, P, S, cars, fleet, folk:walkers, sound, seen, time:() => T, noise:() => noise, weak:() => slowT > 2 }); try { await stage.ready(c.root); await stage.ready(group); } catch (e) { console.warn('city shaders', e); } c.show(P.x > FAR); c.done = true; return c;
  }
  /** The yellow line on the small map. */
  const way2 = dt => { if (!goal || !life || above(P) > 60) return path = null; if ((routeT -= dt) < 0) { routeT = 1.4; path = dist2(goal) > 60 ? life.route(goal.x, goal.z) : null; } return path; }, dist2 = g => Math.hypot(g.x - P.x, g.z - P.z);

  /* ---------- the lift of Nelum Kuluna ---------- */
  function lift(up) { if (S.lift) return; const [x, z, a] = LIFT.door; S.lift = { up, t:0, a }; near2(true); stage.gun.show(false); hud.film(true); hud.shade(.4); hud.title(up ? 'Nelum Kuluna' : '', up ? '243 metres up' : ''); onEvent({ type:'drive', on:true }); audio.play('rack', { volume:.4 }); void x; void z; }
  function liftStep(dt) {
    const q = S.lift, D = 5.2; q.t += dt; const u = clamp(q.t / D, 0, 1), e = u * u * (3 - 2 * u), h = q.up ? e : 1 - e, a = q.a + (q.up ? 1 : -1) * (.5 + u * 1.5), r = lerp(46, 62, h), y = 5 + h * (LIFT.deck - 8); camera.position.set(CX + LIFT.x + Math.sin(a) * r, y + 4, LIFT.z + Math.cos(a) * r); camera.lookAt(CX + LIFT.x + Math.sin(a + .75) * 14, y + (q.up ? 13 : 2), LIFT.z + Math.cos(a + .75) * 14); P.copy(camera.position); S.speed = 0; if (u > .93 && !q.done) { q.done = true; hud.shade(.45); }
    if (u >= 1) { S.lift = null; const R = q.up ? 13.6 : 40.5, s = Math.sin(q.a), c = Math.cos(q.a); P.set(CX + LIFT.x + s * R, q.up ? LIFT.deck : 1, LIFT.z + c * R); P.y = land.ground(P.x, P.z, P.y + .4); S.vx = S.vz = S.vy = 0; S.ground = true; near2(false); stage.gun.show(true); hud.film(false); hud.title(''); onEvent({ type:'drive', on:false }); motion.face(q.a - PI); audio.play('land'); }
  }
  /** What Colombo offers where you stand. */
  function cityOffer() { if (away.city.key !== 'city') { if (CHAPTERS[chapter].free && !S.drive) for (const o of away.city.offers || []) if (Math.hypot(P.x - CX - o.x, P.z - o.z) < o.r) return [o.text, () => { near2(true); train.go(CITIES[3]); }]; return null; } const dx = P.x - CX - LIFT.x, dz = P.z - LIFT.z, r = Math.hypot(dx, dz), [x, z, a] = LIFT.door; if (Math.abs(P.y - LIFT.deck) < 1.5 && r < 21) { if (r > 17.6) return ['Jump with parachute', () => { const s = dx / r, c = dz / r; near2(true); P.x += s * 3.4; P.z += c * 3.4; P.y += .8; motion.face(Math.atan2(s, c) - PI); air.fall(s * 6, c * 6, 2.5); onEvent({ type:'jump' }); }]; if (Math.hypot(dx - Math.sin(a) * 12.5, dz - Math.cos(a) * 12.5) < 3.4) return ['Lift down', () => lift(false)]; return null; } return P.y < 3 && Math.hypot(P.x - CX - x, P.z - z) < 4.5 ? ['Take the lift up', () => lift(true)] : null; }
  /* ---------- the big map ---------- */
  let flag = null; const roomy = (x, z) => { const y = land.ground(x, z, 1.2); return y > -.6 && y < 9 && water(x, z) < y - .05 && !outside(x, z, 4) && !solid.at(x, y + .9, z, .45); };
  /** The nearest place to a spot where a person can stand, or null. */
  function footing(x, z, far = 9) {
    if (x > FAR) { const c = away.city; if (!c?.done) return { x, z, name:x > FAR ? 'This spot' : '' }; for (let r = 0; r < far; r += 2.5) for (let i = 0, n = r ? 8 + r | 0 : 1; i < n; i++) { const q = PI + i / n * 6.283, X = x + Math.sin(q) * r, Z = z + Math.cos(q) * r, k = c.kind(X - CX, Z); if ((k === 1 || k === 2) && !solid.at(X, 1 + c.height(X, Z), Z, 1.6) && (far < 10 || r < 5 || solid.ray(t2.set(X, 1.7 + c.height(X, Z), Z), t1.set(x - X, 0, z - Z).normalize(), 24) >= Math.min(24, r - 1))) return { x:X, z:Z, a:r > 3 ? Math.atan2(x - X, z - Z) : null }; } const h = c.curb(x - CX, z, 4); return Math.hypot(h[0] - x, h[1] - z) > 150 ? null : { x:h[0], z:h[1], a:Math.hypot(h[0] - x, h[1] - z) > 6 ? Math.atan2(x - h[0], z - h[1]) : h[2] }; }
    for (let r = 0; r < 26; r += 1.6) for (let i = 0, n = r ? 6 + r * 2 | 0 : 1; i < n; i++) { const q = i / n * 6.283, X = x + Math.sin(q) * r, Z = z + Math.cos(q) * r; if (roomy(X, Z)) return { x:X, z:Z, a:r > 3 ? Math.atan2(x - X, z - Z) : null }; } return null;
  }
  const bigMap = createMap(play, {
    state:() => ({ x:P.x, z:P.z, yaw, goal, route:ST.route, dots, free:!!CHAPTERS[chapter].free, block:!CHAPTERS[chapter].free ? 'You can travel in Free roam' : S.air && S.air.mode !== 'swim' || S.drive?.fly ? 'Land first' : !calm ? 'Finish the fight first' : '' }),
    city:() => !!away.city?.done ? away.city.key : '', spot:footing, close() { onEvent({ type:'map', on:false }); }, mark(x, z) { flag = V(x, 1.6, z); routeT = 0; onEvent({ type:'note', text:'Marked on your map' }); },
    async go(a, close, world) {
      const big = a[3] > FAR; world = big ? world || away.city?.key || 'city' : ''; if (big && (away.city?.key !== world || !away.city.done)) { if (P.x > FAR) { if (S.drive) leaveRide(); train.stand(CITIES[1]); game.place(0, 14, PI); life?.hide(); } await loadCity(world); } if (S.dead || !running) return; let q = big && a[0] === 'Fort Station' || !big && a[0] ? { x:a[3], z:a[4], a:a[5] } : footing(a[3], a[4], a[0] ? 90 : 9); if (!q) q = { x:a[3], z:a[4], a:a[5] };
      if (S.drive?.kind === 'plane') leaveRide(); const c = big ? CITIES[world === 'isle' ? 4 : 3] : a[3] < -150 ? CITIES[0] : a[3] > 200 ? CITIES[2] : CITIES[1]; train.stand(c); if (big) away.city.ready(t1.set(q.x, 3 + away.city.height(q.x, q.z), q.z)); flyer(); { const see = u => solid.ray(t2.set(q.x, land.ground(q.x, q.z, (a[7] || 0) + .5) + 1.5, q.z), t1.set(Math.sin(u), 0, Math.cos(u)), 30); let u = q.a ?? yaw, far = see(u); if (far < 6) for (let i = 1, u0 = u; i < 12; i++) { const w = u0 + i * PI / 6, d = see(w); if (d > far + 1) { far = d; u = w; } } q.a = u; } game.place(q.x, q.z, q.a ?? yaw, a[7] || 0); near2(false); if (big) life?.fresh(); else life?.hide(); walkers.fresh(); flag = null; routeT = 0; wayX = 1e9; hud.shade(.7); hud.ribbon('You are at', a[0] || (big ? away.city.place || away.city.name : 'Your spot')); onEvent({ type:'city', id:c.id }); close();
    },
  });
  function tickets() { hud.pick('Where to?', CITIES.filter(c => c !== train.at && (c.id !== 'nuwara' || CHAPTERS[chapter].free)).map(c => [c.name, c.line, () => { near2(true); train.go(c); }])); }

  /* ---------- driving ---------- */
  function enterRide(t) { if (S.air?.mode === 'swim') swim.out(); if (S.drive || S.air || S.dead || S.down) return; S.drive = t; t.loose = t.fallen = 0; t.stand = 1; crash.loosen(t); if (t.spec?.grip) t.roll = 0; S.up = S.dn = S.brake = false; duck(false); motion.face(t.yaw - PI, t.spec?.tilt ?? -.24); S.lookAt = -9; S.arm = 0; near2(true); hud.drive(true); hud.fly(t.kind === 'plane'); play.classList.toggle('armed', !!t.rockets); stage.gun.show(false); me.reset(); onEvent({ type:'drive', on:true }); audio.play('rack', { volume:.4 }); if (t.kind === 'plane') onEvent({ type:'note', text:t.craft ? 'Hold the up arrow to go up' : 'Hold the up arrow to speed up' }); }
  function leaveRide() {
    const t = S.drive; if (!t) return; S.drive = null; S.up = S.dn = S.brake = false; me.root.visible = false; hud.drive(false); hud.fly(false); play.classList.remove('armed'); near2(false); audio.engine(null); if (!S.dead) stage.gun.show(true); onEvent({ type:'drive', on:false }); const s = Math.sin(t.yaw + PI / 2), c = Math.cos(t.yaw + PI / 2), p = t.g.position, k = t.hw + .75;
    if (t.fly) { t.lost = true; P.copy(p); return; } if (t.kind !== 'plane' && Math.abs(t.v) < 3) t.v = 0; else if (t.kind !== 'plane' && t.kind !== 'boat') t.loose = T; P.set(p.x + s * k, p.y, p.z + c * k); solid.push(P, .35, P.y, .5); P.y = land.ground(P.x, P.z, P.y + .1); S.vx = S.vz = S.vy = 0; S.ground = true;
  }
  /** Out of the door, high up. */
  function jumpOut() { const t = S.drive, s = Math.sin(t.yaw), c = Math.cos(t.yaw), v = t.v; leaveRide(); near2(true); P.x += c * 1.6; P.z -= s * 1.6; P.y -= .6; air.fall(s * v * .6, c * v * .6, Math.min(0, t.vy)); onEvent({ type:'jump' }); }
  /** The button in the middle, when the mission does not need it. */
  function offer() {
    if (S.ride || S.lift || S.down || hud.picking) return null; if (!S.drive && !S.air && train.near()) return calm ? ['Take the train', tickets] : null; const t = S.drive; if (S.air && S.air.mode !== 'swim') return S.air.mode === 'fall' ? ['Open parachute', air.pull] : null;
    if (t) return t.fly ? P.y - Math.max(height(P.x, P.z), 0) > 28 ? ['Jump out', jumpOut] : null : Math.abs(t.v) < 1.8 ? ['Get out', leaveRide] : null;
    if (P.x > FAR && away.city) { const c = cityOffer(); if (c) return c; } { const h = P.x < -300 && (b14.offer() || place.offer()); if (h) return h; }
    let b = null, d = 1.7; for (const r of rides) if (r.g.visible && Math.abs(r.g.position.y - P.y) < 1.6 && !r.fly) { const l = beside(r, P.x, P.z); if (l < d) { d = l; b = r; } } if (P.x > FAR && life) for (const r of life.parked) if (r.g.visible && Math.abs(r.g.position.y - P.y) < 1.6) { const l = beside(r, P.x, P.z); if (l < d) { d = l; b = r; } } return b ? [b.spec?.label || b.label || (b.kind === 'moto' ? 'Ride' : 'Drive'), () => enterRide(b.parked ? parked.take(b, away.city.key) : b)] : null;
  }
  /** The sea lifts a boat. */
  const swell = (x, z) => { const k = x < SEA ? .16 + .3 * wind.uWind.value.z : .03; return k * (Math.sin(x * .12 + T * .85 + z * .03) + .5 * Math.sin(z * .17 - T * 1.1 + x * .05)); };
  function floatStep(t, dt) {
    const p = t.g.position, w = water(p.x, p.z), s = Math.sin(t.yaw), c = Math.cos(t.yaw), h = (a, b) => swell(p.x + s * a + c * b, p.z + c * a - s * b), fast = Math.min(1, Math.abs(t.v) / t.spec.top), Q = t.spec.calm ?? 1; if (w < -90) return; p.y += (w + .1 + (swell(p.x, p.z) + fast * .16) * Q - p.y) * ease(7, dt); t.pitch += ((clamp((h(-2, 0) - h(2, 0)) / 4, -.2, .2) - .13 * Math.min(1, fast * 1.8) * (1 - fast * .45)) * Q - t.pitch) * ease(5, dt); t.roll += ((clamp((h(0, 1) - h(0, -1)) / 2, -.2, .2) - t.steer * fast * .3) * Q - t.roll) * ease(4, dt);
    t.g.rotation.set(t.pitch + Math.sin(T * 9) * .02 * fast, t.yaw, t.roll, 'YXZ');
  }
  function sail(t, dt) {
    const K = t.spec, gas = S.my, p = t.g.position, top = K.top; t.v += (gas > .05 ? (top * gas - t.v) * (t.v < top * gas ? K.acc : .4) : gas < -.05 ? (-3 * -gas - t.v) * .9 : -t.v * .38) * dt; t.steer += (S.mx - t.steer) * ease(4, dt); const s = Math.abs(t.v), turn = -t.steer * K.turn * clamp(s / 4, 0, 1) * lerp(1, .6, s / top) * Math.sign(t.v || 1) * dt; t.yaw += turn; motion.nudge(turn, 0);
    const sn = Math.sin(t.yaw), cs = Math.cos(t.yaw), ox = p.x, oz = p.z; p.x += sn * t.v * dt; p.z += cs * t.v * dt; let bump = 0; for (const [k] of K.pts) { t1.set(p.x + sn * k, p.y, p.z + cs * k); const x = t1.x, z = t1.z; let hit = solid.push(t1, K.r, p.y, .16); for (const o of cars) if (o !== t && bumpCar(o, t1, K.r)) hit = true; if (hit) { p.x += t1.x - x; p.z += t1.z - z; bump = Math.max(bump, Math.hypot(t1.x - x, t1.z - z)); } }
    const L = K.len || 3, D = K.draft || .5; let shoal = false; for (const k of [L, 0, -L * .87]) { const x = p.x + sn * k, z = p.z + cs * k; if (water(x, z) - height(x, z) < D) shoal = true; } if (shoal || outside(p.x, p.z, 12)) { p.x = ox; p.z = oz; if (s > 3) { sound('crash', p, .35); fx.shake(.25); } t.v *= -.3; if (Math.abs(t.v) < .5) t.v = -Math.sign(gas || 1) * .6; const f = water(p.x + sn * L, p.z + cs * L) - height(p.x + sn * L, p.z + cs * L) < D; p.x -= sn * dt * (f ? 1.2 : -1.2); p.z -= cs * dt * (f ? 1.2 : -1.2); }
    if (bump > .001) { if (s > 4) { sound('crash', p, .6); fx.shake(.4); } t.v *= .7; } floatStep(t, dt); t.motor.rotation.y = t.steer * .5; t.screw.rotation.z += t.v * dt * 9; audio.engine(clamp(s / top, 0, 1) * .8 + Math.abs(gas) * .2, t.snd || 'boat');
    if (s > 1.5 && (t.wake = (t.wake || 0) - s * dt) < 0) { t.wake = 1.5; air.ring(p.x - sn * (L + .4), p.z - cs * (L + .4), (1.1 + s * .11) * (K.wash || 1)); } if (s > 5) { const n = s * dt * 3.4; for (let i = 0; i < 3; i++) if (Math.random() < n) { const e = i === 2 ? 0 : i ? 1 : -1, f = e ? L * .47 : -L - .5, wd = t.hw * .95; fx.dust(p.x + sn * f + cs * e * wd, p.y + .05, p.z + cs * f - sn * e * wd, e ? .9 : 1.5, 0xeaf4f6, e ? .35 : .5); } if (Math.random() < dt * .8) sound('splash', p, .12 + s * .012, 1.3); }
    P.copy(p); S.speed = s; if (t.seat) air.pose(t, dt); else me.root.visible = false; hud.gauge(s * 3.6, null, null); chase(t, K, s, dt);
  }
  function driveStep(t, dt) {
    if (t.kind === 'boat') return sail(t, dt);
    crash.loosen(t); const K = t.spec, gas = S.my, top = K.top * (t.harm > 90 ? .7 : 1), two = !!K.grip, p = t.g.position, soft = p.x > FAR ? away.city?.kind(p.x - CX, p.z) < 2 : !inEstate(p.x, p.z) && p.z < -50 || Math.abs(p.x) > 184 && !cityAt(p.x, p.z) || (p.z > 76 && Math.abs(p.x) > 5 && (p.z < 166 || p.z > 186)), v0 = t.v, hand = S.brake ? 1 : 0;
    t.v += (gas > .05 ? (top * gas - t.v) * (t.v < top * gas ? K.acc * (hand ? .3 : 1) : .5) : gas < -.05 ? (t.v > .4 ? -9 : (-3.4 + -t.v) * 1.4) : -t.v * .55) * dt; if (hand) t.v -= clamp(t.v, -6.5 * dt, 6.5 * dt); t.steer += (S.mx - t.steer) * ease(7, dt);
    // the wheels turn the car, the tyres have to turn its weight: too fast and it slides
    const s0 = Math.abs(t.v), turn = (-t.steer * lerp(K.turn, K.turn * .4, Math.min(1, s0 / top)) * (1 + hand * .55) * clamp(s0 / 2.6, 0, 1) * Math.sign(t.v || 1) + t.w) * dt, X = Math.sin(t.yaw) * t.v + t.k.x, Z = Math.cos(t.yaw) * t.v + t.k.z; t.yaw += turn; motion.nudge(turn * (Math.abs(t.w) > .6 ? .7 : 1), 0); t.w *= Math.exp(-dt * 2.6);
    const sn = Math.sin(t.yaw), cs = Math.cos(t.yaw), ox = p.x, oz = p.z; { const f = X * sn + Z * cs, kx = X - sn * f, kz = Z - cs * f, side = Math.hypot(kx, kz), g = Math.exp(-dt * (hand ? 1.5 : two ? 13 : 8.5) * (soft ? .62 : 1) * (1 - .38 * wet.value) * (side > 5 ? .6 : 1)); t.k.x = kx * g; t.k.z = kz * g; t.v = f + Math.sign(f) * side * (1 - g) * .5; t.skid = side; }
    p.x += (sn * t.v + t.k.x) * dt; p.z += (cs * t.v + t.k.z) * dt; const knock = Math.max(crash.wall(t, q => q.y < 1 && onWater(q)), crash.against(t) * .8), s = Math.abs(t.v);
    { const x = p.x + sn * Math.sign(t.v) * t.hl, z = p.z + cs * Math.sign(t.v) * t.hl, w = water(x, z), dep = w - height(x, z); if (w > p.y - .2 && dep > .5 || outside(p.x, p.z, 10)) { p.x = ox - (p.x - ox); p.z = oz - (p.z - oz); t.v *= -.25; t.k.x = t.k.z = 0; if (s > 3) sound('splash', p, .8); } else if (dep > .05 && s > 1.5 && Math.random() < dt * 9) { air.ring(x, z, 1.5); if (Math.random() < .3) sound('splash', p, .25, 1.4); } }
    if (two && knock > 5.5) { const push = crash.thrown(t, knock + s * .4); t.fallen = t.steer < 0 ? -1 : 1; leaveRide(); t.loose = T; P.set(p.x, p.y + .5, p.z); crash.fling(push, { how:false }); hurt(Math.round(clamp((knock - 4) * 5, 4, 80))); return; }
    if (knock > 8) hurt(Math.round((knock - 7) * 2.6));
    crash.lie(t, dt, two); if (two) t.roll += (clamp(t.steer * s * (K.lean || .03), -.72, .72) - (t.stand || 0) * .07 - t.roll) * ease(6.5, dt); crash.springs(t, dt, two ? 0 : clamp((t.v - v0) / dt, -16, 16), two ? 0 : clamp(turn / dt * t.v, -22, 22) * .5);
    t.g.rotation.set(t.pitch + t.sp + Math.sin(T * 23) * .001 * s, t.yaw, t.roll + t.rp, 'YXZ'); audio.engine(K.crank ? null : clamp(s / top, 0, 1) * .85 + Math.abs(gas) * .15, t.snd || t.kind); if (t.crank) { t.turn = ((t.turn || 0) + (gas > .05 ? t.v * dt * 1.5 : 0)) % (PI * 2); t.crank.rotation.x = t.turn; } if (t.wheels) for (const w of t.wheels) { w.w.rotation.x += t.v / t.wr * dt * (hand ? .1 : 1); if (w.front) w.o.rotation.y = -t.steer * (two ? .16 : .5); }
    if (s > 3 && Math.random() < s * dt * 1.6) fx.dust(p.x - sn * t.hl, p.y, p.z - cs * t.hl, 1.5, soft ? 0xa8845c : 0xa39a8c, soft ? .3 : .12);
    if (t.skid > 2.6 || hand && s > 4) { if (Math.random() < dt * 40) fx.dust(p.x - sn * t.hl * .7 + rnd(-.5, .5), p.y, p.z - cs * t.hl * .7 + rnd(-.5, .5), 2, soft ? 0xa8845c : 0xe4e2de, .3); if (!soft && T > (S.skidAt || 0)) { S.skidAt = T + .34; audio.play('skid', { volume:clamp(t.skid * .06 + hand * .2, .12, .5), rate:rnd(.9, 1.1) }); } } if (t.harm > 45 && Math.random() < dt * 7) crash.smoke(t);
    crash.mow(t, dt, true);
    for (const o of things) if (o.body) { const x = o.body.position.x - p.x, z = o.body.position.z - p.z; if (x * x + z * z < 30 && beside(t, o.body.position.x, o.body.position.z) < .5 && o.body.position.y < p.y + 1.2) { const l = Math.hypot(x, z) || 1; phys.kick(o.body, x / l * (1 + s * .5), .6 + s * .12, z / l * (1 + s * .5), 2); t.v *= 1 - o.d.mass * .004; } }
    P.copy(p); S.speed = s; if (t.seat) air.pose(t, dt); else me.root.visible = false; hud.gauge(s * 3.6, null, null);
    chase(t, K, s, dt);
  }
  /** The camera hangs behind on an arm; the arm gets shorter at a wall. */
  function chase(t, K, s, dt) {
    const p = t.g.position;
    if (T - S.lookAt > 1.6 && s > 3) motion.nudge(wrap(t.yaw - yaw) * ease(2.2, dt), ((K.tilt ?? -.24) - Math.asin(look.y)) * ease(2, dt));
    eye.set(p.x, p.y + K.eye, p.z); t2.copy(look).multiplyScalar(-1); const far = K.arm + s * .1, wall = Math.max(1.2, Math.min(far, solid.ray(eye, t2, far + .3) - .3)); S.arm = (S.arm || far) + (wall - (S.arm || far)) * (wall < S.arm ? 1 : ease(4, dt)); camera.position.copy(eye).addScaledVector(t2, S.arm); camera.position.y = Math.max(camera.position.y, Math.max(height(camera.position.x, camera.position.z), p.y - 1) + .5) + Math.sin(T * 21) * .006 * Math.min(1, s / 5);
  }
  const curb = (x, z, y = 0) => Math.max(height(x, z), onPave(x, z) ? .12 : -9, solid.top(x, z, y - .2)), onPave = (x, z) => z > -26 && z < 74 && ((z < -5) || (z > 5 && z < 43.5) || z > 52.5) && Math.abs(Math.abs(x) - 50) > 4 && Math.abs(x) > 4 && Math.abs(x) < 96 && !(x > 88 && x < 94.4 && z > 16.8 && z < 33.2);
  /** Stops at the edge of the canal. */
  const onWater = p => { if (p.x > FAR || p.x < SEA || p.z > -35.4 || p.z < -48.6 || Math.abs(p.x) < 3 || Math.abs(p.x - AXIS) < 4) return false; if (Math.abs(p.x - AXIS) < 4.6) { p.x = AXIS + Math.sign(p.x - AXIS) * 3.95; return true; } if (Math.abs(p.x) < 3.6) { p.x = Math.sign(p.x) * 2.95; return true; } p.z = p.z > -42 ? -35.4 : -48.6; return true; };

  /* ---------- people without guns ---------- */
  const lineOf = (x, z, x2, z2) => ({ x, z, x2, z2, l:Math.hypot(x2 - x, z2 - z) }), roadAt = (x, z) => Math.abs(z) < 4.8 || Math.abs(z - 48) < 4.8 || Math.abs(Math.abs(x) - 50) < 4.8 && z > 0 && z < 50 || Math.abs(x) < 4.4 && z > 50;
  /** A short walk across open ground near the player. */
  const stroll = (ok, reach) => { const r = rnd(5, reach), a = rnd(0, 6.28), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, b = rnd(0, 6.28), l = rnd(6, 20); for (let t = 0; t <= 1; t += .125) if (!ok(x + Math.sin(b) * l * t, z + Math.cos(b) * l * t)) return null; return lineOf(x, z, x + Math.sin(b) * l, z + Math.cos(b) * l); };
  const flames = [];
  const sky = createWeather({ stage, land, audio, group, onEvent });
  const REGION = { town:(() => { const lanes = [[-92, -6.4, 92], [-44, 6.4, 44], [-44, 41.8, 44], [-92, 54, 92], [-92, -6.4, 92], [-44, 6.5, 44]].map(([a, z, b]) => lineOf(a, z, b, z)), ok = (x, z) => z > -31 && z < 72 && Math.abs(x) < 95 && !roadAt(x, z) && way.free(x, z); return { count:84, reach:66, top:1.1, free:(x, z) => way.free(x, z), walk() { if (Math.random() < .4) return stroll(ok, 60); const l = lanes[Math.random() * lanes.length | 0]; const s = P.x + rnd(-62, 62) - l.x; return s > 0 && s < l.l ? { ...l, s } : null; } }; })() };
  for (const c of CITIES) if (c.id === 'beach' || c.id === 'hills') { const lanes = [5.6, -5.6, 6.6, -6.6].map(o => lineOf(c.x + o, c.z + 23, c.x + o, c.z + 92)), ok = (x, z) => { const y = land.ground(x, z, 1.2); return (c.id === 'beach' && x < -372 ? z > 6 && z < 226 : z > c.z + 8.6 && z < c.z + 106) && !(Math.abs(x - c.x) < 4.4 && z > c.z + 19) && y > -.75 && y < 1.6 && water(x, z) < y - .1 && !solid.at(x, y + 1, z, .5); }; REGION[c.id] = { count:62, reach:66, top:1.7, y:1.2, free:(x, z) => !solid.at(x, 1.2, z, .35), walk() { if (Math.random() < .42) return stroll(ok, 55); const l = lanes[Math.random() * 4 | 0]; const s = P.z + rnd(-62, 62) - l.z; return s > 0 && s < l.l ? { ...l, s } : null; } }; }
  const walkers = createFolk({ max:150, over:sky.over, people, crowd, P, S, land, seen, time:() => T, noise:() => noise, calm:() => calm, danger:(x, z, r) => { for (const f of foes) if (f.on && Math.abs(f.p.x - x) < r && Math.abs(f.p.z - z) < r) return true; return false; } });
  function folkStep(n, dt) {
    if (!n.on) return; const h = n.h, p = h.root.position, d = Math.hypot(p.x - P.x, p.z - P.z), w = h.want, speaking = hud.speaker === { uncle:'Uncle', aunty:'Aunty', kasun:'Kasun' }[n.key]; let speed = 0, face = d < 9 ? Math.atan2(P.x - p.x, P.z - p.z) : n.yaw; w.talk = speaking ? 1 : 0;
    if (n.key === 'kasun') {                                       // your friend walks with you and shoots back
      if (S.drive || S.air) { const a = (S.drive || S.air).yaw; h.root.visible = false; h.update(dt, 0, { skip:true }); p.set(P.x - Math.sin(a) * 2.6, 0, P.z - Math.cos(a) * 2.6); p.y = Math.max(height(p.x, p.z), 0); return; }
      let foe = null, fd = 26; for (const f of foes) if (f.on && f.alert) { const l = f.p.distanceTo(p); if (l < fd) { fd = l; foe = f; } } if (n.foeT === undefined || (n.foeT -= dt) < 0) { n.foeT = .35; n.can = false; if (foe) { eyes(h, t1); eyes(foe.h, t2); n.can = sight(t1, t2); } }
      if (d > (foe ? 9 : 4.2)) { if (way.step(p.x, p.z, t1)) { n.mx = t1.x; n.mz = t1.z; speed = d > 9 ? 5.2 : 2.6; } if (d > 55) { const [x, z] = free(P.x - Math.sin(yaw) * 5, P.z - Math.cos(yaw) * 5); p.set(x, land.ground(x, z, .5), z); } }
      const aim = foe && n.can && !speed; if (speed) face = Math.atan2(n.mx, n.mz); if (aim) { face = Math.atan2(foe.p.x - p.x, foe.p.z - p.z); if (T > n.next) { if (n.burst <= 0) n.burst = 3; n.burst--; n.next = T + (n.burst ? .1 : rnd(1, 1.9)); h.fire(); h.muzzle(t1); fx.bang(t1); eyes(foe.h, t2); t2.y -= .3; audio.gun(GUNS.klb, .5 / (1 + d * .06), false, panOf(p)); t2.x += rnd(-.5, .5); t2.z += rnd(-.5, .5); fx.tracer(t1, t2); if (Math.random() < .2) hitFoe(foe, 16, t3.set(Math.sin(face), 0, Math.cos(face)).clone(), 'body'); } }
      w.aim = aim ? 1 : 0; w.low = 1 - w.aim; if (speed) { p.x += n.mx * speed * dt; p.z += n.mz * speed * dt; solid.push(p, .32, p.y, .52); p.y += (land.ground(p.x, p.z, p.y) - p.y) * ease(12, dt); }
    } else if (T - noise < 5 && alive()) { w.duck = w.cover = 1; w.talk = 0; } else w.duck = w.cover = 0;
    if (d < .7 && d > .01) { const x = (P.x - p.x) / d, z = (P.z - p.z) / d, side = (S.vx * z - S.vz * x) >= 0 ? 1 : -1, k = (.7 - d) * .5; P.x += (x + z * side * 1.6) * k; P.z += (z - x * side * 1.6) * k; }   // you slip past a friend
    n.speed += (speed - n.speed) * ease(7, dt); h.root.rotation.y += clamp(wrap(face - h.root.rotation.y), -dt * 7, dt * 7); h.update(dt, n.speed, { far:d > 15, skip:!inView(p, 1.5) || d > 90 });
  }
  function put(key, x, z, a) { const n = folk[key]; n.on = true; n.h.reset(); [n.x, n.z] = [x, z]; n.yaw = a; n.h.place(x, Math.max(land.ground(x, z, .3), onPave(x, z) ? .12 : 0), z, a); if (key === 'kasun') n.h.want.low = 1; return n; }

  function trafficStep(t, dt) {
    if (t.loose) { crash.slide(t, dt); if (!t.loose) {                          // finds its way back to the road
      const w = t.way, n = w.length, p = t.g.position, i0 = Math.floor(t.s); let b = i0, bd = 1e9; for (let k = -14; k <= 14; k++) { const q = w[(i0 + k + n) % n], l = Math.hypot(q[0] - p.x, q[1] - p.z); if (l < bd) { bd = l; b = i0 + k; } } t.s = (b + n) % n; t.side = 0; const q = w[Math.floor(t.s) % n]; t.off = { x:p.x - q[0], z:p.z - q[1] }; t.v = 0; } const d = Math.hypot(t.g.position.x - P.x, t.g.position.z - P.z); t.g.visible = d < 150; if (t.g.visible) fleet.add(t, d < 70, d < 28); return; }
    const w = t.way, n = w.length; let want = t.pace, jam = false; const i = Math.floor(t.s) % n, p = t.g.position, rx = -Math.cos(t.yaw) * (t.side || 0), rz = Math.sin(t.yaw) * (t.side || 0); for (let k = Math.ceil(t.hl + 1.6); k < t.hl + 7.5; k += 2) { const q = w[(i + k) % n], x = q[0] + rx, z = q[1] + rz; if (Math.hypot(x - P.x, z - P.z) < (S.drive ? t.hw + 1.8 : t.hw + 1)) want = 0; for (const o of traffic) if (o !== t && o.zone === t.zone && beside(o, x, z) < t.hw + .3) { want = 0; jam = true; } for (const o of rides) if (S.drive !== o && !o.fly && beside(o, x, z) < t.hw + (o.reach ? .04 : .3)) want = 0; for (const f of foes) if (f.on && Math.hypot(x - f.p.x, z - f.p.z) < t.hw + 1.1) want = 0; }
    if (alive() && !calm && Math.hypot(w[(i + 14) % n][0] - fightX, w[(i + 14) % n][1] - fightZ) < 24) want = 0;                                // nobody drives into a gunfight
    if (want === 0 && Math.hypot(p.x - P.x, p.z - P.z) < 8 + t.hl && !alive() && T > t.honk) { t.honk = T + rnd(2.5, 5); sound('horn', p, 1, t.big ? .62 : t.kind === 'moto' ? 1.35 : rnd(.94, 1.06)); }
    let red = false; if (w.arms) for (const [k, a] of w.arms) { const d = (k - t.s + n) % n - t.hl; if (d < 9 && d > -.4 && lights.light(a) > (t.v > 5 && d < 3 ? 1 : 0)) { want = Math.min(want, Math.max(0, d - .3) * 1.1); red = true; } }
    t.held = want || jam || red ? 0 : (t.held || 0) + dt; if (t.held > 4 && calm) { t.held = 0; t.pass = T + 5; } const over = T < (t.pass || 0) ? 2.3 : 0; t.side = (t.side || 0) + clamp(over - (t.side || 0), -1.6 * dt, 1.6 * dt); if (over && t.side < 1.9 && !want) want = .5;   // round whatever stands in the way
    t.v += clamp(want - t.v, -9 * dt, 2.6 * dt); t.s = (t.s + t.v * dt) % n; const a = w[Math.floor(t.s) % n], b = w[(Math.floor(t.s) + 1) % n], c = w[(Math.floor(t.s) + 3) % n], f = t.s % 1; const x = lerp(a[0], b[0], f), z = lerp(a[1], b[1], f), y0 = Math.atan2(c[0] - x, c[1] - z), dy = wrap(y0 - t.yaw); t.yaw += dy * ease(t.off ? 1.6 * Math.min(1, t.v / 2) : 8, dt); { let ox = 0, oz = 0; if (t.off) { const k = Math.exp(-dt * .55 * Math.min(1.6, t.v)); t.off.x *= k; t.off.z *= k; ox = t.off.x; oz = t.off.z; if (Math.abs(ox) + Math.abs(oz) < .02) t.off = null; } p.set(x - Math.cos(t.yaw) * t.side + ox, 0, z + Math.sin(t.yaw) * t.side + oz); } const lean = clamp(dy * t.v * (t.kind === 'moto' ? .09 : -.04), -.3, .3); t.roll += (lean - t.roll) * ease(6, dt); t.pitch = Math.sin(T * 24 + t.pace) * .003; if (t.zone !== 'town') p.y = land.ground(p.x, p.z, .4);
    const d = Math.hypot(p.x - P.x, p.z - P.z); t.g.visible = d < 150; if (d < 12 || d < 150 && seen(p.x, p.z, t.hl + 1)) fleet.add(t, d < 70, d < 28);
  }

  function beastStep(b, dt) {
    const p = b.root.position, d = Math.hypot(p.x - P.x, p.z - P.z), dog = b.kind === 'dog'; if (d > 95) { b.root.visible = false; return; } b.root.visible = inView(p, 4);
    let v = 0; const scared = T - noise < 1 && d < 30 && !b.wild;
    if (b.wild) { const a = Math.atan2(P.x - p.x, P.z - p.z); b.tx = P.x; b.tz = P.z; v = 6; b.trunk = 1; if (d < 2.6 && !S.dead) { hurt(200, p); } void a; }
    else if (b.fall) v = 0; else if (scared && b.kind !== 'elephant') { b.tx = p.x + (p.x - P.x) / d * 14; b.tz = p.z + (p.z - P.z) / d * 14; b.wait = 0; b.rush = T + 5; }
    const x = b.tx - p.x, z = b.tz - p.z, l = Math.hypot(x, z);
    if (!b.wild) { if (b.walkTo) { if (l < 1.2) { if (b.walkTo.length) [b.tx, b.tz] = b.walkTo.shift(); else { b.walkTo = null; } } v = b.kind === 'elephant' ? 1.35 : 1; } else if (l > .7 && b.kind !== 'elephant') v = T < (b.rush || 0) ? dog ? 5.4 : 3.4 : dog ? 1.5 : .8; else if ((b.wait -= dt) < 0 && b.kind !== 'elephant') { b.wait = rnd(5, 14); const a = rnd(0, 6.28), r = dog ? 7 : 4; const X = b.home[0] + Math.sin(a) * r, Z = b.home[1] + Math.cos(a) * r; if (way.free(X, Z)) { b.tx = X; b.tz = Z; } } }
    b.graze += ((b.kind === 'cow' && v < .1 && Math.sin(T * .2 + b.seed) > -.3 ? 1 : 0) - b.graze) * ease(1.5, dt); if (b.kind === 'elephant' && !b.wild) b.trunk += ((Math.sin(T * .4 + b.seed) > .6 ? .7 : 0) - b.trunk) * ease(1.4, dt);
    b.v += (v - b.v) * ease(3, dt); if (b.v > .05 && !b.fall) { const a = Math.atan2(x, z); b.root.rotation.y += clamp(wrap(a - b.root.rotation.y), -dt * (dog ? 6 : 1.6), dt * (dog ? 6 : 1.6)); p.x += Math.sin(b.root.rotation.y) * b.v * dt; p.z += Math.cos(b.root.rotation.y) * b.v * dt; if (b.kind !== 'elephant' && (solid.push(p, dog ? .3 : .7, p.y) || onWater(p))) b.wait = 0, b.tx = p.x, b.tz = p.z; }
    p.y = Math.max(b.kind === 'elephant' ? height(p.x, p.z) - .07 : land.ground(p.x, p.z, p.y), onPave(p.x, p.z) ? .12 : -1); if (!S.drive && d < (dog ? .5 : b.kind === 'cow' ? 1.1 : 1.7 * b.root.scale.x)) { P.x += (P.x - p.x) * .12; P.z += (P.z - p.z) * .12; }
    if (dog && d < 3.2 && d > 1 && b.v < .3 && !b.bark && !S.drive && Math.random() < dt * .25) b.bark = 2.5;
    if (b.root.visible) b.update(dt, b.v);
  }

  const tip = new THREE.Euler();
  /* ---------- walking ---------- */
  function walk(dt) {
    const ads = stage.gun.adsAmount, ml = Math.min(1, Math.hypot(S.mx, S.my)), fwd = S.my > .75 && ml > .9, run = !S.duck && ads < .3 && T - (S.shotAt || -9) > .35 && (S.sprint || fwd), top = (S.duck ? 1.75 : ads > .3 ? 2.3 : run ? 5.9 : 3.5) * (1 - .55 * Math.min(1, S.wade / 1.1)) * (S.slow > 0 ? .55 : 1); S.slow = Math.max(0, (S.slow || 0) - dt); S.running = run && ml > .5;
    const s = Math.sin(yaw), c = Math.cos(yaw), wx = (s * S.my - c * S.mx) * top, wz = (c * S.my + s * S.mx) * top, k = ease(S.ground ? 11 : 2.2, dt); S.vx += (wx - S.vx) * k; S.vz += (wz - S.vz) * k; const ox = P.x, oz = P.z; P.x += S.vx * dt; P.z += S.vz * dt; solid.push(P, .34, P.y, .52); if (P.y < 1) onWater(P); if (outside(P.x, P.z, 4)) { P.x = ox; P.z = oz; }
    for (const f of foes) if (f.on) { const x = P.x - f.p.x, z = P.z - f.p.z, l = x * x + z * z; if (l < .4 && l > 1e-5) { const q = (.632 - Math.sqrt(l)) / Math.sqrt(l); P.x += x * q; P.z += z * q; } }
    for (const t of cars) if (!t.fly && bumpCar(t, P, .33)) { crash.loosen(t); const v = Math.hypot(t.v, t.k.x, t.k.z); if (v > 2.8 && (t.way || t.loose) && T > (S.safe || 0)) { S.safe = T + 1; crash.struck(t); if (S.down) return; } }
    for (const o of things) if (o.body) { const b = o.body.position, x = b.x - P.x, z = b.z - P.z, l = Math.hypot(x, z), r = .3 + Math.max(o.d.half[0], o.d.half[2]) * .9; if (l < r && b.y - o.d.half[1] < P.y + 1 && b.y + o.d.half[1] > P.y + .3) { const q = (r - l) / (l || 1), m = clamp(o.d.mass / 40, .1, .95); P.x -= x * q * m; P.z -= z * q * m; if (S.speed > .5) phys.kick(o.body, x / l * dt * 60 / o.d.mass * 6, 0, z / l * dt * 60 / o.d.mass * 6, .1); } }
    S.speed = Math.hypot(P.x - ox, P.z - oz) / dt; const lake = water(P.x, P.z), bed = Math.max(land.ground(P.x, P.z, P.y), onPave(P.x, P.z) ? .12 : -9), g = Math.max(bed, lake - 1.18); S.wade = P.y < lake ? Math.min(1.3, lake - Math.max(bed, lake - 1.3)) : 0; S.vy -= 13 * dt; P.y += S.vy * dt; if (P.y <= g) { if (!S.ground && S.vy < -3) { if (S.wade > .3) { sound('splash', P, 1); air.ring(P.x, P.z, 2.4); } else { audio.play('land'); if (S.vy < -10.5) hurt(Math.round((-S.vy - 10) * 10)); } S.dip = Math.min(.12, -S.vy * .02); } P.y = S.ground ? P.y + (g - P.y) * ease(16, dt) : g; if (Math.abs(P.y - g) < .01) P.y = g; S.vy = 0; S.ground = true; } else if (P.y - g > .3) { S.ground = false; if (P.y - g > 9 && S.vy < -1.5) { near2(true); air.fall(S.vx * 1.2, S.vz * 1.2, S.vy); return; } } else if (S.ground) { P.y += (g - P.y) * ease(16, dt); S.vy = 0; }
    const go = clamp(S.speed / 5.9, 0, 1) * (S.ground ? 1 : 0); S.bob += dt * (go > .02 ? 1.15 + go * 1.5 : 0) * .72; S.amp = (S.amp || 0) + (go - (S.amp || 0)) * ease(8, dt); if (S.wade > 1.1 && T > (S.swimAt || 0)) { S.swimAt = T + 1.4; air.ring(P.x, P.z, 1.6); } const steps2 = Math.floor(S.bob * 2 + .5); if (steps2 !== S.foot) { S.foot = steps2; if (S.wade > .12) { if (go > .08) { sound('splash', P, .16 + .2 * Math.min(1, S.wade), 1.5 + Math.random() * .3); air.ring(P.x + S.vx * .1, P.z + S.vz * .1, 1 + S.wade); } } else if (go > .12) { audio.step(P.x > FAR ? away.city?.kind(P.x - CX, P.z) < 2 && above(P) < 1 : P.z > 76 && Math.abs(P.x) > 5 && P.z < 330 && !(P.z > 150 && P.z < 186) || P.z < -49 || (P.z < -26 && Math.abs(P.x) > 6), (.2 + go * .32) * (S.duck ? .45 : 1)); if (go > .7 && P.z < -36 && P.x < FAR) fx.dust(P.x, P.y, P.z, .7, 0xa8764c, .16); } }
    S.dip = (S.dip || 0) * Math.exp(-dt * 9); S.eye += ((S.duck ? 1.02 : 1.62) - S.eye) * ease(12, dt); const a = S.amp * (1 - ads * .8); camera.position.set(P.x + Math.cos(yaw) * Math.sin(S.bob * 2 * PI) * .022 * a, P.y + S.eye - S.dip + Math.cos(S.bob * 4 * PI) * .03 * a, P.z - Math.sin(yaw) * Math.sin(S.bob * 2 * PI) * .022 * a); stage.gun.walk(S.bob % 1, S.amp * 1.5, S.running ? 1 : 0);
    // a hit throws your view about
    S.pv = ((S.pv || 0) - 90 * (S.pp || 0) * dt) * Math.exp(-9 * dt); S.pp = (S.pp || 0) + S.pv * dt; S.qv = ((S.qv || 0) - 90 * (S.qq || 0) * dt) * Math.exp(-9 * dt); S.qq = (S.qq || 0) + S.qv * dt; if (Math.abs(S.pp) + Math.abs(S.qq) > 1e-4) camera.quaternion.multiply(q1.setFromEuler(tip.set(-S.pp, 0, S.qq)));
    phys.you.position.set(P.x, P.y + 1.5, P.z); phys.you.aabbNeedsUpdate = true;
  }
  /** A soft pull towards the nearest enemy while aiming, as in other phone shooters. */
  function assist(dt) {
    if (!(stage.gun.adsAmount > .4 || S.trig > 0)) return; let best = .075, dy = 0, dp = 0; for (const f of foes) if (f.on && f.sees) { f.h.head(t1); t1.y -= .22; t1.sub(camera.position); const l = t1.length(); if (l > 45) continue; const a = wrap(Math.atan2(t1.x, t1.z) - yaw), p = Math.asin(t1.y / l) - Math.asin(look.y), m = Math.hypot(a, p); if (m < best && m > .008) { best = m; dy = a; dp = p; } }
    if (best < .075) { const k = ease(3.2, dt); motion.nudge(dy * k, dp * k * .7); }
  }

  /* ---------- missions ---------- */
  let fightX = 0, fightZ = 0, checkpoint = 0, pend = null;
  const game = { V, P, S, land, group, M, foes, folk, traffic, mine, mother, calf, beasts, hud, onEvent, audio, fx, spawn, wake, alive, put, explode, later, free, enterRide, leaveRide, plane, rides, garage, wild, air, swimmer:me, lose, train, loadCity:w => loadCity(w), get life() { return life; }, b14, parked, police, lights, loadModel:n => loadStory(n), lift:up => lift(up), city:() => cityAt(P.x, P.z)?.id, place:(x, z, a, y = 0) => { crash.stand(); leaveRide(); P.set(x, height(x, z), z); P.y = Math.max(land.ground(x, z, y + .5), onPave(x, z) ? .12 : -9); S.wade = 0; S.ground = true; motion.face(a - PI); S.vx = S.vz = S.vy = 0; }, parkTuk(x, z, a) { leaveRide(); park(mine, x, z, a); }, heal() { S.hp = 100; onEvent({ type:'heal', hp:100 }); }, setUse(label, f) { pend = label ? [label, f] : null; }, get t() { return T; }, get score() { return score; }, set score(v) { score = v; }, get kills() { return kills; }, set hard(v) { hard = v; }, sight, dist:(x, z) => Math.hypot(P.x - x, P.z - z) };
  /** In Colombo the plane waits on Galle Face Green. */
  const flyer = () => { for (const t of air.all) if (S.drive !== t) air.home(t); };
  function clearAll() { if (S.below) b14.leave(true); flag = null; stage.wide = 0; crash.stand(); for (const c of crowd) { c.up = 0; c.keep = null; } for (const t of traffic) { t.loose = 0; t.off = null; if (t.k) t.k.x = t.k.z = t.w = t.harm = 0; } S.pv = S.qv = S.pp = S.qq = 0; train.clear(); life?.hide(); S.lift = null; hud.pick(null); leaveRide(); if (S.air) { hud.drive(false); onEvent({ type:'drive', on:false }); } air.clear(); near2(false); S.up = S.dn = false; S.wade = 0; me.root.visible = false; for (const t of rides) if (t.home) park(t, ...t.home); for (const f of foes) { f.on = f.dead = false; f.h.root.visible = false; } for (const k in folk) { folk[k].on = false; folk[k].h.root.visible = false; } gone.length = 0; for (const b of fly) group.remove(b.m); fly.length = 0; for (const b of beasts) { b.wild = false; b.walkTo = null; b.fall = 0; b.root.rotation.z = 0; b.health = b.full; } hud.hush(); stack(); goal = null; useNow = null; hud.use(''); noise = -99; shame = 0; steps.forEach(s => s.tidy?.()); }
  function begin(c, from = 0) {
    clearAll(); chapter = c; ended = false; const C = CHAPTERS[c]; steps = C.steps(game); hard = C.hard; S.dead = 0; duck(false); bombs = 3; onEvent({ type:'bombs', n:3 }); game.heal(); checkpoint = from; C.scene?.(game, from); enter(from); if (!from) hud.ribbon(C.free ? 'The whole map' : `Mission ${c + 1}`, C.name); walkers.fresh(); if (stepI === from && !from) onEvent({ type:'begin', chapter:c });
  }
  function enter(i) { stepI = i; step = steps[i]; if (!step) return finish(); if (step.cp && i !== checkpoint) checkpoint = i; if (step.cp && (i === checkpoint) && fresh) { game.place(...step.cp); } fresh = false; useNow = null; hud.use(''); step.init?.(); }
  let fresh = true;
  function restart() { fresh = true; S.dead = 0; stage.gun.show(true); game.again = true; begin(chapter, checkpoint); game.again = false; }
  function finish() { if (ended) return; ended = true; step = null; goal = null; hud.task(''); onEvent({ type:'win', chapter, score, kills, text:CHAPTERS[chapter].end }); }

  /* ---------- the frame ---------- */
  function update(dt) {
    if (!running) return; T += dt; blow(dt); camera.getWorldDirection(look); yaw = Math.atan2(look.x, look.z); for (let i = gone.length; i--;) if (T >= gone[i]?.[0]) { const [, f] = gone.splice(i, 1)[0]; f(); }
    if (S.below) { const u = b14.step(dt); useNow = u && u[1]; hud.use(u ? u[0] : ''); hud.tick(dt, ST); return; } if (P.x < -250) b14.watch();
    if (S.down) { if (S.dead) S.dead += dt; crash.tumble(dt); } else if (S.dead) { S.dead += dt; const k = Math.min(1, S.dead * 1.8); camera.position.set(P.x, P.y + lerp(S.eye, .28, k * k), P.z); q1.setFromAxisAngle(t1.set(0, 0, 1), k * k * 1.1); camera.quaternion.multiply(q1); } else if (S.ride) train.step(dt); else if (S.lift) liftStep(dt); else if (S.air?.mode === 'swim') swim.step(dt); else if (S.air) air.drift(dt); else if (S.drive?.kind === 'plane') air.fly(S.drive, dt, true); else if (S.drive) driveStep(S.drive, dt); else { walk(dt); if (!S.air && !S.down && S.wade > 1.1) swim.enter(); if (!S.air) assist(dt); } S.trig -= dt; air.update(dt);
    if (Math.abs(P.x - wayX) + Math.abs(P.z - wayZ) > 1.6 && (alive() || folk.kasun.on)) { wayX = P.x; wayZ = P.z; const [x, z] = free(P.x, P.z); way.from(x, z, 80); }
    for (let i = flames.length; i--;) { const f = flames[i]; if (T > f[3]) { flames.splice(i, 1); continue; } if (T > f[4]) { f[4] = T + .5; const k = f[5] * Math.min(1, (f[3] - T) * .7 + .25); fx.blaze(f[0], f[1], f[2], k, .62); if (Math.random() < .5) fx.dust(f[0], f[1] + k * 1.6, f[2], 1.6, 0x2a2826, .4); } }
    if (!S.dead && S.hp < 100 && T - S.hurtAt > 4.5) { const h = Math.floor(S.hp); S.hp = Math.min(100, S.hp + dt * 22); if (Math.floor(S.hp) !== h) onEvent({ type:'heal', hp:S.hp }); }
    tokens = 0; calm = true; let n = 0, sx = 0, sz = 0; for (const f of foes) { if (f.on) { foeStep(f, dt); if (f.alert) { calm = false; sx += f.p.x; sz += f.p.z; n++; } } else if (f.dead) { const d = f.p.distanceTo(P); f.h.update(dt, 0, { skip:d > 70 || !inView(f.p, 2) }); if (T - f.t > 26 && !inView(f.p, 1)) { f.dead = false; f.h.root.visible = false; } } } if (n) { fightX = sx / n; fightZ = sz / n; }
    const forest = (P.z < -62 || P.z > 130 || Math.abs(P.x) > 150) && P.y < 12 && !inEstate(P.x, P.z); const city = P.x > 184 || P.x < -184 ? cityAt(P.x, P.z) : null; if (hud.picking && !train.near() && !place.near()) hud.pick(null); place.update(); garage.update(); wild.update(dt); people.begin(); fleet.begin(); parked.step(); sky.begin(); const zone = S.ride ? null : P.x > FAR ? 'colombo' : city ? city.id : forest ? null : 'town'; if (S.ride) { if (walkers.region) walkers.enter(null); } else { walkers.enter((zone === 'colombo' ? life?.region : REGION[zone]) || null); walkers.step(dt, above(P) > 45 ? 0 : (slowT > 2 ? .5 : 1) * (1 - .35 * sky.now[1])); if (zone === 'colombo') life?.step(dt); } for (const k in folk) folkStep(folk[k], dt); for (const t of traffic) if (t.zone === zone) trafficStep(t, dt); else t.g.visible = false; { const sg = P.x > FAR ? life?.sig : zone === 'town' ? lights : null; if (sg !== lights) lights.hide(); else lights.step(); police.officers(!sg || S.ride ? [] : sg.shown.filter(a => a.set === 0)); const t = S.drive; if (sg && CHAPTERS[chapter].free && t && t.k && !t.fly && t.kind !== 'boat' && sg.jumped(t)) police.call(1, 'Red light! The police are coming. Stop, or get away!'); police.step(dt); } if (P.x < -290 && !S.ride && P.y < 40) for (const [x, y, z, a, look, tint] of STILTS) people.add(look, 'sit', 0, x, y - .05, z, a, .96, tint); for (const r of rides) if (r.loose && r !== S.drive && r.kind !== 'boat' && r.kind !== 'plane') crash.slide(r, dt); for (const r of rides) if (r.kind === 'boat' && r !== S.drive && Math.abs(r.g.position.x - P.x) + Math.abs(r.g.position.z - P.z) < 160 && r.g.visible) { r.v *= Math.exp(-dt * .7); floatStep(r, dt); if (Math.abs(r.v) > .2) { const x = r.g.position.x + Math.sin(r.yaw) * r.v * dt, z = r.g.position.z + Math.cos(r.yaw) * r.v * dt; if (water(x, z) - height(x, z) > .7) { r.g.position.x = x; r.g.position.z = z; } } } people.end(); fleet.end(); for (const b of beasts) beastStep(b, dt); for (const f of birds) { const d = f.home.distanceTo(P); f.group.visible = d < 90; if (d < 90) { f.update(dt); if (d < 5 && S.speed > 2) f.scare(P); } }
    for (const o of things) if (o.fuse && o.body && (o.fuse -= dt) <= .001) burst(o); else if (o.fuse && Math.random() < .5) fx.dust(o.body.position.x, o.body.position.y + .4, o.body.position.z, .8, 0x333333, .5);
    phys.step(dt); for (const o of things) { if (o.body) { phys.pose(o.body, t1, q1); m1.compose(t1, q1, one).multiply(o.d.fix); } else m1.makeScale(0, 0, 0); o.d.im.setMatrixAt(o.i, m1); } for (const k in kinds) kinds[k].im.instanceMatrix.needsUpdate = true;
    for (let i = fly.length; i--;) { const b = fly[i]; b.t -= dt; b.v.y -= 11 * dt; const l = b.v.length() * dt; if (l > .001) { t1.copy(b.v).normalize(); const r = solid.ray(b.m.position, t1, l + .1); if (r < l + .08) { const p = b.m.position, g = land.ground(p.x, p.z, p.y + .1); if (p.y - g < .35 && b.v.y < 0) { b.v.y *= -.36; b.v.x *= .62; b.v.z *= .62; p.y = g + .1; } else { b.v.x *= -.4; b.v.z *= -.4; } if (l / dt > 1.5) sound('bounce', p, .6); } else b.m.position.addScaledVector(b.v, dt); } const g = land.ground(b.m.position.x, b.m.position.z, b.m.position.y + .2) + .09; if (b.m.position.y < g) { b.m.position.y = g; b.v.y = Math.abs(b.v.y) * .3; b.v.x *= .9; b.v.z *= .9; } b.m.rotation.x += b.v.length() * dt * 3; if (b.t < 0) { group.remove(b.m); fly.splice(i, 1); explode(b.m.position, 6.2); } }
    pend = null; if (step && !S.dead && !ended) { goal = step.at?.() || null; hud.task(step.text, step.count?.() || '', step.kind || ''); if (!S.ride && step.tick?.(dt)) { step.done?.(); score += step.pay || 0; enter(stepI + 1); } }
    if (flag) { goal = flag; if (Math.hypot(P.x - flag.x, P.z - flag.z) < 6) { flag = null; routeT = 0; onEvent({ type:'note', text:'You are there' }); } }
    if (P.x > FAR || S.rest) { const busy = S.drive || S.air || S.ride || S.lift || S.dead, on = !busy && calm && above(P) < 40 && !!away.city?.famous.calm(P.x - CX, P.z); if (on !== !!S.rest) { S.rest = on; if (!S.drive) { onEvent({ type:'rest', on }); if (!busy) stage.gun.show(!on); } if (on) onEvent({ type:'note', text:'A holy place. Your gun rests here.' }); } }
    { const u = S.dead || ended ? null : pend || offer(); useNow = u && u[1]; hud.use(u ? u[0] : ''); }
    dots.length = 0; for (const f of foes) if (f.on && (f.alert || f.p.distanceTo(P) < 24)) dots.push([f.p.x, f.p.z, 'foe']); for (const k in folk) if (folk[k].on && !(k === 'kasun' && (S.drive || S.air))) dots.push([folk[k].h.root.position.x, folk[k].h.root.position.z, 'friend']);
    ST.x = P.x; ST.z = P.z; ST.yaw = yaw; ST.goal = goal; ST.fly = !!S.air && S.air.mode !== 'swim' || !!S.drive?.fly; ST.route = P.x > FAR ? way2(dt) : null; ST.place = (P.x > FAR ? away.city?.place : cityAt(P.x, P.z)?.name) || (P.x < -140 && P.z < -48 ? 'Mandiraya' : null) || (Math.abs(P.x - 226) < 30 && Math.abs(P.z - 116) < 50 ? 'Stone Bridge' : null) || (P.z > 76 || Math.abs(P.x) > 98 || P.z < -203 ? Math.abs(P.x - ROCK[0]) < 24 && Math.abs(P.z - ROCK[1]) < 24 ? 'The Rock' : Math.abs(P.x - LAKE[0]) < 68 && Math.abs(P.z - LAKE[1]) < 40 ? 'Lotus Lake' : P.z > 128 && P.z < 192 && Math.abs(P.x) < 158 ? 'Airstrip' : P.z > 76 && P.z < 128 && Math.abs(P.x) < 100 ? 'South Road' : P.x < -384 ? 'The Beach' : 'Countryside' : P.z < -146 ? 'The Ruins' : Math.hypot(P.x - CAMP[0], P.z - CAMP[1]) < 19 ? 'Hidden Camp' : P.z < -49 ? 'Elephant Forest' : P.z < -33 ? 'Canal Bridge' : P.x < -54 && P.z > 5 && P.z < 44 ? 'Old Market' : P.x > 54 && P.z < 44 ? 'Temple Road' : P.z > 38 ? 'Station Road' : Math.abs(P.x) < 16 && P.z < 14 ? 'Machan Junction' : 'Main Street'); camera.updateMatrixWorld(); hud.tick(dt, ST); land.update(camera.position, dt, P.y); sky.update(dt, camera.position, P.y, { film:!!S.ride, sea:P.x < -300 ? clamp((P.x + 340) / -55, 0, 1) * (P.y < 40 ? 1 : .3) : 0 }); audio.air((P.x > FAR ? .12 : clamp((-40 - P.z) / 20, P.z > 76 ? .6 : 0, 1)) * (above(P) > 45 ? .2 : 1), wind.uWind.value.z + (S.rush || 0) * 2.2, S.ride || above(P) > 90 ? 0 : (P.x > FAR ? 1 : walkers.region ? .45 : 0) * (above(P) > 30 ? .4 : 1));
    slowT = stage.fps < 34 && stage.quality < .62 ? slowT + dt : 0; if (slowT > 5 && land.sun.castShadow) land.sun.castShadow = false;                 // a weak phone keeps its speed and loses the shadows
  }
  const dots = [], ST = { x:0, z:0, yaw:0, camera, goal:null, dots, place:'' };

  const api = {
    world:true, night:false, game, hud, bigMap, get score() { return score; }, get P() { return P; }, get S() { return S; }, get step() { return step; }, get stepI() { return stepI; }, get foes() { return foes; }, get street() { return { walkers, people, fleet, traffic, life }; },
    /** Gets the pictures and shaders onto the graphics chip, so the first look round does not stutter. */
    async warm() { stage.setWorld(land); for (const h of [...foes, ...Object.values(folk), ...crowd]) h.h.root.visible = true; camera.position.set(-42, 1.6, -6.3); land.update(camera.position, .016); try { await stage.ready(scene); street ||= streetPhoto(stage.renderer, scene, V(-14, 1.3, -.5), [group, camera]); for (const [m] of fleet.kinds.tuk.l) m.material.envMap = street.texture; for (const t of [mine]) t.g.traverse(o => { if (o.material?.customProgramCacheKey?.() === 'tuk') o.material.envMap = street.texture; }); } catch (e) { console.warn('street photo', e); } for (const h of [...foes, ...Object.values(folk), ...crowd]) h.h.root.visible = false; },
    start(c, cp = 0) { stage.setWorld(land); scene.add(group, land.group); running = true; score = kills = 0; fresh = true; begin(c, cp); },
    /** Where you are, to come back here if the phone closes the page. */
    mark:() => ({ c:chapter, cp:checkpoint, x:P.x, y:P.y, z:P.z, w:P.x > FAR ? away.city?.key || '' : '', n:ST.place || '' }),
    back:m => bigMap.travel(['', 0, 0, m.x, m.z, null, '', m.y], m.w || 'home'),
    stop() { running = false; b14.quiet(); hud.free(); hud.hush(); audio.engine(null); audio.air(null); audio.rain(); S.mx = S.my = 0; }, weather(m, quick) { sky.set(m, quick); }, get sky() { return sky; }, pause(on) { if (on) { b14.quiet(); hud.free(); audio.engine(null); audio.air(null); audio.rain(); S.mx = S.my = 0; } },
    update, use() { useNow?.(); }, shoot({ origin, dir, gun }) {
      noise = T; S.shotAt = T; S.trig = .25; wake(P, gun.quiet ? 9 : 48); for (const b of birds) b.scare(P); const h = trace(origin, dir, .05); if (!h.what) return null; const point = t1.copy(dir).multiplyScalar(h.t).add(origin).clone(), out = { point, part:h.part, killed:false };
      if (h.what === 'foe') out.killed = hitFoe(h.who, damage(gun, h.part, h.t), dir, h.part, undefined, { at:point });
      else if (h.what === 'wall') { const w = water(point.x, point.z); if (Math.abs(point.y - w) < .4 && height(point.x, point.z) < w - .1) { out.kind = 'none'; fx.splash(point.x, w, point.z, 1); } else if (!holy(point.x, point.z)) holes.shot(origin, dir, point); }
      else if (h.what === 'thing') { const b = h.who.body; if (h.who.k === 'drum') { out.kind = 'metal'; h.who.hp -= gun.dmg; if (h.who.hp <= 0 && !h.who.fuse) h.who.fuse = .12; } phys.kick(b, dir.x * gun.dmg * .9 / h.who.d.mass, gun.dmg * .25 / h.who.d.mass, dir.z * gun.dmg * .9 / h.who.d.mass, 1); }
      else if (h.what === 'tuk') { out.kind = 'metal'; } else if (h.what === 'man') { out.kind = 'blood'; const c = h.who.h ? h.who : walkers.grab(h.who); if (c) downed(c, dir, false, point); } else if (h.what === 'friend') { onEvent({ type:'warn', text:'That is your friend!' }); }
      else if (h.what === 'beast') { const b = h.who; if (b.kind === 'elephant') { if (!mother.wild) { mother.wild = true; mother.walkTo = null; mother.root.visible = true; onEvent({ type:'warn', text:'You made the elephant angry. Run!' }); } } else { b.health -= gun.dmg; b.rush = T + 5; onEvent({ type:'warn', text:'Leave the animals alone.' }); score = Math.max(0, score - 100); if (b.health <= 0) b.fall = .01; } } return out;
    },
    /** The view climbs a little with every shot. */
    kick(g) { const k = S.duck ? .7 : 1; motion.nudge((Math.random() - .5) * .006 * g.recoil * k, .0062 * g.recoil * k * (1 - stage.gun.adsAmount * .35)); },
    /** The fighter fires. */
    rocket:() => air.rocket(),
    throwBomb() { if (S.below || !bombs || S.ride || S.lift || S.dead || S.drive || S.air || S.down) return false; bombs--; onEvent({ type:'bombs', n:bombs }); const m = M.bomb.clone(true); m.position.copy(camera.position).addScaledVector(look, .5); m.scale.setScalar(.8); const v = look.clone().multiplyScalar(13); v.y += 3.6; v.x += S.vx * .5; v.z += S.vz * .5; group.add(m); fly.push({ m, v, t:2.1 }); return true; },
    aim() { if (S.below || S.dead || S.ride || S.lift || S.drive || S.air || S.down) return null; camera.getWorldDirection(t2); const o = camera.position; let best = 60, part = null; for (const f of foes) if (f.on) { t1.subVectors(f.p, o); if (t1.x * t2.x + t1.z * t2.z < 0) continue; const t = f.h.ray(o, t2.clone(), .02); if (t >= 0 && t < best) { best = t; part = f.h.part; } } if (!part) return null; return solid.ray(o, t2, best) < best - .1 ? null : part === 'head' ? 'head' : 'body'; },
    dispose() { street?.dispose(); api.stop(); b14.dispose(); place.dispose(); garage.dispose(); parked.dispose(); police.dispose(); lights.dispose(); wild.dispose(); bigMap.dispose(); sky.dispose(); hud.dispose(); stage.setWorld(null); stage.gun.walk(0, 0, 0); land.dispose(); scene.remove(group); group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.isSkinnedMesh) { o.skeleton.dispose(); o.material.dispose(); } }); for (const k in M) if (M[k].isTexture) M[k].dispose(); else M[k].traverse(o => { if (o.isMesh && k !== 'tuk') { o.geometry.dispose(); for (const m of [].concat(o.material)) { m.map?.dispose(); m.normalMap?.dispose(); m.roughnessMap?.dispose(); m.dispose(); } } }); phys.dispose(); near2(false); },
  };
  report(1); return api;
}
