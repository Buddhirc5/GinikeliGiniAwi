// The story: ten chapters, the last one is free roam. Each is a list of small steps; a step is over when tick() returns true.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAMP, RUINS } from './land.js';
import { ROCK, TOWER, MARK } from './south.js';
import { CITIES } from './rail.js';
import { DOORSTEP } from './ground.js';
import { LOTUS } from './lotus.js';
import { CX, FAR, far } from './far.js';
const [, TOWN, HILLS] = CITIES;
const PI = Math.PI, N = PI, SO = 0, EA = PI / 2, WE = -PI / 2;          // which way somebody faces

/** Building blocks shared by all chapters. */
function parts(g) {
  const { V, dist, spawn, hud } = g, spot = (x, z, y = 1.7) => { const v = V(x, y + g.land.height(x, z), z); return () => v; };
  const group = list => list.map(([t, x, z, o]) => spawn(t, x, z, o)).filter(Boolean);
  return {
    spot,
    go:(text, x, z, r = 3.5, o = {}) => ({ text, at:spot(x, z), tick:() => dist(x, z) < r, ...o }),
    /** Walk up to somebody and they start talking. */
    talk(text, who, lines, o = {}) { let on = false; const p = () => g.folk[who].h.root.position; const m = V(); return { text, at:() => on ? null : m.copy(p()).setY(p().y + 2.05), init() { on = false; }, tick() { if (!on && dist(p().x, p().z) < 3.2 && !g.alive()) { on = true; hud.say(lines); } return on && !hud.talking; }, ...o }; },
    say:(lines, o = {}) => ({ text:o.text || '', init() { hud.say(lines); }, tick:() => !hud.talking, ...o }),
    /** waves: lists of gang men. The next list comes when at most `rest` of the last one are standing. */
    fight(text, waves, o = {}) {
      let w = 0, all = 0, k0 = 0, wait = 0, m = V(); return { text, kind:'red', init() { w = 0; all = waves.reduce((n, l) => n + l.length, 0); k0 = g.kills; wait = 0; o.start?.(); }, count:() => `${Math.min(all, g.kills - k0)}/${all}`,
        at() { let b = null, d = 1e9; for (const f of g.foes) if (f.on) { const l = dist(f.p.x, f.p.z); if (l < d) { d = l; b = f; } } return b && d > 24 ? m.copy(b.p).setY(b.p.y + 2) : null; },
        tick(dt) { if (w < waves.length) { if (g.alive() <= (o.rest ?? 1) && (wait -= dt) <= 0) { group(waves[w]); if (o.lines?.[w]) hud.say(o.lines[w]); w++; wait = 1.5; } return false; } return !g.alive(); }, pay:200, ...o.step };
    },
    /** Boxes you must reach and handle: carry away, or put a bomb on. */
    boxes(text, label, list, { boom = false, model = 'crate', every } = {}) {
      let all = [], left = 0; const m = V(); return { text, count:() => `${list.length - left}/${list.length}`, init() { this.tidy(); left = list.length; all = list.map(([x, z, a = 0, y = 0]) => { const o = g.M[model].clone(true); o.position.set(x, g.land.ground(x, z, y + .3), z); o.rotation.y = a; o.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); g.group.add(o); return { o, x, z, on:true }; }); },
        near() { let b = null, d = 1e9; for (const q of all) if (q.on) { const l = dist(q.x, q.z) + Math.max(0, Math.abs(g.P.y - q.o.position.y) - 2); if (l < d) { d = l; b = q; } } this.d = d; return b; }, at() { const b = this.near(); return b ? m.set(b.x, b.o.position.y + 1.1, b.z) : null; },
        take(b) { if (!b.on) return; b.on = false; left--; g.setUse(null); if (boom) { g.audio.play('in'); g.onEvent({ type:'note', text:'Run! 3 seconds' }); g.later(3, () => { g.group.remove(b.o); g.explode(b.o.position.clone().setY(b.o.position.y + .4), 7); every?.(left); }); } else { g.group.remove(b.o); g.audio.play('in'); g.score += 50; every?.(left); } },
        blast(p, r) { if (boom) for (const q of all) if (q.on && Math.hypot(q.x - p.x, q.z - p.z) < r * .7) { q.on = false; left--; g.later(.25, () => { g.group.remove(q.o); g.explode(q.o.position.clone().setY(q.o.position.y + .4), 7); every?.(left); }); } },
        tick() { const b = this.near(); if (b && this.d < 2 && !g.S.drive) g.setUse(label, () => this.take(b)); else g.setUse(null); return !left; }, tidy() { for (const q of all) g.group.remove(q.o); all = []; }, pay:300 };
    },
    ride:(text = 'Get in the three-wheeler', which = () => g.mine) => ({ text, at() { const p = which().g.position; return V(p.x, p.y + 2, p.z); }, tick:() => !!g.S.drive }),
    /** Drive somewhere and stop. Getting out is allowed at any time; any vehicle will do. */
    drive(text, x, z, r = 6, o = {}) { const at = spot(x, z, 2), car = o.car || (() => g.mine); return { text, at:() => g.S.drive ? at() : V(car().g.position.x, 2, car().g.position.z), tick:() => !!g.S.drive && dist(x, z) < r && (o.fly || Math.abs(g.S.drive.v) < 3.5), ...o }; },
    /** Climb somewhere. pts: [x, y, z] places to pass, in order; the last one ends the step. */
    climb(text, pts, o = {}) { let i = 0; const m = V(); return { text, init() { i = 0; o.start?.(); }, at:() => m.set(pts[i][0], pts[i][1] + 1.4, pts[i][2]), tick() { const [x, y, z] = pts[i], ok = q => dist(q[0], q[2]) < .9 && Math.abs(g.P.y - q[1]) < .45; if (ok(pts[i])) i++; else for (let k = pts.length - 1; k > i; k--) if (ok(pts[k])) { i = k; break; } if (i >= pts.length) { i = pts.length - 1; return true; } void x; void y; void z; return false; }, ...o }; },
  };
}
const U = t => ['Uncle', t], A = t => ['Aunty', t], K = t => ['Kasun', t], Y = t => ['You', t], R = t => ['Red Sarong', t];

export const CHAPTERS = [
  { name:'Tea first', place:'Main Street', hard:.7, end:'The junction is quiet. Uncle\'s cups are not broken.',
    scene(g) { g.put('uncle', -22, -6.9, SO); g.parkTuk(-14, -4.3, EA); },
    steps(g) { const p = parts(g); return [
      { ...p.talk('Meet Uncle at the tea shop', 'uncle', [U('Machan! Come, sit. The tea is hot.'), U('But Red Sarong\'s boys are at the junction again. They take money from every shop.'), Y('Not today, Uncle.'), U('Go. And do not break my cups.')]), cp:[-34, -3, EA] },
      { ...p.fight('Clear the junction', [[['thug1', 4, -3], ['thug1', 11, 3.4, { patrol:[[11, 3.4], [22, 3.4]] }], ['thug2', 7, -6.6], ['thug1', 2, 9, { patrol:[[2, 9], [2, 20]] }]], [['thug2', 2, 38, { alert:true }], ['thug1', -2, 36, { alert:true }], ['thug3', 0, 39, { alert:true }]]], { rest:0, lines:[null, [U('More of them, from Station Road!')]] }), cp:[-20, -5.6, EA] },
      p.talk('Go back to Uncle', 'uncle', [U('Very good shooting. My tea did not even get cold.'), U('Aunty called. They want her kottu shop next. Run to Station Road!')]),
    ]; } },
  { name:'Save the kottu shop', place:'Station Road and Old Market', hard:.85, end:'Aunty makes you a double cheese kottu. It is on the house.',
    scene(g) { g.put('aunty', 21, 41.9, SO); g.put('uncle', -22, -6.9, SO); g.parkTuk(12, 44.25, EA); },
    steps(g) { const p = parts(g); return [
      { ...p.talk('Find Aunty on Station Road', 'aunty', [A('Aiyo, you came! They said they will burn the shop.'), A('Stay near the door. They come from both sides of the road.')]), cp:[2, 24, SO] },
      { ...p.fight('Protect Aunty\'s shop', [[['thug1', -14, 48, { alert:true }], ['thug1', -18, 45.8, { alert:true }], ['thug2', -16, 50.5, { alert:true }]], [['thug2', 47, 48, { alert:true }], ['thug1', 45, 45.6, { alert:true }], ['thug3', 46, 51, { alert:true }], ['thug2', 48, 46, { alert:true }]], [['thug1', -12, 47, { alert:true }], ['thug3', 0, 24, { alert:true }], ['thug1', 46, 48, { alert:true }], ['thug2', 47, 50, { alert:true }], ['thug1', 2, 22, { alert:true }]]], { lines:[null, [A('Now from the other side!')], [A('One more time! Stand strong, son!')]] }), cp:[19, 45, SO] },
      p.talk('Check on Aunty', 'aunty', [A('My hero! But they stole the shop\'s money boxes.'), A('They hide everything in the Old Market yard. Four boxes. Please.')]),
      { ...p.go('Go to the Old Market', -66, 3, 9), cp:[19, 45, WE] },
      { ...p.fight('Clear the market yard', [[['thug1', -66, 24, { patrol:[[-66, 22], [-66, 33]] }], ['thug2', -75, 22, { patrol:[[-75, 22], [-86, 22]] }], ['thug1', -74, 33], ['thug3', -84, 28, { yaw:EA }], ['thug1', -60, 30, { patrol:[[-60, 30], [-60, 18]] }], ['thug2', -88, 20]], [['thug1', -90, 40, { alert:true }], ['thug2', -80, 41, { alert:true }]]]), cp:[-66, 0, SO] },
      { ...p.boxes('Take back the money boxes', 'Take', [[-88, 13, .3], [-61, 36, 1.2], [-74, 36.6, .1], [-88, 27, 1.5]]), cp:[-66, 10, SO] },
    ]; } },
  { name:'Three-wheeler rush', place:'All over town', hard:.95, end:'You crossed the bridge. The forest is waiting.',
    scene(g, from) { g.put('uncle', -22, -6.9, SO); if (from < 3) g.put('kasun', 72, 3.9, WE); else g.put('kasun', 1, -8, N); g.parkTuk(from < 3 ? -14 : 0, from < 3 ? -4.3 : -13, from < 3 ? EA : N); },
    steps(g) { const p = parts(g), block = () => { for (const [t, x, z] of [['thug1', -1.5, -29], ['thug1', 1.6, -30], ['thug2', -4, -31.5], ['thug3', 3.6, -28], ['thug1', 0, -34]]) g.spawn(t, x, z, { yaw:SO }); }, kasun = [K('Machan, finally! I know where Red Sarong hides. A camp in the Elephant Forest.'), K('Drive! They have closed the canal bridge.')]; return [
      { ...p.talk('Talk to Uncle', 'uncle', [U('Take my three-wheeler. She is old, but she flies.'), U('Your friend Kasun waits at the temple gate. Drive on the left!')]), cp:[-30, -6.3, EA] },
      { ...p.ride(), cp:[-22, -5.4, EA] },
      { ...p.drive('Pick up Kasun at the temple', 73, -1.6, 6, { stay:false, done() { g.hud.say(kasun); } }), cp:[-18, -5.5, EA] },
      { ...p.drive('Drive to the canal bridge', 0, -15, 6, { fly:true, init() { g.later(2, block); } }), cp:[1.6, -9, N] },
      { ...p.fight('Open the road block', [[['thug2', -8, -32, { alert:true }]]], { rest:9, start() { if (!g.alive()) block(); } }), cp:[1.6, -11, N] },
      p.ride('Get back in the three-wheeler'),
      p.drive('Cross the bridge into the forest', 0, -53, 5, { fly:true, done() { g.hud.say([K('No road from here. We walk.')]); } }),
      p.say([K('Listen... no horns. I do not like it.')], { text:'' }),
    ]; } },
  { name:'Elephants cross first', place:'Elephant Forest', hard:1, end:'The bullets of Red Sarong are smoke now. He is very angry.',
    scene(g) { g.put('kasun', 1.6, -50.5, N); g.parkTuk(0, -44, N); g.mother.root.position.set(-27, 0, -73); g.calf.root.position.set(-31.5, 0, -74); g.mother.root.rotation.y = g.calf.root.rotation.y = EA; },
    steps(g) { const p = parts(g); let t = 0; const [cx, cz] = CAMP; return [
      { ...p.go('Follow the path', 1.5, -61, 4), cp:[0, -51, N] },
      { text:'Let the elephants cross. Do not shoot.', at:() => null, init() { t = 0; g.mother.tx = -8; g.mother.tz = -72; g.mother.walkTo = [[4, -70.5], [16, -72], [34, -76]]; g.calf.tx = -11; g.calf.tz = -73.5; g.calf.walkTo = [[1, -72], [12.5, -73.5], [31, -77]]; g.hud.say([K('Stop! Elephants. A mother with her baby.'), K('Give them the road. She is the real boss here.')]); }, tick(dt) { t += dt; return !g.mother.wild && (g.mother.root.position.x > 13 || t > 45); }, done() { g.hud.say([K('Beautiful, no? Now, the camp. Go quiet, they do not know we are here.')]); }, pay:200, cp:[1, -58, N] },
      { ...p.go('Find the hidden camp', cx + 13, cz + 15, 7), cp:[1, -66, N] },
      (() => { const b = p.boxes('Blow up the bullets', 'Plant bomb', [[cx - 2, cz - 3, .3], [cx - 11, cz + 4, 1.2], [cx + 7, cz - 9, .7]], { boom:true }), fill = b.init; b.cp = [cx + 13, cz + 15, WE - .6]; b.init = function () { fill.call(b); campGuards(g); }; return b; })(),
      { ...p.fight('Hold the camp', [[['thug1', cx + 26, cz + 6, { alert:true }], ['thug2', cx + 25, cz + 9, { alert:true }], ['thug2', cx + 13, cz - 14, { alert:true }]], [['thug3', cx + 13, cz - 14, { alert:true }], ['thug1', cx + 26, cz + 7, { alert:true }], ['thug2', cx + 14, cz - 13, { alert:true }]]], { rest:9, lines:[[K('The whole forest heard that! They are coming!')], null] }), cp:[cx + 4, cz + 4, EA] },
      { ...p.go('Leave the camp', -14, -120, 5, { init() { g.hud.say([K('He is at the old ruins. Come, we finish this.')]); } }) },
    ]; } },
  { name:'Red Sarong', place:'The Ruins', hard:1.05, end:'Red Sarong is finished. The whole town drinks tea on Uncle. But who flew that plane?',
    scene(g) { g.put('kasun', -15.5, -118.5, SO); g.parkTuk(0, -44, N); },
    steps(g) { const p = parts(g), [x, z] = RUINS; let called = 0; return [
      { ...p.go('Go to the ruins', 14, -143, 6), cp:[-14, -120, EA] },
      { ...p.fight('Clear the ruins', [[['thug1', x - 6, z + 9, { patrol:[[x - 7, z + 9], [x + 6, z + 9]] }], ['thug2', x + 9, z + 5], ['thug1', x - 10, z - 3, { patrol:[[x - 10, z - 6], [x - 10, z + 4]] }], ['thug3', x + 2, z + 5], ['thug1', x + 11, z - 5]], [['thug2', x - 12, z - 9, { alert:true }], ['thug1', x + 12, z - 10, { alert:true }], ['thug2', x, z - 13, { alert:true }]]]), cp:[13, -142, N + -.5] },
      { text:'Beat Red Sarong', kind:'red', at:() => null, cp:[x, z + 13, N], init() { called = 0; this.f = g.spawn('boss', x, z - 9, { alert:true }); this.top = this.f.hp; g.hud.ribbon('The boss', 'RED SARONG'); g.hud.say([R('You broke my camp. You broke my tea time.'), R('Now I break you!')]); }, count() { return `${Math.max(0, Math.ceil(this.f.hp / this.top * 100))}%`; }, boss(f) { const k = f.hp / this.top; if (k < .68 && called === 0 || k < .34 && called === 1) { called++; g.hud.say([R(called === 1 ? 'Boys! Come here!' : 'All of you! Now!')]); for (const [t, a, b] of called === 1 ? [['thug2', x - 13, z - 7], ['thug1', x + 13, z - 7], ['thug2', x + 12, z + 8]] : [['thug3', x - 13, z + 2], ['thug1', x + 13, z - 3], ['thug2', x, z - 13], ['thug1', x - 12, z - 10]]) g.spawn(t, a, b, { alert:true }); } }, tick() { return !this.f.on; }, pay:1000 },
      { ...p.fight('Finish the last men', [[]], { rest:99 }), count:() => '' },
      p.say([K('It is over. It is really over!'), Y('Good. I am hungry.'), K('Kottu. Double cheese. You pay.')]),
    ]; } },
  { name:'Wings', place:'Airstrip', hard:1, end:'You flew over the whole town and came down on your own feet. Uncle cries a little.',
    scene(g, from) { g.put('uncle', from < 2 ? 5.9 : 9.4, from < 2 ? 66 : 154, from < 2 ? N : EA); g.parkTuk(-14, -4.3, EA); },
    steps(g) { const p = parts(g), jeep = () => g.rides.find(t => t.kind === 'jeep'), pl = () => g.plane, m = g.V(), [tx, tz, , ty] = TOWER, seat = o => ({ at() { const q = pl(); if (g.S.drive === q) return o.at(); if (g.S.air || q.gone) return null; return m.set(q.g.position.x, q.g.position.y + 3.2, q.g.position.z); }, get text() { return g.S.drive === pl() ? o.text : g.S.air ? 'Land, then take the plane again' : pl().gone ? 'A new plane is coming' : 'Get back in the plane'; } });
      const RING = [[118, 26, 176], [168, 44, 128], [128, 56, 62], [58, 52, 8], [-18, 48, -8], [-84, 46, 34], [-112, 42, 112]], fly = seat({ text:'Fly through the rings', at:() => m.set(...RING[ring.i]) }), ring = Object.defineProperties({ i:0, all:[], cp:null, init() { this.tidy(); this.i = 0; const geo = new THREE.TorusGeometry(9, .55, 10, 44); this.all = RING.map((q, i) => { const a = RING[i - 1] || [60, 10, 176], b = RING[i + 1] || [-60, 40, 160], o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color:0xffb21e, transparent:true, opacity:.95, fog:false })); o.position.set(...q); o.lookAt(b[0] - a[0] + q[0], q[1] + (b[1] - a[1]) * .3, b[2] - a[2] + q[2]); g.group.add(o); return o; }); g.hud.say([U('Beautiful! Now follow the rings. Lean left and right to turn.')]); },
        count() { return `${this.i}/${RING.length}`; }, tick(dt) { this.all.forEach((o, i) => { o.visible = i >= this.i && i < this.i + 3; o.material.opacity = i === this.i ? .95 : .3; }); const o = this.all[this.i]; if (g.S.drive === pl() && o && o.position.distanceTo(m.copy(g.P).setY(g.P.y + 1.4)) < 10) { this.i++; g.audio.play('in'); g.score += 100; g.onEvent({ type:'note', text:`Ring ${this.i}  +100` }); if (this.i === 4) g.hud.say([U('Look down, machan. That is my tea shop!')]); } return this.i >= RING.length; }, tidy() { for (const o of this.all) { g.group.remove(o); o.material.dispose(); } this.all[0]?.geometry.dispose(); this.all = []; }, done() { this.tidy(); }, pay:300 }, { text:{ get:() => fly.text }, at:{ value:() => fly.at() } });
      const up = seat({ text:'', at:() => m.set(MARK[0], 74, MARK[1]) });
      return [
        { ...p.talk('Meet Uncle at the south gate', 'uncle', [U('Red Sarong had a brother. He keeps a plane at the old airstrip.'), U('He wants to throw bombs on our town. On my tea shop!'), Y('Then we take his plane.'), U('We? I flew planes, machan. Long ago. I will tell you what to do. Take the jeep.')]), cp:[-1.5, 57, SO] },
        { ...p.drive('Drive the jeep to the airstrip', 2, 132, 9, { car:jeep, fly:true }), cp:[4.8, 62, WE] },
        { ...p.fight('Clear the airstrip', [[['thug1', 24, 156, { patrol:[[24, 156], [10, 156]] }], ['thug2', 40, 146], ['thug1', 44, 158, { patrol:[[44, 158], [32, 164]] }], ['thug3', 36, 142], ['thug1', -14, 164, { patrol:[[-14, 164], [-30, 166]] }]], [['thug2', 58, 166, { alert:true }], ['thug1', 60, 156, { alert:true }], ['thug2', -30, 170, { alert:true }]]], { lines:[null, [U('More of them, by the plane!')]] }), cp:[4, 128, SO] },
        { ...p.climb('Climb the control tower', [[tx - 2.7, 0, tz + 3.6], [tx - 2.7, 2.6, tz - 2.7], [tx + 2.7, 5, tz - 2.7], [tx + 2.7, 7.4, tz + 2.7], [tx - 2.7, ty, tz + 2.7], [tx - 1, ty, tz]]), cp:[7, 156, N] },
        { text:'Switch on the radio', at:() => m.set(tx + .9, ty + 1.3, tz - 1.2), cp:[tx - 1, tz, EA, ty], init() { this.ok = false; }, tick() { if (!this.ok && g.dist(tx + .9, tz - .6) < 1.7 && g.P.y > ty - 1) g.setUse('Switch on', () => { this.ok = true; g.audio.play('in'); }); return this.ok; }, done() { g.hud.say([U('Hello, hello! I hear you. The plane is yours. Go down, slowly.')]); } },
        { text:'Get in the plane', at:() => m.set(pl().g.position.x, 3.2, pl().g.position.z), cp:[4, 163, SO], tick:() => g.S.drive === pl(), done() { g.hud.say([U('Hold the up arrow, or W on a keyboard. When she is fast, pull the stick up.')]); } },
        Object.defineProperties({ tick:() => g.S.drive === pl() && pl().fly && g.P.y > 14, cp:[-26, 171.5, SO] }, (f => ({ text:{ get:() => f.text }, at:{ value:() => f.at() } }))(seat({ text:'Take off', at:() => m.set(118, 26, 176) }))),
        ring,
        Object.defineProperties({ cp:[-26, 171.5, SO], init() { g.hud.say([U('One more thing. She has no fuel for landing.'), Y('What?!'), U('Joking, joking. But the parachute is more fun. Go up!')]); }, tick:() => !!g.S.air && g.P.y > 30 }, { text:{ get:() => g.S.drive === pl() ? g.P.y < 62 ? 'Climb to 60 m' : 'Jump out over the white circle' : up.text }, at:{ value:() => up.at() }, count:{ value:() => g.S.drive === pl() && g.P.y < 62 ? `${Math.round(g.P.y)} m` : '' } }),
        { text:'Land near the white circle', at:() => m.set(MARK[0], 1.2, MARK[1]), init() { g.hud.say([U('Now! Open it and steer with the stick. Pull back to come down soft.')]); }, tick:() => !g.S.air && !g.S.drive },
        { ...p.go('Walk to the white circle', MARK[0], MARK[1], 6.5), cp:[-10, 150, WE] },
      ]; } },
  { name:'The Rock', place:'The Rock', hard:1.05, end:'The mast is gone and the gang cannot call anybody. The town is free. Now go and fly!',
    scene(g) { g.put('kasun', 41, 121.5, EA); g.parkTuk(-14, -4.3, EA); },
    steps(g) { const p = parts(g), [cx, cz, h, top] = ROCK, o = h + 1.2, Y1 = top / 4, m = g.V(), [L1, L2, L3, L4] = [[cx - o, Y1, cz - o], [cx + o, Y1 * 2, cz - o], [cx + o, Y1 * 3, cz + o], [cx - o, top, cz + o]], post = (t, [x, y, z], a) => g.spawn(t, x, z, { y, yaw:a }); let mast = null;
      { const all = [], bar = (a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b).sub(A), L = B.length(); all.push(new THREE.CylinderGeometry(r, r, L, 5).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.normalize())).translate(A.x, A.y, A.z)); }, H = 11, w = y => .75 * (1 - y / H) + .1, C = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
        C.forEach(([a, b], i) => { const [c, d] = C[(i + 1) % 4]; bar([a * w(0), 0, b * w(0)], [a * w(H), H, b * w(H)], .045); for (let k = 0; k < 7; k++) { const y = k * H / 7, z = y + H / 7; bar([a * w(y), y, b * w(y)], [c * w(z), z, d * w(z)], .022); } }); bar([0, H, 0], [0, H + 2.5, 0], .03); for (const y of [H - 2, H - .6]) bar([-1.1, y, 0], [1.1, y, 0], .03);
        mast = new THREE.Mesh(mergeGeometries(all), new THREE.MeshLambertMaterial({ color:0x8d3a26 })); mast.castShadow = true; mast.position.set(cx - 5, top, cz + 5.5); g.group.add(mast); }
      return [
        { ...p.talk('Talk to Kasun', 'kasun', [K('See that rock? The last of them sit on top, with a radio mast.'), K('There are 188 steps. I counted. I am not going up.'), K('And take this parachute. The stairs are only for going up.')]), cp:[34, 120, EA], tidy() { g.group.remove(mast); mast.geometry.dispose(); mast.material.dispose(); } },
        { ...p.fight('Clear the bottom of the rock', [[['thug1', 88, 122, { patrol:[[88, 122], [88, 108]] }], ['thug2', 93, 134], ['thug1', 84, 112], ['thug3', 92, 128, { yaw:WE }]], [['thug2', 90, 96, { alert:true }], ['thug1', 96, 142, { alert:true }], ['thug1', 80, 138, { alert:true }]]]), cp:[62, 120, EA] },
        { ...p.climb('Climb The Rock', [[cx - o, 0, cz + o], L1, L2, L3, L4, [cx - 6, ROCK[3], cz + 6]], { start() { post('thug1', L1, SO); post('thug2', L2, WE); post('thug1', L3, N); } }), cp:[cx - 16, cz + 14, EA] },
        { ...p.fight('Clear the top', [[['thug2', cx + 2, cz + 7, { y:top }], ['thug3', cx + 1, cz - 1, { y:top }], ['thug1', cx + 8, cz - 2, { y:top }], ['thug1', cx - 2, cz - 6, { y:top }]], [['thug2', cx + 7, cz - 8, { y:top, alert:true }], ['thug3', cx - 8, cz - 8.5, { y:top, alert:true }]]], { rest:1 }), cp:[cx - 9.5, cz + 9.4, N + .6, top] },
        { ...p.boxes('Blow up the radio mast', 'Plant bomb', [[cx - 3.8, cz + 5, .4, top]], { boom:true, every() { const q = mast; let a = 0; const fall = () => { a += .03 + a * .09; q.rotation.set(0, 0, Math.min(a, 1.52)); if (a < 1.52) g.later(.016, fall); else g.explode(q.position.clone().add(m.set(-6, .5, 0)), 3); }; fall(); } }), cp:[cx, cz + 2, WE, top] },
        { text:'Run to the wooden plank and jump!', at:() => m.set(cx - h - 2.8, top + 1.3, cz - 4), cp:[cx - 5, cz - 4, WE, top], init() { mast.rotation.z = 1.52; g.hud.say([K('That was loud! Now jump, machan. Jump!')]); }, tick:() => !!g.S.air },
        { text:'Glide down to the road', at:() => m.set(58, 1.4, 121), tick:() => !g.S.air && g.S.ground && g.P.y < 5 },
        p.go('Walk to the road', 58, 121, 9),
      ]; } },
  { name:'The Blue Train', place:'Tea Hills', hard:1.1, end:'The money box is home again. Uncle kept your tea hot.',
    scene(g, from) { g.train.stand(from >= 2 ? HILLS : TOWN); g.put('kasun', 11.5, 79.6, WE); g.parkTuk(-2.2, 60, SO); },
    steps(g) { const p = parts(g), { x, z } = HILLS, m = g.V(), cz = z + 104, top = 9.88, o = 2.85, plat = c => () => m.set(c.x, 3, c.z + c.side * 4); return [
      { ...p.talk('Meet Kasun at the station', 'kasun', [K('Machan! The last men of Red Sarong took the money box.'), K('They ran to Tea Hills. The blue train goes there now. Get in!')]), cp:[-1.5, 66, SO] },
      { text:'Take the train to Tea Hills', at:plat(TOWN), tick:() => g.city() === 'hills' },
      { ...p.fight('Clear the main street', [[['thug1', x - 3, z + 38, { patrol:[[x - 3, z + 38], [x - 3, z + 56]] }], ['thug2', x + 5.5, z + 48], ['thug1', x + 2, z + 62], ['thug3', x - 5.5, z + 70]], [['thug2', x - 2, z + 90, { alert:true }], ['thug1', x + 4, z + 92, { alert:true }], ['thug1', x - 5, z + 88, { alert:true }], ['thug3', x + 1, z + 86, { alert:true }]]], { rest:1 }), cp:[x, z + 11, SO] },
      { ...p.climb('Climb the clock tower', [[x - o, 0, cz + o], [x - o, 2.47, cz - o], [x + o, 4.94, cz - o], [x + o, 7.41, cz + o], [x - o, top, cz + o]], { start() { g.spawn('thug2', x + 2.8, cz - 2.8, { y:top, yaw:WE }); } }), cp:[x - 6, z + 92, SO] },
      { ...p.boxes('Take the money box', 'Take', [[x + 2.7, cz - 1, .3, top]]), cp:[x - o, cz + 1.4, N, top] },
      { text:'Take the train home', at:plat(HILLS), cp:[x, z + 92, N], tick:() => g.city() === 'town' },
    ]; } },
  { name:'Lotus Sky', place:'Colombo', hard:1.15, end:'You jumped from Nelum Kuluna! All Colombo talks about you.',
    scene(g, from) { if (from < 2) { g.train.stand(TOWN); g.put('kasun', 11.5, 79.6, WE); g.parkTuk(-2.2, 60, SO); } },
    steps(g) { const p = parts(g), m = g.V(), T = () => [CX + LOTUS.door[0], LOTUS.door[1], LOTUS.door[2]], out = (r, o = 0, a = T()[2]) => [CX + LOTUS.x + Math.sin(a + o) * r, LOTUS.z + Math.cos(a + o) * r], men = (r, list) => list.map(([t, o, x]) => [t, ...out(r, o), { alert:true, ...x }]), D = LOTUS.deck; return [
      { ...p.talk('Meet Kasun at the station', 'kasun', [K('Machan! Red Sarong has a brother. He is in Colombo.'), K('He hides on top of Nelum Kuluna. Take the train!')]), cp:[-1.5, 66, SO] },
      { text:'Take the train to Colombo', at:() => m.set(TOWN.x, 3, TOWN.z + TOWN.side * 4), tick:() => g.city() === 'colombo' && !g.S.ride },
      { get text() { return g.S.drive ? 'Drive to Nelum Kuluna' : g.dist(T()[0], T()[1]) > 220 ? 'Take a jeep to Nelum Kuluna' : 'Go to Nelum Kuluna'; }, get cp() { return [CITIES[3].x - 1, CITIES[3].z + 3.4, SO, 1]; }, at() { const t = T(); if (!g.S.drive && g.dist(t[0], t[1]) > 220) { let b = null, d = 260; for (const r of g.rides) { const l = g.dist(r.g.position.x, r.g.position.z); if (l < d && r.kind !== 'plane') { d = l; b = r.g.position; } } if (b) return m.copy(b).setY(b.y + 2); } return m.set(t[0], 3, t[1]); }, tick() { const t = T(); return g.dist(t[0], t[1]) < 48; } },
      { ...p.fight('Clear the gate of the tower', [], {}), get cp() { return [...out(58, .1), T()[2] + PI]; }, init() { this.w = 0; this.k = g.kills; this.send(); }, send() { for (const [t, x, z, o] of men(this.w ? 47 : 40, this.w ? [['thug2', .5], ['thug1', -.5], ['thug3', .3], ['thug1', -.25]] : [['thug1', .22], ['thug2', -.2], ['thug1', -.4], ['thug3', .06]])) g.spawn(t, x, z, o); }, count() { return `${Math.min(8, g.kills - this.k)}/8`; }, tick() { if (g.alive()) return false; if (this.w++) return true; this.send(); return false; } },
      { text:'Take the lift to the top', get cp() { return [...out(44), T()[2] + PI]; }, at() { const t = T(); return m.set(t[0], 2.2, t[1]); }, tick:() => Math.abs(g.P.y - D) < 1.5 },
      { text:'Finish the brother of Red Sarong', kind:'red', get cp() { return [...out(13.6), T()[2], D]; }, init() { for (const [t, o] of [['boss', PI], ['thug2', 1.7], ['thug1', -1.8]]) { const [x, z] = out(15, o); g.spawn(t, x, z, { y:D, alert:true, hp:t === 'boss' ? 520 : undefined }); } }, at() { const f = g.foes.find(q => q.on); return f ? m.copy(f.p).setY(f.p.y + 2) : null; }, count:() => '', tick:() => !g.alive() },
      { text:'Walk to the edge and jump!', get cp() { return [...out(13.6), T()[2], D]; }, at:() => m.set(out(18.6)[0], D + 1.4, out(18.6)[1]), init() { g.hud.say([K('You did it! Now jump, machan. The parachute is ready!')]); }, tick:() => !!g.S.air },
      { text:'Glide over Colombo and land', at:() => null, tick:() => !g.S.air && g.S.ground && g.P.y < 120 },
    ]; } },
  { name:'Free roam', place:'The whole map', hard:1, free:true, end:'',
    scene(g) { if (g.again && far.city && g.P.x > FAR) return g.train.stand(CITIES[far.city.key === 'isle' ? 4 : 3]); g.put('uncle', -22, -6.9, SO); g.put('aunty', 21, 41.9, SO); g.put('kasun', -33, -5.8, EA); g.parkTuk(-27, -4.3, EA); },
    steps(g) {
      const spots = [[7, 0], [-72, 26], [24, 46], [48, 30], [0, -30], [CAMP[0], CAMP[1]], [RUINS[0], RUINS[1] + 7], [-48, 22], [70, 0], [2, 118], [34, 158], [86, 122], [-44, 112]], p = parts(g), m = g.V(); let k0 = 0, n = 0, cur = null, wait = 0, i = 0;
      const colombo = () => far.city && g.P.x > FAR, streets = () => far.city.roadsNear(g.P.x, g.P.z, 60, 260, 5).map(e => e.p[e.p.length >> 1]).filter(([x, z]) => !far.city.famous.calm(x, z)).map(([x, z]) => [x + CX, z]);
      const next = () => { const all = colombo() ? streets() : spots; if (!all.length) return; const near = all.filter(s => s !== cur && g.dist(s[0], s[1]) > 28).sort((a, b) => g.dist(...a) - g.dist(...b)); cur = near[Math.min(near.length - 1, Math.random() * 3 | 0)] || all[0]; i++; const size = Math.min(9, 3 + i); for (let k = 0; k < size; k++) { const a = k / size * 6.283, r = 2 + Math.random() * 6; g.spawn(['thug1', 'thug2', 'thug1', 'thug3', 'thug2'][k % 5], cur[0] + Math.cos(a) * r, cur[1] + Math.sin(a) * r, { yaw:Math.random() * 6 }); } g.hard = Math.min(1.5, .85 + i * .06); };
      return [{ text:'Chase the gangs', kind:'red', get cp() { const c = CITIES[far.city?.key === 'isle' ? 4 : 3]; return g.again && colombo() ? [c.x - 1, c.z + 3.4, SO, 1] : DOORSTEP; }, init() { k0 = g.kills; n = 0; i = 0; cur = null; wait = 3; g.hud.stars(0); }, count:() => String(n), at:() => cur && g.alive() ? m.set(cur[0], 2.2, cur[1]) : null,
        tick(dt) {
          if (cur && g.dist(cur[0], cur[1]) > 1500) { for (const f of g.foes) if (f.on) { f.on = false; f.h.root.visible = false; } cur = null; i = n; wait = 8; }
          if (!g.alive()) { if (cur && wait < 0) { n++; g.score += 250; g.onEvent({ type:'note', text:`Gang ${n} gone  +250` }); wait = 6; g.hud.stars(Math.min(5, Math.ceil(n / 2))); } if ((wait -= dt) < 0) { if (!cur || n >= i) next(); } }
          return false;
        } }];
    } },
];
/** The camp before the alarm: they walk their rounds. */
export function campGuards(g) { const [x, z] = CAMP; for (const [t, a, b, o] of [['thug1', 8, 7, { patrol:[[x + 8, z + 7], [x - 2, z + 9]] }], ['thug2', -5, 6], ['thug1', -9, -2, { patrol:[[x - 9, z - 2], [x - 9, z + 7]] }], ['thug3', 1, -7], ['thug1', 9, -5, { patrol:[[x + 9, z - 5], [x + 3, z - 10]] }], ['thug2', -3, -9]]) g.spawn(t, x + a, z + b, o); }
