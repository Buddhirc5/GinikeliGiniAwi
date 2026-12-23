import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module';
import { Quaternion, Vector3, Euler } from 'three';
import { orientationToQuaternion, yawOf, createMotion } from '../src/camera.js'; import { coverMap, grabArea } from '../src/vision.js'; import { markerSVG } from '../src/marker.js';
const require = createRequire(import.meta.url), read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const dir = (q, x, y, z) => new Vector3(x, y, z).applyQuaternion(q), close = (v, x, y, z, m, e = 1e-6) => assert.ok(Math.hypot(v.x - x, v.y - y, v.z - z) < e, `${m}: ${v.toArray().map(n => n.toFixed(4))}`);
const LOOK = q => dir(q, 0, 0, -1), UP = q => dir(q, 0, 1, 0), O = (a, b, g, s) => orientationToQuaternion(a, b, g, s);

test('known phone poses', () => {
  close(LOOK(O(0, 0, 0, 0)), 0, -1, 0, 'flat on the table: back camera looks at the floor'); close(UP(O(0, 0, 0, 0)), 0, 0, -1, 'flat: top edge points ahead');
  close(LOOK(O(0, 90, 0, 0)), 0, 0, -1, 'upright portrait looks ahead'); close(UP(O(0, 90, 0, 0)), 0, 1, 0, 'upright portrait is level');
  close(LOOK(O(90, 90, 0, 0)), -1, 0, 0, 'turned left a quarter'); close(LOOK(O(0, 60, 0, 0)), 0, -.5, -Math.sqrt(.75), 'tilted 30 degrees down');
  close(LOOK(O(0, 120, 0, 0)), 0, .5, -Math.sqrt(.75), 'tilted 30 degrees up');
  // Landscape, turned counter-clockwise (screen angle 90): the right side of the phone points up. gamma -90 with beta 0 is that pose, facing east of alpha.
  const l = O(0, 0, -90, 90); close(UP(l), 0, 1, 0, 'landscape left is level'); assert.ok(Math.abs(LOOK(l).y) < 1e-6);
  const r = O(0, 0, 90, -90); close(UP(r), 0, 1, 0, 'landscape right is level'); assert.ok(Math.abs(LOOK(r).y) < 1e-6);
  close(LOOK(O(0, 0, 90, 270)), ...LOOK(r).toArray(), '270 is the same as -90');
});
test('rolling the phone from portrait to landscape does not move the view', () => {
  // Hold the camera direction still, roll about it, ask the W3C maths for the angles, and add the screen rotation.
  const view = new Quaternion().setFromEuler(new Euler(-.2, .7, 0, 'YXZ'));
  for (const angle of [0, 90, 180, 270]) {
    const device = view.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle * Math.PI / 180));
    const enu = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2).multiply(device), e = new Euler().setFromQuaternion(enu, 'ZXY'), D = 180 / Math.PI;
    const q = O(e.z * D, e.x * D, e.y * D, angle); assert.ok(q.angleTo(view) < 1e-5, `${angle}: ${q.angleTo(view)}`);
  }
});
test('no jump when the phone passes upright', () => {
  let last = null; for (let b = 80; b <= 100; b += .25) { const q = O(33, b, 2, 0); if (last) assert.ok(q.angleTo(last) < .006); last = q; }
  // Browsers flip alpha and gamma by 180 at beta 90. Both ways of writing the pose must give the same answer.
  assert.ok(O(10, 89, 20, 0).angleTo(O(190, 91, -160, 0)) < 1e-6);
  for (let p = -89; p < 90; p += 5) assert.ok(Math.abs(yawOf(new Quaternion().setFromEuler(new Euler(p * Math.PI / 180, .9, 0, 'YXZ'))) - .9) < 1e-6, 'heading at pitch ' + p);
});
test('motion: starts at -Z, follows, recenters, drag is an offset', async () => {
  const on = {}, ui = {}; let clock = 0; const fake = { addEventListener:(n, f) => on[n] = f, removeEventListener:n => delete on[n], window:{ DeviceOrientationEvent:function () {} }, screen:{ orientation:{ angle:0 } }, innerWidth:390, innerHeight:844 };
  const old = {}; for (const k in fake) { old[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value:fake[k], configurable:true, writable:true }); }
  try {
    const m = createMotion({ addEventListener:(n, f) => ui[n] = f, removeEventListener() {} }), tick = (n = 30) => { for (let i = 0; i < n; i++) { clock += 16; m.update(.016); } };
    const drag = (dx, dy) => { ui.pointerdown({ pointerId:1, clientX:100, clientY:100, button:0 }); ui.pointermove({ pointerId:1, clientX:100 + dx, clientY:100 + dy }); ui.pointerup({ pointerId:1 }); };
    m.update(.016); close(LOOK(m.quaternion), 0, 0, -1, 'no gyro yet'); assert.equal(m.live, false);
    drag(100, 0); m.update(.016); assert.ok(LOOK(m.quaternion).x > .2, 'swipe right looks right without a gyro'); drag(0, -80); m.update(.016); assert.ok(LOOK(m.quaternion).y > .15, 'swipe up looks up'); drag(0, -9999); m.update(.016); assert.ok(UP(m.quaternion).y > 0, 'cannot flip over'); m.recenter(); close(LOOK(m.quaternion), 0, 0, -1, 'recentred');
    const asked = m.request(); await 0; on.deviceorientation({ alpha:null, beta:null, gamma:null }); assert.equal(m.live, false); on.deviceorientation({ alpha:217, beta:90, gamma:0 }); assert.equal(await asked, 'granted'); assert.equal(m.live, true);
    m.update(.016); close(LOOK(m.quaternion), 0, 0, -1, 'first reading becomes straight ahead');
    on.deviceorientation({ alpha:187, beta:90, gamma:0 }); m.update(.016); m.update(.016); assert.ok(Math.abs(yawOf(m.quaternion) + Math.PI / 6) < .002, 'a 30 degree turn arrives within two frames');
    drag(100, 0); m.update(.016); assert.ok(yawOf(m.quaternion) < -Math.PI / 6 - .2, 'drag adds to the gyro'); m.recenter(); assert.ok(Math.abs(yawOf(m.quaternion)) < 1e-6);
    on.deviceorientation({ alpha:187, beta:70, gamma:0 }); tick(); m.recenter(); assert.ok(Math.abs(LOOK(m.quaternion).y + Math.sin(20 * Math.PI / 180)) < .001 && Math.abs(yawOf(m.quaternion)) < 1e-6, 'recenter keeps the real tilt');
    let lag = 0, a = 187; for (let i = 0; i < 60; i++) { a += 1.5; on.deviceorientation({ alpha:a, beta:70, gamma:0 }); m.update(.016); if (i > 5) lag = Math.max(lag, Math.abs(yawOf(m.quaternion) - (a - 187) * Math.PI / 180)); } assert.ok(lag * 180 / Math.PI < .4, `lag at 90 deg/s: ${(lag * 180 / Math.PI).toFixed(2)} degrees`);
    let lo = 9, hi = -9; tick(); for (let i = 0; i < 120; i++) { on.deviceorientation({ alpha:a + (i % 2 ? .05 : -.05), beta:70, gamma:0 }); m.update(.016); if (i > 20) { const y = yawOf(m.quaternion); lo = Math.min(lo, y); hi = Math.max(hi, y); } } assert.ok((hi - lo) * 180 / Math.PI < .06, 'a 0.1 degree tremble is cut: ' + (hi - lo) * 180 / Math.PI);
  } finally { for (const k in old) old[k] ? Object.defineProperty(globalThis, k, old[k]) : delete globalThis[k]; }
});
test('screen pixels land on the right video pixels', () => {
  const p = coverMap(720, 1280, 390, 844); assert.ok(Math.abs(p.s0 - 844 / 1280) < 1e-9); assert.equal(p.x(0), 360); assert.ok(Math.abs(p.y(422) - 1280) < 1e-6); assert.ok(p.x(195) < 720, 'the sides are cut off');
  const l = coverMap(1280, 720, 844, 390); assert.ok(Math.abs(l.x(422) - 1280) < 1e-6); assert.ok(l.y(195) < 720);
  const w = coverMap(1280, 720, 390, 844); assert.ok(Math.abs(w.y(422) - 720) < 1e-6 && Math.abs(w.x(195) - (640 + 195 * 720 / 844)) < 1e-6, 'wide video on a tall screen');
  const z = coverMap(720, 1280, 390, 844, 5); assert.ok(Math.abs((z.y(422) - 640) * 5 - 640) < 1e-6);
  for (const [vw, vh] of [[720, 1280], [1280, 720], [1920, 1080], [640, 480]]) for (const zoom of [1, 1.25, 3, 5]) for (const [cw, ch] of [[390, 844], [844, 390]]) {
    const a = grabArea(vw, vh, zoom), m = coverMap(vw, vh, cw, ch, zoom); assert.ok(a.w >= m.seenW - 1 && a.h >= m.seenH - 1, 'the whole visible part is sent'); assert.ok(Math.max(a.W, a.H) <= 1280 && a.x >= 0 && a.y >= 0 && a.x + a.w <= vw && a.y + a.h <= vh);
  }
});
test('markers equal the ones the detector knows, and read back', () => {
  const { AR } = require('js-aruco2'), dic = new AR.Dictionary('ARUCO_MIP_36h12'), det = new AR.Detector({ dictionaryName:'ARUCO_MIP_36h12', maxHammingDistance:5 });
  for (let id = 0; id < 32; id++) {
    const svg = markerSVG(id), white = new Set([...svg.matchAll(/M(\d) (\d)h1v1h-1z/g)].map(m => m[1] + m[2])); let bits = ''; for (let y = 2; y < 8; y++) for (let x = 2; x < 8; x++) bits += white.has('' + x + y) ? 1 : 0; assert.equal(bits, dic.codeList[id]);
    const S = 200, c = S / 10, data = new Uint8ClampedArray(S * S * 4).fill(255);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const X = Math.floor(x / c), Y = Math.floor(y / c); if (X > 0 && X < 9 && Y > 0 && Y < 9 && !white.has('' + X + Y)) data.fill(0, (y * S + x) * 4, (y * S + x) * 4 + 3); }
    assert.deepEqual(det.detect({ width:S, height:S, data }).map(m => m.id), [id]);
  }
  assert.throws(() => markerSVG(99));
});
test('the version in the file addresses is the installed one', () => {
  assert.equal(/MP_VERSION = '([^']+)'/.exec(read('src/vision.worker.js'))[1], JSON.parse(read('node_modules/@mediapipe/tasks-vision/package.json')).version);
});
