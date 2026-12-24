// What story mode adds to the play screen: map, compass, task, talk, thumb stick and a few buttons.
import './story.css';
import * as THREE from 'three';
import { BX, BZ, PATH, CAMP, RUINS } from './land.js';
import { LAKE, POND, ROCK, STRIP, TOWER, HANGAR, MARK, BATH, lakeAt } from './south.js';

import { CITIES, railZ, VALLEY } from './rail.js';

const S = 2, MX = -430, MZ = -204, MW = 860 * S, MH = 536 * S, v = new THREE.Vector3();
const ICON = {
  jump:'<path d="M12 2 4 11h5v5h6v-5h5zM5 19h14v3H5z"/>', up:'<path d="M12 4 3 16h18z"/>', dn:'<path d="M12 20 3 8h18z"/>', duck:'<path d="M12 22 4 13h5V8h6v5h5zM5 2h14v3H5z"/>',
  use:'<path d="M8 11V4a1.7 1.7 0 0 1 3.4 0v6h1V2.7a1.7 1.7 0 0 1 3.4 0V10h1V4.7a1.6 1.6 0 0 1 3.2 0V15c0 5-2.500 8-7 8-4 0-5.500-2-7-5l-2.700-5.300c-.8-1.700 1.300-3 2.500-1.500z"/>',
  star:'<path d="m12 1.500 3.200 7 7.600.9-5.600 5.200 1.500 7.600L12 18.400l-6.700 3.800 1.500-7.600L1.200 9.400l7.600-.9z"/>',
};
const svg = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${ICON[n]}</svg>`;

/** The town and forest from above, drawn once. */
function drawMap(solids) {
  const c = document.createElement('canvas'); c.width = MW; c.height = MH; const g = c.getContext('2d'), X = x => (x - MX) * S, Z = z => (z - MZ) * S, box = (x0, x1, z0, z1, f) => { g.fillStyle = f; g.fillRect(X(x0), Z(z0), (x1 - x0) * S, (z1 - z0) * S); };
  g.fillStyle = '#3c4a3a'; g.fillRect(0, 0, MW, MH); box(-96, 96, -36, 74, '#5b6262'); box(-430, 430, 74, 332, '#4a5c3a'); box(-430, -392, -204, 332, '#c0ad7c'); box(-430, -404, -204, 332, '#4d7f8f'); box(-404, 430, -48, -36, '#4d7f8f'); box(VALLEY[0] - 7, VALLEY[0] + 7, 84, 146, '#4d7f8f'); for (const c of CITIES) if (c.id !== 'town') { box(c.x - 24, c.x + 24, c.z + 7, c.z + 20, '#8d9292'); box(c.x - 4, c.x + 4, c.z + 20, c.z + 94, '#9aa0a0'); }
  g.strokeStyle = '#20272a'; g.lineWidth = 3.4 * S; g.beginPath(); for (let x = -392; x <= 392; x += 8) g.lineTo(X(x), Z(railZ(x))); g.stroke(); g.strokeStyle = '#d9d3c4'; g.lineWidth = 1.6 * S; g.setLineDash([5 * S, 4 * S]); g.stroke(); g.setLineDash([]); box(-4, 4, 74, 170, '#9aa0a0'); box(STRIP[0], STRIP[1], STRIP[2], STRIP[3], '#a4aaaa'); box(4, 60, 151, 168, '#8d9292'); box(4, 95, 117, 123, '#a08a68'); box(-40, -4, 119, 124, '#a08a68');
  g.fillStyle = '#4d7f8f'; for (const [cx, cz, a, b] of [[LAKE[0], LAKE[1], LAKE[2], LAKE[3]], [POND[0], POND[1], POND[2], POND[2]]]) { g.beginPath(); g.ellipse(X(cx), Z(cz), a * S, b * S, 0, 0, 7); g.fill(); } void lakeAt;
  g.fillStyle = '#7d6f5c'; g.fillRect(X(ROCK[0] - 14), Z(ROCK[1] - 14), 28 * S, 28 * S); g.fillStyle = '#b09c80'; g.fillRect(X(ROCK[0] - 11), Z(ROCK[1] - 11), 22 * S, 22 * S); box(HANGAR[0] - HANGAR[2], HANGAR[0] + HANGAR[2], HANGAR[1] - HANGAR[3], HANGAR[1] + HANGAR[3], '#d2d6d2'); box(TOWER[0] - 2, TOWER[0] + 2, TOWER[1] - 2, TOWER[1] + 2, '#eef0ea'); g.strokeStyle = '#eef0ea'; g.lineWidth = S; g.beginPath(); g.arc(X(MARK[0]), Z(MARK[1]), 6.5 * S, 0, 7); g.stroke(); box(-3, 3, -49, -35, '#9a978c');
  for (const x of [-50, 0, 50]) box(x - 4, x + 4, -36, 74, '#9aa0a0'); box(-96, 96, -5, 5, '#a4aaaa'); box(-96, 96, 43.5, 52.5, '#a4aaaa'); box(-96, -4, -36, -26, '#5d6a4f'); box(4, 96, -36, -26, '#5d6a4f');
  BX.forEach(([a, b], i) => BZ.forEach(([p, q], j) => box(a, b, p, q, j === 1 && i === 0 ? '#8a7257' : '#6a7070')));
  g.strokeStyle = '#a08a68'; g.lineWidth = 4.4 * S; g.lineCap = g.lineJoin = 'round'; g.beginPath(); PATH.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke();
  for (const [x, z, r] of [CAMP, RUINS]) { g.fillStyle = '#a08a68'; g.beginPath(); g.arc(X(x), Z(z), r * S, 0, 7); g.fill(); }
  for (const o of solids) { if (o.soft || o.ray || (o.z0 > 74 && (o.x1 - o.x0) * (o.z1 - o.z0) < 1 && o.h < 5)) continue; const w = o.x1 - o.x0, d = o.z1 - o.z0; if (w > 60 || d > 60 || o.h < .8 || o.low > 2 || w * d < .3) continue; if (o.z1 < -50 && w < .7 && d < .7) box(o.x0 - .6, o.x1 + .6, o.z0 - .6, o.z1 + .6, '#2e3a2d'); else box(o.x0, o.x1, o.z0, o.z1, w * d > 30 ? '#d2d6d2' : '#c0b8a4'); }
  g.fillStyle = '#eef0ea'; g.beginPath(); g.arc(X(75), Z(25), 11 * S, 0, 7); g.fill(); box(...BATH, '#4d7f8f'); return c;
}

export function createStoryHud(P, on) {
  const el = document.createElement('div'); el.className = 'sty'; el.innerHTML = `
  <div class="stick" data-nolook aria-label="Move"><i><b></b></i></div>
  <canvas class="cmp" width="480" height="60" aria-hidden="true"></canvas>
  <div class="mm"><canvas width="224" height="224" aria-hidden="true"></canvas><span></span></div>
  <div class="task" role="status"><i></i><p></p><b></b></div>
  <div class="ribbon" role="status"><i>${svg('star')}</i><div><small></small><b></b></div></div>
  <div class="subs" role="status"><b></b><span></span></div>
  <div class="mark" aria-hidden="true"><i></i><span></span></div>
  <div class="dir" aria-hidden="true"><svg viewBox="-100 -100 200 200"><path d="M-34-82A89 89 0 0 1 34-82L26-70A75 75 0 0 0-26-70z" fill="#ff3b30"/></svg></div>
  <div class="stars" aria-label="Wanted"></div>
  <button class="hb use" hidden>${svg('use')}<span></span></button><button class="hb jump" aria-label="Jump">${svg('jump')}</button><button class="hb duck" aria-label="Crouch">${svg('duck')}</button>
  <button class="hb up" aria-label="More power, go up">${svg('up')}</button><button class="hb dn2" aria-label="Less power, go down">${svg('dn')}</button>
  <div class="gauge" aria-hidden="true"><i><u></u></i><b></b><small>km/h</small><b></b><small>m up</small></div>
  <div class="pick" role="dialog" hidden></div>
  <div class="film" hidden><p><b></b><span></span></p><button>Skip</button></div><div class="shade"></div>`;
  P.append(el); P.classList.add('story');
  const $ = s => el.querySelector(s), stick = $('.stick'), ring = $('.stick i'), knob = $('.stick b'), mm = $('.mm canvas'), mg = mm.getContext('2d'), cg = $('.cmp').getContext('2d'), mark = $('.mark'), use = $('.use'), gauge = $('.gauge');
  const last = {}, set = (k, x) => last[k] !== x && (last[k] = x, true); let map = null, talkT = 0, lines = [], mapAt = 0, cmpAt = 0;
  const off = [], listen = (t, n, f, o) => { t.addEventListener(n, f, o); off.push(() => t.removeEventListener(n, f, o)); };

  /* thumb stick: it appears where the thumb lands */
  let id = null, ox = 0, oy = 0; const R = 46;
  const drop = e => { if (e && e.pointerId !== id) return; id = null; ring.style.transform = knob.style.transform = ''; stick.classList.remove('on'); on.move(0, 0); };
  listen(stick, 'touchstart', e => e.preventDefault(), { passive:false });
  listen(stick, 'pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; const r = stick.getBoundingClientRect(); ox = Math.max(r.left + 52, Math.min(r.right - 40, e.clientX)); oy = Math.max(r.top + 40, Math.min(r.bottom - 52, e.clientY)); try { stick.setPointerCapture(id); } catch {} ring.style.transform = `translate(${ox - r.left - 52}px,${oy - r.bottom + 52}px)`; stick.classList.add('on'); on.move(0, 0); });
  listen(stick, 'pointermove', e => { if (e.pointerId !== id) return; let x = e.clientX - ox, y = e.clientY - oy; const l = Math.hypot(x, y), k = l > R ? R / l : 1; x *= k; y *= k; knob.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; const n = Math.max(0, Math.min(1, (l - 7) / (R - 12))), q = l ? n / Math.min(l, R) : 0; on.move(x * q, -y * q, l > R * 1.25 && y < -R * .6); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(stick, n, drop);
  for (const [s, f] of [['.use', 'use'], ['.jump', 'jump'], ['.duck', 'duck']]) { const b = $(s); listen(b, 'touchstart', e => e.preventDefault(), { passive:false }); listen(b, 'pointerdown', e => { e.preventDefault(); b.classList.add('dn'); on[f](); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) listen(b, n, () => b.classList.remove('dn')); listen(b, 'click', e => { if (e.detail === 0) on[f](); }); }
  for (const [s, k] of [['.up', 'up'], ['.dn2', 'dn']]) { const b = $(s); listen(b, 'touchstart', e => e.preventDefault(), { passive:false }); listen(b, 'pointerdown', e => { e.preventDefault(); b.classList.add('dn'); on.hold(k, true); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) listen(b, n, () => { b.classList.remove('dn'); on.hold(k, false); }); }
  listen($('.film button'), 'click', () => on.skip?.());
  /* the fire button also turns the view, so you can follow a target while shooting */
  const fire = P.querySelector('.fire'); let fx = 0, fy = 0;
  listen(fire, 'pointerdown', e => { fx = e.clientX; fy = e.clientY; }); listen(fire, 'pointermove', e => { if (!fire.classList.contains('dn')) return; on.look(e.clientX - fx, e.clientY - fy); fx = e.clientX; fy = e.clientY; });
  /* keyboard for computers */
  const keys = new Set(), wasd = () => on.move((keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), keys.has('ShiftLeft'));
  listen(window, 'keydown', e => { if (e.repeat) return; keys.add(e.code); if (/Key[WASD]|Shift/.test(e.code)) wasd(); if (e.code === 'Space') { on.hold('up', true); on.jump(); } if (e.code === 'KeyC') { on.hold('dn', true); on.duck(); } if (e.code === 'KeyE') on.use(); }); listen(window, 'keyup', e => { keys.delete(e.code); if (e.code === 'Space') on.hold('up', false); if (e.code === 'KeyC') on.hold('dn', false); if (/Key[WASD]|Shift/.test(e.code)) wasd(); });

  const nextLine = () => { const l = lines.shift(), b = $('.subs'); if (!l) { b.classList.remove('on'); talkT = 0; return; } b.firstElementChild.textContent = l[0]; b.lastElementChild.textContent = l[1]; b.dataset.who = l[0]; b.classList.add('on'); talkT = 1.3 + l[1].length * .052; };
  const hud = {
    el,
    map(solids) { map = drawMap(solids); }, far(c, box) { farMap = { c, x:box[0], z:box[2], s:c.width / (box[1] - box[0]) }; },
    task(t, n = '', kind = '') { if (set('task', t)) { const b = $('.task'); b.classList.toggle('on', !!t); if (t) { b.children[1].textContent = t; b.getAnimations().forEach(a => a.cancel()); b.animate([{ opacity:0, transform:'translateX(-18px)' }, { opacity:1, transform:'none' }], { duration:320, easing:'cubic-bezier(.2,.8,.3,1)' }); } } if (set('count', n)) $('.task b').textContent = n; if (set('kind', kind)) $('.task').dataset.k = kind; },
    ribbon(small, big) { const r = $('.ribbon'); r.querySelector('small').textContent = small; r.querySelector('b').textContent = big; r.getAnimations().forEach(a => a.cancel()); r.animate([{ opacity:0, clipPath:'inset(0 50% 0 50%)' }, { opacity:1, clipPath:'inset(0 0 0 0)', offset:.1 }, { opacity:1, clipPath:'inset(0 0 0 0)', offset:.88 }, { opacity:0, clipPath:'inset(0 0 0 0)' }], { duration:3400, easing:'cubic-bezier(.2,.8,.3,1)' }); },
    say(list) { lines.push(...list); if (!talkT) nextLine(); }, hush() { lines = []; nextLine(); }, get talking() { return talkT > 0; }, get speaker() { return talkT > 0 ? last.who : null; },
    skip() { if (talkT > 0) nextLine(); },
    use(t) { if (!set('use', t || '')) return; use.hidden = !t; if (t) use.lastElementChild.textContent = t; },
    duck(on) { if (set('duck', on)) $('.duck').classList.toggle('on', on); },
    drive(on) { if (set('drive', on)) P.classList.toggle('driving', on); },
    fly(on) { if (set('fly', on)) P.classList.toggle('flying', on); if (!on) for (const b of [$('.up'), $('.dn2')]) b.classList.remove('dn'); },
    /** Speed in km/h, height in metres and engine power 0..1; null hides the last two. */
    gauge(v, h, p) { const c = gauge.children; v = Math.round(v); if (set('gv', v)) c[1].textContent = v; h = h == null ? null : Math.max(0, Math.round(h)); if (set('gh', h)) { c[3].textContent = h ?? ''; c[3].hidden = c[4].hidden = h == null; } p = p == null ? null : Math.round(p * 25) / 25; if (set('gp', p)) { c[0].hidden = p == null; c[0].firstElementChild.style.transform = `scaleY(${p || 0})`; } },
    /** A choice of buttons: [[big, small, what to do], ...], or null to close it. */
    pick(title, list, kind = '') { const b = $('.pick'); b.className = 'pick ' + kind; hud.picking = !!title; b.hidden = !title; b.textContent = ''; if (!title) return; const h = document.createElement('h3'); h.textContent = title; b.append(h); for (const [t, s, f] of [...list, [kind ? 'Close' : 'Stay here', '', null]]) { const q = document.createElement('button'), i = document.createElement('b'), m = document.createElement('span'); i.textContent = t; m.textContent = s; q.append(i); if (s) q.append(m); if (!f) q.className = 'no'; q.onclick = () => { hud.pick(null); f?.(); }; b.append(q); } on.move(0, 0); },
    picking:false,
    film(on) { P.classList.toggle('cine', on); $('.film').hidden = !on; },
    title(t, s = '') { const b = $('.film p'); b.children[0].textContent = t; b.children[1].textContent = s; if (t) b.animate([{ opacity:0, transform:'translateY(14px)' }, { opacity:1, transform:'none' }], { duration:700, delay:500, fill:'both', easing:'cubic-bezier(.2,.8,.3,1)' }); },
    /** The picture comes out of black. */
    shade(s) { const b = $('.shade'); b.getAnimations().forEach(a => a.cancel()); b.animate({ opacity:[1, 0] }, { duration:s * 1000 }); },
    stars(n) { if (set('stars', n)) $('.stars').innerHTML = n ? svg('star').repeat(n) : ''; },
    hurtFrom(a) { const d = $('.dir'); d.style.setProperty('--a', `${a}rad`); d.getAnimations().forEach(x => x.cancel()); d.animate({ opacity:[1, .9, 0] }, { duration:1100 }); },
    /** Every frame. s = { x, z, yaw, camera, goal, dots:[[x,z,kind]], place } */
    tick(dt, s) {
      if (talkT > 0 && (talkT -= dt) <= 0) nextLine(); last.who = lines && $('.subs').dataset.who;
      if (s.goal) { v.copy(s.goal).project(s.camera); const behind = v.z > 1, W = P.clientWidth, H = P.clientHeight, up = s.goal.y - s.camera.position.y, d = Math.round(Math.hypot(s.goal.x - s.x, s.goal.z - s.z, Math.abs(up) > 9 ? up : 0)); let x = (behind ? -v.x : v.x), y = behind ? -1 : v.y; const kx = 1 - 70 / W, ky = 1 - 120 / H; x = Math.max(-kx, Math.min(kx, x)); y = Math.max(-.35, Math.min(ky, y)); mark.style.transform = `translate(${((x + 1) / 2 * W).toFixed(1)}px,${((1 - y) / 2 * H).toFixed(1)}px)`; if (set('dist', d)) mark.lastElementChild.textContent = `${d} m`; if (set('mk', d > 2)) mark.classList.toggle('on', last.mk); } else if (set('mk', false)) mark.classList.remove('on');
      if (set('place', s.place)) $('.mm span').textContent = s.place;
      const t = performance.now(); if (t > cmpAt) { cmpAt = t + 45; compass(s); } if (map && t > mapAt) { mapAt = t + 60; mini(s); }
    },
    dispose() { off.forEach(f => f()); el.remove(); P.classList.remove('story', 'driving', 'flying', 'cine'); },
  };
  function compass(s) {                                       // yaw 0 looks along +z, which we call south
    const g = cg, W = 480, mid = W / 2, per = W / (Math.PI * .95); g.clearRect(0, 0, W, 60); g.textAlign = 'center'; g.textBaseline = 'middle';
    const at = a => { let d = a - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return mid - d * per; };
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = at(a), k = 1 - Math.abs(x - mid) / mid; if (k <= 0) continue; g.globalAlpha = Math.min(1, k * 2.4); const big = i % 6 === 0; g.fillStyle = '#fff'; if (big || i % 3 === 0) { g.font = `700 ${big ? 36 : 25}px "Barlow Condensed", "Arial Narrow", sans-serif`; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4; const n = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'][i / 3]; g.strokeText(n, x, 34); g.fillText(n, x, 34); } else { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x - 2, 27, 4, 12); g.fillStyle = '#fff'; g.fillRect(x - 1, 28, 2, 10); } }
    g.globalAlpha = 1; for (const [x, z, k] of s.dots) if (k === 'foe') { const q = at(Math.atan2(x - s.x, z - s.z)); if (q > 6 && q < W - 6) { g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(q, 12, 4.5, 0, 7); g.fill(); } }
    if (s.goal) { const q = Math.max(12, Math.min(W - 12, at(Math.atan2(s.goal.x - s.x, s.goal.z - s.z)))); g.fillStyle = '#ffc531'; g.beginPath(); g.moveTo(q, 2); g.lineTo(q + 9, 12); g.lineTo(q, 22); g.lineTo(q - 9, 12); g.fill(); }
    g.fillStyle = '#ffc531'; g.fillRect(mid - 1.5, 51, 3, 9);
  }
  let zoom = 1, farMap = null;
  function mini(s) {
    const g = mg, C = 112, k = 2.05 / S * 1.5 * (zoom += ((s.fly ? .45 : 1) - zoom) * .08); g.save(); g.clearRect(0, 0, 224, 224); g.beginPath(); g.arc(C, C, C - 3, 0, 7); g.clip(); g.fillStyle = s.x < -400 ? '#4d7f8f' : '#3c4a3a'; g.fillRect(0, 0, 224, 224); g.translate(C, C); g.rotate(s.yaw + Math.PI); g.scale(k, k); g.globalAlpha = .92; const F = s.x > 3000 && farMap; if (F) { const q = S / F.s; g.drawImage(F.c, -(s.x - F.x) * S, -(s.z - F.z) * S, F.c.width * q, F.c.height * q); if (s.route) { g.globalAlpha = 1; g.strokeStyle = '#ffc531'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); for (const [x, z] of s.route) g.lineTo((x - s.x) * S, (z - s.z) * S); g.stroke(); } } else g.drawImage(map, -(s.x - MX) * S, -(s.z - MZ) * S); g.globalAlpha = 1;
    const dot = (x, z, f, r) => { g.fillStyle = '#00000088'; g.beginPath(); g.arc((x - s.x) * S, (z - s.z) * S, r + 1.2, 0, 7); g.fill(); g.fillStyle = f; g.beginPath(); g.arc((x - s.x) * S, (z - s.z) * S, r, 0, 7); g.fill(); };
    for (const [x, z, t] of s.dots) dot(x, z, t === 'foe' ? '#ff3b30' : t === 'friend' ? '#3fe0b0' : '#ffffff', t === 'foe' ? 4 : 3.4);
    if (s.goal) { let x = s.goal.x - s.x, z = s.goal.z - s.z; const l = Math.hypot(x, z), m = 33 / zoom; if (l > m) { x *= m / l; z *= m / l; } g.save(); g.translate(x * S, z * S); g.rotate(-s.yaw - Math.PI + Math.PI / 4); g.fillStyle = '#ffc531'; g.strokeStyle = '#0008'; g.lineWidth = 1.5; g.fillRect(-4.2, -4.2, 8.4, 8.4); g.strokeRect(-4.2, -4.2, 8.4, 8.4); g.restore(); }
    g.restore(); g.fillStyle = '#fff'; g.strokeStyle = '#000a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(C, C - 13); g.lineTo(C + 9, C + 10); g.lineTo(C, C + 5); g.lineTo(C - 9, C + 10); g.closePath(); g.stroke(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(C, C, C - 3, 0, 7); g.stroke();
  }
  return hud;
}
