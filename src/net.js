// The line to the game server. Keeps your seat through tunnels, lock screens and reloads.
const KEY = 'gini.seat', STEPS = [250, 600, 1200, 2500, 4000];
const keep = {
  get() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } },
  set(v) { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch {} },
};
const wsUrl = () => import.meta.env?.VITE_WS_URL || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

/**
 * onMessage(msg)  every server message except pong. Added here: { type:'error', text, gone:true } when the room no longer exists,
 *                 and { type:'joined', back:true, ... } when a dropped phone got its seat back.
 * onStatus('connecting' | 'online' | 'lost')
 */
export function createNet({ onMessage = () => {}, onStatus = () => {} } = {}) {
  let ws = null, want = null, seat = null, tries = 0, timer = 0, beat = 0, heard = 0, status = null, asked = 0, misses = 0;
  const api = { ping:0, get status() { return status; }, get seat() { return seat; }, join, send, leave };
  const tell = s => { if (s !== status) { status = s; onStatus(s); } };
  const raw = m => { if (ws?.readyState !== 1) return false; ws.send(JSON.stringify(m)); return true; };

  function join({ name, code, mode, open, limit, minutes, loadout }) {
    want = { name, code:code ? String(code).trim().toUpperCase() : undefined, mode, open, limit, minutes, loadout };
    const old = keep.get(); seat = want.code && old?.code === want.code ? old : null;       // the page was reloaded
    tries = 0; asked = 0; misses = 0; if (ws?.readyState === 1) hello(); else connect();
  }
  function hello() { asked = performance.now(); raw({ type:'join', ...want, code:seat?.code || want.code, secret:seat?.secret }); }
  function connect() {
    drop(); if (!want) return;
    clearTimeout(timer); tell('connecting');
    let s; try { s = new WebSocket(wsUrl()); } catch { return again(); }
    ws = s; const slow = setTimeout(() => { if (ws === s && s.readyState === 0) again(); }, 7000);
    s.onopen = () => { clearTimeout(slow); heard = performance.now(); hello(); clearInterval(beat); beat = setInterval(tick, 2500); };
    s.onmessage = e => { heard = performance.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (ws === s && m) take(m); };
    s.onclose = e => { clearTimeout(slow); if (ws !== s) return; if (e.code === 4001) { drop(); want = null; seat = null; tell('lost'); onMessage({ type:'error', text:'You joined from another tab', gone:true }); } else again(); };
    s.onerror = () => {};
  }
  function drop() { clearInterval(beat); const s = ws; ws = null; if (s) { s.onopen = s.onmessage = s.onclose = null; try { s.close(); } catch {} } }
  function again() {
    drop(); if (!want) return; tell('lost'); clearTimeout(timer);
    timer = setTimeout(connect, STEPS[Math.min(tries++, STEPS.length - 1)] * (.8 + Math.random() * .4));
  }
  function take(m) {
    if (m.type === 'pong') { const p = performance.now() - m.t; if (p >= 0) api.ping = Math.round(api.ping ? api.ping * .7 + p * .3 : p); return; }
    if (m.type === 'joined') {
      const back = !!seat && m.secret === seat.secret; seat = { code:m.code, secret:m.secret, id:m.id }; keep.set(seat); tries = 0; misses = 0; asked = 0; tell('online');
      return onMessage(back ? { ...m, back } : m);
    }
    if (m.type === 'error' && asked) {                   // the join itself was refused
      asked = 0;
      // A cloud host can run several copies of the server. A fresh line may reach the copy that has our room.
      if (m.noroom && misses++ < 11) { drop(); clearTimeout(timer); timer = setTimeout(connect, 60 + 25 * misses); return; }
      if (seat) { const typed = want.code === seat.code; seat = null; keep.set(null); want = null; clearTimeout(timer); drop(); tell('lost'); return onMessage({ ...m, text:typed ? m.text : 'That room has closed', gone:true }); }
    }
    onMessage(m);
  }
  function tick() {
    const quiet = performance.now() - heard;
    if (quiet > 9000 || (asked && performance.now() - asked > 7000)) return again();       // iOS leaves dead sockets looking open
    raw({ type:'ping', t:performance.now() });
  }
  /** false = not sent. A hit that could not be sent is not kept: it would land long after the shot. */
  function send(m) {
    if (m.type === 'loadout' && want) want.loadout = m.loadout;
    return status === 'online' && raw(m);
  }
  function leave() {
    if (seat) raw({ type:'leave' });
    want = seat = null; keep.set(null); clearTimeout(timer); api.ping = 0; status = null;
    const s = ws; ws = null; clearInterval(beat);
    if (s) { s.onopen = s.onclose = s.onmessage = null; if (s.readyState === 1) setTimeout(() => s.close(1000), 150); else try { s.close(); } catch {} }
  }
  const wake = () => {
    if (!want || (typeof document !== 'undefined' && document.hidden)) return;
    if (!ws || ws.readyState > 1) { tries = 0; return connect(); }
    if (ws.readyState === 1) { const s = ws, at = performance.now(); raw({ type:'ping', t:at }); setTimeout(() => { if (ws === s && heard < at) { tries = 0; connect(); } }, 2000); }
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', wake);
  if (typeof addEventListener === 'function') { addEventListener('online', wake); addEventListener('pageshow', wake); }
  return api;
}

/** Open rooms on the same internet. onList([{key, host, n}]). knock(key, name) -> Promise<code | null>. */
export function findNear(onList) {
  let ws = null, timer = 0, off = false, answer = null, last = '', empty = 0;
  const say = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  function open() {
    if (off) return; try { ws = new WebSocket(wsUrl()); } catch { return; }
    empty = 0; ws.onopen = () => { say({ type:'near' }); timer = setInterval(() => document.hidden || say({ type:'near' }), 2500); };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.type === 'near') { const s = JSON.stringify(m.rooms); if (s !== last) { last = s; onList(m.rooms); } if (m.rooms.length) empty = 0; else if (++empty > 2 && !answer) ws.close(); } else if (m.type === 'answer') { answer?.(m.ok ? m.code : null); answer = null; } };
    ws.onclose = () => { clearInterval(timer); answer?.(null); answer = null; if (!off) setTimeout(open, empty > 2 ? 200 : 3000); };   // nothing here: the room may live in another copy of the server
  }
  open();
  return { knock:(key, name) => new Promise(ok => { answer?.(null); answer = ok; say({ type:'knock', key, name }); setTimeout(() => { if (answer === ok) { answer = null; ok(null); } }, 30000); }), stop() { off = true; clearInterval(timer); answer = null; const s = ws; ws = null; if (s) { s.onclose = s.onmessage = null; try { s.close(); } catch {} } } };
}
