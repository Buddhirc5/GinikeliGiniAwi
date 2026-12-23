// Gzip big text and wasm files next to the originals so the server can send them small.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'; import { join } from 'node:path'; import { gzipSync } from 'node:zlib';
const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|mjs|css|html|wasm|json|tflite|svg)$/.test(f) && statSync(p).size > 1024) { const s = readFileSync(p), z = gzipSync(s, { level:9 }); if (z.length < s.length * .92) writeFileSync(p + '.gz', z); } } };
walk('dist');
