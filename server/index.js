// One small Node process: serves the built game and runs the rooms.
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream';
import { randomInt, randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { Match } from '../shared/match.js';
import { GUN, ATTACH } from '../shared/guns.js';

const ROOT = resolve(process.env.DIST || join(import.meta.dirname, '../dist'));
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.wasm':'application/wasm', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json', '.webmanifest':'application/manifest+json', '.woff2':'font/woff2' };
const server = http.createServer((req, res) => {
  let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (path === '/health') { res.end('ok'); return; }
  let file = normalize(join(ROOT, path)), st;
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
  try { st = statSync(file); if (st.isDirectory()) { file = join(file, 'index.html'); st = statSync(file); } } catch { res.writeHead(404).end('Not found'); return; }
  const cache = /^\/assets\//.test(path) ? 'public, max-age=31536000, immutable' : /^\/(mp|ai|models|art|tex)\//.test(path) ? 'public, max-age=86400' : 'no-cache';
  let enc = {};
  if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) try { const z = statSync(file + '.gz'); enc = { 'Content-Encoding':'gzip', Vary:'Accept-Encoding' }; st = z; } catch {}
  const tag = `W/"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`, same = req.headers['if-none-match'] === tag;
  enc = { ...enc, ETag:tag };
  if (same) return res.writeHead(304, { 'Cache-Control':cache, ...enc }).end();
  res.writeHead(200, { 'Content-Type':MIME[extname(file)] || 'application/octet-stream', 'Content-Length':st.size, 'Cache-Control':cache, 'X-Content-Type-Options':'nosniff', ...enc });
  if (req.method === 'HEAD') return res.end();
  pipeline(createReadStream(enc['Content-Encoding'] ? file + '.gz' : file), res, () => {});   // closes the file when a phone goes away half way
});

const LOBBY_HOLD = +process.env.LOBBY_HOLD || 25000;
const rooms = new Map();
const wss = new WebSocketServer({ server, path:'/ws', maxPayload:4096 });
const send = (ws, m) => ws?.readyState === 1 && ws.send(JSON.stringify(m));
// Only text and numbers: String() of a crafted object can throw. The joiner stays, Sinhala needs it.
const text = v => typeof v === 'string' || typeof v === 'number' ? String(v) : '';
const cleanName = n => { const s = [...text(n).replace(/[\p{C}<>]/gu, c => c === '\u200d' ? c : '').trim()].slice(0, 14).join(''); return /[^\s\u200d]/.test(s) ? s : 'Nameless'; };
const cleanLoadout = l => (Array.isArray(l) ? l : []).slice(0, 2).filter(g => typeof g?.id === 'string' && Object.hasOwn(GUN, g.id) && !GUN[g.id].soon).map(g => {
  const o = { id:g.id }; for (const k of ['optic','muzzle','mag','under']) o[k] = ATTACH[k].some(a => a.id === g[k]) ? g[k] : ATTACH[k][0].id; return o;
});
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
wss.on('connection', ws => {
  ws.alive = true; ws.budget = 60; ws.on('pong', () => ws.alive = true); ws.on('error', () => {});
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
  if (m.type === 'join') {
    if (ws.room) leave(ws, true);
    let room = rooms.get(text(m.code).trim().toUpperCase());
    if (m.code && !room) return send(ws, { type:'error', text:'No room with that code' });
    if (!room) {
      if (rooms.size >= 500) return send(ws, { type:'error', text:'Server is full. Try again soon' });
      const code = newCode(), pickN = (v, a, d) => a.includes(v) ? v : d;
      room = { code, socks:new Map(), secrets:new Map(), match:new Match({ mode:pickN(m.mode, ['ffa','tdm'], 'ffa'), limit:pickN(m.limit, [5,10,20], 10), minutes:pickN(m.minutes, [3,5,10], 5) }) };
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
  else if (m.type === 'start' && ws.id === room.host && M.phase !== 'live') {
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
    if (news) pushState(r);
    if (r.emptyAt && t - r.emptyAt > 60000) rooms.delete(r.code);
  }
}, 250);
setInterval(() => wss.clients.forEach(ws => { ws.budget = Math.min(60, ws.budget + 30); }), 1000);
setInterval(() => wss.clients.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); }), 15000);
const port = process.env.PORT || 8080;
server.listen(port, () => console.log(`Gini Awi & Gini Keli on :${server.address().port}`));
