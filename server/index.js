// One small Node process: serves the built game and runs the rooms.
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream';
import { attach } from './rooms.js';

const ROOT = resolve(process.env.DIST || join(import.meta.dirname, '../dist'));
const MIME = { '.mp3':'audio/mpeg', '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.wasm':'application/wasm', '.webp':'image/webp', '.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json', '.webmanifest':'application/manifest+json', '.woff2':'font/woff2' };
const server = http.createServer((req, res) => {
  let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (path === '/health') { res.end('ok'); return; }
  let file = normalize(join(ROOT, path)), st;
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
  try { st = statSync(file); if (st.isDirectory()) { file = join(file, 'index.html'); st = statSync(file); } } catch { res.writeHead(404).end('Not found'); return; }
  const cache = /^\/assets\//.test(path) ? 'public, max-age=31536000, immutable' : /^\/(mp|ai|models|art|tex|lanka|snd)\//.test(path) ? 'public, max-age=86400' : 'no-cache';
  let enc = {};
  if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) try { const z = statSync(file + '.gz'); enc = { 'Content-Encoding':'gzip', Vary:'Accept-Encoding' }; st = z; } catch {}
  const tag = `W/"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`, same = req.headers['if-none-match'] === tag;
  enc = { ...enc, ETag:tag };
  if (same) return res.writeHead(304, { 'Cache-Control':cache, ...enc }).end();
  res.writeHead(200, { 'Content-Type':MIME[extname(file)] || 'application/octet-stream', 'Content-Length':st.size, 'Cache-Control':cache, 'X-Content-Type-Options':'nosniff', ...enc });
  if (req.method === 'HEAD') return res.end();
  pipeline(createReadStream(enc['Content-Encoding'] ? file + '.gz' : file), res, () => {});   // closes the file when a phone goes away half way
});

attach(server, req => new URL(req.url, 'http://x').pathname === '/ws');
const port = process.env.PORT || 8080;
server.listen(port, () => console.log(`Gini Awi & Gini Keli on :${server.address().port}`));
