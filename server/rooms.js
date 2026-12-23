// Rooms and players. Everything lives in the memory of this process.
import { randomInt, randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { Match } from '../shared/match.js';
import { GUN, ATTACH } from '../shared/guns.js';

const LOBBY_HOLD = +process.env.LOBBY_HOLD || 25000;
const rooms = new Map();
export const wss = new WebSocketServer({ noServer:true, maxPayload:4096 });
/** Puts the game line on any http server. */
export function attach(server, ok = () => true) {
  server.on('upgrade', (req, sock, head) => ok(req) ? wss.handleUpgrade(req, sock, head, ws => wss.emit('connection', ws, req)) : sock.destroy());
}
const send = (ws, m) => ws?.readyState === 1 && ws.send(JSON.stringify(m));
// Only text and numbers: String() of a crafted object can throw. The joiner stays, Sinhala needs it.
const text = v => typeof v === 'string' || typeof v === 'number' ? String(v) : '';
const cleanName = n => { const s = [...text(n).replace(/[\p{C}<>]/gu, c => c === '\u200d' ? c : '').trim()].slice(0, 14).join(''); return /[^\s\u200d]/.test(s) ? s : 'Nameless'; };
const cleanLoadout = l => (Array.isArray(l) ? l : []).slice(0, 2).filter(g => typeof g?.id === 'string' && Object.hasOwn(GUN, g.id) && !GUN[g.id].soon).map(g => {
  const o = { id:g.id }; for (const k of ['optic','muzzle','mag','under']) o[k] = ATTACH[k].some(a => a.id === g[k]) ? g[k] : ATTACH[k][0].id; return o;
});
// Phones on the same internet see each other's open lobbies. Nobody gets the code that way: they knock, and the host decides.
const PROXY = !!process.env.VERCEL || process.env.TRUST_PROXY === '1';
function homeOf(req) {
  const h = req?.headers || {}, a = ((PROXY && text(h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0])) || req?.socket?.remoteAddress || '').trim().replace(/^::ffff:/, '');
  return a.includes(':') ? a.split(':').slice(0, 4).join(':') : a;             // one home has many v6 addresses, they share the first half
}
const nearList = ws => ws.home ? [...rooms.values()].filter(r => r.home === ws.home && r.match.phase === 'lobby' && r.socks.has(r.host) && r.match.players.size < 8).slice(-5).reverse().map(r => ({ key:r.key, host:r.match.players.get(r.host)?.name || 'Someone', n:r.socks.size })) : [];
const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ'; let c; do c = Array.from({ length:4 }, () => A[randomInt(A.length)]).join(''); while (rooms.has(c)); return c; };
function flush(room) {
  for (const { to, ...e } of room.match.drain()) to ? send(room.socks.get(to), e) : room.socks.forEach(s => send(s, e));
}
const pushState = room => room.socks.forEach(s => send(s, { type:'state', code:room.code, host:room.host, ...room.match.state() }));

function leave(ws, forget) {
  const room = rooms.get(ws.room); if (!room || room.socks.get(ws.id) !== ws) return;
  room.socks.delete(ws.id); ws.room = null;
  const p = room.match.players.get(ws.id);
  if (p) p.online = false;
  if (forget) room.match.remove(ws.id); else if (p && room.match.phase === 'lobby') p.goneAt = Date.now();   // a locked phone keeps its seat and marker for a while
  if (!room.socks.size) room.emptyAt = Date.now();
  else if (room.host === ws.id) room.host = room.socks.keys().next().value;
  flush(room); pushState(room);
}
wss.on('connection', (ws, req) => {
  ws.home = homeOf(req); ws.alive = true; ws.budget = 60; ws.on('pong', () => ws.alive = true); ws.on('error', () => {});
  ws.on('close', () => leave(ws, false));
  ws.on('message', raw => {
    if (--ws.budget < 0) return;
    try { handle(ws, raw); } catch (e) { console.error('bad message:', e.message); }   // one phone must never stop the server
  });
});
function handle(ws, raw) {
  let m; try { m = JSON.parse(raw); } catch { return; }
  if (!m || typeof m !== 'object') return;
  if (m.type === 'ping') return send(ws, { type:'pong', t:m.t });
  if (m.type === 'near') return send(ws, { type:'near', rooms:nearList(ws) });
  if (m.type === 'knock') {
    const r = [...rooms.values()].find(r => r.key === m.key), host = r && r.home === ws.home && r.match.phase === 'lobby' && r.socks.get(r.host);
    if (!host || ws.refused) return send(ws, { type:'answer', ok:false });
    if (r.knocks.size >= 8) return; ws.knock ||= randomUUID().slice(0, 8); r.knocks.set(ws.knock, ws); return send(host, { type:'knock', id:ws.knock, name:cleanName(m.name) });
  }
  if (m.type === 'join') {
    if (ws.room) leave(ws, true);
    let room = rooms.get(text(m.code).trim().toUpperCase());
    if (m.code && !room) return send(ws, { type:'error', noroom:true, text:'No room with that code' });
    if (!room) {
      if (rooms.size >= 500) return send(ws, { type:'error', text:'Server is full. Try again soon' });
      const code = newCode(), pickN = (v, a, d) => a.includes(v) ? v : d;
      room = { code, key:randomUUID(), home:ws.home, knocks:new Map(), socks:new Map(), secrets:new Map(), match:new Match({ mode:pickN(m.mode, ['ffa','tdm'], 'ffa'), open:m.open === true, limit:pickN(m.limit, [5,10,20], 10), minutes:pickN(m.minutes, [3,5,10], 5) }) };
      rooms.set(code, room);
    }
    // A dropped phone comes back to the same seat with its secret.
    let id = room.secrets.get(m.secret), p = id && room.match.players.get(id), secret = m.secret;
    if (p) { const old = room.socks.get(id); if (old && old !== ws) { old.room = null; old.close(4001, 'replaced'); } }
    else {
      id = randomUUID().slice(0, 8); secret = randomUUID();
      const M = room.match, away = M.players.size >= 8 && M.phase !== 'live' && [...M.players].find(([, q]) => !q.online);
      if (away) M.remove(away[0]);                       // a held seat makes way for someone who is here
      p = M.add(id, cleanName(m.name));
      if (!p) return send(ws, { type:'error', text:'Room is full (8 players)' });
      room.secrets.set(secret, id);
    }
    p.online = true; p.goneAt = 0; p.loadout = cleanLoadout(m.loadout); ws.id = id; ws.room = room.code; room.socks.set(id, ws); room.emptyAt = 0;
    if (!room.host || !room.socks.has(room.host)) room.host = id;
    send(ws, { type:'joined', id, secret, code:room.code, marker:p.marker, hp:p.hp, alive:p.alive });
    return pushState(room);
  }
  const room = rooms.get(ws.room), p = room?.match.players.get(ws.id); if (!p) return;
  const M = room.match;
  if (m.type === 'leave') return leave(ws, true);
  if (m.type === 'loadout' && M.phase !== 'live') p.loadout = cleanLoadout(m.loadout);
  else if (m.type === 'team' && M.phase !== 'live') { p.team = p.team ? 0 : 1; pushState(room); }
  else if (m.type === 'letin' && ws.id === room.host) {
    const k = room.knocks.get(m.id); room.knocks.delete(m.id); if (k) { if (m.ok !== true) k.refused = true; send(k, m.ok === true ? { type:'answer', ok:true, code:room.code } : { type:'answer', ok:false }); }
  } else if (m.type === 'start' && ws.id === room.host && M.phase !== 'live') {
    for (const [id, q] of M.players) if (!q.online) M.remove(id);
    const err = M.start(); if (err) { send(ws, { type:'error', text:err }); return pushState(room); }
    pushState(room); flush(room);
  } else if (m.type === 'hit') { const r = M.hit(ws.id, m); flush(room); if (r === 'hit') pushState(room); }
}
setInterval(() => {
  const t = Date.now();
  for (const r of rooms.values()) {
    const M = r.match; M.tick();
    let news = M.events.some(e => e.type !== 'heal'); flush(r);      // healing is private, the others need no new list
    if (M.phase === 'lobby') for (const [id, p] of M.players) if (!p.online && t - p.goneAt > LOBBY_HOLD) { M.remove(id); news = true; }
    for (const [id, k] of r.knocks) if (k.readyState !== 1) r.knocks.delete(id);
    if (news) pushState(r);
    if (r.emptyAt && t - r.emptyAt > 60000) rooms.delete(r.code);
  }
}, 250);
setInterval(() => wss.clients.forEach(ws => { ws.budget = Math.min(60, ws.budget + 30); }), 1000);
setInterval(() => wss.clients.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); }), 15000);
