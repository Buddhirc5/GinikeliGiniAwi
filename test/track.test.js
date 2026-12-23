// A person walks, the phone turns, the detector is late. Does the aim still sit on the person?
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { Quaternion, Vector3 } from 'three';
import { createTracks } from '../src/track.js'; import { codeIn } from '../src/scan.js';
const require = createRequire(import.meta.url), F = 660, UP = new Vector3(0, 1, 0), LATE = 90, EVERY = 66;
const box = (x, y, w = 90, h = 260) => ({ x:x - w / 2, y:y - h / 2, w, h });
/** Angle of the person and of the phone over time (radians, right is +) -> mean error in px: following, and with the last answer held still. */
function run({ person, phone, gyro = true, noise = 0 }) {
  let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5, at = t => Math.tan(person(t) - phone(t)) * F;
  const tr = createTracks((t, q) => { if (gyro) q.setFromAxisAngle(UP, -phone(t)); return gyro; }), queue = []; let look = 0, held = null, a = 0, b = 0, n = 0, on = 0;
  for (let t = 0; t < 6000; t += 16) {
    if (t >= look) { look = t + EVERY; queue.push({ t, x:at(t) + rnd() * noise }); }
    while (queue[0] && t - queue[0].t >= LATE) { const g = queue.shift(); held = g.x; tr.update([{ id:1, box:box(g.x, 0), pose:null, dist:4, marker:null }], g.t, F); }
    if (t < 600) continue; const p = tr.nearest(t); assert.ok(p, 'never lost'); n++; a += Math.abs(p.sx - at(t)); b += Math.abs(held - at(t)); if (tr.under(at(t), 0, t, 7)) on++;
  }
  return { follow:a / n, held:b / n, on:on / n };
}
test('the mark stays on a walking person and through a turning phone', () => {
  const still = () => 0, walk = t => .22 * Math.sin(t / 900), sweep = t => .5 * Math.sin(t / 500), out = {};
  for (const [name, o] of Object.entries({ still:{ person:still, phone:still, noise:5 }, walking:{ person:walk, phone:still, noise:5 }, turning:{ person:still, phone:sweep, noise:5 }, both:{ person:walk, phone:sweep, noise:5 }, 'no gyro':{ person:walk, phone:t => .15 * Math.sin(t / 700), gyro:false, noise:5 } })) out[name] = run(o);
  console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.held.toFixed(1)} -> ${v.follow.toFixed(1)} px`).join(', '));
  assert.ok(out.still.follow < 4); assert.ok(out.walking.follow < out.walking.held * .45); assert.ok(out.turning.follow < out.turning.held * .12); assert.ok(out.both.follow < out.both.held * .2); assert.ok(out['no gyro'].follow < out['no gyro'].held * .6);
  for (const v of Object.values(out)) assert.ok(v.on > .99);
});
test('a person who left is let go, a zoomed look does not drop the others, a changed shape does not throw the mark', () => {
  const tr = createTracks(); for (let t = 0; t < 400; t += 66) tr.update([{ id:1, box:box(0, 0) }, { id:2, box:box(400, 0) }], t, F);
  tr.update([{ id:1, box:box(0, 0) }], 500, F, 300); assert.equal(tr.list.length, 2); assert.ok(tr.under(0, 0, 500)); assert.equal(tr.under(200, 0, 500), null);
  for (let t = 566; t < 1100; t += 66) tr.update([], t, F, 2000); assert.equal(tr.list.length, 0);
  for (let t = 2000; t < 2400; t += 66) tr.update([{ id:3, box:box(0, 0) }], t, F); tr.update([{ id:3, box:box(60, 0, 210, 260) }], 2466, F); assert.ok(Math.abs(tr.nearest(2600).sx - 60) < 12);
});
test('the QR reader takes a room code and nothing else, and reads our own lobby code', async () => {
  assert.equal(codeIn('https://machan-strike.vercel.app/?room=abcd'), 'ABCD'); assert.equal(codeIn(' WXYZ '), 'WXYZ'); for (const s of ['https://evil.example/', 'javascript:alert(1)', 'ABCDE', '?room=ABCDE', 'WIFI:S:x;;', '']) assert.equal(codeIn(s), null);
  const qr = require('qrcode').create('https://machan-strike.vercel.app/?room=KLMN', { errorCorrectionLevel:'M' }).modules, k = 8, W = (qr.size + 8) * k, d = new Uint8ClampedArray(W * W * 4).fill(255);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = (x / k | 0) - 4, j = (y / k | 0) - 4; if (i >= 0 && j >= 0 && i < qr.size && j < qr.size && qr.data[j * qr.size + i]) d[(y * W + x) * 4] = d[(y * W + x) * 4 + 1] = d[(y * W + x) * 4 + 2] = 20; }
  const m = await import('jsqr'), read = m.default.default || m.default; assert.equal(codeIn(read(d, W, W).data), 'KLMN');
});
test('a slow phone, two looks a second, still keeps the mark', () => {
  const tr = createTracks(); let seen = 0, n = 0; for (let t = 0; t < 6000; t += 50) { if (t % 500 === 0) tr.update([{ id:1, box:box(0, 0) }], t - 450, F); if (t > 2500) { n++; if (tr.nearest(t)) seen++; } } assert.equal(seen, n);
});
