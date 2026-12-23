// The story: six chapters. Each is a list of small steps; a step is over when tick() returns true.
import { CAMP, RUINS } from './land.js';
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
      let all = [], left = 0; const m = V(); return { text, count:() => `${list.length - left}/${list.length}`, init() { this.tidy(); left = list.length; all = list.map(([x, z, a = 0]) => { const o = g.M[model].clone(true); o.position.set(x, g.land.ground(x, z, .3), z); o.rotation.y = a; o.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); g.group.add(o); return { o, x, z, on:true }; }); },
        near() { let b = null, d = 1e9; for (const q of all) if (q.on) { const l = dist(q.x, q.z); if (l < d) { d = l; b = q; } } this.d = d; return b; }, at() { const b = this.near(); return b ? m.set(b.x, b.o.position.y + 1.1, b.z) : null; },
        take(b) { if (!b.on) return; b.on = false; left--; g.setUse(null); if (boom) { g.audio.play('in'); g.onEvent({ type:'note', text:'Run! 3 seconds' }); g.later(3, () => { g.group.remove(b.o); g.explode(b.o.position.clone().setY(b.o.position.y + .4), 7); every?.(left); }); } else { g.group.remove(b.o); g.audio.play('in'); g.score += 50; every?.(left); } },
        blast(p, r) { if (boom) for (const q of all) if (q.on && Math.hypot(q.x - p.x, q.z - p.z) < r * .7) { q.on = false; left--; g.later(.25, () => { g.group.remove(q.o); g.explode(q.o.position.clone().setY(.5), 7); every?.(left); }); } },
        tick() { const b = this.near(); if (b && this.d < 2 && !g.S.drive) g.setUse(label, () => this.take(b)); else g.setUse(null); return !left; }, tidy() { for (const q of all) g.group.remove(q.o); all = []; }, pay:300 };
    },
    ride:(text = 'Get in the three-wheeler') => ({ text, at() { const p = g.mine.g.position; return V(p.x, p.y + 2, p.z); }, tick() { if (g.S.drive) return true; const p = g.mine.g.position; if (dist(p.x, p.z) < 2.6) g.setUse('Drive', () => g.enterTuk(g.mine)); else g.setUse(null); return false; }, done:() => g.setUse(null) }),
    /** Drive somewhere and stop. Getting out is allowed at any time. */
    drive(text, x, z, r = 6, o = {}) { const at = spot(x, z, 2); return { text, at:() => g.S.drive ? at() : V(g.mine.g.position.x, 2, g.mine.g.position.z), tick() { if (!g.S.drive) { const p = g.mine.g.position; if (dist(p.x, p.z) < 2.6) g.setUse('Drive', () => g.enterTuk(g.mine)); else g.setUse(null); return false; } if (g.S.speed < 1.5 && !o.stay) g.setUse('Get out', () => g.leaveTuk()); else g.setUse(null); return dist(x, z) < r && (o.fly || Math.abs(g.mine.v) < 3.5); }, ...o }; },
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
  { name:'Red Sarong', place:'The Ruins', hard:1.05, end:'Red Sarong is finished. The whole town drinks tea on Uncle. Free roam is open.',
    scene(g) { g.put('kasun', -15.5, -118.5, SO); g.parkTuk(0, -44, N); },
    steps(g) { const p = parts(g), [x, z] = RUINS; let called = 0; return [
      { ...p.go('Go to the ruins', 14, -143, 6), cp:[-14, -120, EA] },
      { ...p.fight('Clear the ruins', [[['thug1', x - 6, z + 9, { patrol:[[x - 7, z + 9], [x + 6, z + 9]] }], ['thug2', x + 9, z + 5], ['thug1', x - 10, z - 3, { patrol:[[x - 10, z - 6], [x - 10, z + 4]] }], ['thug3', x + 2, z + 5], ['thug1', x + 11, z - 5]], [['thug2', x - 12, z - 9, { alert:true }], ['thug1', x + 12, z - 10, { alert:true }], ['thug2', x, z - 13, { alert:true }]]]), cp:[13, -142, N + -.5] },
      { text:'Beat Red Sarong', kind:'red', at:() => null, cp:[x, z + 13, N], init() { called = 0; this.f = g.spawn('boss', x, z - 9, { alert:true }); this.top = this.f.hp; g.hud.ribbon('The boss', 'RED SARONG'); g.hud.say([R('You broke my camp. You broke my tea time.'), R('Now I break you!')]); }, count() { return `${Math.max(0, Math.ceil(this.f.hp / this.top * 100))}%`; }, boss(f) { const k = f.hp / this.top; if (k < .68 && called === 0 || k < .34 && called === 1) { called++; g.hud.say([R(called === 1 ? 'Boys! Come here!' : 'All of you! Now!')]); for (const [t, a, b] of called === 1 ? [['thug2', x - 13, z - 7], ['thug1', x + 13, z - 7], ['thug2', x + 12, z + 8]] : [['thug3', x - 13, z + 2], ['thug1', x + 13, z - 3], ['thug2', x, z - 13], ['thug1', x - 12, z - 10]]) g.spawn(t, a, b, { alert:true }); } }, tick() { return !this.f.on; }, pay:1000 },
      { ...p.fight('Finish the last men', [[]], { rest:99 }), count:() => '' },
      p.say([K('It is over. It is really over!'), Y('Good. I am hungry.'), K('Kottu. Double cheese. You pay.')]),
    ]; } },
  { name:'Free roam', place:'Town and forest', hard:1, free:true, end:'',
    scene(g) { g.put('uncle', -22, -6.9, SO); g.put('aunty', 21, 41.9, SO); g.put('kasun', -33, -5.8, EA); g.parkTuk(-27, -4.3, EA); },
    steps(g) {
      const spots = [[7, 0], [-72, 26], [24, 46], [48, 30], [0, -30], [CAMP[0], CAMP[1]], [RUINS[0], RUINS[1] + 7], [-48, 22], [70, 0]], p = parts(g), m = g.V(); let k0 = 0, n = 0, cur = null, wait = 0, i = 0;
      const next = () => { const far = spots.filter(s => s !== cur && g.dist(s[0], s[1]) > 28).sort((a, b) => g.dist(...a) - g.dist(...b)); cur = far[Math.min(far.length - 1, Math.random() * 3 | 0)]; i++; const size = Math.min(9, 3 + i); for (let k = 0; k < size; k++) { const a = k / size * 6.283, r = 2 + Math.random() * 6; g.spawn(['thug1', 'thug2', 'thug1', 'thug3', 'thug2'][k % 5], cur[0] + Math.cos(a) * r, cur[1] + Math.sin(a) * r, { yaw:Math.random() * 6 }); } g.hard = Math.min(1.5, .85 + i * .06); };
      return [{ text:'Chase the gangs', kind:'red', cp:[-34, -3, EA], init() { k0 = g.kills; n = 0; i = 0; cur = null; wait = 3; g.hud.stars(0); }, count:() => String(n), at:() => cur && g.alive() ? m.set(cur[0], 2.2, cur[1]) : null,
        tick(dt) {
          if (!g.alive()) { if (cur && wait < 0) { n++; g.score += 250; g.onEvent({ type:'note', text:`Gang ${n} gone  +250` }); wait = 6; g.hud.stars(Math.min(5, Math.ceil(n / 2))); } if ((wait -= dt) < 0) { if (!cur || n >= i) next(); } }
          const t = g.mine.g.position; if (g.S.drive) { if (g.S.speed < 1.5) g.setUse('Get out', () => g.leaveTuk()); else g.setUse(null); } else if (g.dist(t.x, t.z) < 2.6) g.setUse('Drive', () => g.enterTuk(g.mine)); else g.setUse(null); return false;
        } }];
    } },
];
/** The camp before the alarm: they walk their rounds. */
export function campGuards(g) { const [x, z] = CAMP; for (const [t, a, b, o] of [['thug1', 8, 7, { patrol:[[x + 8, z + 7], [x - 2, z + 9]] }], ['thug2', -5, 6], ['thug1', -9, -2, { patrol:[[x - 9, z - 2], [x - 9, z + 7]] }], ['thug3', 1, -7], ['thug1', 9, -5, { patrol:[[x + 9, z - 5], [x + 3, z - 10]] }], ['thug2', -3, -9]]) g.spawn(t, x + a, z + b, o); }
