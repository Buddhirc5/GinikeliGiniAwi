// All screens and the play HUD, as plain DOM over the canvas. Text from players only ever goes in through textContent.
import { PLAYABLE, GUN, ATTACH, resolveGun } from '../shared/guns.js';
import { MAPS } from './maps.js';
import { installed, ask, paint, keepOnPhone } from './install.js';

/* ---------- small drawings ---------- */
const I = {
  back:'<path d="M15.5 3 5.5 12l10 9 2.7-3-6.9-6 6.9-6z"/>',
  gear:'<circle cx="12" cy="12" r="5.6" fill="none" stroke="currentColor" stroke-width="4"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4M4.6 4.6l2.8 2.8M16.6 16.6l2.8 2.8M19.4 4.6l-2.8 2.8M7.4 16.6l-2.8 2.8" fill="none" stroke="currentColor" stroke-width="3.4"/>',
  sound:'<path d="M2 9v6h4l7 5V4L6 9z"/><path d="M16 8.5c1.6 2 1.6 5 0 7M18.7 5.5c3.4 3.6 3.4 9.4 0 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  mute:'<path d="M2 9v6h4l7 5V4L6 9z"/><path d="m16 9 6 6m0-6-6 6" stroke="currentColor" stroke-width="2.4"/>',
  fire:'<path d="M5 9c0-3 1-5.5 2.5-7C9 3.5 10 6 10 9v1H5zM5 12h5v9H5zM14 9c0-3 1-5.5 2.5-7C18 3.5 19 6 19 9v1h-5zM14 12h5v9h-5z"/>',
  aim:'<path fill-rule="evenodd" d="M10.7 1h2.6v3.1a8 8 0 0 1 6.6 6.6H23v2.6h-3.1a8 8 0 0 1-6.6 6.6V23h-2.6v-3.1a8 8 0 0 1-6.6-6.6H1v-2.6h3.1a8 8 0 0 1 6.6-6.6zM12 6.7a5.3 5.3 0 1 0 0 10.6 5.3 5.3 0 0 0 0-10.6z"/><circle cx="12" cy="12" r="1.8"/>',
  reload:'<path d="M12 4.5V1l7 5-7 5V7.5a5 5 0 1 0 5 5h3a8 8 0 1 1-8-8z"/>',
  swap:'<path d="M8 2 2 7l6 5V8.5h13v-3H8zM16 12v3.5H3v3h13V22l6-5z"/>',
  pause:'<path d="M5 3h5v18H5zM14 3h5v18h-5z"/>',
  play:'<path d="M5 2.5v19L21 12z"/>',
  center:'<path d="M2 2h7v3H5v4H2zM15 2h7v7h-3V5h-4zM2 15h3v4h4v3H2zM19 15h3v7h-7v-3h4z"/><circle cx="12" cy="12" r="2.8"/>',
  camera:'<path fill-rule="evenodd" d="M8 3h8l2 3h4v14H2V6h4zm4 5.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zm0 2.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/>',
  tilt:'<path fill-rule="evenodd" d="m7 3.5 7-2 5.5 19-7 2zm2.5 1.6 4 14 3-.8-4-14z"/><path d="M4.5 8c-2 2.5-2 6 .5 8.5M21 6.5c1.5 2 2 4.5 1 7" fill="none" stroke="currentColor" stroke-width="2"/>',
  cube:'<path d="M12 1 22 6.5 12 12 2 6.5zM1.5 8.5 11 13.7V23l-9.5-5.2zM22.5 8.5 13 13.7V23l9.5-5.2z"/>',
  print:'<path fill-rule="evenodd" d="M6 1h12v6H6zM2 8h20v9h-4v6H6v-6H2zm6 6v7h8v-7zM17.5 10v2h2v-2z"/>',
  share:'<path d="M13 1v5.5C6 7 2.5 11 2 18c2.5-3.5 6-5 11-5v5.5l9.5-8.7z"/>',
  crown:'<path d="M3 20 1.5 6.5l6 4.5L12 3l4.5 8 6-4.5L21 20z"/>',
  skull:'<path fill-rule="evenodd" d="M12 1.5C6.5 1.5 3 5 3 10c0 3 1 5 3 6.5V20h3v2.5h6V20h3v-3.5c2-1.5 3-3.5 3-6.5 0-5-3.5-8.5-9-8.5zM8.3 9a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6zm7.4 0a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z"/>',
  shield:'<path d="M12 1 21 4.5V11c0 6-3.5 10-9 12-5.5-2-9-6-9-12V4.5z"/>',
  door:'<path fill-rule="evenodd" d="M4 2h12v20H4zm8.5 9a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM18 5h2v17h-2z"/>',
  hands:'<path d="M7.5 2a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM16.5 2a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM1.5 21c0-7 2-10.5 6-10.5 2 0 3.5 1 4.5 2.7 1-1.7 2.5-2.7 4.5-2.7 4 0 6 3.5 6 10.5z"/>',
  eye:'<path fill-rule="evenodd" d="M12 4c5 0 9 3.5 11 8-2 4.5-6 8-11 8S3 16.5 1 12c2-4.5 6-8 11-8zm0 3.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z"/><circle cx="12" cy="12" r="2.2"/>',
  slow:'<path d="M13.5 1.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM10 7.5l4 .5 1.5 4 3.5 1.5-1 2.5-4.5-1.8-.5-1-1 3.3 3 3.5V23h-3v-2.5l-3-3L7.5 23H4.3L8 13l.3-2.5L6.5 12v3H4v-4.5z"/>',
  edit:'<path d="M15.5 3.2 20.8 8.5 8.6 20.7 2.5 21.5l.8-6.1zM13.6 7.6l2.8 2.8"/>',
  wifi:'<path d="M12 21.500 8.500 17a5.500 5.500 0 0 1 7 0zM12 10c-3.300 0-6.200 1.200-8.400 3.200L1.500 10.500A16 16 0 0 1 12 6.500c4 0 7.700 1.500 10.500 4l-2.100 2.700A12.500 12.500 0 0 0 12 10z"/>',
  hot:'<path fill-rule="evenodd" d="M7 1h10v22H7zm2.500 3v13h5V4zM3.500 6 5 7.200a8 8 0 0 0 0 9.600L3.500 18a10 10 0 0 1 0-12zM20.500 6 19 7.200a8 8 0 0 1 0 9.600l1.500 1.200a10 10 0 0 0 0-12z"/>',
  key:'<path fill-rule="evenodd" d="M2 4h20v16H2zm3 5v6h2.500V9zm4.500 0v6H12V9zM14 9v6h2.500V9zm4.500 0v6H20V9z"/>',
  app:'<path fill-rule="evenodd" d="M5 1h14v22H5zm3 3v13h8V4zM10.700 5.500h2.600v4.700H16l-4 4.600-4-4.600h2.700zM10 19v1.600h4V19z"/>',
  close:'<path d="m5 2 7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z"/>',
  hand:'<path d="M8 11V4a1.7 1.7 0 0 1 3.4 0v6h1V2.7a1.7 1.7 0 0 1 3.4 0V10h1V4.7a1.6 1.6 0 0 1 3.2 0V15c0 5-2.5 8-7 8-4 0-5.5-2-7-5l-2.7-5.3c-.8-1.7 1.3-3 2.5-1.5z"/>',
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${I[n]}</svg>`;
const pic = (file, cls = '') => `<img class="${cls}" src="/art/${file}.webp" alt="" draggable="false" decoding="async">`;
const partPic = (t, id) => pic(`part_${t}_${id}`, 'at'), gunPic = id => pic(`gun_${id}`);
const scene = (bg, who, cls = '') => `<div class="scene ${cls}" aria-hidden="true"><img class="bg" src="/art/bg_${bg}.webp" alt="" draggable="false">${who ? `<img class="who ${who}" src="/art/load_${who}.webp" alt="" draggable="false">` : ''}</div>`;
const head = (title, sub = '') => `<header><button class="ib" data-act="back" aria-label="Back">${ico('back')}</button><h1>${title}</h1>${sub}</header>`;
const seg = (name, label, opts) => `<div class="seg" role="group" aria-label="${label}" data-seg="${name}">${opts.map(([v, t, s]) => `<button data-v="${v}">${t}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`;

/* ---------- comic splats: what lands on your screen depends on the gun ---------- */
const BLOB = 'M50 6c9-9 17 5 25 9 9 4 20-2 19 9-1 9-10 12-8 21 2 10 13 14 7 23-6 8-16 1-24 7-7 6-5 19-16 19-10 0-10-12-18-16C26 74 13 82 8 73c-5-10 7-14 8-23 1-8-12-12-9-22 4-10 16-2 25-6 8-4 10-9 18-16z';
const SPLATS = {
  egg:['SPLAT!', `<path d="${BLOB}" fill="#fffaf0" stroke="#d8c9a8" stroke-width="1.5"/><path d="M20 80c-2 9 1 16 4 17s4-9 3-15zM68 78c-1 11 2 18 6 18s4-11 1-18z" fill="#fffaf0"/><circle cx="52" cy="47" r="18" fill="#ffb627"/><path d="M42 40q5-9 14-8" stroke="#fff3dc" stroke-width="4" fill="none" stroke-linecap="round"/>`],
  boom:['BOOM!', '<path d="M50 0l8 27 20-20-6 26 28-7-20 20 20 8-24 6 16 24-26-14-4 30-14-26-18 24 2-28-30 8 20-21-22-9 25-6L6 12l28 14z" fill="#ff5a1f"/><path d="M50 22l5 16 14-8-7 15 16 5-16 5 6 14-13-9-6 16-5-17-15 8 9-14-16-4 16-5-7-13 14 8z" fill="#ffb627"/>'],
  holes:['BLAM!', [[30, 30, 9], [62, 22, 7], [48, 52, 11], [76, 50, 8], [24, 62, 7], [60, 78, 9], [84, 76, 6], [12, 44, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 4}" fill="#ff2d3d"/><circle cx="${x}" cy="${y}" r="${r}" fill="#3a0610"/>`).join('')],
  crack:['TOK!', '<path d="M50 50 8 6M50 50 92 12M50 50 98 58M50 50 74 98M50 50 26 96M50 50 2 62M50 50 48 0M30 29l16-9 20 14 12 18-9 18-20 6-20-11-6-20z" fill="none" stroke="#fff" stroke-width="2.6"/><circle cx="50" cy="50" r="8" fill="#061c1f" stroke="#fff" stroke-width="2.6"/>'],
  sting:['BZZT!', [[20, 24, 20], [62, 14, 70], [84, 46, 120], [70, 82, 200], [28, 78, 250], [46, 46, 330]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0-15 5 2H-5z" fill="#ffb627"/><circle r="9" cy="7" fill="#ff2d3d"/><circle r="4" cy="7" fill="#7d0f1a"/></g>`).join('')],
  paint:['AIYO!', `<path d="${BLOB}" fill="#ff2d3d"/><circle cx="8" cy="12" r="5" fill="#ff2d3d"/><circle cx="92" cy="88" r="6" fill="#ff2d3d"/><path d="M34 34q8-10 20-8" stroke="#ff8d8d" stroke-width="4" fill="none" stroke-linecap="round"/>`],
};
const SPLAT_OF = { kukula:'egg', ginikeli:'boom', mama12:'holes', peek:'crack', bambara:'sting' };
const NAMES = ['Captain Roti', 'Mr Parippu', 'Isso Vade', 'Pol Sambol', 'Punchi Boss', 'Kos Ata', 'Kottu King', 'Loku Trouble'];
const STORY = [['Tea first', 'Mission 1'], ['Save the kottu shop', 'Mission 2'], ['Three-wheeler rush', 'Mission 3'], ['Elephants cross first', 'Mission 4'], ['Red Sarong', 'Mission 5'], ['Wings', 'Mission 6'], ['The Rock', 'Mission 7'], ['The Blue Train', 'Mission 8'], ['Lotus Sky', 'Mission 9'], ['Free roam', 'Drive, fly and jump']], PIC = [1, 2, 3, 4, 5, 7, 8, 10, 11, 9];
const TEAMS = ['Team Machan', 'Team Malli'];
const RANKS = [[0, 'Tourist'], [300, 'Bus passenger'], [900, 'Kottu apprentice'], [1800, 'Tuk-tuk racer'], [3000, 'Junction boss'], [4500, 'Rooster\'s bad dream'], [6500, 'Night watch'], [9000, 'Legend of Pettah'], [13000, 'Lion of the island']];
/** One picture out of a strip of nine. */
const strip = (n, i, cls = '') => { const e = document.createElement('i'); e.className = `nine ${n} ${cls}`; e.style.setProperty('--i', i); return e; };
const faceOf = name => { let h = 7; for (const c of name || '') h = (h * 31 + c.codePointAt(0)) >>> 0; return h % 9; };        // everybody keeps the same mask
/** Medals of a solo round: bronze, silver, gold. */
const medals = s => [[s.accuracy, [35, 50, 70], 'Sharp eye', 0], [s.heads, [3, 10, 25], 'Head hunter', 1], [s.wave, [3, 6, 10], 'Survivor', 2]].map(([v, step, name, col]) => { const k = step.filter(x => (v || 0) >= x).length; return k && { i:(3 - k) * 3 + col, name }; }).filter(Boolean);

/** A computer: story mode plays with keys and a mouse, AR needs a phone or a tablet. */
const asked = new URLSearchParams(location.search); export const needsGate = () => asked.has('pc') || !asked.has('dev') && !(matchMedia('(pointer: coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
if (needsGate()) document.documentElement.classList.add('pc');
async function drawQR(box, text) {
  if (box.dataset.text === text) return; box.dataset.text = text; box.replaceChildren();
  try {
    const m = await import('qrcode'), q = (m.create ? m : m.default).create(text, { errorCorrectionLevel:'M' }).modules, n = q.size; let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.data[y * n + x]) d += `M${x + 2} ${y + 2}h1v1h-1z`;
    if (box.dataset.text === text) box.innerHTML = `<svg viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="QR code" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 4}v${n + 4}H0z"/><path fill="#061c1f" d="${d}"/></svg>`;
  } catch { box.dataset.text = ''; }
}
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

export function createUI(handlers = {}) {
  const call = (name, ...a) => handlers[name]?.(...a), root = document.getElementById('ui'), html = document.documentElement;
  const mem = { get(k) { try { return JSON.parse(localStorage.getItem('gini.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('gini.' + k, JSON.stringify(v)); } catch {} } };
  let screen = '', from = 'home', soundOn = mem.get('sound') !== false, lankaOn = mem.get('lanka') === true, invited = '', slot = 0, tab = 'gun', meId = null, tdm = false, open = false;
  let profile = { name:'', loadout:[{ id:'klb56' }, { id:'mama12' }] };
  const pick = { map:MAPS[0].id, ids:'no', mode:'ffa', limit:'10', minutes:'5' }, kits = {};

  root.innerHTML = `
<section class="scr gate" data-scr="gate">${scene('colombo', 'aunty')}
  <img class="logo" src="/art/logo.webp" alt="Machan Strike">
  <div class="gatebox"><h1>AR needs a phone</h1><p>AR plays on your camera picture, so it works on phones and tablets. Scan this to open it there.</p><div class="qr" id="g-qr"></div><p class="url" id="g-url"></p><div class="gatego"><button class="slab hot" data-act="story"><b>Play Story here</b></button><button class="slab" data-act="home"><b>Back</b></button></div></div>
</section>

<section class="scr home" data-scr="home">${scene('colombo', 'uncle')}<div class="shade" aria-hidden="true"></div>
  <img class="logo" src="/art/logo.webp" alt="Machan Strike">
  <div class="me"><label class="plate"><input id="name" maxlength="14" autocomplete="nickname" autocapitalize="words" spellcheck="false" enterkeyhint="done" placeholder="Your name" aria-label="Your name">${ico('edit')}</label><button class="getbtn" data-act="getapp" aria-label="Get app">${ico('app')}Get app</button><button class="ib gear" data-act="settings" aria-label="Settings">${ico('gear')}</button></div>
  <nav class="menu">
    <button class="mode main" data-act="maps"><b>Solo</b><span>AR enemies in your room</span>${pic('enemy_rooster')}</button>
    <button class="mode" data-act="story"><b>Story</b><span>Walk, drive and fly</span><img class="snap" src="/story/ch1.webp" alt="" draggable="false"></button>
    <button class="mode" data-act="online"><b>With friends</b><span>Shoot real people</span>${pic('load_driver', 'face')}</button>
    <button class="mode small" data-act="practice"><b>Practice</b><span>90 seconds</span></button>
  </nav>
  <button class="kit" data-act="armory" aria-label="Guns"><span id="k-pics"></span><b>Guns</b><small id="k-names"></small></button>
  <div class="invite" hidden><button class="mode main" data-act="accept"><b id="inv">Join room</b><span>Your friends are waiting</span></button><button class="txt" data-act="refuse">Not now</button></div>
  <div class="invite" id="goback" hidden><button class="mode main" data-act="goback"><b>Continue Story</b><span id="back"></span><img class="snap" src="/story/ch1.webp" alt="" draggable="false"></button><button class="txt" data-act="refuse">Not now</button></div>
  <div class="paused settings" hidden role="dialog" aria-label="Settings"><h2>Settings</h2><p>Lanka mode plays Sri Lankan meme sounds.</p><button class="slab" data-act="lanka"><b>Lanka mode</b><span></span></button><button class="slab" data-act="sound2"><b>Sound</b><span></span></button><button class="slab" data-act="lefty"><b>Fire button</b><span></span></button><button class="slab" data-act="getapp"><b>Get the app</b><span>Install</span></button><button class="slab hot" data-act="closeset"><b>Done</b></button><a class="credits" href="/credits.html">Credits</a></div>
  <div class="paused getapp" hidden role="dialog" aria-label="Get the app"><div class="gethead"><img src="/art/icon-180.png" alt=""><div><h2>Get the app</h2><p>Full screen, opens fast, sits with your other games.</p></div></div><ol id="getsteps"></ol><button class="slab hot" data-act="closeget"><b>Done</b></button></div>
</section>

<section class="scr maps" data-scr="maps">${head('Pick a fight')}
  <div class="posters" role="group" aria-label="Map">${MAPS.map(m => `<button class="poster ${m.night ? 'night' : 'day'}" data-map="${m.id}"><img class="art" src="${m.image}" alt="" draggable="false"><img class="foe" src="/art/${m.night ? 'enemy_drone' : 'enemy_rooster'}.webp" alt="" draggable="false"><span class="cap"><b>${m.name}</b><i>${m.joke}</i></span><em>Picked</em></button>`).join('')}</div>
  <div class="side"><h2>Your room is the map</h2><p>Clear two metres around you. Move the chair, not the grandmother.</p><button class="slab hot go" data-act="solo">${ico('camera')}<b>Play in AR</b><span>They come into your real room</span></button>
  <button class="chip alt" data-act="street">${ico('cube')}No camera? Use the full 3D street</button></div>
</section>

<section class="scr maps chap" data-scr="story">${head('Story')}
  <div class="list" role="group" aria-label="Missions">${STORY.map(([n, p], i) => `<button data-chap="${i}"><img src="/story/ch${PIC[i]}.webp" alt="" loading="lazy" draggable="false"><span><small>${p}</small><b>${n}</b></span></button>`).join('')}</div>
</section>

<section class="scr online" data-scr="online">${scene('fireworks', 'driver')}${head('With friends', `<button class="chip how" data-act="how">${ico('wifi')}How to connect</button>`)}
  <p class="motto"><span>Real friends.</span><span>Real room.</span><span>Fake bullets.</span></p>
  <div class="cols">
    <form class="card join" novalidate><h2>Got a code?</h2><div class="row"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="ABCD" aria-label="Room code, 4 letters"><button class="slab hot" type="submit"><b>Join</b></button></div>
      <button class="chip scanb" type="button" data-act="scan">Scan a QR code</button>
      <div class="near"><small>Rooms on your Wi&#8209;Fi</small><ul></ul></div></form>
    <div class="card make"><h2>Make a room</h2>
      ${seg('ids', 'Who can you shoot', [['no', 'No printing', 'Shoot anyone, most kills wins'], ['yes', 'Printed numbers', 'Players get hurt and die']])}
      ${seg('mode', 'Mode', [['ffa', 'All vs all', 'Trust nobody'], ['tdm', 'Two teams', 'Trust half']])}
      <div class="opt"><span>Kills to win</span>${seg('limit', 'Kills to win', [['5', '5'], ['10', '10'], ['20', '20']])}</div>
      <div class="opt"><span>Minutes</span>${seg('minutes', 'Minutes', [['3', '3'], ['5', '5'], ['10', '10']])}</div>
      <button class="slab sun go" data-act="create"><b>Open the room</b></button></div>
  </div>
  <div class="scan" hidden role="dialog" aria-label="Scan a QR code"><video playsinline muted autoplay></video><i></i><p>Point at the QR code on your friend's phone</p><button class="slab hot" data-act="closescan"><b>Close</b></button></div>
  <div class="paused howto" hidden role="dialog" aria-label="How to connect"><h2>How to connect</h2>
    <ol class="how">
      <li>${ico('wifi')}<div><b>Every phone needs internet</b><span>Wi-Fi or mobile data. You do not need the same Wi&#8209;Fi.</span></div></li>
      <li>${ico('hot')}<div><b>A friend has no data?</b><span>Turn on Personal Hotspot on one phone that has data. The others join that Wi&#8209;Fi.</span></div></li>
      <li>${ico('key')}<div><b>One friend opens a room</b><span>Same Wi&#8209;Fi: tap its name in the list. Or scan the QR, tap the link, type the 4 letters.</span></div></li>
      <li>${ico('aim')}<div><b>Stand 2 to 8 metres apart</b><span>In good light. Point the camera at your friend and shoot.</span></div></li>
    </ol>
    <button class="slab hot" data-act="closehow"><b>Got it</b></button></div>
</section>

<section class="scr lobby" data-scr="lobby">${head('Lobby', '<span class="rules" id="l-rules"></span>')}
  <div class="lob">
    <div class="invitebox"><div class="qr" id="l-qr"></div><div><small>Room code</small><strong id="l-code">----</strong><button class="chip" data-act="share">${ico('share')}Send link</button></div></div>
    <ul class="crew" id="l-crew"></ul>
    <p class="need" id="l-need"></p>
    <div class="tools"><button class="chip" data-act="team" id="l-team">${ico('swap')}Change team</button><button class="chip" data-act="marker">${ico('print')}My number</button><button class="chip" data-act="armory">${ico('fire')}Guns</button></div>
    <p class="net">${ico('wifi')}<span id="l-net">Any internet works. No data? Join a friend's hotspot.</span></p>
    <div class="knock" hidden role="alertdialog" aria-label="Somebody wants to join"><p></p><button class="chip" data-act="knockno">No</button><button class="slab hot" data-act="knockyes"><b>Let in</b></button></div>
    <button class="slab hot go" data-act="start" id="l-start"><b>Start</b><span></span></button>
    <p class="wait" id="l-wait"></p>
  </div>
</section>

<section class="scr armory" data-scr="armory">
  <div class="turn" aria-label="Drag to turn the gun" role="img"></div>
  <header><button class="ib" data-act="back" aria-label="Back">${ico('back')}</button><div class="gname"><h1 id="a-name"></h1><p><b id="a-cls"></b> <span id="a-joke"></span></p></div></header>
  <div class="spec">
    <div class="slots" role="group" aria-label="Gun slot"><button data-slot="0"><small>1</small><span></span></button><button data-slot="1"><small>2</small><span></span></button></div>
    <div class="stats" id="a-stats">${['Damage', 'Speed', 'Aim', 'Calm', 'Range'].map(s => `<div><span>${s}</span><i><u></u></i></div>`).join('')}<div class="nums"><span><b id="a-mag"></b> bullets</span><span><b id="a-rel"></b>s reload</span></div></div>
  </div>
  <div class="dock">
    <div class="tabs" role="tablist">${[['gun', 'Gun'], ['optic', 'Sight'], ['muzzle', 'Muzzle'], ['mag', 'Mag'], ['under', 'Grip'], ['skin', 'Skin'], ['charm', 'Charm']].map(([k, t]) => `<button role="tab" data-tab="${k}">${t}</button>`).join('')}</div>
    <div class="shelf" id="a-shelf"></div>
  </div>
</section>

<section class="scr ready" data-scr="ready">${scene('teahills', 'grandma')}
  <button class="arm" data-act="grant"><span class="tap">${ico('hand')}</span><b>Tap to load up</b><span>The game plays on your camera picture. Say yes to camera and motion.</span></button>
  <header><button class="ib" data-act="home" aria-label="Back">${ico('back')}</button></header>
  <ul class="safe" aria-label="Safety"><li>${ico('door')}<span>Play in a <b>private, safe place</b></span></li><li>${ico('hands')}<span>Only with people who <b>agreed</b></span></li><li>${ico('eye')}<span><b>Look around you</b>, not only at the screen</span></li><li>${ico('slow')}<span>Walk. <b>Do not run.</b></span></li></ul>
</section>

<section class="scr play" data-scr="play">
  <div class="vig"></div><div class="lowhp"></div><div class="bubble"></div><div class="splats" aria-hidden="true"></div>
  <div class="scope" aria-hidden="true"><svg viewBox="-100 -100 200 200"><path d="M-100 0h82M18 0h82M0-100v82M0 18v82" stroke="#061c1f" stroke-width="1.2"/><path d="M-100 0h50M50 0h50M0 50v50" stroke="#061c1f" stroke-width="3.5"/><path d="M-4 18h8M-5 30h10M-6 42h12M-30-3v6M-42-4v8M30-3v6M42-4v8" stroke="#061c1f" stroke-width="1"/><circle r="1.3" fill="#ff2d3d"/></svg><img src="/art/scope.webp" alt="" loading="lazy" decoding="async"><b></b></div>
  <div class="lock" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div>
  <div class="aimpt" aria-hidden="true">
    <div class="xh"><i></i><i></i><i></i><i></i><b></b><svg class="hd" viewBox="-20 -20 40 40"><circle r="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="12.4 8" stroke-dashoffset="6.2"/></svg><svg class="no" viewBox="-20 -20 40 40"><circle r="14" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="m-10-10 20 20" stroke="currentColor" stroke-width="3.5"/></svg></div>
    <svg class="ring" viewBox="-40 -40 80 80"><circle r="34" fill="none" stroke="#061c1f" stroke-opacity=".6" stroke-width="7"/><circle class="arc" r="34" fill="none" stroke="#ffb627" stroke-width="5" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90)"/></svg>
    <svg class="hm" viewBox="-30 -30 60 60"><path d="M-18-18l10 10M18-18 8-8M-18 18 -8 8M18 18 8 8" stroke="#000" stroke-opacity=".45" stroke-width="4.500" stroke-linecap="round"/><path d="M-18-18l10 10M18-18 8-8M-18 18 -8 8M18 18 8 8" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/></svg>
    <div class="medal"><i class="fl"></i><svg viewBox="-50 -50 100 100"><defs><linearGradient id="mt" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="#fff"/><stop offset=".5" stop-color="#d3d8d8"/><stop offset="1" stop-color="#7f898b"/></linearGradient></defs><g class="rg" fill="none" stroke="#ff3b30"><circle r="38" stroke-width="4.500" stroke-dasharray="41 18.7" stroke-dashoffset="-9.3"/><path d="M0-48v18M0 30v18M-48 0h18M30 0h18" stroke-width="5"/></g><g class="sk"><path fill="url(#mt)" stroke="#0a0e10" stroke-width="2" d="M0-25c-14 0-23 9-23 21 0 7 3 11 6.500 14 1.500 1.500 1.500 4 2 6 .4 1.700 1.500 2.500 3 2.500H-9V24c0 1.500 1 2.500 2.500 2.500h13C8 26.500 9 25.500 9 24v-5.500h2.500c1.500 0 2.600-.8 3-2.500.5-2 .5-4.500 2-6C20 7 23 3 23-4c0-12-9-21-23-21z"/><path fill="#0f1517" d="M-14.500-4c3-3 9-2.500 11 .5 1.500 3-.5 8-5 8.500-5 .5-9-5-6-9zM14.500-4c-3-3-9-2.500-11 .5-1.500 3 .5 8 5 8.500 5 .5 9-5 6-9zM0 6l3 7H-3z"/><path stroke="#0f1517" stroke-width="1.800" d="M-4.500 19v7M0 19v7M4.500 19v7"/><g class="hole"><path d="M5-15l-8-7M5-15l10-5M5-15l3 9M5-15l-11 3" stroke="#2a0a08" stroke-width="1.600" fill="none"/><circle cx="5" cy="-15" r="4" fill="#ff3b30" stroke="#2a0a08" stroke-width="1.600"/></g></g></svg><b></b></div>
    <div class="pts"></div><div class="tgt"></div><div class="hint">Reload</div>
  </div>
  <div class="tl"><div class="hp" role="meter" aria-label="Health" aria-valuemin="0" aria-valuemax="100"><svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg><i><s></s><u></u></i><b>100</b></div><div class="shield">${ico('shield')}<span></span></div></div>
  <button class="tc" data-hud="board" aria-label="Show the score board"><span class="t0"></span><span class="mid"><b class="time"></b><span class="score"></span></span><span class="t1"></span></button>
  <div class="left">${ico('skull')}<span></span></div>
  <div class="status" role="status"></div>
  <div class="feed" aria-live="polite"></div>
  <div class="got" aria-live="polite"><i class="nine"></i><b></b></div>
  <div class="ban" role="status"><b></b><span></span></div>
  <div class="threat" aria-hidden="true"><svg viewBox="0 0 40 60"><path d="M30 2 6 30l24 28 6-6L18 30 36 8z" fill="currentColor"/></svg><span></span></div>
  <div class="ctl">
    <button class="hb pz" data-hud="pause" aria-label="Pause">${ico('pause')}</button>
    <button class="hb rc" data-hud="recenter" aria-label="Recenter the view">${ico('center')}</button>
    <button class="hb fire" data-hud="fire" aria-label="Fire">${ico('fire')}</button>
    <button class="hb ads" data-hud="ads" aria-label="Aim down the sight. Hold, or tap to keep aiming">${ico('aim')}</button>
    <button class="hb bomb" data-hud="bomb" aria-label="Throw a Pol Bomba"><img src="/art/polbomba.webp" alt="" draggable="false"><em></em></button>
    <button class="hb rel" data-hud="reload" aria-label="Reload">${ico('reload')}</button>
    <button class="wpn" data-hud="swap" aria-label="Swap gun"><span class="am"><b>0</b><small>/0</small></span><span class="wn"><b></b><small></small></span>${ico('swap')}</button>
  </div>
  <div class="placer" hidden><p><b>Point at your floor</b><span>Pick an empty spot for the crates and barrels.</span></p><button class="slab hot" data-act="place"><b>Put them here</b></button></div>
  <div class="big" hidden><div class="table"></div></div>
  <div class="dead" hidden><img class="who chicken" src="/art/load_chicken.webp" alt=""><div><h2>Aiyo.</h2><p></p><div class="cnt"><span>Back in</span><b>5</b></div></div></div>
  <div class="paused" hidden role="dialog" aria-label="Paused"><h2>Tea break</h2><p></p><button class="slab hot" data-act="resume"><b>Keep shooting</b></button><button class="slab" data-act="recenter"><b>Center the view</b></button><button class="slab" data-act="weather" hidden><b>Weather</b><span></span></button><button class="slab" data-act="lefty"><b>Fire button</b><span></span></button><button class="slab" data-act="sound2"><b>Sound</b><span></span></button><button class="slab" data-act="lanka"><b>Lanka mode</b><span></span></button><button class="slab quit" data-act="home"><b>Go home</b></button></div>
</section>

<section class="scr results" data-scr="results">${scene('fireworks', 'chicken')}
  <div class="res"><h1 id="r-title"></h1><p id="r-text"></p><div class="body"></div><div class="btns"><button class="slab hot" data-act="again"><b>Again</b></button><button class="slab" data-act="home"><b>Home</b></button></div></div>
</section>`;

  // Messages live above everything, the loading screen too.
  const top = document.createElement('div'); top.id = 'msgs'; top.innerHTML = `<div class="err" role="alert" hidden><p></p><button class="ib" aria-label="Close">${ico('close')}</button></div><div class="toast" role="status"></div>`; document.body.append(top);
  const $ = (s, el = root) => el.querySelector(s), $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const scr = Object.fromEntries($$('.scr').map(s => [s.dataset.scr, s])), P = scr.play;
  for (const s of Object.values(scr)) s.hidden = true;

  /* ---------- screens ---------- */
  function show(name) {
    if (needsGate() && /^(maps|online)$/.test(name)) name = 'gate'; else if (name === 'gate' && !needsGate()) name = 'home';
    if (name === 'gate') { window.giniBoot?.hide(); const u = location.origin + location.pathname; drawQR($('#g-qr'), location.href); $('#g-url').textContent = u.replace(/^https?:\/\//, '').replace(/\/$/, ''); }
    if (screen === name) return;
    if (screen) scr[screen].hidden = true;
    if (screen === 'play') release();
    document.activeElement?.blur?.(); screen = name; html.dataset.screen = name; scr[name].hidden = false; top.className = name === 'play' ? 'inplay' : '';
    call('at', name); if (name !== 'lobby' && (name === 'home' || name === 'play')) { knocks = []; $('.knock').hidden = true; }
    if (name === 'armory') paintArmory(); if (name === 'home') paintKit();
    if (name === 'play') { $('.play .paused').hidden = true; $('.big').hidden = true; }
  }
  const go = { // what the buttons do
    back() { if (screen === 'armory') { call('armory', false); if (screen === 'armory') show(from); } else if (screen === 'lobby') { call('leave'); if (screen === 'lobby') show('home'); } else show('home'); },
    maps:() => show('maps'), story:() => { paintStory(); show('story'); new Image().src = '/art/bg_story.webp'; }, online() { if (!profile.name) { setName(NAMES[Math.random() * NAMES.length | 0]); toast(`You are now ${profile.name}`); } show('online'); if (!mem.get('how')) $('.howto').hidden = false; }, how() { $('.howto').hidden = false; }, closehow() { mem.set('how', 1); $('.howto').hidden = true; },
    practice:() => needsGate() ? show('gate') : call('practice'),
    armory() { from = screen; show('armory'); call('armory', true); },
    solo:() => call('solo', { map:pick.map, world:false }), street:() => call('solo', { map:pick.map, world:true }),
    create:() => call('create', { open:pick.ids === 'no', mode:pick.mode, limit:+pick.limit, minutes:+pick.minutes }),
    start:() => call('start'), team:() => call('team'), marker:() => call('marker'), grant:() => call('grant'), again:() => call('again'), home:() => call('home'),
    recenter() { call('recenter'); pause(false); }, resume:() => pause(false), place:() => call('place'),
    sound() { soundOn = !soundOn; mem.set('sound', soundOn); call('sound', soundOn); paintToggles(); }, sound2:() => go.sound(),
    settings() { $('.settings').hidden = false; }, closeset() { $('.settings').hidden = true; },
    async getapp() { if (await ask()) return; paint($('#getsteps')); $('.settings').hidden = true; $('.getapp').hidden = false; }, closeget() { $('.getapp').hidden = true; },
    weather() { const l = ['auto', 'sunny', 'golden', 'night', 'misty', 'cloudy', 'windy', 'rain', 'storm'], w = l[(l.indexOf(mem.get('weather') || 'auto') + 1) % l.length]; mem.set('weather', w); call('weather', w); paintToggles(); },
    lanka() { lankaOn = !lankaOn; mem.set('lanka', lankaOn); call('lanka', lankaOn); paintToggles(); },
    lefty() { const on = !P.classList.contains('lefty'); P.classList.toggle('lefty', on); mem.set('lefty', on); paintToggles(); },
    scan() { $('.scan').hidden = false; call('scan', $('.scan video')); }, closescan() { closeScan(); },
    knockyes() { const k = knocks.shift(); if (k) call('letin', k.id, true); knock(); }, knockno() { const k = knocks.shift(); if (k) call('letin', k.id, false); knock(); },
    accept() { if (needsGate()) return show('gate'); const n = $('#name'); if (!n.value.trim()) { n.focus(); shake($('.plate')); toast('Write your name first'); return; } commitName(); const c = invited; invite(null); call('join', c); },
    refuse:() => { invite(null); back(null); }, goback() { back(null); call('goback'); },
    async share() {
      const url = $('#l-qr').dataset.text; if (!url) return;
      try { if (navigator.share) await navigator.share({ title:'Machan Strike', text:`Join my room ${$('#l-code').textContent}`, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch (e) { if (e?.name !== 'AbortError') toast(url); }
    },
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.dataset.hud || b.disabled) return;
    if (b.dataset.near) { call('tap'); return call('knock', b.dataset.near); }
    call('tap'); const d = b.dataset;
    if (d.act) go[d.act]();
    else if (d.chap) call('story', +d.chap);
    else if (d.map) { pick.map = d.map; paintPicks(); }
    else if (d.v && b.parentNode.dataset.seg) { pick[b.parentNode.dataset.seg] = d.v; paintPicks(); }
    else if (d.slot) { slot = +d.slot; call('equip', slot, { ...profile.loadout[slot] }); paintArmory(); }
    else if (d.tab) { tab = d.tab; paintArmory(); }
    else if (d.gun) pickGun(d.gun); else if (d.part) fit(d.part);
  });
  const shake = el => { if (!calm()) el.animate({ transform:['none', 'translateX(-9px)', 'translateX(8px)', 'translateX(-5px)', 'none'] }, 260); };
  function paintPicks() {
    for (const b of $$('[data-map]')) b.setAttribute('aria-pressed', b.dataset.map === pick.map);
    for (const s of $$('[data-seg]')) for (const b of s.children) b.setAttribute('aria-pressed', b.dataset.v === pick[s.dataset.seg]);
  }
  /** Finished missions open the next one. */
  function paintStory() { const n = mem.get('story') || 0; $$('[data-chap]').forEach((b, i) => { const free = i === STORY.length - 1; b.disabled = i > n && !free; b.classList.toggle('now', i === n); $('small', b).textContent = i > n && !free ? 'Finish the last mission first' : i < n && !free ? 'Done. Play again' : STORY[i][1]; }); }
  function paintToggles() {
const say = (act, t) => { for (const x of $$(`[data-act=${act}] span`)) x.textContent = t; };
    say('sound2', soundOn ? 'On' : 'Off'); say('lanka', lankaOn ? 'On' : 'Off'); { const w = mem.get('weather') || 'auto'; say('weather', w === 'auto' ? 'Changes' : w[0].toUpperCase() + w.slice(1)); } say('lefty', P.classList.contains('lefty') ? 'Left hand' : 'Right hand');
  }
  if (installed) for (const b of $$('[data-act=getapp]')) b.hidden = true;
  addEventListener('appinstalled', () => { for (const b of $$('[data-act=getapp]')) b.hidden = true; $('.getapp').hidden = true; toast('Installed. Open it from your Home screen'); });
  keepOnPhone();
  if (mem.get('lefty')) P.classList.add('lefty');
  paintPicks(); paintToggles();

  /* ---------- name, invite, code ---------- */
  const nameIn = $('#name');
  function paintKit() { $('#k-pics').innerHTML = profile.loadout.map(g => gunPic(g.id)).join(''); $('#k-names').textContent = profile.loadout.map(g => GUN[g.id].name).join(' + '); }
  function setName(n) { profile.name = n; nameIn.value = n; call('name', n); }
  function commitName() { const n = nameIn.value.replace(/\s+/g, ' ').trim().slice(0, 14); if (n !== profile.name) setName(n); else nameIn.value = n; }
  nameIn.addEventListener('change', commitName); nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') nameIn.blur(); });
  function closeScan() { if ($('.scan').hidden) return; $('.scan').hidden = true; call('scanoff'); }
  /** The phone closed the page while you played: one button brings you back. */
  function back(m) { $('#goback').hidden = !m; $('.menu').hidden = !!m; $('.kit').hidden = !!m; if (m) $('#back').textContent = m.c === STORY.length - 1 ? m.n || 'Free roam' : STORY[m.c]?.[0] || 'Story'; }
  function invite(code) { invited = code || ''; $('.menu').hidden = !!invited; $('.invite').hidden = !invited; $('.kit').hidden = !!invited; if (invited) { $('#inv').textContent = `Join room ${invited}`; show('home'); } }
  const codeIn = $('#code'); codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  $('.join').addEventListener('submit', e => { e.preventDefault(); const c = codeIn.value; if (c.length !== 4) { shake(codeIn); toast('The code has 4 letters'); codeIn.focus(); return; } codeIn.blur(); call('join', c); });

  /* ---------- armory ---------- */
  const kitOf = ({ id, ...k }) => k;
  function equip(i, entry) { profile.loadout[i] = entry; kits[entry.id] = kitOf(entry); call('equip', i, { ...entry }); }
  function pickGun(id) {
    const cur = profile.loadout[slot], o = 1 - slot; if (cur.id === id) return;
    if (profile.loadout[o].id === id) { const mine = profile.loadout[o]; equip(o, cur); equip(slot, mine); }   // already in the other hand: trade places
    else equip(slot, { id, ...(kits[id] || (id === 'peek' ? { optic:'x4' } : {})) });
    paintArmory();
  }
  function fit(id) { equip(slot, { ...profile.loadout[slot], [tab]:id }); paintArmory(); }
  const pct = (v, word) => v ? `${word} ${v > 1 ? '+' : '\u2212'}${Math.round(Math.abs(v - 1) * 100)}%` : '';
  const effect = (t, a) => t === 'optic' ? `Zoom ${a.zoom}x` : [pct(a.mag, 'Bullets'), pct(a.recoil, 'Kick'), pct(a.spread, 'Spread'), pct(a.range, 'Range'), pct(a.reload, 'Reload'), a.quiet && 'Quiet', a.laser && 'Laser dot'].filter(Boolean).slice(0, 2).join(', ');
  let shelfKey = '';
  function paintArmory() {
    const me = profile.loadout[slot], g = GUN[me.id], r = resolveGun(me.id, me), shelf = $('#a-shelf');
    $('#a-name').textContent = g.name; $('#a-cls').textContent = g.cls; $('#a-joke').textContent = g.joke;
    $$('.slots button').forEach((b, i) => { b.setAttribute('aria-pressed', i === slot); b.lastChild.textContent = GUN[profile.loadout[i].id].name; });
    const v = [r.dmg / 95, r.rpm / 900, 1 / (1 + r.adsSpread * 1.4), 1 - r.recoil / 4, Math.sqrt(r.range / 62)];
    $$('#a-stats u').forEach((u, i) => u.style.transform = `scaleX(${Math.max(.05, Math.min(1, v[i])).toFixed(3)})`);
    $('#a-mag').textContent = r.mag; $('#a-rel').textContent = +r.reload.toFixed(1);
    $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
    if (shelfKey !== tab) {                                 // all text here comes from shared/guns.js
      shelfKey = tab; shelf.className = `shelf ${tab}`;
      shelf.innerHTML = tab === 'gun' ? PLAYABLE.map(o => `<button data-gun="${o.id}">${gunPic(o.id)}<b>${o.name}</b><small>${o.cls}</small></button>`).join('')
        : ATTACH[tab].map(a => `<button data-part="${a.id}">${tab === 'skin' ? `<i class="sw ${a.id}"></i>` : tab === 'charm' ? `<i class="nine charms${a.id === 'none' ? ' no' : ''}" style="--i:${ATTACH.charm.indexOf(a) - 1}"></i>` : partPic(tab, a.id)}<b>${a.name}</b>${tab !== 'skin' && effect(tab, a) ? `<small>${effect(tab, a)}</small>` : ''}</button>`).join('');
    }
    const on = tab === 'gun' ? me.id : me[tab] || ATTACH[tab][0].id;
    for (const b of shelf.children) { const id = b.dataset.gun || b.dataset.part; b.setAttribute('aria-pressed', id === on); b.classList.toggle('other', tab === 'gun' && id === profile.loadout[1 - slot].id);  }
  }
  const turn = $('.turn'); let turnX = null, turnId = null;
  turn.addEventListener('pointerdown', e => { if (turnId !== null) return; turnId = e.pointerId; turnX = e.clientX; turn.setPointerCapture(e.pointerId); });
  turn.addEventListener('pointermove', e => { if (e.pointerId !== turnId) return; const dx = e.clientX - turnX; turnX = e.clientX; if (dx) call('inspectDrag', dx); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) turn.addEventListener(t, e => { if (e.pointerId === turnId) turnId = null; });

  /* ---------- lobby and results ---------- */
  function lobby(st, id, code, url) {
    meId = id; tdm = st.mode === 'tdm'; open = !!st.open; const ps = st.players, hostName = ps.find(p => p.id === st.host)?.name || 'the host', isHost = st.host === id;
    $('#l-code').textContent = code; drawQR($('#l-qr'), url);
    $('#l-rules').textContent = `${open ? 'Shoot anyone, ' : ''}${tdm ? open ? 'two teams' : 'Two teams' : open ? 'no teams' : 'All vs all'}, ${st.limit} kills, ${st.minutes} min`;
    const crew = $('#l-crew'); const few = !tdm && ps.length < 5; crew.classList.toggle('few', few); crew.replaceChildren();
    const row = p => {
      const li = make('li', `p${tdm ? ` t${p.team}` : ''}${p.id === id ? ' me' : ''}${p.online === false ? ' off' : ''}`); li.append(make('b', 'no', open ? ps.indexOf(p) + 1 : p.marker), strip('masks', faceOf(p.name)), make('span', 'nm', p.name));
      if (p.id === st.host) { const c = make('span', 'cr'); c.innerHTML = ico('crown'); c.title = 'Host'; li.append(c); } if (p.id === id) { li.setAttribute('aria-label', `${p.name}, you`); if (few) li.append(make('em', '', 'You')); } return li;
    };
    if (tdm) [0, 1].forEach(t => { const h = make('li', `th t${t}`, TEAMS[t]); crew.append(h); }), [0, 1].forEach(t => { const box = make('li', 'tb'), ul = make('ul'); ps.filter(p => p.team === t).forEach(p => ul.append(row(p))); if (!ul.children.length) ul.append(make('li', 'none', 'Nobody yet')); box.append(ul); crew.append(box); });
    else { ps.forEach(p => crew.append(row(p))); if (ps.length < 2) crew.append(make('li', 'none', 'Empty chair. Send the link.')); }
    $('.lobby [data-act=marker]').hidden = open;
    $('#l-need').textContent = open ? 'No printing. Shoot any person you see. Nobody gets hurt.' : ps.length > 2 ? 'More than 2 players: print your number and wear it on your chest.' : 'With 2 players nobody needs a printed number.';
    $('#l-team').hidden = !tdm;
    const why = ps.length < 2 ? 'Need one more player' : tdm && new Set(ps.map(p => p.team)).size < 2 ? 'Both teams need a player' : '', s = $('#l-start');
    s.hidden = !isHost; s.disabled = !!why; $('span', s).textContent = why || `${ps.length} players ready`;
    $('#l-wait').hidden = isHost; $('#l-wait').textContent = `Waiting for ${hostName} to start`;
  }
  /** Rooms on the same internet: one tap knocks, the host lets you in. */
  function near(list) {
    const box = $('.near'), ul = $('.near ul'); ul.replaceChildren(...(list.length ? list.map(r => { const li = make('li'), b = make('button', 'chip'); b.type = 'button'; b.dataset.near = r.key; b.append(make('b', '', `${r.host}'s room`), make('span', '', `${r.n} in`)); li.append(b); return li; }) : [make('li', 'none', 'None yet. Ask a friend to open one.')])); box.classList.toggle('some', !!list.length);
  }
  let knocks = [];
  function knock(k) { if (k && !knocks.some(o => o.id === k.id)) knocks.push(k); const b = $('.knock'); b.hidden = !knocks.length; if (knocks.length) $('p', b).textContent = `${knocks[0].name} wants to join`; }
  function ping(ms) { $('#l-net').textContent = ms ? `Connection ${ms < 120 ? 'very good' : ms < 250 ? 'good' : 'slow'}, ${ms} ms` : 'Any internet works. No data? Join a friend\'s hotspot.'; }
  const totals = rows => rows.reduce((s, p) => (s[p.team] += p.kills, s), [0, 0]);
  function table(rows, me, teams) {
    const t = make('div', `tbl${open ? ' open' : ''}`); t.setAttribute('role', 'table');
    const line = (cls, cells) => { const r = make('div', cls); r.setAttribute('role', 'row'); cells.forEach((c, i) => { if (open && i === 3) return; const e = make('span', ['rk', 'nm', '', '', 'pt'][i], c); e.setAttribute('role', 'cell'); if (!i && cls !== 'hd' && c < 4) { e.setAttribute('aria-label', c); e.replaceChildren(strip('medals', (c - 1) * 3)); } r.append(e); }); return r; };
    t.append(line('hd', ['', 'Player', 'Kills', 'Lost', 'Points'])); rows.forEach((p, i) => t.append(line(`${teams ? `t${p.team} ` : ''}${p.id === me ? 'me' : ''}`, [i + 1, p.name, p.kills, p.deaths, p.score]))); return t;
  }
  function results({ title = '', board, me = meId, mode, solo, next } = {}) {
    $('.results [data-act=again] b').textContent = next || 'Again';
    const box = $('.results .body'), text = $('#r-text'), teams = (mode || (tdm ? 'tdm' : 'ffa')) === 'tdm'; box.replaceChildren(); $('#r-title').textContent = title; text.textContent = '';
    if (board) {
      const s = totals(board), best = board[0];
      text.textContent = teams ? (s[0] === s[1] ? 'Nobody won. Everybody is tired.' : `${TEAMS[s[0] > s[1] ? 0 : 1]} wins. The others buy the tea.`) : best ? `${best.name} is the boss. The others buy the tea.` : '';
      if (teams) { const d = make('div', 'vs'); d.append(make('b', 't0', s[0]), make('span', '', 'to'), make('b', 't1', s[1])); box.append(d); }
      box.append(table(board, me, teams));
    } else if (solo) {
      const score = solo.score || 0; text.textContent = solo.text || '';
      const sc = make('div', 'sc'), n = make('b', '', calm() ? score : 0); sc.append(make('small', '', 'Points'), n, strip('ranks', RANKS.findLastIndex(r => score >= r[0]), 'badge'), make('span', 'rank', RANKS.findLast(r => score >= r[0])[1])); if (solo.record) sc.append(make('em', '', 'New record')); box.append(sc);
      const st = make('div', 'nums'), add = (v, l) => { if (v != null) { const d = make('div'); d.append(make('b', '', v), make('small', '', l)); st.append(d); } };
      add(solo.kills, 'Kills'); add(solo.wave, 'Wave'); add(solo.heads, 'Heads'); add(solo.accuracy == null ? null : `${solo.accuracy}%`, 'Aim'); if (!solo.record) add(solo.best, 'Best'); box.append(st);
      const won = medals(solo); if (won.length) { const m = make('div', 'won'); for (const w of won) { const d = make('div'); d.append(strip('medals', w.i), make('small', '', w.name)); m.append(d); } sc.append(m); }
      if (!calm() && score) { const t0 = performance.now(), step = t => { const k = Math.min(1, Math.max(0, (t - t0 - 250) / 800)); n.textContent = Math.round(score * (1 - (1 - k) ** 3)); if (k < 1 && n.isConnected) requestAnimationFrame(step); }; requestAnimationFrame(step); }
    }
  }

  /* ---------- messages ---------- */
  const errBox = $('.err', top), toastBox = $('.toast', top); let toastT = 0;
  function error(text) { $('p', errBox).textContent = text; errBox.hidden = false; }
  $('button', errBox).addEventListener('click', () => { call('tap'); errBox.hidden = true; });
  function toast(text) { toastBox.textContent = text; toastBox.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastBox.classList.remove('on'), 2600); }

  /* ---------- HUD input. Every button follows its own finger, so holding ADS and firing at the same time works ---------- */
  const held = new Map();
  function press(sel, down, up) {
    const b = $(`[data-hud=${sel}]`);
    // Stops the iPhone double-tap zoom, magnifier and callout. Pointer events still arrive.
    b.addEventListener('touchstart', e => e.preventDefault(), { passive:false });
    const end = e => { if (!held.has(b) || held.get(b).id !== e.pointerId) return; const h = held.get(b); held.delete(b); b.classList.remove('dn'); h.ms = e.timeStamp - h.t; up?.(h); };   // measured by the finger, so a slow frame cannot turn a tap into a hold
    b.addEventListener('pointerdown', e => {
      if (e.button > 0 || held.has(b) && e.pointerType !== 'touch') return; e.preventDefault(); held.set(b, { id:e.pointerId, t:e.timeStamp, up, touch:e.pointerType === 'touch' }); b.classList.add('dn');
      try { b.setPointerCapture(e.pointerId); } catch {} down();
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, end);
    b.addEventListener('click', e => { if (e.detail === 0) { down(); up?.({ ms:0 }); } });          // keyboard and screen readers
  }
  // an iPhone can lose the end of a touch when the button disappears under the finger: the list of fingers on the glass decides
  for (const n of ['touchstart', 'touchend', 'touchcancel']) addEventListener(n, e => { const t = [...e.touches]; for (const [b, h] of [...held]) if (h.touch && !t.some(f => b.contains(f.target))) { held.delete(b); b.classList.remove('dn'); h.ms = 999; h.up?.(h); } }, { capture:true, passive:true });
  let latched = false, wasLatched = false;
  const adsOn = on => { $('.ads').classList.toggle('on', on); call('ads', on); };
  press('fire', () => call('fire', true), () => call('fire', false));
  press('ads', () => { wasLatched = latched; latched = false; adsOn(true); }, h => { if (!wasLatched && h.ms < 250) latched = true; else adsOn(false); });   // hold to aim, or tap to keep aiming
  press('reload', () => call('reload')); press('swap', () => { dropAim(); call('swap'); aimAgain(380); }); press('bomb', () => call('bomb')); press('recenter', () => call('recenter'));
  press('pause', () => pause(true)); press('board', () => { if (rows) { $('.big').hidden = !$('.big').hidden; paintBig(); } });
  $('.big').addEventListener('pointerdown', () => $('.big').hidden = true);
  const aimAgain = ms => setTimeout(() => { if ($('.ads').classList.contains('on') && $('.dead').hidden) call('ads', true); }, ms);   // the finger is still on ADS
  function dropAim() { if (latched) { latched = false; $('.ads').classList.remove('on'); } }
  function release() { for (const [b, h] of [...held]) { held.delete(b); b.classList.remove('dn'); if (b.dataset.hud === 'fire') call('fire', false); } if (latched || $('.ads').classList.contains('on')) { latched = false; adsOn(false); } }
  function pause(on) { if (on) release(); $('.play .paused').hidden = !on; $('.play [data-act=weather]').hidden = hudMode !== 'story'; if (on) paintToggles(); $('.play .paused p').textContent = hudMode === 'online' ? 'The others did not stop. Hurry.' : hudMode === 'story' ? 'Your last checkpoint is kept.' : 'Everything is frozen. Even the chicken.'; call('pause', on); }
  addEventListener('blur', () => screen === 'play' && release());
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') { release(); if (hudMode !== 'online' && $('.play .paused').hidden && $('.dead').hidden) pause(true); } });

  /* ---------- HUD output. Values are compared first, so calling these every frame costs nothing ---------- */
  const c = {}, set = (k, v) => c[k] !== v && (c[k] = v, true), q = s => $(s, P);
  const E = { hp:q('.hp'), hpn:q('.hp b'), hpu:q('.hp u'), hps:q('.hp s'), low:q('.lowhp'), score:q('.score'), time:q('.time'), tc:q('.tc'), t0:q('.t0'), t1:q('.t1'), left:q('.left'), amn:q('.am b'), amm:q('.am small'), wpn:q('.wpn'), wn:q('.wn b'), wo:q('.wn small'), bomb:q('.bomb'), bn:q('.bomb em'), xh:q('.xh'), arms:$$('.xh i', P), lock:q('.lock'), lks:$$('.lock i', P), lkt:q('.lock b'), hm:q('.hm'), md:q('.medal'), mdt:q('.medal b'), mds:q('.medal svg'), mdr:q('.medal .rg'), mdf:q('.medal .fl'), ring:q('.ring'), arc:q('.arc'), hint:q('.hint'), pts:q('.pts'), tgt:q('.tgt'), feed:q('.feed'), got:q('.got'), ban:q('.ban'), status:q('.status'), vig:q('.vig'), splats:q('.splats'), scope:q('.scope'), shield:q('.shield'), bubble:q('.bubble'), dead:q('.dead'), threat:q('.threat') };
  let hudMode = 'solo', rows = null, reloadT = 0, shieldT = 0, deadT = 0, ptAt = 0, splatAt = 0, banT = null, reloadAnim = null;
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], ptEls = Array.from({ length:5 }, () => { const e = make('span'); E.pts.append(e); return e; });
  const splatEls = Array.from({ length:3 }, () => { const e = make('div', 'splat'); E.splats.append(e); return e; });
  const ammoHint = () => { const w = c.reload ? '' : c.ammo === 0 ? 'Empty' : c.low ? 'Reload' : ''; if (set('hint', w)) { if (w) E.hint.textContent = w; E.hint.classList.toggle('on', !!w); } };
  function paintBig() { if (!rows || $('.big').hidden) return; $('.big .table').replaceChildren(table([...rows].sort((a, b) => b.score - a.score), meId, tdm)); }
  function countdown(secs, tick, done) { const end = performance.now() + secs * 1000; let last = -1; const f = () => { const n = Math.ceil((end - performance.now()) / 1000); if (n <= 0) { clearInterval(id); done(); return; } if (n !== last) tick(last = n); }; const id = setInterval(f, 120); f(); return id; }
  const hud = {
    place(on) { $('.placer').hidden = !on; P.classList.toggle('placing', !!on); if (on) release(); },
    mode(m) {
      hudMode = m; P.dataset.mode = m; rows = null; if (m !== 'online') tdm = false; P.classList.toggle('tdm', m === 'online' && tdm); release();
      hud.dead(null); hud.shield(0); hud.scope(null); hud.reloading(0); hud.target(null); hud.lock(null); hud.status(null); hud.crosshair(12, 'none'); hud.left(null); E.feed.replaceChildren(); E.score.textContent = ''; c.score = '';
      for (const e of [E.md, E.ban, E.vig, E.hm, E.threat, ...ptEls, ...splatEls]) e.getAnimations().forEach(a => a.cancel());
    },
    weapon(name, names = []) {
      const i = names.indexOf(name); if (i >= 0) slot = i; dropAim();
      if (set('wn', name)) E.wn.textContent = name; const o = names[1 - Math.max(0, i)] || ''; if (set('wo', o)) E.wo.textContent = o;
    },
    ammo(n, max) {
      if (set('ammo', n)) E.amn.textContent = n; if (set('max', max)) E.amm.textContent = `/${max}`;
      if (set('low', n <= Math.max(1, Math.floor(max * .25)))) E.wpn.classList.toggle('low', c.low); ammoHint();
    },
    hp(n) {
      n = Math.max(0, Math.min(100, Math.round(n))); if (!set('hp', n)) return;
      E.hpn.textContent = n; E.hpu.style.transform = E.hps.style.transform = `scaleX(${n / 100})`; E.hp.setAttribute('aria-valuenow', n); E.hp.classList.toggle('full', n > 99); E.hp.classList.toggle('mid', n > 30 && n <= 60); if (set('hplow', n <= 30)) { E.hp.classList.toggle('bad', c.hplow); } E.low.classList.toggle('on', c.hplow && n > 0);
    },
    score(t) { t = String(t ?? ''); if (set('score', t)) E.score.textContent = t; },
    timer(s) {
      const v = s == null ? null : Math.max(0, Math.ceil(s)); if (!set('time', v)) return;
      E.tc.classList.toggle('notime', v === null); if (v !== null) E.time.textContent = `${v / 60 | 0}:${String(v % 60).padStart(2, '0')}`; if (set('late', v !== null && v <= 10)) E.time.classList.toggle('late', c.late);
    },
    bombs(n) { if (!set('bombs', n)) return; E.bn.textContent = n; E.bomb.classList.toggle('none', !n); },
    left(n) { if (!set('left', n)) return; E.left.classList.toggle('on', n != null); if (n != null) E.left.lastChild.textContent = `${n} left`; },
    reloading(s) {
      s = s || 0; if (!s && !c.reload) return; clearTimeout(reloadT); reloadAnim?.cancel(); reloadAnim = null; c.reload = !!s; E.ring.classList.toggle('on', !!s); P.classList.toggle('reloading', !!s); ammoHint();
      if (s) { reloadAnim = E.arc.animate({ strokeDashoffset:[100, 0] }, { duration:s * 1000, fill:'both' }); reloadT = setTimeout(() => { hud.reloading(0); aimAgain(70); }, s * 1000); }
    },
    /** Four corners that ride on a real person. p: {x, y, w, h, dist} px from the screen centre, or null. */
    lock(p, name = '', friend = false) {
      if (set('lk', !!p)) E.lock.classList.toggle('on', !!p); if (!p) return;
      const X = innerWidth / 2 - 10, Y = innerHeight / 2 - 10, w = p.w * .54, h = p.h * .52, inside = (v, m) => Math.max(-m, Math.min(m, v)); for (let i = 0; i < 4; i++) E.lks[i].style.transform = `translate3d(${inside(p.x + (i & 1 ? w : -w), X).toFixed(1)}px,${inside(p.y + (i > 1 ? h : -h), Y).toFixed(1)}px,0) scale(${i & 1 ? -1 : 1},${i > 1 ? -1 : 1})`;
      E.lkt.style.transform = `translate3d(${inside(p.x, X - 40).toFixed(1)}px,${Math.max(p.y - h - 20, 58 - innerHeight / 2).toFixed(1)}px,0) translateX(-50%)`;
      const t = `${name ? name + ' ' : ''}${Math.max(1, Math.round(p.dist || 0))} m`; if (set('lkt', t)) E.lkt.textContent = t; if (set('lkf', friend)) E.lock.classList.toggle('friend', friend);
    },
    crosshair(px, kind = 'none') {
      const g = Math.round(Math.max(5, Math.min(120, px || 0)) * 2) / 2;
      if (set('gap', g)) for (let i = 0; i < 4; i++) E.arms[i].style.transform = `translate(${DIR[i][0] * g}px,${DIR[i][1] * g}px) rotate(${i * 90}deg)`;
      if (set('kind', kind)) E.xh.dataset.k = kind;
    },
    hitmarker(kind = 'hit') {
      if (set('hm', kind)) E.hm.dataset.k = kind; const big = kind === 'kill' ? 1.7 : kind === 'head' ? 1.4 : 1.15;
      E.hm.getAnimations().forEach(a => a.cancel()); E.hm.animate([{ opacity:1, transform:`scale(${big})` }, { opacity:1, transform:'scale(1)', offset:.35 }, { opacity:0, transform:'scale(.9)' }], { duration:kind === 'kill' ? 420 : 240, easing:'ease-out' });
    },
    points(text) {                                         // a small number beside the aim, never over the target
      const e = ptEls[ptAt++ % 5]; e.textContent = text; for (const o of ptEls) o.getAnimations().forEach(a => a.cancel());
      e.animate([{ opacity:0, transform:'translate(0,-50%) scale(1.5)' }, { opacity:1, transform:'translate(0,-50%) scale(1)', offset:.1 }, { opacity:1, transform:'translate(0,-50%) scale(1)', offset:.75 }, { opacity:0, transform:'translate(8px,-50%) scale(1)' }], { duration:850, easing:'cubic-bezier(.2,.9,.3,1)' });
    },
    /** Kill mark: slams in, holds, gone. A headshot gets the red sight around the skull. */
    medal(head, title = '') {
      const t = title || (head ? 'Headshot' : ''), T = head ? 1250 : 800, still = calm(), cut = 'cubic-bezier(.12,.9,.25,1)'; E.mdt.textContent = t; E.md.classList.toggle('head', !!head);
      for (const e of [E.md, E.mds, E.mdr, E.mdf, E.mdt]) e.getAnimations().forEach(a => a.cancel());
      E.md.animate([{ opacity:0 }, { opacity:1, offset:.04 }, { opacity:1, offset:.84 }, { opacity:0 }], T); if (still) return;
      E.mds.animate([{ transform:`scale(${head ? 2.7 : 1.7})` }, { transform:'scale(.88)', offset:.55 }, { transform:'none' }], { duration:head ? 210 : 150, easing:'cubic-bezier(.5,0,.7,1)' });
      E.mdt.animate([{ opacity:0, letterSpacing:'.7em' }, { opacity:1, letterSpacing:'.16em' }], { duration:260, delay:head ? 90 : 0, fill:'backwards', easing:cut });
      if (!head) return;
      E.mdr.animate([{ opacity:0, transform:'scale(1.9) rotate(-50deg)' }, { opacity:1, transform:'none' }], { duration:300, delay:70, fill:'backwards', easing:cut });
      E.mdf.animate([{ opacity:0, transform:'scale(.2,.2)' }, { opacity:1, transform:'scale(1,1)', offset:.2 }, { opacity:0, transform:'scale(2.6,.12)' }], { duration:300, delay:105, easing:'ease-out' });
    },
    feed(text, mine) {
      const e = make('div', mine ? 'mine' : '', text); E.feed.prepend(e); while (E.feed.children.length > 2) E.feed.lastChild.remove(); setTimeout(() => e.remove(), 3200);
    },
    /** Something was picked up: its picture and one line. */
    got(set, i, text) { const e = E.got; e.firstChild.className = `nine ${set}`; e.firstChild.style.setProperty('--i', i); e.lastChild.textContent = text; e.getAnimations().forEach(a => a.cancel()); e.animate([{ opacity:0, transform:'translateX(-16px)' }, { opacity:1, transform:'none', offset:.08 }, { opacity:1, transform:'none', offset:.85 }, { opacity:0, transform:'none' }], 2300); },
    banner(title, sub = '') {
      E.ban.firstChild.textContent = title; E.ban.lastChild.textContent = sub; E.ban.classList.toggle('long', title.length > 13); banT?.cancel();
      const still = calm(); banT = E.ban.animate([{ opacity:0, transform:still ? 'none' : 'translateX(-46%) skewX(-14deg)' }, { opacity:1, transform:'none', offset:.1 }, { opacity:1, transform:still ? 'none' : 'translateX(1.5%)', offset:.82 }, { opacity:0, transform:still ? 'none' : 'translateX(46%) skewX(-14deg)' }], { duration:/^\d$/.test(title) ? 950 : 1700, easing:'cubic-bezier(.2,.8,.3,1)' });
    },
    hurt(amount = 10, gun) {
      const k = Math.min(1, .45 + amount / 70); E.vig.getAnimations().forEach(a => a.cancel()); E.vig.animate({ opacity:[k, k * .8, 0] }, { duration:650, easing:'ease-out' });
      const e = splatEls[splatAt++ % 3], [word, art] = SPLATS[SPLAT_OF[gun] || 'paint'], side = Math.random() < .5, a = Math.random() * 40 - 20, size = Math.round(64 + Math.min(36, amount * .8));
      e.innerHTML = `<svg viewBox="0 0 100 100">${art}</svg><b>${word}</b>`; e.style.cssText = `width:${size}px;height:${size}px;${side ? 'left' : 'right'}:${Math.round(Math.random() * 6 + 8)}%;top:${Math.round(12 + Math.random() * 28)}%`;
      e.getAnimations().forEach(x => x.cancel()); e.animate([{ opacity:0, transform:`scale(2.1) rotate(${a}deg)` }, { opacity:1, transform:`scale(1) rotate(${a}deg)`, offset:.08 }, { opacity:1, transform:`translateY(6px) scale(1) rotate(${a}deg)`, offset:.55 }, { opacity:0, transform:`translateY(34px) scale(1) rotate(${a}deg)` }], { duration:1300, easing:'ease-out' });
    },
    dead(d) {
      clearInterval(deadT); if (!d) { if (!E.dead.hidden) E.dead.hidden = true; return; }
      release(); E.dead.hidden = false; $('p', E.dead).textContent = d.text || ''; const n = $('.cnt b', E.dead), box = n.parentNode; box.hidden = !d.seconds;
      if (d.seconds) deadT = countdown(d.seconds, v => { n.textContent = v; n.animate({ transform:['scale(1.5)', 'none'] }, 200); }, () => { n.textContent = 0; });
    },
    scope(z) { z = z || null; if (!set('scope', z)) return; P.classList.toggle('scoped', !!z); if (z) E.scope.lastChild.textContent = `${z}x`; },
    target(t) { t = t || ''; if (!set('tgt', t)) return; if (t) E.tgt.textContent = t; E.tgt.classList.toggle('on', !!t); },
    board(r) {
      rows = r || null; if (!rows) { $('.big').hidden = true; E.t0.textContent = E.t1.textContent = ''; c.a = c.b = ''; return; }
      if (tdm) { const s = totals(rows); if (set('a', s[0])) E.t0.textContent = s[0]; if (set('b', s[1])) E.t1.textContent = s[1]; }
      else { const o = [...rows].sort((a, b) => b.kills - a.kills || b.score - a.score), i = o.findIndex(p => p.id === meId), mine = i < 0 ? '' : `${o[i].kills}`, rank = i < 0 ? '' : `#${i + 1}`; if (set('a', rank)) E.t0.textContent = rank; if (set('b', mine)) E.t1.textContent = mine; }
      paintBig();
    },
    threat(dir) {                                          // 'left' | 'right' | 'behind': an enemy you cannot see
      if (!dir) return; if (set('thr', dir)) { E.threat.className = `threat t-${dir}`; E.threat.lastChild.textContent = dir === 'behind' ? 'Behind you' : ''; E.threat.lastChild.hidden = dir !== 'behind'; }
      if (c.thrEnd > performance.now()) return; c.thrEnd = performance.now() + 700;
      const x = calm() ? 0 : dir === 'left' ? -10 : dir === 'right' ? 10 : 0, y = !calm() && dir === 'behind' ? 10 : 0;
      E.threat.animate([{ opacity:0, transform:'none' }, { opacity:1, transform:`translate(${x}px,${y}px)`, offset:.3 }, { opacity:1, transform:'none', offset:.6 }, { opacity:0, transform:`translate(${x}px,${y}px)` }], { duration:900 });
    },
    status(t) { t = t || ''; if (!set('status', t)) return; if (t) E.status.textContent = t; E.status.classList.toggle('on', !!t); },
    shield(s) {
      clearInterval(shieldT); const on = !!s; if (set('sh', on)) { E.shield.classList.toggle('on', on); E.bubble.classList.toggle('on', on); }
      if (s) shieldT = countdown(s, n => E.shield.lastChild.textContent = `Safe for ${n}`, () => hud.shield(0));
    },
  };
  hud.crosshair(12, 'none'); hud.timer(null); hud.bombs(0);

  document.addEventListener('gesturestart', e => e.preventDefault());
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (document.activeElement?.tagName !== 'INPUT') scrollTo(0, 0); });

  return { release,
    get at() { return screen; }, near, knock, ping, closeScan, show, error, toast, lobby, results, hud, invite, back,
    setProfile(p) {
      if (p.name != null) { profile.name = p.name; nameIn.value = p.name; }
      if (p.loadout) { profile.loadout = p.loadout.map(g => ({ ...g })); profile.loadout.forEach(g => kits[g.id] = kitOf(g)); }
      if (p.sound != null) { soundOn = !!p.sound; paintToggles(); }
      if (screen === 'armory') paintArmory(); if (screen === 'home') paintKit();
    },
  };
}
