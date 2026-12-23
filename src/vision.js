// "Who is under the crosshair?" Grabs camera frames, hands them to the detector in a worker, answers shots.
//
// createVision({ video, getFovY }) -> vision
//   video     full-screen element with object-fit: cover, scaled around its centre by CSS when zoomed
//   getFovY   () => vertical field of view of the screen in radians, WITHOUT zoom
//   load(onProgress) -> Promise<bool>, start(), stop(), setZoom(z), setNeedIds(bool), dispose()
//   shoot({dx,dy}) -> Promise<null | {part, dist, marker, id}>   CSS px from the screen centre, y down
//   target    null | {part, dist, marker, id}   people  [{id, score, marker, pose, box:{x,y,w,h}}] in the same CSS px as shoot()
//   ms        smoothed time from grabbing a frame to its answer   brightness 0..1   info  what it runs on
const SHOT_LIFE = 2200, LONG = 1280;
const now = () => performance.now();

/** Where screen pixels fall in the video. scale = CSS px per video px, zoom included. */
export function coverMap(vw, vh, cw, ch, zoom = 1) {
  const s0 = Math.max(cw / vw, ch / vh), scale = s0 * zoom;
  return { s0, scale, seenW:cw / scale, seenH:ch / scale, x:dx => vw / 2 + dx / scale, y:dy => vh / 2 + dy / scale };
}
/** The part of the video worth sending: all of it, or a middle cut when zoomed in. `k` = video px per sent px. */
export function grabArea(vw, vh, zoom = 1) {
  const f = 1 / Math.max(1, zoom / 1.7), w = Math.round(vw * f), h = Math.round(vh * f), k = Math.max(1, Math.max(w, h) / LONG);
  return { x:Math.round((vw - w) / 2), y:Math.round((vh - h) / 2), w, h, k, W:Math.round(w / k), H:Math.round(h / k) };
}

export function createVision({ video, getFovY }) {
  const base = new URL(import.meta.env?.BASE_URL || '/', location.href).href;
  let link = null, loading = null, running = false, needIds = false, zoom = 1, timer = 0;
  let busy = null, waiting = null, shotNo = 0, runNo = 0;
  let target = null, targetAt = 0, resultAt = 0, people = [], ms = 0, light = null, lightAt = 0, errors = 0, revive = 0, slowPath = false;

  // ---- the detector: worker, or the page itself when the worker cannot do it
  function workerLink(want) {
    const w = new Worker(new URL('./vision.worker.js', import.meta.url), { type:'module', name:'vision' });
    return {
      kind:'worker', kill:() => { w.onmessage = w.onerror = null; w.terminate(); },
      load:report => new Promise((ok, no) => {
        let last = now(); const watch = setInterval(() => { if (now() - last > 45000) end(no, new Error('worker is stuck')); }, 2000);
        const end = (f, v) => { clearInterval(watch); f(v); };
        w.onerror = e => { e.preventDefault?.(); end(no, new Error(e.message || 'worker failed')); };
        w.onmessage = ({ data:m }) => {
          last = now();
          if (m.type === 'progress') report(m.p);
          else if (m.type === 'ready') { w.onmessage = receive; w.onerror = e => { e.preventDefault?.(); broken(); }; end(ok, m.info); }
          else if (m.type === 'failed') end(no, Object.assign(new Error(m.text), { code:m.code }));
        };
        w.postMessage({ type:'load', base, want });
      }),
      run:f => w.postMessage(f, f.bmp.close ? [f.bmp] : []), reset:() => w.postMessage({ type:'reset' }),
    };
  }
  async function pageLink(want) {
    const { createEngine } = await import('./vision.worker.js');
    const engine = createEngine({ base, onLost:() => broken() });
    return { kind:'page', kill:() => engine.close(), load:report => engine.load(report, want), reset:() => engine.reset(),
      // Off the tap handler first, so the shot sound and flash are never held up.
      run:f => setTimeout(async () => {
        let m; try { m = { data:{ type:'result', n:f.n, r:await engine.run(f) } }; } catch (e) { m = { data:{ type:'error', n:f.n, text:String(e) } }; }
        f.bmp.close?.(); receive(m);
      }, 0) };
  }
  async function connect(report, want = 'GPU') {
    let why;
    for (const make of slowPath ? [pageLink] : [workerLink, pageLink]) {
      let l; try { l = await make(want); const info = await l.load(report); link = l; api.info = { ...info, on:l.kind }; return true; }
      catch (e) { why = e; l?.kill(); if (e.code === 'nogl') slowPath = true; }
    }
    api.info = { error:String(why?.message || why) }; return false;
  }
  /** The GPU context was lost (iOS does this to pages in the background) or the detector hangs: build it again. */
  async function broken() {
    if (!link) return;
    link.kill(); link = null; const b = busy; busy = null; errors = 0; if (b) giveUp(b.shots); if (revive >= 4) return;
    const want = ++revive > 1 ? 'CPU' : 'GPU';
    loading = connect(() => {}, want); await loading; loading = null; if (running) next(0);
  }

  // ---- frames
  function usable() {
    if (video.readyState < 2 || !video.videoWidth || document.hidden) return false;
    const t = video.srcObject?.getVideoTracks?.()[0]; return !video.srcObject || t?.readyState === 'live';
  }
  let sheet = null;
  function snapshot(a) {                                 // the picture is taken now, even though the promise settles later
    const size = a.k > 1 ? { resizeWidth:a.W, resizeHeight:a.H } : undefined;
    const byCanvas = () => {
      sheet ||= document.createElement('canvas'); if (sheet.width !== a.W || sheet.height !== a.H) { sheet.width = a.W; sheet.height = a.H; }
      const c = sheet.getContext('2d', { alpha:false }); c.drawImage(video, a.x, a.y, a.w, a.h, 0, 0, a.W, a.H);
      return createImageBitmap(sheet);
    };
    try {
      const p = size ? createImageBitmap(video, a.x, a.y, a.w, a.h, size) : createImageBitmap(video, a.x, a.y, a.w, a.h);
      return p.then(b => b.width === a.W && b.height === a.H ? b : (b.close(), byCanvas()), byCanvas);
    } catch { return byCanvas(); }
  }
  function grab(shots) {
    const vw = video.videoWidth, vh = video.videoHeight, cw = video.clientWidth || innerWidth, ch = video.clientHeight || innerHeight;
    const m = coverMap(vw, vh, cw, ch, zoom), a = grabArea(vw, vh, zoom);
    return { t:now(), pic:snapshot(a), shots, m, a, cw, ch, zoom };
  }
  const drop = g => g?.pic.then(b => b.close?.(), () => {});
  const giveUp = shots => { for (const s of shots) s.done(null); };
  async function sendOut(g) {
    busy = g; g.sentAt = now(); next(7100);                // the timer is the watchdog now
    let bmp; try { bmp = await g.pic; } catch { if (busy === g) { busy = null; giveUp(g.shots); next(200); } return; }
    if (busy !== g || !link) { bmp.close?.(); return; }
    const { m, a } = g, s = m.scale * a.k;                // s = CSS px per sent px
    const lit = now() - lightAt > 500; if (lit) lightAt = now();
    g.n = ++runNo; g.s = s;
    link.run({ type:'run', n:g.n, bmp, t:g.t, assist:7 / s, view:Math.max(m.seenW, m.seenH) / a.k, frameH:g.ch / (m.s0 * a.k), fovY:getFovY?.() || 1.13,
      needIds, light:lit, shots:g.shots.map(q => ({ id:q.id, x:a.W / 2 + q.dx / s, y:a.H / 2 + q.dy / s })) });
  }
  function receive({ data:m }) {
    if (m.type === 'lost') return broken();
    const g = busy; if (!g || m.n !== g.n) return;
    busy = null; const t = now(), took = t - g.t;
    if (m.type === 'result') {
      const r = m.r, s = g.s, W = g.a.W / 2, H = g.a.H / 2; errors = 0; resultAt = t; ms += (took - ms) * (ms ? .15 : 1);
      if (r.light != null) light = light == null ? r.light : light + (r.light - light) * .35;
      const put = p => ({ x:(p.x - W) * s, y:(p.y - H) * s, v:p.v });
      people = r.people.map(p => ({ ...p, box:{ ...put(p.box), w:p.box.w * s, h:p.box.h * s }, pose:p.pose && p.pose.map(put) }));
      if (r.target) {                                    // shows at once, leaves only after it has really gone
        const was = target; target = r.target; targetAt = t;
        if (was && was.id === target.id) target.dist = was.dist + (target.dist - was.dist) * .4;
      } else if (t - targetAt > Math.max(170, Math.min(420, ms * 1.6))) target = null;
      for (const q of g.shots) q.done(r.hits.find(h => h.id === q.id)?.hit ?? null);
      api.last = { note:r.note, looks:r.looks, engineMs:r.ms, detMs:r.detMs, took, size:[g.a.W, g.a.H] }; Object.assign(api.info, r.delegates);
    } else { api.info.error = m.text; giveUp(g.shots); if (++errors >= 3) return broken(); }
    if (waiting) { const w = waiting; waiting = null; sendOut(w); } else if (running) next();
  }
  // Rest between frames so the phone stays cool: at most 15 looks a second, and never more than about 70% of the time.
  function next(wait = link?.kind === 'page' ? Math.max(70, ms * 1.6) : Math.max(8, 66 - ms, ms * .4)) { clearTimeout(timer); timer = setTimeout(look, wait); }
  function look() {
    if (!running) return;
    if (busy) { if (now() - busy.sentAt > 7000) broken(); else next(500); return; }
    if (!usable()) { target = null; people = []; return next(250); }
    if (!link) return next(300);
    sendOut(grab([]));
  }

  const api = {
    info:{}, last:null,
    load(onProgress = () => {}) {
      if (link) { onProgress(1); return Promise.resolve(true); }
      let top = 0; const report = p => { if (p > top) onProgress(top = Math.min(1, p)); };
      return loading ||= connect(report).catch(() => false).then(ok => { loading = null; if (ok) onProgress(1); if (ok && running) next(0); return ok; });
    },
    start() { if (running) return; running = true; people = []; target = null; link?.reset(); next(0); },
    stop() {
      running = false; clearTimeout(timer); target = null; people = [];
      if (waiting) { giveUp(waiting.shots); drop(waiting); waiting = null; } if (busy) { giveUp(busy.shots); busy.shots = []; }
    },
    setZoom(z) { zoom = z > 1 ? z : 1; },
    setNeedIds(on) { needIds = !!on; },
    shoot({ dx = 0, dy = 0 } = {}) {
      if (!running || !link || !usable()) return Promise.resolve(null);
      return new Promise(ok => {
        const q = { id:++shotNo, dx, dy, done:v => { clearTimeout(q.end); q.done = () => {}; ok(v); } };
        q.end = setTimeout(() => q.done(null), SHOT_LIFE);
        // The picture on screen at the moment of the shot decides. While the detector is busy the next shots share one picture,
        // retaken when it gets old, so holding the trigger can never build up a queue.
        if (waiting && waiting.zoom === zoom && now() - waiting.t < 90) waiting.shots.push(q);
        else if (waiting) { const old = waiting; waiting = grab([...old.shots, q]); drop(old); }
        else if (busy) waiting = grab([q]);
        else sendOut(grab([q]));
        if (waiting && waiting.shots.length > 40) giveUp(waiting.shots.splice(0, waiting.shots.length - 40));
      });
    },
    dispose() { api.stop(); link?.kill(); link = null; removeEventListener('pagehide', bye); },
    get target() { return target && now() - resultAt < Math.max(700, ms * 3) ? target : null; },
    get people() { return people; }, get ms() { return ms; }, get running() { return running; },
    get brightness() { return light ?? .6; },
  };
  const bye = e => { if (!e.persisted) api.dispose(); };
  addEventListener('pagehide', bye);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { target = null; people = []; } else if (running) { link?.reset(); if (!busy) next(0); } });
  return api;
}
