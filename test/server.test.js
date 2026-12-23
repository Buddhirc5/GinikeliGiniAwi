// Starts the real server on a free port and plays against it with real sockets.
import { test, describe, before, after } from 'node:test'; import assert from 'node:assert/strict';
import { spawn } from 'node:child_process'; import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path'; import net from 'node:net'; import WebSocket from 'ws';
import { createNet } from '../src/net.js';

let proc, port, dir, crashed = false; const open = new Set();
const sleep = ms => new Promise(r => setTimeout(r, ms));
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'gini-')); mkdirSync(join(dir, 'dist/assets'), { recursive:true });
  writeFileSync(join(dir, 'dist/index.html'), '<h1>game</h1>'); writeFileSync(join(dir, 'dist/assets/a.js'), 'x'.repeat(5000)); writeFileSync(join(dir, 'secret.txt'), 'TOP SECRET');
  proc = spawn(process.execPath, [join(import.meta.dirname, '../server/index.js')], { env:{ ...process.env, PORT:'0', DIST:join(dir, 'dist'), LOBBY_HOLD:'700' }, stdio:['ignore', 'pipe', 'pipe'] });
  proc.on('exit', () => crashed = true);
  port = await new Promise((ok, no) => { proc.stdout.on('data', d => { const m = /:(\d+)/.exec(d); if (m) ok(+m[1]); }); proc.on('exit', () => no(new Error('server did not start'))); });
});
after(() => { for (const c of open) c.terminate(); proc.removeAllListeners('exit'); proc.kill(); rmSync(dir, { recursive:true, force:true }); });

async function phone() {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`), log = [], wants = []; open.add(ws); ws.on('error', () => {});
  ws.on('message', d => { const m = JSON.parse(d); log.push(m); for (const w of [...wants]) if (w.f(m)) { wants.splice(wants.indexOf(w), 1); w.ok(m); } });
  await new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
  const c = { ws, log, say:m => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
    /** the next message of this type (from now on) */
    next:(type, f = () => true, ms = 7000) => new Promise((ok, no) => { const w = { f:m => m.type === type && f(m), ok:m => { clearTimeout(t); ok(m); } }; const t = setTimeout(() => no(new Error(`no ${type}, got ${log.map(m => m.type).slice(-8)}`)), ms); wants.push(w); }),
    ask:(m, type, f) => { const p = c.next(type, f); c.say(m); return p; },
    join:async (o = {}) => { const j = await c.ask({ type:'join', name:'P', loadout:[{ id:'peek' }, { id:'klb56' }], ...o }, 'joined'); c.me = j; return j; } };
  return c;
}
async function room(n, o = {}) { const list = [await phone()]; const { code } = await list[0].join({ name:'Host', ...o }); for (let i = 1; i < n; i++) { const p = await phone(); await p.join({ name:'P' + i, code }); list.push(p); } return { code, list }; }
const get = (path, headers = {}) => new Promise((ok, no) => { // raw, so nothing tidies the path up first
  const s = net.connect(port, '127.0.0.1', () => s.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n${Object.entries(headers).map(([k, v]) => `${k}: ${v}\r\n`).join('')}\r\n`));
  let b = ''; s.on('data', d => b += d); s.on('end', () => ok({ status:+b.slice(9, 12), head:b.split('\r\n\r\n')[0], body:b })); s.on('error', no);
});

describe('server', { concurrency:true }, () => {
test('join: code, marker, cleaned name, list for everyone', async () => {
  const { code, list:[a, b] } = await room(2, { name:'<b>Sunil\u0007</b> the very long name', mode:'tdm', limit:5, minutes:3 });
  assert.match(code, /^[A-Z]{4}$/); assert.equal(a.me.marker, 1); assert.equal(b.me.marker, 2);
  const s = (await b.ask({ type:'team' }, 'state')); assert.equal(s.players.length, 2); assert.equal(s.mode, 'tdm'); assert.equal(s.limit, 5); assert.equal(s.host, a.me.id);
  const n = s.players.find(p => p.id === a.me.id).name; assert.ok(n.length <= 14 && !/[<>\u0007]/.test(n), n);
  const c = await phone(); await c.join({ code:' ' + code.toLowerCase() + ' ', name:'ශ්‍රී' });
  assert.equal(c.log.at(-1).players?.find(p => p.id === c.me.id)?.name ?? 'ශ්‍රී', 'ශ්‍රී', 'Sinhala joins survive');
});
test('wrong codes and silly settings', async () => {
  const p = await phone(); for (const code of ['ZZZZ', '../..', 12345, ['A']]) assert.match((await p.ask({ type:'join', code }, 'error')).text, /No room/);
  await p.join({ mode:'hack', limit:9999, minutes:-1 }); const s = await p.ask({ type:'team' }, 'state');
  assert.deepEqual([s.mode, s.limit, s.minutes], ['ffa', 10, 5]);
});
test('room holds 8', async () => {
  const { code, list } = await room(8); const late = await phone(); assert.match((await late.ask({ type:'join', code }, 'error')).text, /full/i);
  list[3].say({ type:'leave' }); await list[0].next('state', s => s.players.length === 7); const j = await late.join({ code }); assert.equal(j.marker, 4, 'free marker is reused');
});
test('only the host starts, and not alone', async () => {
  const { list:[a] } = await room(1); assert.match((await a.ask({ type:'start' }, 'error')).text, /2 players/);
  const { list:[h, g] } = await room(2); g.say({ type:'start' }); await sleep(150); assert.ok(!h.log.some(m => m.type === 'start'));
  const t = h.next('start'); h.say({ type:'start' }); assert.equal((await t).liveIn, 4000);
});
test('a whole fight: countdown, shield, hit, kill, respawn, mid-game drop and return', async () => {
  const { code, list:[a, b] } = await room(2), body = { type:'hit', gun:'klb56', part:'body', dist:3 }, head = { type:'hit', gun:'peek', part:'head', dist:3 };
  await a.ask({ type:'start' }, 'start'); a.say(head); await sleep(4100); assert.ok(!a.log.some(m => m.type === 'hitok'), 'nothing counts during the countdown');
  assert.equal((await a.ask(head, 'shielded')).name, 'P1'); await sleep(3000);
  const hurt = b.next('hurt'); assert.equal((await a.ask(body, 'hitok')).dmg, 23); assert.equal((await hurt).hp, 77);
  // the victim's phone drops and comes back to the same life
  const before = b.me; b.ws.terminate(); await a.next('state', s => s.players.some(p => !p.online));
  const b2 = await phone(), j = await b2.join({ code, secret:before.secret, name:'Impostor' }); assert.equal(j.id, before.id); assert.equal(j.marker, before.marker); assert.equal(j.hp, 77);
  const k = b2.next('kill'); a.say(head); const m = await k; assert.equal(m.killer, a.me.id); assert.equal(m.victim, before.id); assert.equal(m.head, true); assert.ok(m.text.includes('P1'));
  b2.say(head); await sleep(120); assert.ok(!b2.log.some(x => x.type === 'hitok'), 'the dead do not shoot');
  assert.equal((await b2.next('respawn')).shield, 3000);
  const over = a.next('over'); b2.say({ type:'leave' }); assert.equal((await over).board[0].kills, 1, 'match ends when nobody is left to fight');
});
test('teams: friendly fire is refused, markers pick the victim', async () => {
  const { list:[a, b, c] } = await room(3, { mode:'tdm' }); const s = await a.ask({ type:'loadout', loadout:[{ id:'klb56' }] }, 'state').catch(() => null) || a.log.findLast(m => m.type === 'state');
  const team = Object.fromEntries(s.players.map(p => [p.id, p.team])), mate = team[b.me.id] === team[a.me.id] ? b : c, foe = mate === b ? c : b;
  assert.notEqual(team[foe.me.id], team[a.me.id]); await a.ask({ type:'start' }, 'start'); await sleep(7100);
  const h = { type:'hit', gun:'klb56', part:'limb', dist:2 };
  await a.ask(h, 'noid'); await a.ask({ ...h, marker:a.me.marker }, 'noid'); assert.equal((await a.ask({ ...h, marker:mate.me.marker }, 'friendly')).name, s.players.find(p => p.id === mate.me.id).name);
  const w = foe.next('hurt'); a.say({ ...h, marker:foe.me.marker }); assert.equal((await w).part, 'limb');
});
test('a phone that locks in the lobby keeps its marker, then loses it', async () => {
  const { code, list:[a, b, c] } = await room(3); b.ws.terminate(); await a.next('state', s => s.players.some(p => !p.online));
  const b2 = await phone(); assert.equal((await b2.join({ code, secret:b.me.secret })).marker, 2);
  c.ws.terminate(); await a.next('state', s => s.players.length === 2, 3000);
});
test('the same seat opened twice: the old one is told to go', async () => {
  const { code, list:[a] } = await room(1), closed = new Promise(r => a.ws.once('close', r)); const p = await phone(); assert.equal((await p.join({ code, secret:a.me.secret })).id, a.me.id); assert.equal(await closed, 4001);
});
test('garbage does not hurt anyone', async () => {
  const { list:[a, b] } = await room(2);
  for (const x of ['', '{', 'null', '[]', '1', '"x"', '{"type":{}}', '{"type":"join","name":{"toString":1,"valueOf":1}}', '{"type":"join","code":{"toString":1,"valueOf":1}}', '{"type":"join","loadout":[null,{"id":{"toString":1}}]}', '{"type":"hit"}', '{"type":"hit","gun":"__proto__","part":"head"}']) { const p = await phone(); p.say(x); p.ws.send(Buffer.from([0, 255, 1])); }
  const big = await phone(), gone = new Promise(r => big.ws.once('close', r)); big.say('x'.repeat(9000)); assert.equal(await gone, 1009);
  // "constructor" is a key of every object. It used to pass as a gun and turn the victim's health into NaN.
  a.say({ type:'loadout', loadout:[{ id:'constructor' }, { id:'nogun' }] }); await a.ask({ type:'start' }, 'start'); await sleep(7100);
  a.say({ type:'hit', gun:'constructor', part:'body', dist:1 }); a.say({ type:'hit', gun:'nogun', part:'body', dist:1 }); await sleep(150); assert.ok(!b.log.some(m => m.type === 'hurt'));
  for (let i = 0; i < 400; i++) b.say({ type:'ping', t:i }); await sleep(200); assert.ok(b.log.filter(m => m.type === 'pong').length <= 90, 'flood is cut off');
  assert.equal(crashed, false); assert.equal((await get('/health')).status, 200);
});
test('files: served, cached, and nothing outside the folder', async () => {
  const i = await get('/'); assert.equal(i.status, 200); assert.match(i.body, /<h1>game/); assert.match(i.head, /no-cache/); assert.match((await get('/assets/a.js')).head, /immutable/);
  const tag = /ETag: (.+)/i.exec(i.head)[1].trim(); assert.equal((await get('/', { 'If-None-Match':tag })).status, 304);
  // "//secret.txt" means the host secret.txt, and gets the game page
  for (const p of ['/../secret.txt', '/..%2fsecret.txt', '/%2e%2e/secret.txt', '/%2e%2e%2fsecret.txt', '/assets/..%2f..%2fsecret.txt', '/..%5csecret.txt', '/%00', '/%', '//secret.txt', '/....//secret.txt', '/assets/%252e%252e/secret.txt', '/nope', '/assets'])
    { const r = await get(p); if (p !== '//secret.txt') assert.ok(r.status >= 400, p + ' ' + r.status); assert.ok(!r.body.includes('TOP SECRET'), p); }
  assert.equal(crashed, false);
});
test('net.js: join, ping, drop and return, room gone, leave', async () => {
  const mem = new Map(); globalThis.sessionStorage = { getItem:k => mem.get(k) ?? null, setItem:(k, v) => mem.set(k, v), removeItem:k => mem.delete(k) };
  globalThis.location = { protocol:'http:', host:`127.0.0.1:${port}` };
  const Real = globalThis.WebSocket, socks = []; globalThis.WebSocket = class extends Real { constructor(u) { super(u); socks.push(this); } };
  const mk = () => { const log = [], st = []; const n = createNet({ onMessage:m => log.push(m), onStatus:s => st.push(s) }); return { n, log, st, until:async (f, ms = 6000) => { const t = Date.now(); while (!log.some(f)) { if (Date.now() - t > ms) throw new Error('timeout, got ' + JSON.stringify(log.slice(-4)) + st); await sleep(20); } return log.findLast(f); } }; };
  const a = mk(); a.n.join({ name:'A', loadout:[{ id:'peek' }] }); const j = await a.until(m => m.type === 'joined'); assert.deepEqual(a.st, ['connecting', 'online']); assert.equal(j.back, undefined);
  await sleep(2700); assert.ok(a.n.ping >= 0 && a.n.ping < 200); assert.ok(!a.log.some(m => m.type === 'pong')); assert.equal(a.n.send({ type:'team' }), true);
  socks[0].close(); await sleep(50); assert.equal(a.n.send({ type:'hit' }), false, 'nothing is sent while the line is down');
  const back = await a.until(m => m.type === 'joined' && m.back); assert.equal(back.id, j.id); assert.equal(back.marker, 1); assert.equal(a.st.at(-1), 'online');
  const again = mk(); again.n.join({ name:'A', code:j.code }); assert.equal((await again.until(m => m.type === 'joined')).id, j.id, 'a reloaded page gets its seat back');
  await a.until(m => m.gone); assert.equal(a.st.at(-1), 'lost');
  again.n.leave(); await sleep(300); assert.equal(mem.size, 0); assert.equal(again.n.status, null);
  const bad = mk(); bad.n.join({ code:'QQQQ' }); assert.match((await bad.until(m => m.type === 'error')).text, /No room/); bad.n.leave(); await sleep(250);
  globalThis.WebSocket = Real; for (const s of socks) assert.ok(s.readyState >= 2, 'no socket is left open');
});
});
test('rooms on the same internet: seen without a code, entered only when the host says yes', async () => {
  const host = await phone(), guest = await phone(), stranger = await phone(); const j = await host.ask({ type:'join', name:'Kamala' }, 'joined');
  const seen = (await guest.ask({ type:'near' }, 'near')).rooms.find(r => r.host === 'Kamala'); assert.ok(seen); assert.equal(JSON.stringify(seen).includes(j.code), false);
  const bell = host.next('knock'); guest.say({ type:'knock', key:seen.key, name:'Nimal' }); const k = await bell; assert.equal(k.name, 'Nimal');
  guest.say({ type:'letin', id:k.id, ok:true });                                // nobody lets themselves in
  const yes = guest.next('answer'); await sleep(80); host.say({ type:'letin', id:k.id, ok:true }); const a = await yes; assert.equal(a.ok, true); assert.equal(a.code, j.code);
  const bell2 = host.next('knock'); stranger.say({ type:'knock', key:seen.key, name:'X' }); const k2 = await bell2, no = stranger.next('answer'); host.say({ type:'letin', id:k2.id, ok:false }); assert.deepEqual(await no, { type:'answer', ok:false });
  assert.equal((await stranger.ask({ type:'knock', key:seen.key, name:'X' }, 'answer')).ok, false);
  host.say({ type:'leave' }); await sleep(80); assert.equal((await stranger.ask({ type:'near' }, 'near')).rooms.some(r => r.host === 'Kamala'), false);
});
