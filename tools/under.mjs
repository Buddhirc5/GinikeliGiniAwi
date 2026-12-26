// Makes the things and people of the underground out of the free models of vinish.dev (CC BY 4.0). node tools/under.mjs folder-with-glbs
// public/story/ug_props.glb: every thing, one skin. The people are made in tools/people. ug_atlas.webp: all pictures. ug_moves.bin/.json: the moves, for any Mixamo or Unity skeleton.
import { Document, NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { dequantize, meshopt } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier as M } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs';
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await M.ready;
const DIR = process.argv[2], OUT = 'public/story/', io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder':MeshoptDecoder, 'meshopt.encoder':MeshoptEncoder }), docs = new Map();
const open = async n => { if (!docs.has(n)) { const d = await io.read(`${DIR}/${n}.glb`); await d.transform(dequantize()); docs.set(n, d); } return docs.get(n); };

/* ---------- the shared picture ---------- */
const AW = 2048, AH = 1536, SLOT = {}, layers = []; let cx = 8, cy = 0, row = 0;
/** Which pictures are worth keeping, and their size. Everything else becomes its middle colour. */
const KEEP = [[/^Felt_(Roulette|Poker|Craps)$/, 640, 320], [/^Felt_Blackjack$/, 512, 512], [/^Face_/, 512, 256], [/^Card_/, 96, 96], [/^Slot_Screen$/, 384, 192], [/^Topper$/, 384, 96], [/^Belly_Glass$/, 256, 128], [/^Bar_Mat$/, 96, 96], [/^Label_Champagne$/, 256, 128], [/^Vinyl$/, 192, 192], [/^LED_Bar$/, 128, 32], [/^Decal$/, 384, 192], [/^Sidewall$/, 384, 48]];
const wish = [], mean = new Map();
async function picture(file, m) {
  const t = m.getBaseColorTexture(); if (!t) return null; const name = m.getName(), k = KEEP.find(k => k[0].test(name)), id = /^Face_/.test(name) ? `${name}` : `${name}:${t.getImage().length}`;
  if (!k) { if (!mean.has(id)) { const { data, info } = await sharp(t.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject:true }), s = [0, 0, 0]; for (let i = 0; i < data.length; i += info.channels) for (let c = 0; c < 3; c++) s[c] += (data[i + c] / 255) ** 2.2; mean.set(id, s.map(v => v / (data.length / info.channels))); } return { mean:mean.get(id) }; }
  if (!SLOT[id]) { SLOT[id] = { w:k[1], h:k[2], src:t.getImage() }; wish.push(SLOT[id]); } return { slot:SLOT[id] };
}

/* ---------- triangles ---------- */
const mul = (m, v, w = 1) => [0, 1, 2].map(k => m[k] * v[0] + m[k + 4] * v[1] + m[k + 8] * v[2] + m[k + 12] * w);
/** Thins one piece out and keeps its edges, and returns separate corners [x,y,z, nx,ny,nz, u,v, joints, weights]. */
function thin(prim, mat4, ratio, min = 60) {
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), U = prim.getAttribute('TEXCOORD_0'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'), n = P.getCount(), v = [], pos = new Float32Array(n * 3), at = new Float32Array(n * 5), all = [];
  for (let i = 0; i < n; i++) { P.getElement(i, v); const p = mul(mat4, v); N.getElement(i, v); const q = mul(mat4, v, 0), l = Math.hypot(...q) || 1, u = [0, 0]; U?.getElement(i, u); pos.set(p, i * 3); at.set([q[0] / l, q[1] / l, q[2] / l, u[0], u[1]], i * 5); all.push({ p, n:q.map(x => x / l), u, j:J ? J.getElement(i, []).slice() : null, w:W ? W.getElement(i, []).slice() : null }); }
  const src = prim.getIndices() ? new Uint32Array(prim.getIndices().getArray()) : Uint32Array.from({ length:n }, (_, i) => i); let idx = src; const want = Math.max(min, Math.floor(src.length / 3 * ratio)) * 3;
  if (want < src.length) { [idx] = M.simplifyWithAttributes(src, pos, 3, at, 5, [.35, .35, .35, .02, .02], null, want, .02, []); if (idx.length > want * 1.5) { const [b] = M.simplifyWithAttributes(src, pos, 3, at, 5, [.2, .2, .2, .01, .01], null, want, .03, ['Permissive', 'Prune']); if (b.length < idx.length) idx = b; } }
  return { all, idx };
}
class Pile {
  constructor() { this.key = new Map(); this.p = []; this.n = []; this.u = []; this.c = []; this.m = []; this.j = []; this.w = []; this.i = []; }
  add(q, uv, col, mat) { const k = [...q.p.map(x => Math.round(x * 2e4)), ...q.n.map(x => Math.round(x * 60)), ...uv.map(x => Math.round(x * 8192)), ...col.map(x => Math.round(x * 255)), ...mat].join(); let i = this.key.get(k); if (i === undefined) { this.key.set(k, i = this.p.length / 3); this.p.push(...q.p); this.n.push(...q.n); this.u.push(...uv); this.c.push(...col); this.m.push(...mat); if (q.j) { this.j.push(...q.j); this.w.push(...q.w); } } this.i.push(i); }
}
const WHITE = [4 / AW, 4 / AH];
/** Puts a thinned piece on the pile. Colours are kept as square roots, so that dark ones stay exact. */
function pour(pile, { all, idx }, col, mat, slot, fit = null) {
  const c = col.map(x => Math.sqrt(Math.min(1, Math.max(0, x))));
  for (let t = 0; t < idx.length; t += 3) { const T = [all[idx[t]], all[idx[t + 1]], all[idx[t + 2]]]; if (fit && !fit(T)) continue; let b = [0, 0]; if (slot) b = [0, 1].map(k => Math.floor((T[0].u[k] + T[1].u[k] + T[2].u[k]) / 3)); for (const q of T) { const uv = slot ? [0, 1].map(k => { const f = Math.min(.997, Math.max(.003, q.u[k] - b[k])); return k ? (slot.y + f * slot.h) / AH : (slot.x + f * slot.w) / AW; }) : WHITE; pile.add(q, uv, c, mat); } }
}
const out = new Document(), buf = out.createBuffer(), scene = out.createScene();
function meshOf(doc, b, pile, name, skin) {
  const a = (arr, type, norm) => doc.createAccessor().setArray(arr).setType(type).setNormalized(!!norm).setBuffer(b), p = doc.createPrimitive().setAttribute('POSITION', a(new Float32Array(pile.p), 'VEC3')).setAttribute('NORMAL', a(new Float32Array(pile.n), 'VEC3')).setAttribute('TEXCOORD_0', a(new Float32Array(pile.u), 'VEC2')).setAttribute('_TONE', a(Uint8Array.from(pile.c, x => Math.round(x * 255)), 'VEC3', true)).setAttribute('_MAT', a(new Uint8Array(pile.m), 'VEC4', true)).setIndices(a(pile.p.length / 3 > 65535 ? new Uint32Array(pile.i) : new Uint16Array(pile.i), 'SCALAR'));
  if (skin) p.setAttribute('JOINTS_0', a(new Uint8Array(pile.j), 'VEC4')).setAttribute('WEIGHTS_0', a(new Float32Array(pile.w), 'VEC4')); return doc.createMesh(name).addPrimitive(p);
}

/* ---------- things: [file, triangles, turn, only these nodes, name] ---------- */
const THINGS = [['roulette-table', 5200, 0, /Table$/, 'roulette'], ['roulette-table', 1700, 0, /Wheel/, 'rwheel'], ['blackjack-table', 5200, 0, null, 'blackjack'], ['poker-table', 5200, 0, null, 'poker'], ['craps-table', 4200, 0, null, 'craps'], ['slot-machine', 1900, 0, null, 'slot'], ['prize-wheel', 2600, 0, null, 'prize'], ['casino-cashier-cage', 3800, 0, null, 'cage'], ['casino-chip-stacks', 1500, 0, null, 'chips'],
  ['back-bar-shelves', 9000, 0, null, 'shelves'], ['pub-bar-counter', 2200, 0, null, 'counter'], ['shell-bar-stool', 1300, 0, null, 'stool'], ['cocktail-station', 2600, 0, null, 'station'], ['champagne-tower', 5200, 0, null, 'tower'], ['champagne-ice-bucket', 1900, 0, null, 'bucket'], ['tropical-cocktail', 1000, 0, null, 'cocktail'], ['cocktail-shaker-set', 1300, 0, null, 'shaker'],
  ['sun-lounger', 1300, 0, null, 'lounger'], ['poolside-cabana', 3000, 0, null, 'cabana'], ['racing-kart', 6200, 0, /Body/, 'kart'], ['racing-kart', 500, 0, /Steering/, 'ksteer'], ['racing-kart', 620, 0, /Wheel_FL/, 'kwheel'], ['racing-kart', 620, 0, /Wheel_RL/, 'krear'], ['start-lights', 1800, 0, null, 'lights'], ['tyre-barrier', 1500, 0, null, 'tyres'], ['pit-tyre-cart', 2600, 0, null, 'pit'],
  ['museum-rope-barrier', 1100, 0, null, 'rope'], ['grand-piano', 6000, 0, null, 'piano'], ['microphone', 700, 0, null, 'mic'], ['curved-velvet-sofa', 3000, 0, null, 'curved'], ['tufted-leather-sofa', 3600, 0, null, 'tufted'], ['line-array-speaker', 1500, 0, null, 'speaker'], ['dj-turntable-setup', 4200, 0, null, 'decks'], ['pool-table', 2400, 0, null, 'pooltable'], ['round-glass-coffee-table', 900, 0, null, 'gtable'], ['tied-back-velvet-curtains', 2600, 0, null, 'curtain']];
const jobs = []; for (const [file, tris, , only, name] of THINGS) {
  const d = await open(file), nodes = d.getRoot().listNodes().filter(n => n.getMesh() && (!only || only.test(n.getName()))), count = nodes.reduce((s, n) => s + n.getMesh().listPrimitives().reduce((q, p) => q + (p.getIndices()?.getCount() || p.getAttribute('POSITION').getCount()) / 3, 0), 0), solid = new Pile(), glass = new Pile(); let pivot = null;
  for (const n of nodes) { const w = n.getWorldMatrix().slice(); if (only && nodes.length === 1 && !/Body|Table$/.test(n.getName())) { pivot = [w[12], w[13], w[14]]; w[12] = w[13] = w[14] = 0; }
    for (const p of n.getMesh().listPrimitives()) { const m = p.getMaterial(), pic = await picture(file, m); jobs.push([p, w, tris / count, m, pic, solid, glass, name]); } }
  THINGS.find(t => t[4] === name).made = { solid, glass, pivot };
}

/* ---------- people ---------- */
// places for the pictures
wish.sort((a, b) => b.h - a.h || b.w - a.w); cx = 16; for (const s of wish) { if (cx + s.w > AW) { cx = 0; cy += row; row = 0; } s.x = cx; s.y = cy; cx += s.w; row = Math.max(row, s.h); if (cy + s.h > AH) throw new Error('atlas full ' + cy + s.h); layers.push({ input:await sharp(s.src).resize(s.w, s.h, { fit:'fill' }).removeAlpha().png().toBuffer(), left:s.x, top:s.y }); }
await sharp({ create:{ width:AW, height:AH, channels:3, background:'#fff' } }).composite(layers).webp({ quality:82 }).toFile(OUT + 'ug_atlas.webp');
for (const [p, w, ratio, m, pic, solid, glass] of jobs) { const f = m.getBaseColorFactor(), clear = m.getAlphaMode() === 'BLEND' && /Clear|^Glass$|Champagne$|Water|Ice|Drink/.test(m.getName()), c = f.slice(0, 3).map((x, i) => x * (pic?.mean ? pic.mean[i] : 1)), glow = /Screen|Topper|Belly|Bulb|LED|Lamp|Neon/.test(m.getName()) ? 200 : 0; pour(clear ? glass : solid, thin(p, w, ratio), c, [Math.round(m.getRoughnessFactor() * 255), Math.round(m.getMetallicFactor() * 255), glow, Math.round((clear ? Math.max(.16, f[3]) : 1) * 255)], pic?.slot); }
for (const [, , , , name] of THINGS) { const { solid, glass, pivot } = THINGS.find(t => t[4] === name).made, n = out.createNode(name).setMesh(meshOf(out, buf, solid, name)); if (pivot) n.setTranslation(pivot); scene.addChild(n); if (glass.i.length) scene.addChild(out.createNode(name + '_glass').setMesh(meshOf(out, buf, glass, name + '_glass'))); console.log(name, solid.i.length / 3, glass.i.length / 3, pivot || ''); }
await out.transform(meshopt({ encoder:MeshoptEncoder, level:'medium' })); await io.write(OUT + 'ug_props.glb', out);

/* ---------- moves: how far each joint has turned from the T pose, in the space of the body ---------- */
const JOINTS = ['Hips', 'Spine', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const CLIPS = [['a10-dance-emotions', { 'Dance Groove':'groove', 'Dance Side Step':'side', 'Dance Point':'point', 'Dance Bounce':'bounce', 'Dance Twist':'twist', 'Dance Sway':'sway', 'Dance Shuffle':'shuffle', Cheer:'cheer', Celebrate:'party', Laugh:'laugh' }], ['a2-idles', { Idle:'idle', 'Look Around':'look', 'Weight Shift':'shift', 'Hands On Hips':'hips' }], ['a3-gestures', { 'Talking 1':'talk', 'Talking 2':'talk2', Clap:'clap', Wave:'wave' }], ['a5-sitting-lying', { 'Sitting Idle':'sit', 'Sitting Talk':'sittalk' }], ['a1-locomotion', { 'Slow Walk':'walk' }]];
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qi = a => [-a[0], -a[1], -a[2], a[3]], FPS = 15, moves = {}, bin = []; let where = 0;
for (const [file, list] of CLIPS) {
  const d = await open(file), nodes = d.getRoot().listNodes(), par = new Map(); for (const n of nodes) for (const c of n.listChildren()) par.set(c, n); const hipsY = nodes.find(n => n.getName() === 'Hips').getWorldTranslation()[1];
  for (const a of d.getRoot().listAnimations()) { const id = list[a.getName()]; if (!id) continue; const ch = new Map(); let end = 0; for (const c of a.listChannels()) { const s = c.getSampler(), t = s.getInput().getArray(), v = s.getOutput(); end = Math.max(end, t[t.length - 1]); (ch.get(c.getTargetNode()) || ch.set(c.getTargetNode(), {}).get(c.getTargetNode()))[c.getTargetPath()] = { t, v }; }
    const at = (o, T, n) => { let i = 0; while (i < o.t.length - 2 && o.t[i + 1] < T) i++; const u = Math.min(1, Math.max(0, (T - o.t[i]) / (o.t[i + 1] - o.t[i] || 1))), A = o.v.getElement(i, []).slice(), B = o.v.getElement(Math.min(i + 1, o.t.length - 1), []).slice(); const s = n === 4 && A.reduce((x, y, k) => x + y * B[k], 0) < 0 ? -1 : 1, r = A.map((x, k) => x + (B[k] * s - x) * u); if (n === 4) { const l = Math.hypot(...r); return r.map(x => x / l); } return r; }, N = Math.max(2, Math.round(end * FPS)), data = new Int16Array(N * (JOINTS.length * 4 + 4));
    for (let f = 0; f < N; f++) { const T = f / N * end, G = new Map(), R = new Map(), global = n => { if (!n) return [0, 0, 0, 1]; if (!G.has(n)) G.set(n, qm(global(par.get(n)), ch.get(n)?.rotation ? at(ch.get(n).rotation, T, 4) : n.getRotation())); return G.get(n); }, rest = n => { if (!n) return [0, 0, 0, 1]; if (!R.has(n)) R.set(n, qm(rest(par.get(n)), n.getRotation())); return R.get(n); };
      JOINTS.forEach((j, i) => { const n = nodes.find(q => q.getName() === j), q = qm(global(n), qi(rest(n))); data.set(q.map(x => Math.round(x * 32767)), f * (JOINTS.length * 4 + 4) + i * 4); }); const h = nodes.find(q => q.getName() === 'Hips'), t = ch.get(h)?.translation ? at(ch.get(h).translation, T, 3) : h.getTranslation(), b = h.getTranslation(); data.set([0, 1, 2].map(k => Math.round((t[k] - b[k]) / hipsY * 16000)), f * (JOINTS.length * 4 + 4) + JOINTS.length * 4); }
    moves[id] = { at:where, n:N, sec:+end.toFixed(3) }; where += data.length; bin.push(Buffer.from(data.buffer)); }
}
fs.writeFileSync(OUT + 'ug_moves.bin', Buffer.concat(bin)); fs.writeFileSync('src/story/ug_moves.json', JSON.stringify({ joints:JOINTS, moves })); console.log(moves); for (const f of ['ug_props.glb', 'ug_cast.glb', 'ug_atlas.webp', 'ug_moves.bin']) console.log(f, fs.statSync(OUT + f).size);
