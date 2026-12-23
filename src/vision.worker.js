// Finds people in camera frames. Runs in a module worker; vision.js can also import createEngine on the page
// for phones whose workers have no WebGL (iOS 16). Every coordinate in here is a pixel of the frame it was given.
import { ObjectDetector, PoseLandmarker } from '@mediapipe/tasks-vision';
import { hitPart, distanceTo } from '../shared/hit.js';

export const MP_VERSION = '1.5.0';                       // test/vision.test.js checks this against node_modules
const FILES = [['mp/vision_wasm_module_internal.wasm', 13793942], ['ai/efficientdet_lite0.tflite', 4602795], ['ai/pose_landmarker_lite.task', 5777746]];
const DET = 320, POSE = 256, MARKERS = 32;
const IN_WORKER = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;
const now = () => performance.now();

function canvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return Object.assign(document.createElement('canvas'), { width:w, height:h });
}
/** MediaPipe uploads frames through WebGL even for its CPU models, so without it there is nothing to run. */
function glCanvas() {
  const page = () => document.createElement('canvas'), works = c => { try { return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };
  let c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) : null;
  if (c && works(c)) return c;
  if (!IN_WORKER && works(c = page())) return c;
  throw Object.assign(new Error('No WebGL here'), { code:'nogl' });
}
/** Draws a square part of the frame, black outside it. */
function drawSquare(ctx, size, bmp, r) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
  const x0 = Math.max(0, r.x), y0 = Math.max(0, r.y), x1 = Math.min(bmp.width, r.x + r.s), y1 = Math.min(bmp.height, r.y + r.s), k = size / r.s;
  if (x1 - x0 > 1 && y1 - y0 > 1) ctx.drawImage(bmp, x0, y0, x1 - x0, y1 - y0, (x0 - r.x) * k, (y0 - r.y) * k, (x1 - x0) * k, (y1 - y0) * k);
}
const inBox = (b, x, y, m) => x >= b.x - b.w * m && x <= b.x + b.w * (1 + m) && y >= b.y - b.h * m && y <= b.y + b.h * (1 + m);
function iou(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h / (a.w * a.h + b.w * b.h - w * h) : 0;
}
const seen = (pose, i) => (pose[i]?.v ?? 0) > .5;
function poseBox(pose) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of pose) if (p.v > .5) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const sw = Math.max(Math.hypot(pose[11].x - pose[12].x, pose[11].y - pose[12].y), (x1 - x0) * .4);
  return { x:x0 - sw * .15, y:y0 - sw * .45, w:x1 - x0 + sw * .3, h:y1 - y0 + sw * .55 };   // the top landmark is the eyes, not the hair
}

export function createEngine({ base, onLost }) {
  let wasm, factory, buffers, det, pose, delegates = { det:'GPU', pose:'GPU' }, detector, ids = 0;
  let people = [], turn = 0, empty = 0, blind = 0, poseMiss = 0, poseEver = false, frameNo = 0, detMs = 0, dead = false, note = null;
  const dc = canvas(DET, DET), dx = dc.getContext('2d', { alpha:false }), pc = canvas(POSE, POSE), px = pc.getContext('2d', { alpha:false });
  const lc = canvas(16, 16), lx = lc.getContext('2d', { alpha:false, willReadFrequently:true });
  let mc, mx;

  // ---- loading
  async function download(report) {
    const total = FILES.reduce((s, f) => s + f[1], 0); let done = 0;
    return Promise.all(FILES.map(async ([path, size]) => {
      const r = await fetch(`${base}${path}?v=${MP_VERSION}`); if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
      const out = new Uint8Array(size); let at = 0;
      const rd = r.body.getReader();
      for (;;) {
        const { value, done:end } = await rd.read(); if (end) break;
        if (at + value.length > size) throw new Error(path + ' is not the expected file');
        out.set(value, at); at += value.length; done += value.length; report?.(done / total);
      }
      if (at !== size) throw new Error(path + ' was cut short');
      return out;
    }));
  }
  // The module loader is imported once and handed over by hand: the library's own loader import only works for the
  // first task. Sharing one compiled module also halves the compile time, and keeps its log lines out of the console.
  async function make(Task, delegate, options) {
    let fail; const failed = new Promise((_, no) => fail = no); failed.catch(() => {});
    const gl = glCanvas();
    self.ModuleFactory = factory;
    self.Module = { print() {}, printErr() {}, instantiateWasm(imports, ok) { WebAssembly.instantiate(wasm, imports).then(i => ok(i, wasm), fail); return {}; } };
    try {
      const task = await Promise.race([failed, Task.createFromOptions({ wasmLoaderPath:'', wasmBinaryPath:`${base}mp/` }, {
        runningMode:'IMAGE', canvas:gl, ...options, baseOptions:{ modelAssetBuffer:Task === ObjectDetector ? buffers[0] : buffers[1], delegate } })]);
      gl.addEventListener?.('webglcontextlost', () => { if (!dead) { dead = true; onLost?.(); } });
      return task;
    } finally { self.Module = self.ModuleFactory = undefined; }
  }
  const newDet = d => make(ObjectDetector, d, { scoreThreshold:.32, maxResults:8, categoryAllowlist:['person'] });
  const newPose = d => make(PoseLandmarker, d, { numPoses:2, minPoseDetectionConfidence:.45, minPosePresenceConfidence:.45 });
  function speed(task, c) { let best = 1e9; for (let i = 0; i < 4; i++) { const t = now(); task.detect(c); if (i) best = Math.min(best, now() - t); if (best < 1e9 && best > 150) break; } return best; }
  /** GPU first; when that is missing, broken or slow, the CPU gets a try and the faster one stays. */
  async function pick(build, c, want) {
    let a = null, ams = 1e9;
    if (want !== 'CPU') try { a = await build('GPU'); ams = speed(a, c); } catch (e) { if (e.code === 'nogl') throw e; try { a?.close(); } catch {} a = null; }
    if (a && (ams < 40 || want === 'GPU-ONLY')) return [a, 'GPU'];
    try {
      const b = await build('CPU'), bms = speed(b, c);
      if (!a || bms < ams) { a?.close(); return [b, 'CPU']; }
      b.close();
    } catch (e) { if (!a) throw e; }
    return [a, 'GPU'];
  }
  async function load(report, want = 'GPU') {
    glCanvas();                                          // fail before the download, not after it
    if (!wasm) {
      const loader = import(/* @vite-ignore */ `${base}mp/vision_wasm_module_internal.js?v=${MP_VERSION}`); loader.catch(() => {});
      const [code, d, p] = await download(f => report?.(f * .8));
      factory = (await loader).default; self.ModuleFactory = undefined;
      wasm = await WebAssembly.compile(code); buffers = [d, p]; report?.(.86);
    }
    dx.fillStyle = '#665'; dx.fillRect(0, 0, DET, DET); px.fillStyle = '#665'; px.fillRect(0, 0, POSE, POSE);
    [det, delegates.det] = await pick(newDet, dc, want); report?.(.94);
    [pose, delegates.pose] = await pick(newPose, pc, want); report?.(1);
    dead = false;
    return delegates;
  }
  async function toCpu(which) {
    if (delegates[which] === 'CPU') return;
    const t = await (which === 'det' ? newDet : newPose)('CPU').catch(() => null); if (!t) return;
    try { (which === 'det' ? det : pose).close(); } catch {}
    if (which === 'det') det = t; else pose = t;
    delegates[which] = 'CPU';
  }

  // ---- one frame
  function detect(bmp, r) {
    const t = now(); drawSquare(dx, DET, bmp, r);
    const k = r.s / DET, out = [];
    for (const d of det.detect(dc).detections) {
      const b = d.boundingBox, w = b.width * k, h = b.height * k;
      const x = r.x + b.originX * k, y = r.y + b.originY * k, e = r.s * .03;
      // `cut`: the person runs on past this side of the crop, so look for the badge out there too.
      if (w > 4 && h > 8) out.push({ score:d.categories[0]?.score ?? 0, box:{ x, y, w, h }, cut:{ l:x < r.x + e, r:x + w > r.x + r.s - e, b:y + h > r.y + r.s - e } });
    }
    detMs += (now() - t - detMs) * (detMs ? .2 : 1);
    return out;
  }
  /** All skeletons in a square of the frame. */
  function skeletons(bmp, r) {
    drawSquare(px, POSE, bmp, r);
    return pose.detect(pc).landmarks.map(l => l.map(p => ({ x:r.x + p.x * r.s, y:r.y + p.y * r.s, v:p.visibility ?? 1 })))
      .filter(l => l.length > 28 && (seen(l, 11) || seen(l, 12)));
  }
  function addPose(bmp, p, t) {
    if (p.poseAt === t) return;
    p.poseAt = t; p.pose = null;
    const b = p.box; if (Math.max(b.w, b.h) < 44) return;
    const s = Math.max(b.w, b.h) * 1.25, all = skeletons(bmp, { x:b.x + b.w / 2 - s / 2, y:b.y + b.h / 2 - s / 2, s });
    let best = .12;
    for (const l of all) {
      const mx = (l[11].x + l[12].x) / 2, my = (l[11].y + l[12].y) / 2, o = iou(poseBox(l), b);
      if (inBox(b, mx, my, .1) && o > best) { best = o; p.pose = l; }
    }
    if (p.pose) { poseEver = true; poseMiss = 0; } else if (p.score > .6 && b.h > 150) poseMiss++;
  }
  /** Keep the same person across frames so a marker id seen a moment ago still counts. */
  function track(found, r, t) {
    for (const f of found) {
      let best = null, bs = .25;
      for (const p of people) if (p.seen !== t) { const o = iou(p.box, f.box); if (o > bs) { bs = o; best = p; } }
      if (!best) for (const p of people) if (p.seen !== t) {     // fast pan: boxes no longer overlap, but size and place are close
        const d = Math.hypot(p.box.x + p.box.w / 2 - f.box.x - f.box.w / 2, p.box.y + p.box.h / 2 - f.box.y - f.box.h / 2) / Math.max(f.box.w, 1), q = f.box.h / p.box.h;
        if (d < 1.2 && q > .7 && q < 1.4 && people.length === 1 && found.length === 1) best = p;
      }
      if (best) { best.box = f.box; best.cut = f.cut; best.score = f.score; best.seen = t; best.miss = 0; if (f.pose) { best.pose = f.pose; best.poseAt = t; } }
      else people.push({ id:++ids, marker:null, markerAt:-1e9, poseAt:-1, pose:null, miss:0, ...f, seen:t, ...(f.pose && { poseAt:t }) });
    }
    // Someone we looked at and did not find is gone after two misses; someone outside this crop just gets old.
    people = people.filter(p => {
      if (p.seen === t) return true;
      const b = p.box, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (cx > r.x && cx < r.x + r.s && cy > r.y && cy < r.y + r.s && b.h > r.s * .1) p.miss++;
      return p.miss < 2 && t - p.seen < 700;
    });
  }
  const near = (x, y, t) => people.filter(p => p.seen === t && inBox(p.box, x, y, .15)).sort((a, b) => b.box.h * b.box.w - a.box.h * a.box.w);
  function rescue(bmp, r, t) {                            // the pose model has its own person finder
    const got = skeletons(bmp, r).filter(l => l[11].v > .7 && l[12].v > .7 && l[0].v > .6);
    track(got.map(l => ({ score:.5, box:poseBox(l), pose:l })), { x:0, y:0, s:0 }, t);
    return got.length;
  }
  async function readMarker(bmp, p, t) {
    if (p.scanAt === t) return; p.scanAt = t;
    if (!detector) {
      // js-aruco2 hangs its parts on the top-level `this`, which bundlers turn into undefined. So: plain text, run with a `this` of our own.
      const [cv, aruco] = await Promise.all([import('js-aruco2/src/cv.js?raw'), import('js-aruco2/src/aruco.js?raw')]), lib = {};
      for (const m of [cv, aruco]) new Function(m.default).call(lib);
      detector = new lib.AR.Detector({ dictionaryName:'ARUCO_MIP_36h12', maxHammingDistance:5 });
    }
    // A sheet of paper can hang a little outside the box. Small people are enlarged so the squares are big enough to read.
    const b = p.box, c = p.cut || {}, x = Math.max(0, Math.floor(b.x - b.w * (c.l ? .5 : .15))), y = Math.max(0, Math.floor(b.y - b.h * .04));
    const w = Math.min(bmp.width, b.x + b.w * (c.r ? 1.5 : 1.15)) - x, h = Math.min(bmp.height, b.y + b.h * (c.b ? 1.6 : 1.04)) - y; if (w < 16 || h < 16) return;
    const k = Math.min(2.5, 640 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k);
    if (!mc || mc.width < W || mc.height < H) { mc = canvas(Math.max(W, mc?.width || 0), Math.max(H, mc?.height || 0)); mx = mc.getContext('2d', { alpha:false, willReadFrequently:true }); }
    mx.drawImage(bmp, x, y, w, h, 0, 0, W, H);
    let best = null, bd = 1e9;
    for (const m of detector.detect(mx.getImageData(0, 0, W, H))) {
      if (m.id >= MARKERS) continue;
      const cx = x + m.corners.reduce((s, c) => s + c.x, 0) / 4 / k, cy = y + m.corners.reduce((s, c) => s + c.y, 0) / 4 / k;
      const off = q => Math.hypot((cx - q.box.x - q.box.w / 2) / q.box.w, (cy - q.box.y - q.box.h * .4) / q.box.h), d = off(p);
      if (people.some(q => q !== p && q.seen === t && inBox(q.box, cx, cy, .05) && off(q) < d)) continue;     // on the friend standing beside them
      if (d < bd) { bd = d; best = m; }
    }
    if (best) { p.marker = best.id; p.markerAt = t; }
  }
  const markerOf = (p, t) => p.marker != null && t - p.markerAt < 1500 ? p.marker : null;

  /** f: { bmp, t, shots:[{id,x,y}], assist, view (side of the visible part), frameH, fovY, needIds, light } */
  async function run(f) {
    const { bmp, t } = f, t0 = now(), W = bmp.width, H = bmp.height, short = Math.min(W, H), long = Math.max(W, H), cx = W / 2, cy = H / 2;
    const box = s => ({ x:cx - s / 2, y:cy - s / 2, s });
    const near0 = people.filter(p => t - p.seen < 700 && inBox(p.box, cx, cy, .6)).sort((a, b) => b.box.h - a.box.h)[0];
    const full = Math.min(long, Math.max(f.view, short)), steps = [Math.min(short, full), Math.max(200, Math.min(short, f.view) * .5), full];
    const fit = near0 ? Math.max(200, Math.min(long, Math.max(near0.box.h, near0.box.w) * 1.7)) : 0;
    const tries = fit ? [fit, ...steps] : [steps[turn++ % 3], ...steps.slice().filter((_, i) => i !== (turn - 1) % 3)];
    const allowed = f.shots.length ? (detMs > 90 ? 2 : 4) : 1;
    let used = 0, done = -1;
    const want = f.shots.length ? f.shots : null, wait = [];
    for (const s of tries) {
      if (used >= allowed) break; if (Math.abs(s - done) < s * .15) continue;
      done = s; used++; const r = box(s); track(detect(bmp, r), r, t);
      if (!want || want.every(q => near(q.x, q.y, t).length)) break;
    }
    if (people.some(p => p.seen === t)) { empty = 0; if (delegates.det === 'GPU') blind = 0; }
    else if (near0) { const b = near0.box, s = Math.max(b.w, b.h) * 1.4; rescue(bmp, { x:b.x + b.w / 2 - s / 2, y:b.y + b.h / 2 - s / 2, s }, t); }   // detector blinked
    else if (++empty % 9 === 0 || want) {
      if (rescue(bmp, box(steps[0]), t) && delegates.det === 'GPU' && ++blind >= 4) { blind = 0; wait.push(toCpu('det')); }
    }

    const judge = async (x, y, forShot) => {
      for (const p of near(x, y, t).slice(0, 3)) {
        addPose(bmp, p, t);
        const part = hitPart(p, x, y, Math.min(f.assist, p.box.w * .1));   // a thumb is not a mouse, but help must stay small on small people
        if (!part) continue;
        if (f.needIds && (t - p.markerAt > (forShot ? 250 : 120))) try { await readMarker(bmp, p, t); } catch (e) { note = String(e?.message || e); }   // no badge reader is no reason to lose the hit
        return { part, dist:Math.max(.3, distanceTo(p, f.frameH, f.fovY)), marker:f.needIds ? markerOf(p, t) : null, id:p.id };
      }
      return null;
    };
    const target = await judge(cx, cy, false), hits = [];
    for (const q of f.shots) hits.push({ id:q.id, hit:q.x === cx && q.y === cy ? target : await judge(q.x, q.y, true) });
    if (!poseEver && poseMiss >= 12) { poseMiss = 0; wait.push(toCpu('pose')); }
    let light = null;
    if (f.light) { lx.drawImage(bmp, 0, 0, 16, 16); const d = lx.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < 1024; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; light = s / 256 / 255; }
    if (wait.length) await Promise.all(wait);
    frameNo++;
    return { t, target, hits, light, note, ms:now() - t0, detMs, looks:used, cut:done, delegates,
      people:people.filter(p => p.seen === t).map(p => ({ id:p.id, score:p.score, box:p.box, pose:p.poseAt === t ? p.pose : null, marker:markerOf(p, t), dist:Math.max(.3, distanceTo(p.poseAt === t ? p : { box:p.box }, f.frameH, f.fovY)) })) };
  }
  return { load, run, reset() { people = []; }, close() { dead = true; try { det?.close(); pose?.close(); } catch {} } };
}

if (IN_WORKER) {
  let engine;
  self.onmessage = async ({ data:m }) => {
    try {
      if (m.type === 'load') {
        engine = createEngine({ base:m.base, onLost:() => self.postMessage({ type:'lost' }) });
        const info = await engine.load(p => self.postMessage({ type:'progress', p }), m.want);
        self.postMessage({ type:'ready', info });
      } else if (m.type === 'run') {
        try { self.postMessage({ type:'result', n:m.n, r:await engine.run(m) }); } finally { m.bmp.close?.(); }
      } else if (m.type === 'reset') engine?.reset();
    } catch (e) { self.postMessage({ type:m.type === 'load' ? 'failed' : 'error', n:m.n, code:e.code, text:String(e?.message || e) }); }
  };
}
