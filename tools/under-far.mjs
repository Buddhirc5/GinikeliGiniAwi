// Light versions of the B14 people for a distance: node tools/under-far.mjs  (after tools/under.mjs)
// Only new triangle lists over the same corners: public/story/ug_far.bin + src/story/ug_far.json
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptSimplifier as M } from 'meshoptimizer';
await MeshoptDecoder.ready; await M.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder':MeshoptDecoder }), doc = await io.read('public/story/ug_folk.glb'), at = {}, out = []; let n = 0;
for (const m of doc.getRoot().listMeshes()) { const p = m.listPrimitives()[0], a = p.getAttribute('POSITION'), c = a.getCount(), pos = new Float32Array(c * 3), v = []; for (let i = 0; i < c; i++) pos.set(a.getElement(i, v), i * 3); const src = new Uint32Array(p.getIndices().getArray()); const list = [2600, 1100].map(want => { const [idx] = M.simplify(src, pos, 3, want * 3, .08, ['Permissive']); at[m.getName()] ||= []; at[m.getName()].push([n, idx.length]); n += idx.length; out.push(Uint16Array.from(idx)); return idx.length / 3; }); console.log(m.getName(), c, src.length / 3, ...list); }
const all = new Uint16Array(n); let k = 0; for (const o of out) { all.set(o, k); k += o.length; } fs.writeFileSync('public/story/ug_far.bin', Buffer.from(all.buffer)); fs.writeFileSync('src/story/ug_far.json', JSON.stringify(at));
