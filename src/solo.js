// Solo game: waves of drones and roosters around a player who can only turn. World-space, pooled, no per-frame garbage.
import * as THREE from 'three';
import { damage } from '../shared/guns.js';
import { createPhysics, raySphere, rayBody, segDist2 } from './physics.js';
import { createWorld, slim, mergeGeo, Crowd, FLOOR } from './world.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), rs = a => (Math.random() * 2 - 1) * a, any = l => l[Math.random() * l.length | 0];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => a - TAU * Math.round(a / TAU), ease = (k, dt) => 1 - Math.exp(-k * dt);

/* ---------- tuning ---------- */
const FOES = {
  drone:  { fly:true, hp:46, s:1.05, pts:100, name:'Drone', tint:[1, 1, 1], dmg:9 },
  heavy:  { fly:true, hp:210, s:1.75, pts:300, name:'Loku Drone', tint:[1.35, .8, .62], dmg:8, burst:3 },
  rooster:{ hp:52, s:.56, pts:80, name:'Rooster', tint:[1, 1, 1], speed:2.15, dmg:15 },
  punchi: { hp:24, s:.4, pts:70, name:'Punchi Rooster', tint:[1.35, 1.2, .7], speed:3.3, dmg:9 },
  gas:    { hp:62, s:.62, pts:150, name:'Gas Rooster', tint:[.85, 1, 1.15], speed:1.75, dmg:23 },
  crow:   { fly:true, hp:58, s:1, pts:140, name:'Kaputa', tint:[1.9, 1.95, 2.1], dmg:13 },
  mozzie: { fly:true, hp:18, s:.56, pts:90, name:'Dengue Drone', tint:[1.1, 1.1, 1.1], dmg:5 },
  boss:   { hp:2300, s:2.05, pts:2000, name:'Loku Kukula', tint:[1.08, 1, .95], dmg:16 },
};
const WAVES = [
  ['Chicken Breakfast', { rooster:4, drone:1 }],
  ['Somebody\'s Wedding Drone', { drone:4, rooster:2 }],
  ['Kaputa Season. Hide your lunch', { crow:3, rooster:3, drone:2 }],
  ['Dengue Warning', { mozzie:5, gas:2, drone:3 }],
  ['LOKU KUKULA. Shoot his gas cylinder!', { boss:1 }],
  ['Punchi Problems', { punchi:8, crow:2, drone:2 }],
  ['Loku Drones, Loku Bills', { heavy:2, drone:3, mozzie:4, crow:2 }],
  ['Gas Delivery at Office Time', { gas:4, rooster:5, drone:3, punchi:2 }],
  ['Everybody Came', { drone:3, heavy:1, crow:3, mozzie:4, rooster:3, gas:2, punchi:2 }],
  ['LOKU KUKULA\'S FATHER. He is disappointed', { boss:1 }],
];
const TEXT = {
  drone:['Drone went to the repair shop in Pettah', 'That drone had a warranty. Had.', 'Drone landed. Not on purpose', 'Wedding video cancelled', 'Drone is now a paperweight'],
  heavy:['Loku Drone is now punchi parts', 'Big drone, big mess', 'That one was still on lease'],
  rooster:['Rooster became rice and curry', 'No more 4 a.m. alarm', 'Chicken crossed the wrong road', 'Rooster left the family WhatsApp group', 'He was only two spices away from dinner'],
  punchi:['Punchi rooster, loku mistake', 'Snack size', 'He was fast. Not that fast'],
  gas:['Cooked by his own gas', 'Gas delivery: failed', 'Self-cooking chicken. Genius'],
  crow:['Kaputa lost his bread', 'Robot crow, real crash', 'He will not steal your lunch again', 'Kaak. That was his last word'],
  dive:['Shot in mid-dive! Kaputa forgot the brakes', 'Stopped him in the air. Show-off'],
  mozzie:['Dengue control officer of the year', 'One less mosquito in Colombo', 'No coil needed', 'Slapped with a bullet'],
  boss:['Loku Kukula is now lunch for the whole village', 'Family pack, extra large'],
  head:['Straight in the beak', 'Haircut and head cut', 'Sunglasses did not help', 'Right in the thinking part'],
  eye:['Poked in the eye', 'Camera lens: not covered by insurance'],
  bomb:['Death by coconut. Very natural', 'Pol Bomba! Sambol everywhere', 'Coconut fell far from the tree'],
  blast:['Gas prices went up. So did he', 'That is why we check the regulator', 'Everybody jumped. Nobody landed'],
  prop:['Hit by a flying three-wheeler. Meter was on', 'Parked on top of him', 'Traffic accident. No witnesses'],
};
const OVER = { drone:'Beaten by a wedding drone. Tell nobody.', heavy:'The big drone charged you. In both ways.', rooster:'A chicken did this to you. A chicken.', punchi:'The smallest rooster won. Think about that.', gas:'Delivered: one gas cylinder, to the face.', egg:'Death by breakfast.', crow:'A crow thought you were a piece of bread.', mozzie:'Dengue. Next time, use a mosquito net.', boss:'Loku Kukula sends his regards to your family.' };
const EYES = { drone:[-.165, -.105, .13], heavy:[-.165, -.105, .13], crow:[-.02, .11, .15], mozzie:[0, .03, .16] }, RATE = 3.2;
const PROP = {
  tuk:   { model:'tuk', scale:2.7, off:[0, 0, 0], half:[1.32, .84, .6], shape:['box', [1.3, .84, .58]], mass:90, keep:.6 },
  crate: { model:'crate', scale:1, off:[0, -.167, -.008], half:[.41, .174, .2], shape:['box', [.4, .172, .195]], mass:6, hp:50, keep:.35 },
  gas:   { model:'gas', scale:1, off:[0, -.32, 0], half:[.2, .32, .2], shape:['can', [.2, .64]], mass:9, hp:34, boom:[3.3, 150, 8.5, 1.15], keep:.4 },
  barrel:{ model:'barrel', scale:1, off:[0, -.435, 0], half:[.28, .44, .28], shape:['can', [.275, .87]], mass:15, hp:60, boom:[2.8, 120, 7, .95], keep:.7 },
};

export async function createSolo({ stage, audio, map, world = false, onEvent = () => {} }) {
  const cam = stage.camera, fx = stage.fx, place = await createWorld({ stage, map, world }), phys = createPhysics({ floorY:FLOOR, boxes:place.boxes });
  const root = new THREE.Group(); root.matrixAutoUpdate = false; stage.scene.add(root);
  const V = new THREE.Vector3(), W = new THREE.Vector3(), HIT = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), QI = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), M = new THREE.Matrix4(), RM = new THREE.Matrix4(), PM = new THREE.Matrix4();
  const EP = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3();

  /* ---------- actors, one draw call per kind ---------- */
  const crowds = [], own = [];
  const crowd = (geo, mat, max, o) => { const c = new Crowd(geo, mat, max, { boost:world ? .22 : .1, ...o }); crowds.push(c); root.add(c.mesh); return c; };
  const lambert = map => new THREE.MeshLambertMaterial({ map, side:THREE.DoubleSide });
  const [rooster, drone, crow, mosquito, coconut, ...propModels] = await Promise.all(['rooster', 'drone', 'crow', 'mosquito', 'polbomba', ...Object.values(PROP).map(p => p.model)].map(n => stage.loadModel(n)));
  const meshes = g => { const l = []; g.updateMatrixWorld(true); g.traverse(o => o.isMesh && l.push(o)); return l; };
  const JOINT = { body:[0, 0, 0], wingL:[-.32, 1.22, 0], wingR:[.32, 1.22, 0], legL:[-.2, .56, 0], legR:[.2, .56, 0] }, bird = {}, joints = {};
  await Promise.all(meshes(rooster).map(async m => { const n = m.name in JOINT ? m.name : m.parent.name, j = JOINT[n]; bird[n] = crowd(await slim(m, { keep:.4, offset:j.map(v => -v) }), lambert(m.material.map), 20); joints[n] = new THREE.Vector3(...j); }));
  /** A flyer with a body and two wings that turn at the shoulders. */
  const flyer = async (model, px, py, keep, max) => { const out = { at:{ wingL:new THREE.Vector3(-px, py, 0), wingR:new THREE.Vector3(px, py, 0) } }; await Promise.all(meshes(model).map(async m => { const n = ['wingL', 'wingR'].find(k => k === m.name || k === m.parent.name) || 'body', o = out.at[n], clear = m.material.transparent, mat = lambert(m.material.map); if (clear) { mat.transparent = true; mat.depthWrite = false; } out[n] = crowd(await slim(m, { keep, offset:o ? [-o.x, -o.y, 0] : [0, 0, 0] }), mat, n === 'body' ? max : max * 2, { order:clear ? 3 : 0 }); })); return out; };
  const [kaputa, mozzie] = await Promise.all([flyer(crow, .12, .08, .6, 12), flyer(mosquito, .14, .2, .5, 12)]);
  const dm = meshes(drone)[0], drones = crowd(await slim(dm, { keep:.42 }), lambert(dm.material.map), 18), prop = {};
  await Promise.all(Object.entries(PROP).map(async ([k, p], i) => { const l = meshes(propModels[i]); prop[k] = crowd(mergeGeo(await Promise.all(l.map(m => slim(m, { keep:p.keep, scale:p.scale, offset:p.off })))), lambert(l[0].material.map), k === 'gas' ? 16 : 10); }));
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.3, 'rgba(255,255,255,.62)'); q.addColorStop(.65, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); own.push(t); return t; })();
  const flat = o => new THREE.MeshBasicMaterial({ toneMapped:false, fog:false, ...o });
  const shadows = crowd(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), flat({ map:soft, color:0x000000, transparent:true, opacity:world ? .8 : .7, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4 }), 80, { lit:false, order:1, fade:true });
  const glows = crowd(new THREE.PlaneGeometry(1, 1), flat({ map:soft, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending }), 40, { lit:false, order:12 });
  const bolts = crowd(new THREE.CapsuleGeometry(.045, .5, 3, 8).rotateX(Math.PI / 2), flat({ color:0xffffff }), 16, { lit:false });
  const eggs = crowd(new THREE.SphereGeometry(.13, 12, 9).scale(1, 1.28, 1), new THREE.MeshLambertMaterial({ color:0xfff6e6 }), 14);
  const paint = (geo, hex) => { const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
  const cm = meshes(coconut)[0], nuts = crowd(await slim(cm, { keep:.7, scale:1.4 }), lambert(cm.material.map), 4);
  const cut = paint(new THREE.SphereGeometry(.62, 14, 5, 0, TAU, 0, Math.PI * .42).translate(0, .55, 0).toNonIndexed(), '#fff3dc'), cc = new THREE.Color(); cut.setIndex([...Array(cut.attributes.position.count).keys()]);
  for (let i = 0, p = cut.attributes.position; i < p.count; i += 3) { const x = p.getX(i) + p.getX(i + 1) + p.getX(i + 2), z = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2); cc.set(Math.floor((Math.atan2(z, x) / TAU + 1) * 7) % 2 ? '#ff5a1f' : '#fff3dc'); for (let k = 0; k < 3; k++) cc.toArray(cut.attributes.color.array, (i + k) * 3); }
  const strings = [0, 1, 2, 3].map(i => { const a = i * Math.PI / 2; return paint(new THREE.CylinderGeometry(.008, .008, .78, 4).translate(0, .39, 0).rotateZ(-.62).rotateY(a).translate(0, .15, 0), '#efe6d0'); });
  const gifts = crowd(mergeGeo([cut, ...strings]), new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }), 2);
  const boxMap = new THREE.TextureLoader().load('/art/ic_powers.webp'); boxMap.colorSpace = THREE.SRGBColorSpace; boxMap.anisotropy = 4; own.push(boxMap);
  const boxes = [0, 1, 2, 3].map(i => { const g = new THREE.PlaneGeometry(.66, .66), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (i + uv.getX(k)) / 9); return crowd(g, flat({ map:boxMap, alphaTest:.4, side:THREE.DoubleSide }), 1, { lit:false }); });
  const arrowGeo = new THREE.BufferGeometry(); arrowGeo.setAttribute('position', new THREE.Float32BufferAttribute([.05, 0, 0, -.025, .062, 0, -.004, 0, 0, -.025, -.062, 0], 3)); arrowGeo.setAttribute('uv', new THREE.Float32BufferAttribute(8, 2)); arrowGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const arrows = crowd(arrowGeo, flat({ side:THREE.DoubleSide, transparent:true, opacity:.92, depthTest:false, depthWrite:false }), 6, { lit:false, order:60 });
  const bars = crowd(new THREE.PlaneGeometry(1, 1), flat({ transparent:true, opacity:.9, depthWrite:false }), 6, { lit:false, order:30 });

  /* ---------- state ---------- */
  const foes = Array.from({ length:16 }, () => ({ on:false })), dead = Array.from({ length:9 }, () => ({ on:false, body:null })), shots = Array.from({ length:14 }, () => ({ on:false })), eggsL = Array.from({ length:12 }, () => ({ on:false })), bombs = Array.from({ length:3 }, () => ({ on:false, body:null })), booms = Array.from({ length:12 }, () => ({ t:-1, x:0, y:0, z:0, radius:0, dmg:0, power:0, size:0, why:'' }));
  const gift = { on:false }, things = place.props.map(([type, x, z, ry, up = 0]) => ({ type, x, z, ry, up, lx:x, lz:z, lry:ry, d:PROP[type], body:null, hp:0, fuse:-1, flash:0, hitAt:0 }));
  let mode = 'idle', T = 0, frame = 0, hp = 100, regen = 0, score = 0, kills = 0, wave = 0, title = '', queue = [], cap = 3, gap = 1, spawnAt = 0, pause = 0, front = 0, streak = 0, streakAt = -9, nuts3 = 3, leftShown = -1, lastHurt = -9, giftAt = 1e9, humAt = 0, thudAt = 0, disposed = false, aimAt = -1, aimKind = null, charging = 0, diving = 0, armour = -1, power = -1, threatAt = -9, lookYaw = 0;
  const last = { point:new THREE.Vector3(), dist:0, name:'' };

  const pan = (x, z) => clamp(Math.sin(wrap(Math.atan2(x, -z) - lookYaw)), -1, 1);
  const sound = (name, x, y, z, volume = 1, rate = 1) => audio?.play?.(name, { volume:volume * clamp(1.25 - Math.hypot(x, y, z) / 22, .15, 1), rate:rate * rnd(.94, 1.06), pan:pan(x, z) });
  const seen = (x, z, wide = .32) => Math.abs(wrap(Math.atan2(x, -z) - lookYaw)) < wide;
  const spark = (name, m, ...a) => { const p = fx.particles; if (p) p.add(p.constructor.F[name], p.constructor[m], ...a); };
  const left = () => { let n = queue.length; for (const e of foes) if (e.on && !e.gone) n++; return n; };
  const tellLeft = () => { const n = left(); if (n !== leftShown) { leftShown = n; onEvent({ type:'left', n }); } };

  /* ---------- waves ---------- */
  function start() {
    clear(); mode = world ? 'break' : 'place'; then = 'break'; hp = 100; regen = score = kills = wave = streak = 0; threatAt = -9; streakAt = lastHurt = -9; armour = power = -1; pause = .9; nuts3 = 3; leftShown = -1; giftAt = 1e9; look(); front = lookYaw;
    if (!world) site();
    for (const p of things) put(p, 0);
  }
  /* AR only: the player points at a free spot on the floor and the items follow. */
  let then = 'break';
  function site() {
    FWD.set(0, 0, -1).applyQuaternion(cam.quaternion); const flat = Math.hypot(FWD.x, FWD.z) || 1e-3, far = clamp(FWD.y < -.05 ? FLOOR / FWD.y * flat : 9, 2.8, 5), a = Math.atan2(FWD.x, -FWD.z), c = Math.cos(a), s = Math.sin(a);
    for (const p of things) { p.x = s * far + p.lx * c - p.lz * s; p.z = -c * far + p.lx * s + p.lz * c; p.ry = p.lry - a; }
  }
  function carry() {
    site();
    for (const p of things) { if (!p.body) continue; const b = p.body; b.position.set(p.x, FLOOR + p.d.half[1] + .004 + p.up, p.z); b.previousPosition.copy(b.position); b.velocity.setZero(); b.angularVelocity.setZero(); phys.turn(b, p.ry); b.sleep(); p.flash = .32 + .16 * Math.sin(performance.now() / 160); }
  }
  /** Picks the items up again. The fight waits. */
  function move() { if (world || mode === 'place' || mode === 'over' || mode === 'idle') return false; then = mode; mode = 'place'; return true; }
  function drop() { if (mode !== 'place') return; mode = then; look(); front = lookYaw; for (const p of things) p.flash = 0; sound('crate', 0, -1, -3, .7); }
  function clear() {
    for (const e of foes) { e.on = false; } for (const s of shots) s.on = false; for (const s of eggsL) s.on = false; for (const b of booms) b.t = -1; gift.on = false; queue.length = 0;
    for (const c of dead) { c.on = false; c.body = null; } for (const b of bombs) { b.on = false; b.body = null; } for (const p of things) p.body = null; phys.clear();
  }
  function plan(n) {
    const i = n <= WAVES.length ? n - 1 : 5 + (n - 6) % 5, [name, mix] = WAVES[i], more = n > WAVES.length ? 1 + (n - WAVES.length) * .12 : 1;
    title = name; queue.length = 0; if (mix.boss) { queue.push('boss'); } else for (const k in mix) for (let j = 0; j < Math.round(mix[k] * more); j++) queue.push(k);
    if (!mix.boss) for (let j = queue.length - 1; j > 0; j--) { const k = Math.random() * (j + 1) | 0; [queue[j], queue[k]] = [queue[k], queue[j]]; }
    cap = Math.min(9, 2 + Math.ceil(n * .55)); gap = Math.max(.55, 1.75 - n * .11);
  }
  function nextWave() {
    wave++; plan(wave); mode = 'fight'; nuts3 = 3; spawnAt = 1.5; giftAt = wave > 1 || hp < 60 ? rnd(5, 9) : 1e9;
    if (Math.abs(wrap(lookYaw - front)) > .9) front = lookYaw;                // the player turned round: the front moves with them
    for (const p of things) if (!p.body) put(p, world ? 6 + Math.random() * 2 : .5);         // broken props come back from the sky
    onEvent({ type:'wave', n:wave, title, bombs:3 }); tellLeft();
  }
  function put(p, up) {
    const d = p.d, y = FLOOR + d.half[1] + .004 + p.up + up; p.body = phys.add(p.type, d.shape[0], d.shape[1], d.mass, p.x, y, p.z, { sleep:!up, angular:p.type === 'tuk' ? .5 : .25 }); phys.turn(p.body, p.ry);
    p.hp = d.hp || 1e9; p.fuse = -1; p.flash = 0; p.hitAt = 0; p.rise = p.lying = 0; p.body.onThud = thud; p.body.owner = p;
  }
  function thud(b, v) { if (T - thudAt < .07) return; thudAt = T; sound('crate', b.position.x, b.position.y, b.position.z, Math.min(.8, v * .09), b.owner?.type === 'tuk' ? .7 : b.owner?.type === 'gas' ? 1.5 : 1.1); }
  function spawn() {
    const e = foes.find(f => !f.on); if (!e || !queue.length) return; const type = queue.pop(), F = FOES[type], n = wave, tough = type === 'boss' ? 1 + (Math.floor(n / 5) - 1) * .55 : Math.min(2.8, 1 + (n - 1) * .085);
    // Mostly ahead, never more than 100 degrees to the side, and early waves stay close to the middle.
    const reach = Math.min(1.74, .42 + n * .17), a = front + (Math.random() < .62 ? rs(.55) * Math.min(1, reach) : rs(reach));
    Object.assign(e, { on:true, gone:false, type, F, s:F.s, hp:F.hp * tough, max:F.hp * tough, t:0, x:0, y:0, z:0, vx:0, vy:0, vz:0, yaw:0, roll:0, lean:0, stun:0, flash:0, cd:rnd(1.4, 2.6), charge:0, shotsLeft:0, state:'come', phase:rnd(0, 6), dir:Math.random() < .5 ? -1 : 1, ang:a, rad:6, alt:0, run:0, flap:0, hop:0, hopV:0, say:rnd(.4, 1.6), diedAt:-1, tele:0, weak:0, level:0, step:0, push:0, keep:false, bites:0, jx:0, jy:0, jt:0, t2:0, lx:0, ly:0, lz:0 });
    if (F.fly) {
      const far = Math.min(world ? 13 : 10, place.free(a) - .4); e.x = Math.sin(a) * far; e.z = -Math.cos(a) * far; e.y = rnd(3.5, 5.5); if (far < 9) e.y = 7;
      e.rad = rnd(4.8, 7.6) + (type === 'heavy' ? 1 : 0); e.alt = rnd(-.15, 1.9); if (type === 'crow') sound('crow', e.x, 0, e.z, .8, 1.5); else sound('drone', e.x, 0, e.z, .5, type === 'heavy' ? .7 : type === 'mozzie' ? 2.4 : 1);
      if (type === 'mozzie') { e.y = rnd(-.4, 1.6); e.rad = Math.min(far, 8); }
    } else if (type === 'boss') {
      place.ground(front, 9, V); e.x = V.x; e.z = V.z; e.y = 14; e.ang = Math.atan2(V.x, -V.z); e.rad = Math.hypot(V.x, V.z); e.state = 'drop'; e.weak = 1; audio?.play?.('crow', { volume:1, rate:.55, pan:pan(e.x, e.z) });
    } else { place.ground(a, world ? rnd(10, 12.5) : rnd(8.5, 11), V); e.x = V.x; e.y = FLOOR; e.z = V.z; sound('cluck', e.x, 0, e.z, .8, type === 'punchi' ? 1.5 : 1); if (Math.random() < .3) sound('crow', e.x, 0, e.z, .5, type === 'punchi' ? 1.4 : 1); }
    e.yaw = Math.atan2(-e.x, -e.z); if (type !== 'boss' && type !== 'mozzie' && type !== 'crow') { W.set(e.x, e.y + (F.fly ? 0 : .8 * e.s), e.z); if (F.fly) fx.portal?.(W, 1.15 * e.s); else { W.y = e.y; fx.arrive?.(W, 1.5 * e.s); } } if (!world && type !== 'boss') for (let i = 0; i < 7; i++) spark('puff', 'SMOKE', e.x + rs(.3), e.y + rnd(0, .7), e.z + rs(.3), rs(1.2), rnd(.2, 1), rs(1.2), rnd(.5, .9), .3, .9, 0xe9dcc4, .55, 2.5, -.2, 0, 1);
  }

  /* ---------- damage ---------- */
  /** A box from the sky was hit: health, armour, bullets or strong bullets. */
  function take(kind) {
    W.set(gift.x, gift.y, gift.z); if (kind === 0) { fx.heal?.(W, .9); hp = Math.min(100, hp + 35); onEvent({ type:'heal', hp }); } else fx.level?.(W, .6);
    if (kind === 1) armour = T + 15; if (kind === 2) nuts3 = 3; if (kind === 3) power = T + 10;
    onEvent({ type:'power', icon:kind, text:['Health', 'Armour, 15 seconds', 'Full bullets and bombs', 'Double damage, 10 seconds'][kind], ammo:kind === 2, bombs:3 });
  }
  function hurt(n, by) {
    if (mode !== 'fight') return; if (T < armour) n *= .4; if (T - lastHurt < .5) n *= .5; lastHurt = T;
    hp = Math.max(0, Math.round(hp - n)); onEvent({ type:'hurt', hp, by:FOES[by]?.name || by, amount:n });
    if (hp > 0) return;
    mode = 'over'; queue.length = 0; for (const s of shots) s.on = false; for (const s of eggsL) s.on = false; gift.on = false; for (const e of foes) e.charge = 0; 
    onEvent({ type:'over', score, kills, wave, text:OVER[by] || OVER.rooster });
  }
  function hit(e, dmg, part, dx, dy, dz, why = 'gun') {
    if (e.gone) return false; const F = e.F;
    e.hp -= dmg; e.flash = 1;
    const k = Math.min(3.2, dmg * .035) / (e.s * (F.fly ? 1 : 1.6));
    if (e.type === 'boss') { e.lean = Math.min(.12, e.lean + dmg * .0006); if (e.state === 'charge') e.push += dmg; }
    else { e.vx += dx * k; e.vz += dz * k; if (F.fly) { e.vy += dy * k + .2; e.roll += rs(.5); if (part === 'head' || dmg > e.max * .3) { e.charge = 0; e.cd = Math.max(e.cd, 1.1); if (e.state === 'screech') e.state = 'hover'; } } e.stun = Math.max(e.stun, part === 'head' ? .4 : dmg > 20 ? .2 : .08); }
    if (e.type === 'heavy') { W.set(e.x, e.y, e.z); fx.shield?.(W, .95 * e.s, Math.max(0, e.hp / e.max * 2 - 1)); if (e.hp < e.max * .5) fx.volt?.(W, .7 * e.s, 1); } else if (e.type === 'drone' && e.hp > 0) { W.set(e.x, e.y, e.z); fx.volt?.(W, .5 * e.s, 1); }
    if (e.hp > 0) return false;
    if (e.type === 'boss' && e.level < 2) return false;                     // phases end in thinkBoss
    kill(e, part, dx, dy, dz, why, dmg); return true;
  }
  function kill(e, part, dx, dy, dz, why, dmg) {
    const F = e.F, head = part === 'head', dive = e.state === 'dive'; e.gone = true; e.diedAt = frame; e.charge = 0;
    streak = T - streakAt < RATE ? streak + 1 : 1; streakAt = T; kills++;
    const points = Math.round((F.pts * (head ? 1.5 : 1) * (1 + (wave - 1) * .05) + (streak > 1 ? 25 * Math.min(streak, 10) : 0) + (dive ? 100 : 0)) / 5) * 5; score += points;
    const text = dive ? any(TEXT.dive) : why === 'bomb' ? any(TEXT.bomb) : why === 'blast' && e.type !== 'gas' && e.type !== 'boss' ? any(TEXT.blast) : why === 'prop' ? any(TEXT.prop) : head && e.type !== 'boss' && Math.random() < .6 ? any(F.fly && e.type !== 'mozzie' ? TEXT.eye : F.fly ? TEXT.mozzie : TEXT.head) : any(TEXT[e.type]);
    onEvent({ type:'kill', text, points, head, streak, score, kills, name:F.name }); tellLeft();
    if (e.type === 'boss') { e.state = 'die'; e.t = 0; sound('crow', e.x, 0, e.z, 1, .45); return; }
    e.on = false; e.keep = true;
    const c = dead.find(d => !d.on) || dead.reduce((a, b) => a.t > b.t ? a : b); if (c.body) phys.remove(c.body);
    const fat = F.fly, cy = fat ? e.y : e.y + .95 * e.s, big = Math.min(1.9, .75 + dmg / 90) * (why === 'gun' ? 1 : 1.15);
    c.on = true; c.t = 0; c.type = e.type; c.fly = fat; c.s = e.s; c.tint = F.tint; c.flop = 0; c.flopV = rs(8); c.pop = rnd(1.7, 2.5); c.smoke = 0;
    c.body = fat ? phys.add('fly' + e.type, 'box', e.type === 'mozzie' ? [.3 * e.s, .3 * e.s, .1 * e.s] : [.42 * e.s, .16 * e.s, .1 * e.s], 7 * e.s, e.x, cy, e.z, { angular:.15, bounce:true }) : phys.add('bird' + e.s, 'box', [.3 * e.s, .62 * e.s, .2 * e.s], 14 * e.s, e.x, Math.max(cy, FLOOR + .65 * e.s), e.z, { angular:.12, bounce:true });
    phys.turn(c.body, e.yaw, e.lean, e.roll); c.body.onThud = thud;
    phys.kick(c.body, e.vx * .4 + dx * 4.2 * big, 2.6 * big + (head ? 1.8 : 0) + Math.max(0, dy) * 3, e.vz * .4 + dz * 4.2 * big, fat ? 7 : 9);
    // Most hits spin a bird over backwards, which is what everybody hopes for.
    c.body.angularVelocity.x += dz * 6 * big; c.body.angularVelocity.z -= dx * 6 * big;
    W.set(e.x, cy, e.z);
    if (fat) { sound(e.type === 'crow' ? 'crow' : 'laser', e.x, e.y, e.z, .5, e.type === 'crow' ? 2.2 : .5); fx.impact?.(W, 'metal'); if (e.type === 'drone' || e.type === 'heavy') fx.volt?.(W, 1.1 * e.s, 5); if (e.type === 'crow') for (let i = 0; i < 26; i++) spark('feather', 'TUMBLE', e.x, e.y, e.z, rs(4), rnd(-.5, 4), rs(4), rnd(1.2, 2.6), rnd(.1, .19), .08, i % 4 ? 0x3a4048 : 0x8d99a5, 1, 2.2, 3.5, 0, rs(9)); }
    else { sound('cluck', e.x, 0, e.z, 1, e.type === 'punchi' ? 1.7 : 1.25); fx.feathers?.(W, e.type === 'punchi' ? 10 : 18); }
    if (e.type === 'gas') boom(e.x, FLOOR + 1.9 * e.s, e.z, .04, PROP.gas.boom, 'blast');
  }
  /** Explosions are queued so that chains roll through the street instead of happening at once. */
  function boom(x, y, z, delay, [radius, dmg, power, size], why) { const b = booms.find(b => b.t < 0); if (!b) return; b.t = delay; b.x = x; b.y = y; b.z = z; b.radius = radius; b.dmg = dmg; b.power = power; b.size = size; b.why = why; }
  function explode(x, y, z, radius, dmg, power, size, why) {
    if (size) { W.set(x, y, z); fx.explosion?.(W, size); sound('boom', x, y, z, .55 + size * .3, rnd(.9, 1.1)); }
    let hits = 0, killed = 0, name = '';
    for (const e of foes) {
      if (!e.on || e.gone) continue; const cy = e.F.fly ? e.y : e.y + 1 * e.s, dx = e.x - x, dy = cy - y, dz = e.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), reach = d - .45 * e.s; if (reach > radius) continue;
      const i = 1 / Math.max(.2, d); hits++; if (hit(e, dmg * (1 - .6 * Math.max(0, reach) / radius) * (e.type === 'boss' ? .9 : 1), 'body', dx * i, dy * i, dz * i, why)) killed++; name = e.F.name;
    }
    for (const p of things) {
      if (!p.body) continue; const b = p.body.position, d = Math.hypot(b.x - x, b.y - y, b.z - z); if (d > radius + .3) continue;
      if (p.d.boom && p.fuse < 0) p.fuse = .1 + d * .07 + Math.random() * .08; else if (p.type === 'crate' && d < radius * .6 && size) p.hp -= dmg * .5;
    }
    phys.blast(x, y, z, radius * 1.35, power);
    for (const s of shots) if (s.on && Math.hypot(s.x - x, s.y - y, s.z - z) < radius) s.on = false;
    for (const s of eggsL) if (s.on && Math.hypot(s.x - x, s.y - y, s.z - z) < radius) breakEgg(s, false);
    EX.hits = hits; EX.killed = killed; EX.name = name; return EX;
  }
  const points8 = Array.from({ length:8 }, () => new THREE.Vector3()); points8.i = 0;          // returned hit points are reused: copy them to keep them
  const EX = { hits:0, killed:0, name:'' };
  function breakEgg(s, scored) { s.on = false; W.set(s.x, s.y, s.z); fx.egg?.(W); sound('hit', s.x, s.y, s.z, .7, .8); if (scored) score += 25; }
  function breakCrate(p) {
    const b = p.body.position; W.set(b.x, b.y, b.z); fx.impact?.(W, 'dust'); for (let i = 0; i < 16; i++) spark('chip', 'SOLID', b.x, b.y, b.z, rs(3), rnd(1, 5), rs(3), rnd(.8, 1.6), .09, .07, i % 2 ? 0x8a5a30 : 0xb98350, 1, .3, 9.8, 0, rs(12));
    sound('crate', b.x, b.y, b.z, 1, .9); phys.remove(p.body); p.body = null; score += 10;
    if (hp < 100 && mode !== 'over' && Math.random() < .3) { hp = Math.min(100, hp + 8); onEvent({ type:'heal', hp, text:'Fish bun in the box. Still warm.' }); }
  }

  /* ---------- shooting ---------- */
  /** Ray against the upright plane an enemy stands in, then 2D shapes traced from the art. */
  function test(e, o, d, H) {
    const F = e.F, nx = Math.sin(e.yaw), nz = Math.cos(e.yaw), dn = d.x * nx + d.z * nz; if (dn > -.05) return false;
    const t = ((e.x - o.x) * nx + (e.z - o.z) * nz) / dn; if (t < .05 || t > H.t) return false;
    const px = o.x + d.x * t, py = o.y + d.y * t, pz = o.z + d.z * t, s = e.s; let u = ((px - e.x) * nz - (pz - e.z) * nx) / s, v = (py - e.y) / s, part = null; const a = (.012 + t * .0045) / s;
    if (Math.abs(u) > 1.1 + a || v < -.6 || v > 2.6) return false;
    if (F.fly) {
      const c = Math.cos(-e.roll), q = Math.sin(-e.roll), ru = u * c - v * q; v = u * q + v * c; u = ru;
      const eye = EYES[e.type], g = (e.type === 'crow' ? .1 : e.type === 'mozzie' ? .14 : .115) + a, ex = u - eye[0], ey = v - eye[1]; if (ex * ex + ey * ey < g * g) part = 'head';
      else if (e.type === 'crow') { if ((u / (.22 + a)) ** 2 + ((v + .12) / (.38 + a)) ** 2 < 1) part = 'body'; else if (segDist2(u, v, -.7, .16, .7, .16) < (.17 + a) ** 2) part = 'limb'; }
      else if (e.type === 'mozzie') { if ((u / (.24 + a)) ** 2 + ((v + .02) / (.42 + a)) ** 2 < 1) part = 'body'; else if (segDist2(u, v, -.6, .35, .6, .35) < (.16 + a) ** 2) part = 'limb'; }
      else if ((u / (.27 + a)) ** 2 + (v / (.2 + a)) ** 2 < 1) part = 'body'; else if ((u / (.53 + a)) ** 2 + ((v - .01) / (.25 + a)) ** 2 < 1) part = 'limb';
    } else {
      const hr = .2 + a, hd = segDist2(u, v, 0, 1.5, 0, 1.72);
      if (e.type === 'gas' && Math.abs(u) < .26 + a && v > 1.86 && v < 2.55 + a) part = 'tank';
      else if (e.weak && u * u / ((.17 + a) ** 2) + (v - .95) ** 2 / ((.24 + a) ** 2) < 1) part = 'tank';
      else if (hd < hr * hr) part = 'head'; else if (segDist2(u, v, 0, .82, 0, 1.12) < (.4 + a) ** 2) part = 'body';
      else if (e.type === 'gas') { if (segDist2(Math.abs(u), v, .36, 1.2, .5, 1.95) < (.13 + a) ** 2 || segDist2(Math.abs(u), v, .24, .08, .2, .5) < (.11 + a) ** 2) part = 'limb'; }
      else { const w = 1.22 - Math.sin(e.flap) * -.55, g = (.12 + a) ** 2; if (segDist2(u, v, -.36, 1.2, -.84, w - .55) < g || segDist2(u, v, .36, 1.2, .84, w - .55) < g || segDist2(u, v, -.24, .08, -.2, .5) < (.11 + a) ** 2 || segDist2(u, v, .24, .08, .2, .5) < (.11 + a) ** 2) part = 'limb'; }
    }
    if (!part) return false; H.t = t; H.part = part; H.e = e; H.what = 'foe'; return true;
  }
  const H = { t:0, part:null, e:null, what:'', at:null };
  function trace(o, d) {
    H.t = 1e9; H.part = null; H.e = null; H.what = ''; H.at = null; const wall = place.ray(o, d); if (wall < 60) { H.t = wall; H.what = 'wall'; }
    for (const e of foes) if ((e.on && !e.gone && e.state !== 'die') || (e.keep && e.diedAt === frame)) test(e, o, d, H);
    for (const p of things) { if (!p.body) continue; const b = p.body.position, h = p.d.half, r = h[0] + h[1]; if (raySphere(o, d, b.x, b.y, b.z, r) < 0) continue; const t = rayBody(o, d, p.body, h[0], h[1], h[2]); if (t > .1 && t < H.t) { H.t = t; H.what = 'prop'; H.at = p; } }
    for (const s of shots) if (s.on) { const l = Math.hypot(s.x - o.x, s.y - o.y, s.z - o.z), t = raySphere(o, d, s.x, s.y, s.z, .2 + l * .018); if (t >= 0 && t < H.t) { H.t = t; H.what = 'bolt'; H.at = s; } }
    for (const s of eggsL) if (s.on) { const l = Math.hypot(s.x - o.x, s.y - o.y, s.z - o.z), t = raySphere(o, d, s.x, s.y, s.z, .24 + l * .016); if (t >= 0 && t < H.t) { H.t = t; H.what = 'egg'; H.at = s; } }
    if (gift.on) { const t = raySphere(o, d, gift.x, gift.y + .1, gift.z, .52); if (t >= 0 && t < H.t) { H.t = t; H.what = 'gift'; } }
    return H.what;
  }
  function shoot({ origin:o, dir:d, gun:g }) {
    if (disposed) return null; const what = trace(o, d); let part = 'prop', name = '', killed = false;
    if (g.boom && (!what || H.t > g.range * 1.6)) { H.t = Math.min(H.t, g.range); H.what = 'air'; }                // the rocket bursts on its own
    if (!H.what) {
      for (const c of dead) if (c.on && c.body) { const b = c.body.position, t = raySphere(o, d, b.x, b.y, b.z, .42 * c.s + .1); if (t >= 0) { phys.kick(c.body, d.x * 2.5, 3.4, d.z * 2.5, 8); if (!c.fly) { W.set(b.x, b.y, b.z); fx.feathers?.(W, 4); } return result(o, d, t, 'prop', c.fly ? 'scrap metal' : 'dead chicken', false); } }
      return null;
    }
    const t = H.t, e = H.e, at = H.at; HIT.copy(d).multiplyScalar(t).add(o);
    if (H.what === 'foe') {
      let p = H.part === 'tank' ? 'head' : H.part, dmg = damage(g, p, t) * (T < power ? 2 : 1); name = e.F.name; part = p;
      if (e.gone) { const c = dead.reduce((a, b) => (b.on && (!a || b.t < a.t) ? b : a), null); if (c?.body) phys.kick(c.body, d.x * .7, .5, d.z * .7, 2); }   // rest of the same shotgun blast
      else if (H.part === 'tank' && e.type === 'gas') { killed = hit(e, 999, 'head', d.x, d.y, d.z, 'gun'); }
      else { if (H.part === 'tank') { dmg *= 1.35; spark('streak', 'ADD', HIT.x, HIT.y, HIT.z, rs(2), rnd(1, 4), rs(2), .4, .03, .01, 0xffd060, 1, 1, 9, .05); } else if (e.type === 'boss' && p !== 'head') dmg *= .7; killed = hit(e, dmg, p, d.x, d.y, d.z); }
    } else if (H.what === 'prop') { name = at.type; shotProp(at, d, damage(g, 'body', t), HIT); }
    else if (H.what === 'bolt') { at.on = false; score += 25; part = 'body'; name = 'laser'; fx.impact?.(HIT, 'spark'); sound('hit', at.x, at.y, at.z, .6, 1.5); }
    else if (H.what === 'egg') { breakEgg(at, true); part = 'body'; name = 'egg'; }
    else if (H.what === 'gift') { gift.on = false; score += 50; part = 'body'; name = 'gift'; killed = true; take(gift.kind || 0); }
    else name = H.what === 'air' ? 'air' : HIT.y < FLOOR + .05 ? 'road' : 'wall';
    if (g.boom) { const x = HIT.x - d.x * .15, y = HIT.y - d.y * .15, z = HIT.z - d.z * .15, r = explode(x, y, z, 2.5, g.dmg * 1.05, 6, 0, 'gun'); if (r.hits && part === 'prop') { part = 'body'; name = r.name; } killed ||= r.killed > 0; }
    else if (g.chicken && H.what === 'foe' && e.on && !e.gone && e.type !== 'boss') { e.stun = Math.max(e.stun, .45); e.roll += rs(.8); if (Math.random() < .4) sound('cluck', e.x, 0, e.z, .9, 1.4); }
    const r = result(o, d, t, part, name, killed); r.fly = H.what === 'foe' && !!e.F.fly; return r;
  }
  function result(o, d, t, part, name, killed) { const point = points8[points8.i = (points8.i + 1) % 8].copy(d).multiplyScalar(t).add(o); last.point.copy(point); last.dist = t; last.name = name; return { point, dist:t, part, name, killed }; }
  function shotProp(p, d, dmg, at) {
    p.flash = .7; const b = p.body, k = Math.min(3, dmg * .05) * Math.pow(10 / p.d.mass, .5);
    if (p.type === 'tuk') { if (T - p.hitAt > .25) { p.hitAt = T; phys.kick(b, d.x * .5, 1.9 + Math.random() * .8, d.z * .5, .5); b.angularVelocity.z += rs(1.1); sound('crate', b.position.x, 0, b.position.z, .7, 1.4); } return; }
    phys.kick(b, d.x * k, k * .5, d.z * k, k * 1.4); p.hp -= dmg; sound('crate', at.x, at.y, at.z, .35, p.type === 'crate' ? 1 : 1.9);
    if (p.d.boom && p.hp <= 0 && p.fuse < 0) { p.fuse = p.type === 'gas' ? .42 : .06; if (p.type === 'gas') phys.kick(b, rs(1), 4.2, rs(1), 14); }          // a leaking cylinder takes off first
  }
  /** A three-wheeler lying on its side gets up by itself and hops back to its parking place. */
  function upright(p, dt) {
    const b = p.body, q = b.quaternion, up = 1 - 2 * (q.x * q.x + q.z * q.z);
    if (p.rise > 0) { p.rise -= dt; const a = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z)), k = ease(9, dt), s = Math.sin(a / 2), c = Math.cos(a / 2), f = q.y * s + q.w * c < 0 ? -1 : 1; q.x *= 1 - k; q.z *= 1 - k; q.y += (s * f - q.y) * k; q.w += (c * f - q.w) * k; q.normalize(); b.angularVelocity.set(0, 0, 0); return; }
    if (up > .8 || b.velocity.length() > .7) { p.lying = 0; return; }
    if ((p.lying = (p.lying || 0) + dt) > 1.4) { p.lying = 0; p.rise = .75; const x = p.x - b.position.x, z = p.z - b.position.z; phys.kick(b, clamp(x * 1.2, -3.5, 3.5), 4.3, clamp(z * 1.2, -3.5, 3.5)); sound('crate', b.position.x, 0, b.position.z, .8, .8); }
  }
  function throwBomb() {
    if (mode !== 'fight' && mode !== 'break' || nuts3 <= 0 || disposed) return false; const b = bombs.find(b => !b.on); if (!b) return false;
    nuts3--; FWD.set(0, 0, -1).applyQuaternion(cam.quaternion); V.set(.22, -.25, -.55).applyQuaternion(cam.quaternion).add(cam.position);
    b.on = true; b.t = 0; b.body = phys.add('nut', 'ball', [.12], 2.2, V.x, V.y, V.z, { bounce:true, linear:.02, angular:.2 });
    phys.kick(b.body, FWD.x * 9.2, FWD.y * 9.2 + 3.1, FWD.z * 9.2, 9); b.body.onThud = (q, v) => sound('bounce', q.position.x, q.position.y, q.position.z, Math.min(1, .25 + v * .1)); return true;
  }
  function aim(camera = cam) {
    if (T - aimAt < .09 && T >= aimAt) return aimKind; aimAt = T; if (mode === 'over') return aimKind = null;
    FWD.set(0, 0, -1).applyQuaternion(camera.quaternion); trace(camera.position, FWD); return aimKind = H.what === 'foe' ? (H.part === 'head' || H.part === 'tank' ? 'head' : 'body') : H.what === 'bolt' || H.what === 'egg' || H.what === 'gift' ? 'body' : null;
  }

  /* ---------- enemy brains ---------- */
  function fire(e) {
    const s = shots.find(s => !s.on); if (!s) return; eye(e, V); const sp = Math.min(8.2, 4.9 + wave * .16), l = V.length(); s.on = true; s.t = 0; s.x = V.x; s.y = V.y; s.z = V.z; s.by = e.type; s.dmg = e.F.dmg * (1 + Math.min(.6, wave * .025));
    V.multiplyScalar(-sp / l); s.vx = V.x; s.vy = V.y; s.vz = V.z; s.life = l / sp; sound('laser', e.x, e.y, e.z, .8, e.type === 'heavy' ? .75 : 1); e.vx += e.x / l * 1.2; e.vz += e.z / l * 1.2;
  }
  function eye(e, out) { const [X, Y0, Z] = EYES[e.type]; return out.set(X * e.s, Y0 * e.s, Z * e.s).applyQuaternion(Q.setFromEuler(E.set(e.lean, e.yaw, e.roll, 'YXZ'))).add(EP.set(e.x, e.y, e.z)); }
  function thinkDrone(e, dt) {
    const calm = mode === 'over', look = seen(e.x, e.z, .3);
    if (e.t > 2.2) e.state = 'hover';
    const a = e.ang + Math.sin(e.t * (.42 + e.phase * .03) + e.phase) * (.2 + Math.min(.3, wave * .03)) * e.dir, r = Math.max(3.4, Math.min(e.rad + Math.sin(e.t * .7 + e.phase) * .7, place.free(a) - .8)), y = clamp(e.alt + Math.sin(e.t * 1.3 + e.phase * 2) * .35, FLOOR + .8, 2.6);
    const tx = Math.sin(a) * r, tz = -Math.cos(a) * r, k = e.stun > 0 ? 1 : e.state === 'hover' ? 5 : 2.4, damp = Math.exp(-dt * (e.state === 'hover' ? 2.6 : 1.9));
    e.vx = (e.vx + (tx - e.x) * k * dt) * damp; e.vy = (e.vy + (y - e.y) * k * dt) * damp; e.vz = (e.vz + (tz - e.z) * k * dt) * damp;
    e.x += e.vx * dt; e.y = Math.max(FLOOR + .4, e.y + e.vy * dt); e.z += e.vz * dt;
    const side = e.vx * Math.cos(e.yaw) - e.vz * Math.sin(e.yaw); e.roll += (clamp(-side * .16, -.5, .5) - e.roll) * ease(e.stun > 0 ? 1.5 : 6, dt); if (calm) e.roll = Math.sin(T * 6 + e.phase) * .6;
    if (calm || e.state !== 'hover' || e.stun > 0) return;
    if (e.charge > 0) {
      const need = (e.type === 'heavy' ? 1.25 : 1.05) * (look ? 1 : 1.55) * Math.max(.72, 1.1 - wave * .03); e.charge += dt / need;
      if (e.charge >= 2) { fire(e); if (e.F.burst && ++e.shotsLeft < e.F.burst) e.charge = 1.72; else { e.charge = 0; e.shotsLeft = 0; e.cd = rnd(2.6, 4.6) * Math.max(.62, 1.05 - wave * .035); } }
    } else if ((e.cd -= dt * (look ? 1 : .55)) <= 0 && charging < 1 + (wave > 3) + (wave > 8)) { e.charge = 1; e.shotsLeft = 0; charging++; sound('laser', e.x, e.y, e.z, .3, .45); }
  }
  const steer = (e, x, y, z, k, drag, dt) => { const d = Math.exp(-dt * drag); e.vx = (e.vx + (x - e.x) * k * dt) * d; e.vy = (e.vy + (y - e.y) * k * dt) * d; e.vz = (e.vz + (z - e.z) * k * dt) * d; e.x += e.vx * dt; e.y = Math.max(FLOOR + .3, e.y + e.vy * dt); e.z += e.vz * dt; };
  const bank = (e, dt, k = .13) => { const side = e.vx * Math.cos(e.yaw) - e.vz * Math.sin(e.yaw); e.roll += (clamp(-side * k, -.7, .7) - e.roll) * ease(7, dt); };
  /** Circles high, screeches, then dives at the player's face. */
  function thinkCrow(e, dt) {
    e.run += dt * (e.state === 'screech' ? 24 : e.state === 'dive' ? 5 : 9);
    if (e.state === 'dive') {
      const T1 = Math.max(1.05, 1.5 - wave * .03); e.t2 += dt / T1; const k = Math.min(1, e.t2), q = k * k * (1.6 - .6 * k); e.x = e.lx * (1 - q); e.z = e.lz * (1 - q); e.y = e.ly * (1 - q) - .75 * Math.sin(Math.PI * Math.min(1, q)) + .05; e.lean = .75; e.flap = -.35 + Math.sin(e.run * 6) * .08; e.roll += (0 - e.roll) * ease(6, dt);
      if (q > .87) { const l = Math.hypot(e.lx, e.lz) || 1; e.state = 'hover'; e.cd = rnd(3.2, 4.8); e.vx = e.lx / l * 9 + rs(4); e.vz = e.lz / l * 9; e.vy = 8; e.lean = -.3; for (let i = 0; i < 8; i++) spark('feather', 'TUMBLE', e.x, e.y, e.z, rs(2), rnd(0, 2), rs(2), rnd(.8, 1.6), .05, .04, 0x3a4048, 1, 2, 3, 0, rs(9)); if (mode === 'fight') hurt(e.F.dmg * (1 + Math.min(.5, wave * .02)), 'crow'); }
      return;
    }
    const a = e.ang + Math.sin(e.t * .62 + e.phase) * .5 * e.dir, r = Math.min(7.6, place.free(a) - .9), y = 2.35 + Math.sin(e.t * .9 + e.phase) * .5;
    if (e.state === 'screech') { steer(e, e.x, e.y + .3, e.z, 2, 4, dt); e.flap = .5 + Math.sin(e.run) * .5; e.lean = -.35; if ((e.tele -= dt) <= 0) { e.state = 'dive'; e.t2 = 0; e.lx = e.x; e.ly = e.y; e.lz = e.z; sound('throw', e.x, 0, e.z, 1, .7); } return; }
    steer(e, Math.sin(a) * r, y, -Math.cos(a) * r, e.stun > 0 ? 1 : 4, 2.2, dt); bank(e, dt, .2); e.flap = e.stun > 0 ? 1.1 : Math.sin(e.run) * .75; e.lean += (.1 - e.lean) * ease(5, dt);
    if (mode === 'over' || e.t < 1.8 || e.stun > 0) return; const look = seen(e.x, e.z, .3);
    if ((e.cd -= dt * (look ? 1 : .5)) <= 0 && diving < 1 + (wave > 6)) { diving++; e.state = 'screech'; e.tele = look ? .9 : 1.4; sound('crow', e.x, 0, e.z, 1, 1.8); }
  }
  /** Tiny, jumpy, annoying. Comes close, stings three times, backs off. */
  function thinkMozzie(e, dt) {
    if ((e.jt -= dt) < 0) { e.jt = rnd(.22, .5); const near = e.rad < 2.2 ? .24 : .42; e.jx = rs(near); e.jy = rs(e.rad < 2.2 ? .3 : .75); }
    if ((e.say -= dt) < 0) { e.say = .42; sound('drone', e.x, e.y, e.z, e.rad < 3 ? .42 : .2, 2.6); }
    if (e.stun <= 0 && mode === 'fight') { if (e.rad > 1.6) e.rad -= dt * (1.6 + Math.min(.5, wave * .03)); e.ang += wrap(lookYaw - e.ang) * Math.min(1, dt * .35); }
    const a = e.ang + e.jx; steer(e, Math.sin(a) * e.rad, clamp(.15 + e.jy, FLOOR + .6, 2), -Math.cos(a) * e.rad, e.stun > 0 ? 3 : 22, 4.2, dt); bank(e, dt, .16); e.lean = .15;
    if (mode !== 'fight' || e.rad > 1.7 || e.stun > 0) return;
    if ((e.cd -= dt) <= 0) { e.cd = .95; e.flash = .5; hurt(e.F.dmg, 'mozzie'); sound('hit', e.x, e.y, e.z, .6, 2); e.hp = Math.min(e.max * 1.5, e.hp + 4); if (++e.bites >= 3) { e.bites = 0; e.rad = rnd(4.6, 6); e.vx += Math.sin(a) * 6; e.vz -= Math.cos(a) * 6; e.cd = 1.2; } }
  }
  function thinkRooster(e, dt) {
    const d = Math.hypot(e.x, e.z) || 1, F = e.F, calm = mode === 'over'; e.run += dt * (e.stun > 0 ? 3 : F.speed * 5.4 / Math.max(.5, e.s * 1.5));
    if ((e.say -= dt) < 0) { e.say = rnd(1.1, 2.6); sound('cluck', e.x, 0, e.z, .55, e.type === 'punchi' ? 1.6 : e.type === 'gas' ? .8 : 1); }
    if (e.hop > 0 || e.hopV > 0) { e.hopV -= 9 * dt; e.hop = Math.max(0, e.hop + e.hopV * dt); if (!e.hop) e.hopV = 0; }
    if (calm) { if (!e.hop) e.hopV = rnd(1.6, 2.6); e.flap = Math.sin(T * 22 + e.phase) * .9; e.y = FLOOR + e.hop; return; }
    if (e.state === 'leap') {
      e.t2 += dt; const k = Math.min(1, e.t2 / .5); e.x = e.lx * (1 - k * .72); e.z = e.lz * (1 - k * .72); e.y = FLOOR + (1.45 - e.s * 1.2) * Math.sin(k * Math.PI * .5); e.flap = Math.sin(T * 40) * 1; e.lean = -.35;
      if (k >= 1) { e.on = false; e.gone = true; W.set(e.x * 1.3, -.25, e.z * 1.3); fx.feathers?.(W, 26); fx.explosion?.(W, e.type === 'gas' ? .7 : .35); sound('boom', e.x, 0, e.z, e.type === 'gas' ? .8 : .45, 1.3); sound('cluck', e.x, 0, e.z, 1, 1.3); hurt(F.dmg * (1 + Math.min(.5, wave * .02)), e.type); tellLeft(); }
      return;
    }
    const ix = -e.x / d, iz = -e.z / d, sp = F.speed * (1 + Math.min(.45, wave * .025)) * (e.stun > 0 ? .1 : 1), z = Math.sin(e.t * 2.1 + e.phase) * (e.type === 'gas' ? .25 : .75) * Math.min(1, d / 5);
    let tx = ix * sp - iz * z * sp, tz = iz * sp + ix * z * sp;
    for (const p of things) { if (!p.body) continue; const b = p.body.position, qx = e.x - b.x, qz = e.z - b.z, r = p.type === 'tuk' ? 1.75 : .85, l = Math.hypot(qx, qz); if (l < r && l > .01) { const f = (1 - l / r) * 6; tx += (qx / l) * f + iz * f * .5 * e.dir; tz += (qz / l) * f - ix * f * .5 * e.dir; if (!e.hop && Math.random() < .08) e.hopV = 2.6; } }
    for (const o of foes) if (o !== e && o.on && !o.F.fly) { const qx = e.x - o.x, qz = e.z - o.z, l = Math.hypot(qx, qz), r = (e.s + o.s) * .75; if (l < r && l > .01) { tx += qx / l * 1.6; tz += qz / l * 1.6; } }
    const g = ease(5, dt); e.vx += (tx - e.vx) * g; e.vz += (tz - e.vz) * g; e.x += e.vx * dt; e.z += e.vz * dt; if (e.x < place.minX) e.x = place.minX; e.y = FLOOR + e.hop + Math.abs(Math.sin(e.run)) * .07 * e.s;
    e.flap = e.stun > 0 ? .9 : Math.sin(e.run * 1.35 + e.phase) * .55 + .25; e.lean += ((e.stun > 0 ? -.35 : .16) - e.lean) * ease(9, dt); e.roll += (Math.sin(e.run) * .12 - e.roll) * ease(10, dt);
    if (d < 2.15) { e.state = 'leap'; e.t2 = 0; e.lx = e.x; e.lz = e.z; sound('crow', e.x, 0, e.z, .6, 1.6); }
  }
  function lob(e, i, n, time) {
    const s = eggsL.find(s => !s.on); if (!s) return; const side = i % 2 ? 1 : -1, sy = Math.sin(e.yaw), cy = Math.cos(e.yaw), u = side * .8 * e.s; s.on = true; s.t = 0; s.x = e.x + u * cy + .3 * sy; s.y = e.y + 1.35 * e.s; s.z = e.z - u * sy + .3 * cy; s.T = time + i * .22; s.spin = rs(9);
    s.g = 4.6; s.vx = -s.x / s.T; s.vz = -s.z / s.T; s.vy = (-.12 - s.y + .5 * s.g * s.T * s.T) / s.T; sound('throw', s.x, 0, s.z, .8, .9);
  }
  function thinkBoss(e, dt) {
    const d = Math.hypot(e.x, e.z) || 1, third = e.max / 3; e.run += dt * 3.4; e.lean *= Math.exp(-dt * 5); e.weak = 1; e.roll = Math.sin(e.run * .5) * .05;
    if (e.state === 'die') {
      e.weak = 0; e.flap = Math.sin(T * 30); e.roll = Math.sin(T * 24) * .12; e.lean = -Math.min(1.25, e.t * .55);
      if ((e.cd -= dt) < 0 && e.t < 1.9) { e.cd = .24; W.set(e.x + rs(1), FLOOR + rnd(.6, 3.4), e.z + rs(1)); fx.explosion?.(W, .5); fx.feathers?.(W, 14); sound('boom', e.x, 0, e.z, .4, 1.5); }
      if (e.t > 2.1) { e.on = false; W.set(e.x, FLOOR + 1.6, e.z); fx.feathers?.(W, 70); fx.confetti?.(W); W.y += 1.6; fx.fireworks?.(W); explode(e.x, FLOOR + 1.2, e.z, 5, 200, 10, 1.7, 'blast'); audio?.play?.('firework', { volume:1 }); place.flash?.(); }
      return;
    }
    if (mode === 'over') { e.flap = Math.sin(T * 16) * .9; e.y = FLOOR + Math.abs(Math.sin(T * 5)) * .5; return; }
    if (e.state === 'drop') { e.vy -= 16 * dt; e.y += e.vy * dt; e.flap = Math.sin(T * 34) * 1.1; if (e.y <= FLOOR) { e.y = FLOOR; e.vy = 0; e.state = 'stroll'; e.cd = 1.6; e.step = 0; W.set(e.x, FLOOR + .1, e.z); fx.impact?.(W, 'dust'); fx.feathers?.(W, 20); fx.shake?.(.8); sound('boom', e.x, 0, e.z, 1, .6); phys.blast(e.x, FLOOR, e.z, 7, 4.5); } return; }
    if (e.hp < e.max - third * (e.level + 1)) {                              // the cylinder goes, he gets angry, a fresh one appears from somewhere
      e.hp = Math.min(e.hp, e.max - third * (e.level + 1)); e.level++; if (e.level > 2) return; e.state = 'stun'; e.cd = 2.1; e.tele = 0; W.set(e.x + Math.sin(e.yaw) * .8, FLOOR + 1.9, e.z + Math.cos(e.yaw) * .8); fx.explosion?.(W, 1); fx.feathers?.(W, 40); sound('boom', e.x, 0, e.z, 1); sound('crow', e.x, 0, e.z, 1, .6);
      for (const s of eggsL) if (s.on) breakEgg(s, false); score += 300; for (let i = 0; i < 1 + e.level; i++) queue.push(e.level === 1 ? 'punchi' : i ? 'rooster' : 'crow'); if (hp < 70) giftAt = 1.2; tellLeft();
    }
    if (e.state === 'stun') { e.weak = 0; e.lean = -.22; e.roll = Math.sin(T * 5) * .22; e.flap = -.5 + Math.sin(T * 9) * .2; if ((e.cd -= dt) < 0) { e.state = 'stroll'; e.cd = .8; } return; }
    if (e.state === 'charge') {
      if (e.tele > 0) { e.tele -= dt; e.flap = 1.1; e.lean = .22; e.y = FLOOR + Math.abs(Math.sin(T * 14)) * .12; e.vz = 0; return; }
      const sp = 3.4 + Math.min(1.2, wave * .06); e.x -= e.x / d * sp * dt; e.z -= e.z / d * sp * dt; e.run += dt * 9; e.flap = Math.sin(e.run * 1.2) * .8; e.lean = .2; e.y = FLOOR + Math.abs(Math.sin(e.run)) * .16; if (Math.random() < dt * 5) sound('crate', e.x, 0, e.z, .7, .5);
      if (e.push > e.max * .085) { e.state = 'back'; score += 100; e.stun = 0; fx.feathers?.(W.set(e.x, FLOOR + 2.4, e.z), 26); sound('cluck', e.x, 0, e.z, 1, .6); }
      else if (d < 2.9) { e.state = 'back'; hurt(e.F.dmg, 'boss'); sound('boom', e.x, 0, e.z, .7, .8); fx.feathers?.(W.set(e.x * .5, 0, e.z * .5), 20); }
      return;
    }
    if (e.state === 'back') { const s = 4.2 * dt; e.x += e.x / d * s; e.z += e.z / d * s; e.lean = -.24; e.flap = Math.sin(T * 26); e.y = FLOOR + Math.abs(Math.sin(T * 9)) * .3; if (d > e.rad) { e.state = 'stroll'; e.cd = 1.2; e.ang = Math.atan2(e.x, -e.z); } return; }
    // Stroll left and right, throw, and once angry: charge.
    const a = e.ang + Math.sin(e.t * .5) * .34, r = Math.min(e.rad, place.free(a) - 1), g = ease(1.8, dt); e.x += (Math.sin(a) * r - e.x) * g; e.z += (-Math.cos(a) * r - e.z) * g; e.y = FLOOR + Math.abs(Math.sin(e.run)) * .1; e.flap = .2 + Math.sin(e.run) * .18;
    if (e.tele > 0) { e.tele -= dt; e.flap = 1.3; if (e.tele <= 0) { const n = [1, 2, 2][e.level] + (wave > 9 ? 1 : 0); for (let i = 0; i < n; i++) lob(e, i + e.step, n, 2.1 - e.level * .15); e.step++; e.cd = [2.2, 2.7, 2.3][e.level]; e.flap = -.9; } return; }
    if ((e.cd -= dt) < 0) { if (e.level > 0 && e.step >= 3 - (e.level > 1 ? 1 : 0)) { e.step = 0; e.state = 'charge'; e.tele = 1.15; e.push = 0; sound('crow', e.x, 0, e.z, 1, .7); } else { e.tele = .75; sound('cluck', e.x, 0, e.z, 1, .55); } }
  }

  /* ---------- frame ---------- */
  function look() { FWD.set(0, 0, -1).applyQuaternion(cam.quaternion); if (Math.hypot(FWD.x, FWD.z) > .15) lookYaw = Math.atan2(FWD.x, -FWD.z); }
  function tick(dt) {
    T += dt; look();
    if (mode === 'break') {
      if (wave && regen > 0) { const was = Math.floor(hp); const add = Math.min(regen, dt * 7); regen -= add; hp = Math.min(100, hp + add); if (Math.floor(hp) !== was) onEvent({ type:'heal', hp:Math.floor(hp) }); }
      if ((pause -= dt) <= 0) { hp = Math.floor(hp); nextWave(); }
    } else if (mode === 'fight') {
      let n = 0; for (const e of foes) if (e.on) n++;
      if (queue.length && n < cap + (queue[queue.length - 1] === 'boss' ? 9 : 0) && (spawnAt -= dt) <= 0) { spawn(); spawnAt = n < 2 ? gap * .55 : gap * rnd(.8, 1.3); }
      for (const e of foes) if (e.on) n = 9;                                  // counts the one that arrived just now
      if (!queue.length && !n) { mode = 'break'; pause = 4.2; regen = wave % 5 === 4 ? 40 : 18; if (wave % 5 === 0) audio?.play?.('firework', { volume:.7 }); score += 50 * wave; look(); W.set(Math.sin(lookYaw) * 5, .1, -Math.cos(lookYaw) * 5); fx.level?.(W, 1); }
      if ((giftAt -= dt) < 0 && !gift.on) { giftAt = 1e9; const a = front + rs(.25); gift.on = true; gift.t = 0; gift.dir = Math.random() < .5 ? -1 : 1; gift.a = a - gift.dir * .42; gift.y = 2.6; gift.kind = hp < 65 ? 0 : 1 + (Math.random() * 3 | 0); }
      if (streak && T - streakAt > RATE) streak = 0;
    }
    charging = diving = 0; for (const e of foes) if (e.on) { if (e.charge > 0) charging++; if (e.state === 'screech' || e.state === 'dive') diving++; }
    for (const e of foes) { if (!e.on) continue; e.t += dt; if (e.stun > 0) e.stun -= dt; e.flash = Math.max(0, e.flash - dt * 9); if (e.type === 'crow') thinkCrow(e, dt); else if (e.type === 'mozzie') thinkMozzie(e, dt); else if (e.F.fly) thinkDrone(e, dt); else if (e.type === 'boss') thinkBoss(e, dt); else thinkRooster(e, dt); const to = Math.atan2(-e.x, -e.z); e.yaw += wrap(to - e.yaw) * ease(9, dt); }
    for (const s of shots) { if (!s.on) continue; s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.t >= s.life - .07) { s.on = false; hurt(s.dmg, s.by); } }
    for (const s of eggsL) { if (!s.on) continue; s.t += dt; s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.t >= s.T - .1) { s.on = false; FWD.set(rs(.15), rs(.12), -.95).applyQuaternion(cam.quaternion).add(cam.position); fx.egg?.(FWD); audio?.play?.('hit', { rate:.6 }); hurt(5 + wave * .25, 'egg'); } }
    if (gift.on) { gift.t += dt; gift.a += gift.dir * dt * .1; gift.y -= dt * .3; const r = 5.6; gift.x = Math.sin(gift.a) * r; gift.z = -Math.cos(gift.a) * r; if (gift.y < FLOOR + .3) { gift.on = false; } }
    for (const b of booms) if (b.t >= 0 && (b.t -= dt) < 0) { b.t = -1; explode(b.x, b.y, b.z, b.radius, b.dmg, b.power, b.size, b.why); }
    for (const p of things) {
      if (!p.body) continue; const b = p.body.position; p.flash = Math.max(0, p.flash - dt * 7);
      if (p.fuse >= 0) { p.fuse -= dt; if (p.type === 'gas') spark('fire', 'ADD', b.x, b.y, b.z, rs(1), -1.5, rs(1), .3, .16, .34, 0xffa040, .8, 1, 0, 0, 3); if (p.fuse < 0) { const x = b.x, y = b.y, z = b.z; phys.remove(p.body); p.body = null; score += 15; explode(x, y, z, ...p.d.boom, 'blast'); continue; } }
      else if (p.hp <= 0 && p.type === 'crate') { breakCrate(p); continue; }
      if (p.type === 'tuk') upright(p, dt);
      // Flying furniture hurts.
      const v = p.body.velocity, sp = v.length(); if (sp > 4.2 && T - p.hitAt > .4) for (const e of foes) { if (!e.on || e.gone) continue; const cy = e.F.fly ? e.y : e.y + .9 * e.s; if (Math.hypot(e.x - b.x, cy - b.y, e.z - b.z) < p.d.half[0] + .4 * e.s) { p.hitAt = T; hit(e, sp * Math.min(26, 5 + p.d.mass * .35), 'body', v.x / sp, .3, v.z / sp, 'prop'); break; } }
    }
    for (const b of bombs) {
      if (!b.on) continue; b.t += dt; const p = b.body.position; let go = b.t > 1.75;
      if (!go && b.t > .12) for (const e of foes) if (e.on && !e.gone && Math.hypot(e.x - p.x, (e.F.fly ? e.y : e.y + .9 * e.s) - p.y, e.z - p.z) < .75 * Math.max(.8, e.s)) { go = true; break; }
      if (go) { const x = p.x, y = p.y, z = p.z; b.on = false; phys.remove(b.body); b.body = null; explode(x, y, z, 3.7, 240, 9, 1.35, 'bomb'); for (let i = 0; i < 16; i++) spark('chip', 'SOLID', x, y, z, rs(6), rnd(1, 6), rs(6), rnd(.9, 1.7), .08, .06, i % 2 ? 0xfff8ec : 0x5a3a20, 1, .3, 9.8, 0, rs(12)); }
    }
    for (const c of dead) {
      if (!c.on) continue; c.t += dt; const b = c.body, w = b.angularVelocity; c.flopV += (-c.flop * 60 + (w.x + w.z) * 7 - b.velocity.y * 6) * dt; c.flopV *= Math.exp(-dt * 2.5); c.flop = clamp(c.flop + c.flopV * dt, -1.4, 1.4);
      if (c.fly && (c.smoke -= dt) < 0) { c.smoke = .07; const p = b.position; spark('puff', 'SMOKE', p.x, p.y, p.z, rs(.3), .5, rs(.3), .9, .1, .42, 0x3a3634, .55, 1, -.4, 0, 1); }
      if (c.t > c.pop) { const p = b.position; W.set(p.x, p.y, p.z); if (c.fly) { fx.explosion?.(W, .32 * c.s); sound('boom', p.x, p.y, p.z, .28, 1.7); } else fx.feathers?.(W, 9); phys.remove(b); c.body = null; c.on = false; }
    }
    if (T > humAt) { humAt = T + .85; let best = null, bd = 99; for (const e of foes) if (e.on && (e.type === 'drone' || e.type === 'heavy')) { const d = Math.hypot(e.x, e.y, e.z); if (d < bd) { bd = d; best = e; } } if (best) sound('drone', best.x, best.y, best.z, .16, best.type === 'heavy' ? .72 : 1); }
    phys.step(dt);
  }
  const shade = (x, y, z, size) => { const h = clamp(y - FLOOR, 0, 6), k = size * (1 + h * .22), pale = Math.min(1, .12 + h * .24); if (pale < .97) shadows.push(M.compose(V.set(x, FLOOR + .02, z), Q.identity(), S.set(k * 1.15, 1, k)), pale); if (h < .5) { const c = k * .62; shadows.push(M.compose(V.set(x, FLOOR + .022, z), Q.identity(), S.set(c * 1.15, 1, c * .8)), .25 + h * 1.5); } };
  const glow = (x, y, z, size, r, g, b) => glows.push(M.compose(V.set(x, y, z), cam.quaternion, S.set(size, size, size)), 0, r, g, b);
  /** Bird made of five parts: wings and legs turn at the joints. */
  function drawBird(x, y, z, q, s, flapL, flapR, legL, legR, flash, t) {
    RM.compose(V.set(x, y, z), q, S.set(s, s, s));
    bird.body.push(RM, flash, t[0], t[1], t[2]);
    limb('wingL', 0, 0, -flapL, flash, t); limb('wingR', 0, 0, flapR, flash, t); limb('legL', legL, 0, 0, flash, t); limb('legR', legR, 0, 0, flash, t);
  }
  /** Over the camera, newcomers pop up with a bounce instead of just being there. */
  const grow = e => { if (world || e.t > .4 || e.type === 'boss') return 1; const k = e.t / .4; return Math.max(.05, k * (1 + 1.1 * Math.sin(k * Math.PI) * (1 - k * .5))); };
  function drawFlyer(type, x, y, z, q, s, flap, flash, t) {
    const c = type === 'crow' ? kaputa : mozzie; RM.compose(V.set(x, y, z), q, S.set(s, s, s * 1.25)); c.body.push(RM, flash, t[0], t[1], t[2]);
    for (let i = 0; i < (type === 'crow' ? 1 : 2); i++) { const f = type === 'crow' ? flap : Math.sin(T * 170 + i * 2.2 + x) * .55 + (i ? .25 : -.1); wing(c, 'wingL', -f, flash, t); wing(c, 'wingR', f, flash, t); }          // mosquito: two ghosts per wing read as blur
  }
  function wing(c, n, f, flash, t) { PM.compose(c.at[n], Q.setFromEuler(E.set(0, 0, f, 'XYZ')), S.set(1, 1, 1)); M.multiplyMatrices(RM, PM); c[n].push(M, flash, t[0], t[1], t[2]); }
  function limb(n, rx, ry, rz, flash, t) { PM.compose(joints[n], Q.setFromEuler(E.set(rx, ry, rz, 'XYZ')), S.set(1, 1, 1)); M.multiplyMatrices(RM, PM); bird[n].push(M, flash, t[0], t[1], t[2]); }
  function draw() {
    for (const e of foes) {
      if (!e.on) continue; const t = e.F.tint, fl = e.flash * .75;
      if (e.type === 'crow' || e.type === 'mozzie') { R.setFromEuler(E.set(e.lean, e.yaw, e.roll, 'YXZ')); drawFlyer(e.type, e.x, e.y, e.z, R, e.s * grow(e), e.flap, fl, t); eye(e, W); const hot = e.state === 'screech' || e.state === 'dive' ? 1 : e.type === 'mozzie' && e.rad < 2 ? .5 : .15; glow(W.x, W.y, W.z, (.22 + hot * .55 * (.75 + .25 * Math.sin(T * 40))) * e.s, 1, .32, .06); shade(e.x, e.y, e.z, .9 * e.s); continue; }
      if (e.F.fly) {
        R.setFromEuler(E.set(clamp(-e.vy * .05, -.2, .2) + .06, e.yaw, e.roll, 'YXZ')); drones.push(M.compose(V.set(e.x, e.y + Math.sin(T * 21 + e.phase) * .008, e.z), R, S.set(e.s * grow(e), e.s * grow(e), e.s * 1.3 * grow(e))), fl, t[0], t[1], t[2]);
        eye(e, W); const c = e.charge > 0 ? e.charge - 1 : 0, p = c > 0 ? .75 + .25 * Math.sin(T * (20 + c * 50)) : 0; glow(W.x, W.y, W.z, (.24 + c * 1.05 * p) * e.s, 1, .4 + c * .35, .1 + c * .2); if (c > .1) glow(W.x, W.y, W.z, (.12 + c * .3) * e.s, 1, .95, .85);
        shade(e.x, e.y, e.z, .95 * e.s); continue;
      }
      R.setFromEuler(E.set(e.lean, e.yaw, e.roll, 'YXZ')); const leg = e.state === 'leap' ? -.9 : e.type === 'boss' && e.state === 'stroll' ? Math.sin(e.run) * .3 : Math.sin(e.run) * .85, up = e.type === 'gas' ? 2.25 : null;
      const red = e.type === 'boss' && e.state === 'charge' ? .22 + .2 * Math.sin(T * 26) : 0; if (red) { TINT[0] = t[0] * (1 + red * 2); TINT[1] = t[1] * (1 - red); TINT[2] = t[2] * (1 - red); }
      drawBird(e.x, e.y, e.z, R, e.s * grow(e), up ?? e.flap, up ?? (e.tele > 0 && e.type === 'boss' && e.state === 'stroll' ? 1.9 : e.flap), leg, -leg, e.type === 'boss' ? fl * .45 : fl, red ? TINT : t);
      if (e.type === 'gas') { prop.gas.push(M.compose(V.set(0, 2.2 * e.s, 0).applyQuaternion(R).add(W.set(e.x, e.y, e.z)), R, S.set(1.05 * e.s, 1.05 * e.s, 1.05 * e.s)), fl, 1.15, 1, 1); }
      if (e.type === 'boss' && e.weak) { const k = .78 * e.s; V.set(0, .95 * e.s, .3 * e.s).applyQuaternion(R).add(W.set(e.x, e.y, e.z)); const gx = V.x, gy = V.y, gz = V.z, u = .5 + .5 * Math.sin(T * 7); prop.gas.push(M.compose(V, R, S.set(k, k, k)), e.flash * .45, 1.35 + u * .7, .85 + u * .25, .6 + u * .1); glow(gx + Math.sin(e.yaw) * .5, gy, gz + Math.cos(e.yaw) * .5, 1.5 + u * .4, .2 + u * .12, .1 + u * .05, .02); }
      shade(e.x, e.y, e.z, 1.15 * e.s);
      if (e.type === 'boss' && e.state !== 'die') { const w = 2.2, y = e.y + 2.08 * e.s, k = clamp(e.hp / e.max, 0, 1); W.set(1, 0, 0).applyQuaternion(cam.quaternion); bars.push(M.compose(V.set(e.x, y, e.z), cam.quaternion, S.set(w + .08, .2, 1)), 0, .02, .05, .06); FWD.set(0, 0, .03).applyQuaternion(cam.quaternion); bars.push(M.compose(V.set(e.x - W.x * w * (1 - k) / 2 + FWD.x, y - W.y * w * (1 - k) / 2 + FWD.y, e.z - W.z * w * (1 - k) / 2 + FWD.z), cam.quaternion, S.set(Math.max(.001, w * k), .12, 1)), e.flash * .3, 1, k > .34 ? .5 : .12, k > .34 ? .05 : .1); }
    }
    for (const c of dead) { if (!c.on) continue; phys.pose(c.body, W, R); const k = c.s * Math.min(1, (c.pop - c.t) * 6 + .15); if (c.type === 'crow' || c.type === 'mozzie') { const x = W.x, y = W.y, z = W.z; drawFlyer(c.type, x, y, z, R, k, c.flop, 0, DARK); W.set(x, y, z); } else if (c.fly) drones.push(M.compose(W, R, S.set(k, k, k * 1.3)), 0, c.tint[0] * .55, c.tint[1] * .5, c.tint[2] * .5); else { V.set(0, -.93 * k, 0).applyQuaternion(R).add(W); const x = V.x, y = V.y, z = V.z, wx = W.x, wy = W.y, wz = W.z; drawBird(x, y, z, R, k, c.flop, -c.flop * .8 + .3, c.flop * .9, -c.flop, 0, c.tint); W.set(wx, wy, wz); } shade(W.x, W.y, W.z, .9 * c.s); }
    for (const p of things) { if (!p.body) continue; phys.pose(p.body, W, R); prop[p.type].push(M.compose(W, R, S.set(1, 1, 1)), p.fuse >= 0 ? .35 + .35 * Math.sin(T * 60) : p.flash * .6); if (p.type === 'tuk') { shadows.push(M.compose(V.set(W.x, FLOOR + .02, W.z), Q.setFromAxisAngle(Y, Math.atan2(2 * (R.w * R.y + R.x * R.z), 1 - 2 * (R.y * R.y + R.z * R.z))), S.set(3.5, 1, 1.9))); } else shade(W.x, W.y - p.d.half[1], W.z, p.d.half[0] * 3.2); }
    for (const s of shots) { if (!s.on) continue; V.set(s.vx, s.vy, s.vz).normalize(); R.setFromUnitVectors(W.set(0, 0, 1), V); bolts.push(M.compose(V.set(s.x, s.y, s.z), R, S.set(1, 1, 1)), .35, 1, .22, .1); const k = .75 + .12 * Math.sin(T * 45); glow(s.x, s.y, s.z, k, 1, .22, .08); }
    for (const s of eggsL) { if (!s.on) continue; R.setFromEuler(E.set(s.t * s.spin, 0, s.t * 6, 'XYZ')); eggs.push(M.compose(V.set(s.x, s.y, s.z), R, S.set(1.5, 1.5, 1.5)), .35); glow(s.x, s.y, s.z, .85, .55, .3, .08); shade(s.x, s.y, s.z, .4); }
    for (const b of bombs) { if (!b.on) continue; phys.pose(b.body, W, R); const k = 1 + (b.t > 1.1 ? .16 * Math.abs(Math.sin(b.t * 26)) : 0); nuts.push(M.compose(W, R, S.set(k, k, k)), b.t > 1.1 ? .3 : 0); glow(W.x, W.y + .16, W.z, .3 + Math.random() * .16, 1, .7, .3); shade(W.x, W.y, W.z, .4); }
    if (gift.on) { R.setFromEuler(E.set(0, Math.atan2(-gift.x, -gift.z), Math.sin(gift.t * 2.2) * .16, 'YXZ')); gifts.push(M.compose(V.set(gift.x, gift.y, gift.z), R, S.set(1, 1, 1))); boxes[gift.kind || 0].push(M.compose(V.set(gift.x, gift.y + .02, gift.z), R, S.set(1, 1, 1))); glow(gift.x, gift.y, gift.z, 1.7, .08, .11, .05); shade(gift.x, gift.y, gift.z, .6); }
    if (place.deco) for (const [x, z, ry] of place.deco) prop.tuk.push(M.compose(V.set(x, FLOOR + PROP.tuk.half[1] + .03, z), Q.setFromAxisAngle(Y, ry), S.set(1, 1, 1)));
    if (mode === 'fight') warn();
    for (let i = 0; i < crowds.length; i++) crowds[i].flush();
  }
  const TINT = [1, 1, 1], DARK = [.6, .58, .56];
  const side3 = (x, z) => { const a = wrap(Math.atan2(x, -z) - lookYaw); return Math.abs(a) > 2.2 ? 'behind' : a < 0 ? 'left' : 'right'; };
  /** Arrow at the edge of the screen for anything dangerous that is out of view. */
  function warn() {
    let danger = null; QI.copy(cam.quaternion).invert(); const h = Math.tan(cam.fov * Math.PI / 360), w = h * cam.aspect; let n = 0;
    const one = (x, y, z, r, g, b, k) => {
      V.set(x, y, z).applyQuaternion(QI); if (V.z < 0 && Math.abs(V.x) < -V.z * w * 1.02 && Math.abs(V.y) < -V.z * h * 1.05) return; danger ||= side3(x, z); if (n++ > 4) return;
      const sx = V.x < 0 ? -1 : 1, side = Math.abs(V.x) > Math.abs(V.y) * .5 || V.z > 0, yy = clamp(V.y / Math.max(1, Math.hypot(V.x, V.z)) * 1.4, -.55, .55) * h, s = (1 + .18 * Math.sin(T * 12)) * k * h * 1.05;
      if (side) { W.set(sx * w * .87, yy, -1); R.setFromAxisAngle(FWD.set(0, 0, 1), sx > 0 ? 0 : Math.PI); } else { W.set(clamp(V.x / -V.z, -w * .8, w * .8), Math.sign(V.y) * h * .8, -1); R.setFromAxisAngle(FWD.set(0, 0, 1), Math.sign(V.y) * Math.PI / 2); }
      W.applyQuaternion(cam.quaternion).add(cam.position); Q.copy(cam.quaternion).multiply(R); arrows.push(M.compose(W, Q, S.set(s, s, s)), 0, r, g, b);
    };
    for (const e of foes) if (e.on && !e.gone && (e.state === 'dive' || e.state === 'screech')) one(e.x, e.y, e.z, 1, .05, .05, 1.2);
    for (const s of shots) if (s.on) one(s.x, s.y, s.z, 1, .05, .05, 1.15);
    for (const s of eggsL) if (s.on) one(s.x, s.y, s.z, 1, .75, .1, .9);
    for (const e of foes) if (e.on && !e.gone) { if (e.type === 'mozzie' ? e.rad < 3.4 : e.F.fly ? e.charge > 0 : e.type === 'boss' || Math.hypot(e.x, e.z) < 7.5) one(e.x, e.F.fly ? e.y : e.y + e.s, e.z, 1, e.F.fly ? .12 : .42, .05, 1); }
    // Nobody in sight at all: tell the HUD where the nearest one is, so nobody has to search the room.
    if (!n) { let best = null, bd = 99; for (const e of foes) if (e.on && !e.gone) { if (seen(e.x, e.z, .3)) { best = null; break; } const d = Math.hypot(e.x, e.z); if (d < bd) { bd = d; best = e; } } if (best) danger = side3(best.x, best.z); }
    if (danger && T - threatAt >= 1) { threatAt = T; onEvent({ type:'threat', side:danger }); }
  }
  function update(dt) {
    if (disposed) return; dt = clamp(dt || 0, 0, .1); frame++;
    const n = dt > .034 ? Math.ceil(dt / .034) : 1; if (mode === 'place') { look(); carry(); } else for (let i = 0; i < n; i++) if (mode !== 'idle') tick(dt / n);
    for (const e of foes) if (e.keep && e.diedAt < frame - 1) e.keep = false;
    place.update(dt, stage.renderer?.domElement?.height || 800, bang); draw();
  }
  const bang = (x, y, z) => audio?.play?.('firework', { volume:.1, rate:rnd(.8, 1.1), pan:pan(x, z) });
  function dispose() {
    if (disposed) return; disposed = true; mode = 'idle'; clear(); phys.dispose(); for (const c of crowds) c.dispose(); for (const o of own) o.dispose(); root.removeFromParent(); place.dispose();
  }
  return {
    start, update, dispose, shoot, throwBomb, aim, last, move, drop,
    get hp() { return Math.floor(hp); }, get score() { return score; }, get wave() { return wave; }, get kills() { return kills; }, get bombs() { return nuts3; }, get mode() { return mode; },
    /** For tests only. */
    debug:{ foes, shots, eggs:eggsL, dead, things, bombs, gift, phys, crowds, place, boom, trace(o, d) { trace(o, d); return H.what === 'foe' ? H.part : H.what; }, spawn(type) { queue.push(type); spawn(); return foes.filter(f => f.on).at(-1); }, set(o) { if ('hp' in o) hp = o.hp; if ('wave' in o) wave = o.wave; if ('mode' in o) mode = o.mode; if ('front' in o) front = o.front; if ('gift' in o) giftAt = 0; if ('pause' in o) pause = o.pause; if ('queue' in o) queue.length = o.queue; }, get T() { return T; } },
  };
}
