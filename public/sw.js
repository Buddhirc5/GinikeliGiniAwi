// Keeps the game on the phone, so the installed app opens fast and Solo works on weak or no internet.
// The page itself always comes from the internet first, so players get every update. Rooms (/ws) are never touched.
const PAGE = 'gini-page-2', FILES = 'gini-files-1', KEEP = /^\/(assets|mp|ai|models|art|tex|lanka|snd|story)\//;
const good = r => r && r.status === 200 && r.type === 'basic';

async function store(req, res) {
  const c = await caches.open(FILES), u = new URL(req.url);
  if (u.search) for (const k of await c.keys(u.origin + u.pathname, { ignoreSearch:true })) if (k.url !== req.url) await c.delete(k);   // an older ?v=
  await c.put(req, res);
}
async function page(e) {
  const c = await caches.open(PAGE), old = await c.match('/'), was = old && await old.clone().text(); let gave = false; const t0 = Date.now();
  // 'no-store': after a crash the phone asks for its own old copy of the page, and that can be days old
  const net = fetch(e.request.url, { cache:'no-store', credentials:'same-origin' }).then(async r => {
    if (!good(r)) return r;
    const now = await r.clone().text(), fresh = was !== now, late = gave && Date.now() - t0 > 20000; if (fresh && !late) await keep(c, r.clone(), !!was);      // very late: maybe already playing, next time then
    if (gave && fresh && !late) (await self.clients.get(e.resultingClientId))?.navigate(r.url).catch(() => {});       // the old page is on the screen: change it
    return r;
  });
  if (!old) return net;
  e.waitUntil(net.catch(() => {}));
  const slow = () => { gave = true; return old.clone(); };
  return Promise.race([net.catch(slow), new Promise(ok => setTimeout(() => ok(null), 7000))]).then(r => r || slow());
}
/** Saves the new page. A full phone must not leave an old one behind. */
async function keep(c, r, clean) {
  if (clean) { const f = await caches.open(FILES); for (const k of await f.keys()) if (new URL(k.url).pathname.startsWith('/assets/')) await f.delete(k); }
  try { await c.put('/', r.clone()); } catch { await caches.delete(FILES); try { await c.put('/', r); } catch { await c.delete('/').catch(() => {}); } }
}
async function file(e, fixed) {
  const hit = await (await caches.open(FILES)).match(e.request);
  const net = () => fetch(e.request).then(r => { if (good(r)) { const copy = r.clone(); e.waitUntil(store(e.request, copy).catch(() => {})); } return r; });   // a full phone only means no copy
  if (!hit) return net();
  if (!fixed) e.waitUntil(net().catch(() => {}));                           // use the copy now, refresh it for next time
  return hit;
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== PAGE && k !== FILES) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return;
  if (r.mode === 'navigate') { if (u.pathname === '/' || u.pathname === '/index.html') e.respondWith(page(e)); return; }
  if (KEEP.test(u.pathname)) e.respondWith(file(e, u.pathname.startsWith('/assets/')));
});
// On the very first visit the page loads before this file runs. It then tells us what it loaded.
self.addEventListener('message', e => {
  if (!Array.isArray(e.data?.keep)) return;
  e.waitUntil((async () => {
    const f = await caches.open(FILES), p = await caches.open(PAGE);
    if (!await p.match('/')) await p.add('/').catch(() => {});
    for (const x of e.data.keep.slice(0, 200)) { const u = new URL(x, location.origin); if (u.origin === location.origin && KEEP.test(u.pathname) && !await f.match(u.href)) await f.add(u.href).catch(() => {}); }
  })());
});
