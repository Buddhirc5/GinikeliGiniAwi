// Puts the person-detection files where the game can serve them itself: public/mp (wasm) and public/ai (models).
// Runs before dev and build. Does nothing when the right files are already there.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..'), HOST = 'https://storage.googleapis.com/mediapipe-models/';
const MODELS = [
  { file:'pose_landmarker_lite.task', url:HOST + 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', size:5777746, sha:'59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a' },
  { file:'efficientdet_lite0.tflite', url:HOST + 'object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite', size:4602795, sha:'0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb' },
];
// The module loader works in a module worker and on the page, so the classic pair is not needed.
const WASM = ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm'];
const sha = buf => createHash('sha256').update(buf).digest('hex');
const same = (path, size, sum) => existsSync(path) && statSync(path).size === size && sha(readFileSync(path)) === sum;

function copyWasm() {
  const from = join(ROOT, 'node_modules/@mediapipe/tasks-vision/wasm'), to = join(ROOT, 'public/mp');
  if (!existsSync(from)) throw new Error('@mediapipe/tasks-vision is not installed. Run npm install first.');
  mkdirSync(to, { recursive:true });
  for (const f of WASM) {
    const src = join(from, f), dst = join(to, f);
    if (!existsSync(src)) throw new Error(`${f} is missing from @mediapipe/tasks-vision. Was the package upgraded?`);
    if (same(dst, statSync(src).size, sha(readFileSync(src)))) continue;
    copyFileSync(src, dst); console.log(`mp/${f}  copied`);
  }
}
async function download(url) {
  let why;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal:AbortSignal.timeout(120000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) { why = e.cause?.message || e.message; }
    // Node's fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY is set. curl does not.
    try { return execFileSync('curl', ['-fsSL', '--max-time', '120', url], { maxBuffer:64e6, stdio:['ignore', 'pipe', 'pipe'] }); }
    catch (e) { if (e.code !== 'ENOENT') why = String(e.stderr || e.message).trim(); }
    await new Promise(r => setTimeout(r, 800 * (i + 1)));
  }
  throw new Error(`Could not download ${url}\n  ${why}`);
}
async function fetchModel({ file, url, size, sha:sum }) {
  const dst = join(ROOT, 'public/ai', file), tmp = `${dst}.${process.pid}.part`;
  if (same(dst, size, sum)) return;
  mkdirSync(dirname(dst), { recursive:true });
  const buf = await download(url);
  if (buf.length !== size || sha(buf) !== sum) throw new Error(`${file} is damaged or has changed: got ${buf.length} bytes, expected ${size}`);
  try { writeFileSync(tmp, buf); renameSync(tmp, dst); } finally { rmSync(tmp, { force:true }); }
  console.log(`ai/${file}  ${(size / 1e6).toFixed(1)} MB`);
}
try { copyWasm(); await Promise.all(MODELS.map(fetchModel)); console.log('Detection files are ready.'); }
catch (e) { console.error('\nfetch-models failed: ' + e.message + '\n'); process.exit(1); }
