import test from 'node:test'; import assert from 'node:assert/strict';
import { Match } from '../shared/match.js'; import { hitPart, distanceTo } from '../shared/hit.js'; import { resolveGun, damage } from '../shared/guns.js';
function game(n = 2, mode = 'ffa', limit = 10) {
  let t = 1e6; const m = new Match({ mode, limit, now:() => t, rand:() => 0 });
  for (let i = 0; i < n; i++) m.add('p' + i, 'P' + i).loadout = [{ id:'klb56' }, { id:'peek' }];
  assert.equal(m.start(), null); t += 8000; m.drain();
  return { m, step:ms => { t += ms; m.tick(); } };
}
test('sniper headshot kills, victim respawns shielded', () => {
  const { m, step } = game(); assert.equal(m.hit('p0', { gun:'peek', part:'head', dist:10 }), 'hit');
  assert.equal(m.players.get('p1').alive, false); assert.equal(m.players.get('p0').kills, 1);
  assert.equal(m.hit('p1', { gun:'peek', part:'head', dist:1 }), 'ignored', 'dead players cannot shoot');
  step(5100); assert.equal(m.players.get('p1').alive, true); step(1000);
  assert.equal(m.hit('p0', { gun:'klb56', part:'body', dist:1 }), 'shielded');
});
test('cheaters: wrong gun and impossible fire rate are ignored', () => {
  const { m } = game(); assert.equal(m.hit('p0', { gun:'loku50', part:'head' }), 'ignored');
  const r = Array.from({ length:20 }, () => m.hit('p0', { gun:'klb56', part:'limb', dist:1 }));
  assert.ok(r.filter(x => x === 'hit').length <= 4);
});
test('group game needs a marker and blocks friendly fire', () => {
  const { m } = game(4, 'tdm'); const [a, b, c] = [...m.players.values()];
  assert.equal(m.hit('p0', { gun:'klb56', part:'body' }), 'noid');
  assert.equal(m.hit('p0', { gun:'klb56', part:'body', marker:c.marker }), 'friendly');
  assert.equal(m.hit('p0', { gun:'klb56', part:'body', marker:b.marker }), 'hit'); assert.ok(a);
});
test('no printing: anyone counts, nobody dies, teams add up', () => {
  let t = 1e6; const m = new Match({ mode:'tdm', open:true, limit:2, now:() => t }); for (let i = 0; i < 4; i++) m.add('p' + i, 'P' + i).loadout = [{ id:'peek' }];
  assert.equal(m.start(), null); t += 4000;
  const shot = (p, who) => { t += 3000; const r = m.hit(p, { gun:'peek', part:'head', dist:3, who }); return r; };
  assert.equal(shot('p0', 7), 'hit'); assert.equal(m.players.get('p0').kills, 1);
  t -= 1500; assert.equal(shot('p0', 7), 'down', 'the same person cannot be farmed');
  assert.equal(m.phase, 'live'); assert.equal(shot('p2', 7), 'hit'); assert.equal(m.phase, 'over', 'team kills are added together');
  assert.ok([...m.players.values()].every(p => p.alive && p.deaths === 0)); assert.ok(m.drain().filter(e => e.type === 'kill').every(e => e.victim === null));
});
test('kill limit and clock end the match', () => {
  const a = game(2, 'ffa', 1); a.m.hit('p0', { gun:'peek', part:'head' }); assert.equal(a.m.phase, 'over');
  const b = game(); b.step(6 * 60000); assert.equal(b.m.phase, 'over');
});
const pose = []; const P = (i, x, y) => pose[i] = { x, y, v:1 };
P(0,100,40);P(7,108,38);P(8,92,38);P(11,125,75);P(12,75,75);P(13,140,110);P(14,60,110);P(15,150,140);P(16,50,140);P(23,115,150);P(24,85,150);P(25,117,200);P(26,83,200);P(27,118,250);P(28,82,250);
const man = { box:{ x:45, y:15, w:110, h:250 }, pose };
test('hit zones follow the body, not the box', () => {
  assert.equal(hitPart(man,100,38),'head'); assert.equal(hitPart(man,100,110),'body'); assert.equal(hitPart(man,118,225),'limb');
  assert.equal(hitPart(man,50,25),null,'empty corner of the box is a miss'); assert.equal(hitPart(man,300,100),null);
});
test('distance and damage are sane', () => {
  const d = distanceTo(man, 640, 65*Math.PI/180); assert.ok(d > 3 && d < 6, String(d));
  const g = resolveGun('klb56', { mag:'ext', muzzle:'comp' }); assert.equal(g.mag, 45); assert.ok(damage(g,'head',2) > damage(g,'body',2) && damage(g,'body',60) < damage(g,'body',2));
});
test('no holes in the body: the neck counts, the air beside it does not', () => {
  for (let y = 25; y < 150; y++) assert.ok(hitPart(man,100,y), 'hole at y=' + y);
  assert.equal(hitPart(man,100,62),'body'); assert.equal(hitPart(man,125,55),null); assert.equal(hitPart(man,78,55),null);
});
test('a gun that is only a property name is not a gun, and names with $ stay as typed', () => {
  const { m } = game(); m.players.get('p0').loadout = [{ id:'constructor' }, { id:'peek' }]; m.players.get('p0').name = "$&$'";
  assert.equal(m.hit('p0', { gun:'constructor', part:'body', dist:1 }), 'ignored'); assert.equal(m.players.get('p1').hp, 100);
  m.hit('p0', { gun:'peek', part:'head', dist:1 }); assert.ok(m.drain().find(e => e.type === 'kill').text.includes("$&$'"));
});
test('late joiner is shielded, clock is zero after the end, last one standing ends it', () => {
  const { m } = game(3); assert.ok(m.state().left > 0); const n = m.add('late', 'Late'); assert.ok(n.shield > m.now());
  assert.equal(m.hit('p0', { gun:'klb56', part:'body', marker:n.marker }), 'shielded');
  m.remove('late'); m.remove('p2'); assert.equal(m.phase, 'live'); m.remove('p1'); assert.equal(m.phase, 'over'); assert.equal(m.state().left, 0);
});
test('half a person at the edge of the picture is not far away', () => {
  const f = 65*Math.PI/180, full = distanceTo(man, 640, f), top = pose.slice(0, 17), half = distanceTo({ box:{ x:75, y:15, w:60, h:120 }, pose:top }, 640, f);
  assert.ok(Math.abs(half / full - 1) < .35, `${half} and ${full}`);
});
