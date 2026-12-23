// All screens and the play HUD, as plain DOM over the canvas. Text from players only ever goes in through textContent.
import { PLAYABLE, GUN, ATTACH, resolveGun } from '../shared/guns.js';
import { MAPS } from './maps.js';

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
  close:'<path d="m5 2 7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z"/>',
  hand:'<path d="M8 11V4a1.7 1.7 0 0 1 3.4 0v6h1V2.7a1.7 1.7 0 0 1 3.4 0V10h1V4.7a1.6 1.6 0 0 1 3.2 0V15c0 5-2.5 8-7 8-4 0-5.5-2-7-5l-2.7-5.3c-.8-1.7 1.3-3 2.5-1.5z"/>',
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${I[n]}</svg>`;
const PISTOL = '<svg viewBox="0 0 640 278" aria-hidden="true"><path d="M168 118h108l-34 134q-3 10-13 10h-86q-13 0-10-13z" fill="#20282a"/><path d="M262 118h128l-9 48q-3 17-20 17h-70q-14 0-13-13l2-20-24-6zm34 18-3 26h58q9 0 10-9l3-17z" fill="#2c3639"/><path d="M316 136q-16 14-10 34" stroke="#6f7f80" stroke-width="7" fill="none"/><path d="M138 48q0-14 14-14h344q10 0 10 10v50H138z" fill="#4a585b"/><path d="M138 94h368v14q0 12-12 12H150q-12 0-12-12z" fill="#2c3639"/><path d="M152 46h340v7H152z" fill="#7f9192"/><path d="M160 58h10v32h-10zm17 0h10v32h-10zm17 0h10v32h-10zm17 0h10v32h-10z" fill="#20282a"/><path d="M300 42h70v24h-70z" fill="#b98a3a"/><path d="M150 24h20v12h-20zM470 22h12v14h-12z" fill="#20282a"/><path d="M176 134h76l-28 112h-76z" fill="none" stroke="#3f4d50" stroke-width="5" stroke-dasharray="6 7"/></svg>';
const RIFLE = '<svg viewBox="0 0 640 200" aria-hidden="true"><path d="M8 104l120-22 60 2 250 4v26l-242 4-40 34h-28l6-30-20-2L14 168q-8 2-8-6z" fill="#7a4a26"/><path d="M8 104l120-22 60 2 250 4v7l-256-4-54 0L8 114z" fill="#a86a38"/><path d="M4 102h10v68H4z" fill="#20282a"/><path d="M180 72h140v20H180z" fill="#4a585b"/><path d="M320 74h300v10H320zM616 68h16v22h-16z" fill="#39474a"/><path d="M176 40h150v18H176zM160 34h34v30h-34zM318 32h46v34h-46zM214 58h12v16h-12zM290 58h12v16h-12z" fill="#20282a"/><path d="M170 40h16v5h-16zM330 38h26v5h-26z" fill="#7f9192"/><path d="M212 90l22 26" stroke="#9fb0b0" stroke-width="8"/><circle cx="237" cy="119" r="8" fill="#9fb0b0"/><path d="M196 114h36q2 22-14 24-16 0-22-24z" fill="none" stroke="#20282a" stroke-width="6"/><path d="M360 90h40v26h-40z" fill="#d9c9a4"/><path d="M364 92l8 24m4-24 8 24m4-24 8 24" stroke="#a8946a" stroke-width="3"/></svg>';
// Side views of the accessories, muzzle to the right.
const PART = {
  iron:'<path d="M8 26h44v5H8zM12 14h4v12h-4zM44 12h4v14h-4zM41 12h10v3H41z"/>',
  reddot:'<path fill-rule="evenodd" d="M16 6h26v18H16zm5 4v10h16V10z"/><path d="M14 24h32v7H14z"/><circle cx="29" cy="15" r="2.5" fill="#ff2d3d"/>',
  holo:'<path fill-rule="evenodd" d="M12 5h30l6 8v11H12zm5 5v10h24v-6l-3-4z"/><path d="M10 24h40v7H10z"/><path d="M25 15h8m-4-4v8" stroke="#ff2d3d" stroke-width="2"/>',
  x4:'<path d="M6 9h12v12H6zM18 11h22v8H18zM40 7h14v16H40zM26 5h7v6h-7zM20 19h5v8h-5zM34 19h5v8h-5zM16 26h27v5H16z"/>',
  x8:'<path d="M2 9h11v12H2zM13 11h28v8H13zM41 5h17v20H41zM22 4h8v7h-8zM17 19h5v8h-5zM34 19h5v8h-5zM13 26h30v5H13z"/>',
  none:'<path d="M10 15h34v7H10zM44 13h5v11h-5z"/>', silencer:'<path d="M2 15h12v7H2zM14 9h44v19H14z"/>',
  comp:'<path fill-rule="evenodd" d="M4 15h16v7H4zM20 10h30v17H20zm6 4v9h4v-9zm8 0v9h4v-9zm8 0v9h4v-9z"/>', choke:'<path d="M2 16h52v5H2zM54 14h5v9h-5zM2 13h14v11H2z"/>',
  std:'<path d="M22 4h15l4 28H26z"/>', ext:'<path d="M23 1h13l6 34H28z"/><path d="m26 18 13-2" stroke="#061c1f" stroke-width="2"/>', fast:'<path d="M16 5h12l3 22H19zM33 5h12l3 22H36z"/><path d="M14 27h22v5H20zM36 27h16l1 5H37z" fill="#ff5a1f"/>',
  bare:'<path d="M6 10h48v5H6z"/><path d="M14 22h6m4 0h6m4 0h6m4 0h6" stroke="currentColor" stroke-width="3"/>', grip:'<path d="M6 6h48v5H6zM24 11h13l-2 21q-5 4-10 0z"/>', laser:'<path d="M6 6h48v5H6zM12 13h24v11H12z"/><path d="M36 18.5h24" stroke="#ff2d3d" stroke-width="2.5"/>',
};
const partPic = (t, id) => `<svg class="at" viewBox="0 0 60 36" aria-hidden="true" fill="currentColor">${PART[t === 'under' && id === 'none' ? 'bare' : id]}</svg>`;
const gunPic = id => id === 'podi9' ? PISTOL : id === 'peek' ? RIFLE : `<img src="/art/gun_${id}.webp" alt="" draggable="false" decoding="async">`;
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
const TEAMS = ['Team Awi', 'Team Keli'];
const RANKS = [[0, 'Tourist'], [300, 'Bus passenger'], [900, 'Kottu apprentice'], [2000, 'Junction boss'], [4000, 'Rooster\'s bad dream'], [8000, 'Legend of Pettah']];

export const needsGate = () => !new URLSearchParams(location.search).has('dev') && !(matchMedia('(pointer: coarse)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent));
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
  <img class="logo" src="/art/logo.webp" alt="Gini Awi and Gini Keli">
  <div class="gatebox"><h1>This gun needs a&nbsp;phone</h1><p>You cannot run around the house with a computer. Aunty tried. This is an AR game: it plays on top of the real world. Scan this with your phone.</p><div class="qr" id="g-qr"></div><p class="url" id="g-url"></p></div>
</section>

<section class="scr home" data-scr="home">${scene('colombo', 'uncle')}
  <div class="phone" aria-hidden="true"><div class="lens"><img class="bg" src="/art/bg_colombo.webp" alt=""><img class="who uncle" src="/art/load_uncle.webp" alt=""><img class="foe f1" src="/art/enemy_crow.webp" alt=""><img class="foe f2" src="/art/enemy_mosquito.webp" alt=""><span class="tag r g0">Real friend</span><span class="tag g1">AR crow</span><span class="tag g2">Mosquito</span></div><svg class="cross" viewBox="-32 -32 64 64"><path d="M-28 0h16M12 0h16M0-28v16M0 12v16" stroke="#061c1f" stroke-width="8"/><path d="M-27 0h14M13 0h14M0-27v14M0 13v14" stroke="currentColor" stroke-width="5"/><circle r="3" fill="currentColor"/></svg><div class="bezel"></div></div>
  <img class="logo" src="/art/logo.webp" alt="Gini Awi and Gini Keli">
  <button class="ib snd" data-act="sound"></button>
  <button class="ib gear" data-act="settings" aria-label="Settings">${ico('gear')}</button>
  <div class="homebox">
    <p class="strip">${ico('camera')}<span>Point your phone at the real world and shoot</span></p>
    <label class="plate"><span class="wp">WP</span><input id="name" maxlength="14" autocomplete="nickname" autocapitalize="words" spellcheck="false" enterkeyhint="done" placeholder="Your name" aria-label="Your name"><span class="bolt"></span></label>
    <nav class="menu">
      <button class="slab hot solo" data-act="maps"><b>Solo</b><span>AR enemies in your own room</span><img src="/art/enemy_rooster.webp" alt="" draggable="false"></button>
      <button class="slab friends" data-act="online"><b>With friends</b><span>Shoot them through your camera</span><img src="/art/load_driver.webp" alt="" draggable="false"></button>
      <button class="slab half" data-act="practice"><b>Practice</b><span>One friend, 90 seconds</span></button>
      <button class="slab half" data-act="armory"><b>Armory</b><span>Pick two guns</span></button>
    </nav>
    <div class="invite" hidden><button class="slab hot" data-act="accept"><b id="inv">Join room</b><span>Your friends are waiting with loaded guns</span></button><button class="txt" data-act="refuse">Not now</button></div>
  </div>
  <div class="paused settings" hidden role="dialog" aria-label="Settings"><h2>Settings</h2><p>Lanka mode plays Sri Lankan meme sounds when you shoot, win or lose.</p><button class="slab" data-act="lanka"><b>Lanka mode</b><span></span></button><button class="slab" data-act="sound2"><b>Sound</b><span></span></button><button class="slab" data-act="lefty"><b>Fire button</b><span></span></button><button class="slab hot" data-act="closeset"><b>Done</b></button></div>
</section>

<section class="scr maps" data-scr="maps">${head('Pick a fight')}
  <div class="posters" role="group" aria-label="Map">${MAPS.map(m => `<button class="poster ${m.night ? 'night' : 'day'}" data-map="${m.id}"><img class="art" src="${m.image}" alt="" draggable="false"><img class="foe" src="/art/${m.night ? 'enemy_drone' : 'enemy_rooster'}.webp" alt="" draggable="false"><span class="cap"><b>${m.name}</b><i>${m.joke}</i></span><em>Picked</em></button>`).join('')}</div>
  <div class="side"><h2>Your room is the map</h2><p>Clear two metres around you. Move the chair, not the grandmother.</p><button class="slab hot go" data-act="solo">${ico('camera')}<b>Play in AR</b><span>They come into your real room</span></button>
  <button class="chip alt" data-act="street">${ico('cube')}No camera? Use the full 3D street</button></div>
</section>

<section class="scr online" data-scr="online">${scene('fireworks', 'driver')}${head('With friends')}
  <p class="motto"><span>Real friends.</span><span>Real room.</span><span>Fake bullets.</span></p>
  <div class="cols">
    <form class="card join" novalidate><h2>Got a code?</h2><div class="row"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="ABCD" aria-label="Room code, 4 letters"><button class="slab hot" type="submit"><b>Join</b></button></div></form>
    <div class="card make"><h2>Make a room</h2>
      ${seg('ids', 'Who can you shoot', [['no', 'No printing', 'Shoot anyone, most kills wins'], ['yes', 'Printed numbers', 'Players get hurt and die']])}
      ${seg('mode', 'Mode', [['ffa', 'All vs all', 'Trust nobody'], ['tdm', 'Two teams', 'Trust half']])}
      <div class="opt"><span>Kills to win</span>${seg('limit', 'Kills to win', [['5', '5'], ['10', '10'], ['20', '20']])}</div>
      <div class="opt"><span>Minutes</span>${seg('minutes', 'Minutes', [['3', '3'], ['5', '5'], ['10', '10']])}</div>
      <button class="slab sun go" data-act="create"><b>Open the room</b></button></div>
  </div>
</section>

<section class="scr lobby" data-scr="lobby">${head('Lobby', '<span class="rules" id="l-rules"></span>')}
  <div class="lob">
    <div class="invitebox"><div class="qr" id="l-qr"></div><div><small>Room code</small><strong id="l-code">----</strong><button class="chip" data-act="share">${ico('share')}Send link</button></div></div>
    <ul class="crew" id="l-crew"></ul>
    <p class="need" id="l-need"></p>
    <div class="tools"><button class="chip" data-act="team" id="l-team">${ico('swap')}Change team</button><button class="chip" data-act="marker">${ico('print')}My number</button><button class="chip" data-act="armory">${ico('fire')}Guns</button></div>
    <button class="slab hot go" data-act="start" id="l-start"><b>Start</b><span></span></button>
    <p class="wait" id="l-wait"></p>
  </div>
</section>

<section class="scr armory" data-scr="armory">
  <div class="turn" aria-label="Drag to turn the gun" role="img"></div>
  <header><button class="ib" data-act="back" aria-label="Back">${ico('back')}</button><div class="gname"><h1 id="a-name"></h1><p><b id="a-cls"></b> <span id="a-joke"></span></p></div></header>
  <div class="panel">
    <div class="slots" role="group" aria-label="Gun slot"><button data-slot="0"><small>1</small><span></span></button><button data-slot="1"><small>2</small><span></span></button></div>
    <div class="stats" id="a-stats">${['Damage', 'Speed', 'Aim', 'Calm', 'Range'].map(s => `<div><span>${s}</span><i><u></u></i></div>`).join('')}<div class="nums"><span><b id="a-mag"></b> in mag</span><span><b id="a-rel"></b>s reload</span></div></div>
    <div class="tabs" role="tablist">${[['gun', 'Gun'], ['optic', 'Sight'], ['muzzle', 'Muzzle'], ['mag', 'Mag'], ['under', 'Under'], ['skin', 'Skin']].map(([k, t]) => `<button role="tab" data-tab="${k}">${t}</button>`).join('')}</div>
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
  <div class="scope" aria-hidden="true"><svg viewBox="-100 -100 200 200"><path d="M-100 0h82M18 0h82M0-100v82M0 18v82" stroke="#061c1f" stroke-width="1.2"/><path d="M-100 0h50M50 0h50M0 50v50" stroke="#061c1f" stroke-width="3.5"/><path d="M-4 18h8M-5 30h10M-6 42h12M-30-3v6M-42-4v8M30-3v6M42-4v8" stroke="#061c1f" stroke-width="1"/><circle r="1.3" fill="#ff2d3d"/><circle r="99" fill="none" stroke="#061c1f" stroke-width="3"/></svg><b></b></div>
  <div class="aimpt" aria-hidden="true">
    <div class="xh"><i></i><i></i><i></i><i></i><b></b><svg class="hd" viewBox="-20 -20 40 40"><circle r="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="12.4 8" stroke-dashoffset="6.2"/></svg><svg class="no" viewBox="-20 -20 40 40"><circle r="14" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="m-10-10 20 20" stroke="currentColor" stroke-width="3.5"/></svg></div>
    <svg class="ring" viewBox="-40 -40 80 80"><circle r="34" fill="none" stroke="#061c1f" stroke-opacity=".6" stroke-width="7"/><circle class="arc" r="34" fill="none" stroke="#ffb627" stroke-width="5" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90)"/></svg>
    <svg class="hm" viewBox="-30 -30 60 60"><path d="M-22-22l11 11M22-22 11-11M-22 22l11-11M22 22 11 11" stroke="#061c1f" stroke-width="7"/><path d="M-22-22l11 11M22-22 11-11M-22 22l11-11M22 22 11 11" stroke="currentColor" stroke-width="4"/></svg>
    <div class="pts"></div><div class="tgt"></div><div class="hint">Reload</div>
  </div>
  <div class="tl"><div class="hp" role="meter" aria-label="Health" aria-valuemin="0" aria-valuemax="100"><b>100</b><i><s></s><u></u></i></div><div class="shield">${ico('shield')}<span></span></div></div>
  <button class="tc" data-hud="board" aria-label="Show the score board"><span class="t0"></span><span class="mid"><b class="time"></b><span class="score"></span></span><span class="t1"></span></button>
  <div class="left">${ico('skull')}<span></span></div>
  <div class="status" role="status"></div>
  <div class="feed" aria-live="polite"></div>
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
  <div class="paused" hidden role="dialog" aria-label="Paused"><h2>Tea break</h2><p></p><button class="slab hot" data-act="resume"><b>Keep shooting</b></button><button class="slab" data-act="recenter"><b>Center the view</b></button><button class="slab" data-act="lefty"><b>Fire button</b><span></span></button><button class="slab" data-act="sound2"><b>Sound</b><span></span></button><button class="slab" data-act="lanka"><b>Lanka mode</b><span></span></button><button class="slab quit" data-act="home"><b>Go home</b></button></div>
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
    if (name === 'gate' && !needsGate()) name = 'home';
    if (name === 'gate') { window.giniBoot?.hide(); const u = location.origin + location.pathname; drawQR($('#g-qr'), location.href); $('#g-url').textContent = u.replace(/^https?:\/\//, '').replace(/\/$/, ''); }
    if (screen === name) return;
    if (screen) scr[screen].hidden = true;
    if (screen === 'play') release();
    document.activeElement?.blur?.(); screen = name; html.dataset.screen = name; scr[name].hidden = false; top.className = name === 'play' ? 'inplay' : '';
    if (name === 'armory') paintArmory();
    if (name === 'play') { $('.play .paused').hidden = true; $('.big').hidden = true; }
  }
  const go = { // what the buttons do
    back() { if (screen === 'armory') { call('armory', false); if (screen === 'armory') show(from); } else if (screen === 'lobby') { call('leave'); if (screen === 'lobby') show('home'); } else show('home'); },
    maps:() => show('maps'), online() { if (!profile.name) { setName(NAMES[Math.random() * NAMES.length | 0]); toast(`You are now ${profile.name}`); } show('online'); },
    practice:() => call('practice'),
    armory() { from = screen; show('armory'); call('armory', true); },
    solo:() => call('solo', { map:pick.map, world:false }), street:() => call('solo', { map:pick.map, world:true }),
    create:() => call('create', { open:pick.ids === 'no', mode:pick.mode, limit:+pick.limit, minutes:+pick.minutes }),
    start:() => call('start'), team:() => call('team'), marker:() => call('marker'), grant:() => call('grant'), again:() => call('again'), home:() => call('home'),
    recenter() { call('recenter'); pause(false); }, resume:() => pause(false), place:() => call('place'),
    sound() { soundOn = !soundOn; mem.set('sound', soundOn); call('sound', soundOn); paintToggles(); }, sound2:() => go.sound(),
    settings() { $('.settings').hidden = false; }, closeset() { $('.settings').hidden = true; },
    lanka() { lankaOn = !lankaOn; mem.set('lanka', lankaOn); call('lanka', lankaOn); paintToggles(); },
    lefty() { const on = !P.classList.contains('lefty'); P.classList.toggle('lefty', on); mem.set('lefty', on); paintToggles(); },
    accept() { const n = $('#name'); if (!n.value.trim()) { n.focus(); shake($('.plate')); toast('Write your name first'); return; } commitName(); const c = invited; invite(null); call('join', c); },
    refuse:() => invite(null),
    async share() {
      const url = $('#l-qr').dataset.text; if (!url) return;
      try { if (navigator.share) await navigator.share({ title:'Gini Awi & Gini Keli', text:`Join my room ${$('#l-code').textContent}`, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch (e) { if (e?.name !== 'AbortError') toast(url); }
    },
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.dataset.hud || b.disabled) return;
    call('tap'); const d = b.dataset;
    if (d.act) go[d.act]();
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
  function paintToggles() {
    const b = $('.snd'); b.innerHTML = ico(soundOn ? 'sound' : 'mute'); b.setAttribute('aria-label', soundOn ? 'Sound is on' : 'Sound is off');
    const say = (act, t) => { for (const x of $$(`[data-act=${act}] span`)) x.textContent = t; };
    say('sound2', soundOn ? 'On' : 'Off'); say('lanka', lankaOn ? 'On' : 'Off'); say('lefty', P.classList.contains('lefty') ? 'Left hand' : 'Right hand');
  }
  if (mem.get('lefty')) P.classList.add('lefty');
  paintPicks(); paintToggles();

  /* ---------- name, invite, code ---------- */
  const nameIn = $('#name');
  function setName(n) { profile.name = n; nameIn.value = n; call('name', n); }
  function commitName() { const n = nameIn.value.replace(/\s+/g, ' ').trim().slice(0, 14); if (n !== profile.name) setName(n); else nameIn.value = n; }
  nameIn.addEventListener('change', commitName); nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') nameIn.blur(); });
  function invite(code) { invited = code || ''; $('.menu').hidden = !!invited; $('.invite').hidden = !invited; if (invited) { $('#inv').textContent = `Join room ${invited}`; show('home'); } }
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
  const effect = (t, a) => t === 'optic' ? `Zoom ${a.zoom}x` : [pct(a.mag, 'Bullets'), pct(a.recoil, 'Kick'), pct(a.spread, 'Spread'), pct(a.range, 'Range'), pct(a.reload, 'Reload'), a.quiet && 'Quiet', a.laser && 'Red dot on target'].filter(Boolean).slice(0, 2).join(', ') || 'Nothing added';
  let shelfKey = '';
  function paintArmory() {
    const fresh = shelfKey !== tab, me = profile.loadout[slot], g = GUN[me.id], r = resolveGun(me.id, me), shelf = $('#a-shelf');
    $('#a-name').textContent = g.name; $('#a-cls').textContent = g.cls; $('#a-joke').textContent = g.joke;
    $$('.slots button').forEach((b, i) => { b.setAttribute('aria-pressed', i === slot); b.lastChild.textContent = GUN[profile.loadout[i].id].name; });
    const v = [r.dmg / 95, r.rpm / 900, 1 / (1 + r.adsSpread * 1.4), 1 - r.recoil / 4, Math.sqrt(r.range / 62)];
    $$('#a-stats u').forEach((u, i) => u.style.transform = `scaleX(${Math.max(.05, Math.min(1, v[i])).toFixed(3)})`);
    $('#a-mag').textContent = r.mag; $('#a-rel').textContent = +r.reload.toFixed(1);
    $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
    if (shelfKey !== tab) {                                 // all text here comes from shared/guns.js
      shelfKey = tab; shelf.className = `shelf ${tab}`;
      shelf.innerHTML = tab === 'gun' ? PLAYABLE.map(o => `<button data-gun="${o.id}">${gunPic(o.id)}<b>${o.name}</b><small>${o.cls}</small></button>`).join('')
        : ATTACH[tab].map(a => `<button data-part="${a.id}">${tab === 'skin' ? `<i class="sw ${a.id}"></i>` : partPic(tab, a.id)}<b>${a.name}</b>${tab === 'skin' ? '' : `<small>${effect(tab, a)}</small>`}</button>`).join('');
    }
    const on = tab === 'gun' ? me.id : me[tab] || ATTACH[tab][0].id;
    for (const b of shelf.children) { const id = b.dataset.gun || b.dataset.part; b.setAttribute('aria-pressed', id === on); b.classList.toggle('other', tab === 'gun' && id === profile.loadout[1 - slot].id); if (fresh && id === on) shelf.scrollLeft = b.offsetLeft - shelf.firstChild.offsetLeft - 44; }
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
      const li = make('li', `p${tdm ? ` t${p.team}` : ''}${p.id === id ? ' me' : ''}${p.online === false ? ' off' : ''}`); li.append(make('b', 'no', open ? ps.indexOf(p) + 1 : p.marker), make('span', 'nm', p.name));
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
  const totals = rows => rows.reduce((s, p) => (s[p.team] += p.kills, s), [0, 0]);
  function table(rows, me, teams) {
    const t = make('div', `tbl${open ? ' open' : ''}`); t.setAttribute('role', 'table');
    const line = (cls, cells) => { const r = make('div', cls); r.setAttribute('role', 'row'); cells.forEach((c, i) => { if (open && i === 3) return; const e = make('span', ['rk', 'nm', '', '', 'pt'][i], c); e.setAttribute('role', 'cell'); r.append(e); }); return r; };
    t.append(line('hd', ['', 'Player', 'Kills', 'Lost', 'Points'])); rows.forEach((p, i) => t.append(line(`${teams ? `t${p.team} ` : ''}${p.id === me ? 'me' : ''}`, [i + 1, p.name, p.kills, p.deaths, p.score]))); return t;
  }
  function results({ title = '', board, me = meId, mode, solo } = {}) {
    const box = $('.results .body'), text = $('#r-text'), teams = (mode || (tdm ? 'tdm' : 'ffa')) === 'tdm'; box.replaceChildren(); $('#r-title').textContent = title; text.textContent = '';
    if (board) {
      const s = totals(board), best = board[0];
      text.textContent = teams ? (s[0] === s[1] ? 'Nobody won. Everybody is tired.' : `${TEAMS[s[0] > s[1] ? 0 : 1]} wins. The others buy the tea.`) : best ? `${best.name} is the boss. The others buy the tea.` : '';
      if (teams) { const d = make('div', 'vs'); d.append(make('b', 't0', s[0]), make('span', '', 'to'), make('b', 't1', s[1])); box.append(d); }
      box.append(table(board, me, teams));
    } else if (solo) {
      const score = solo.score || 0; text.textContent = solo.text || '';
      const sc = make('div', 'sc'), n = make('b', '', calm() ? score : 0); sc.append(make('small', '', 'Points'), n, make('span', 'rank', RANKS.findLast(r => score >= r[0])[1])); if (solo.record) sc.append(make('em', '', 'New record')); box.append(sc);
      const st = make('div', 'nums'), add = (v, l) => { if (v != null) { const d = make('div'); d.append(make('b', '', v), make('small', '', l)); st.append(d); } };
      add(solo.kills, 'Kills'); add(solo.wave, 'Wave'); add(solo.heads, 'Heads'); add(solo.accuracy == null ? null : `${solo.accuracy}%`, 'Aim'); if (!solo.record) add(solo.best, 'Best'); box.append(st);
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
    const end = e => { if (!held.has(b) || held.get(b).id !== e.pointerId) return; const h = held.get(b); held.delete(b); b.classList.remove('dn'); up?.(h); };
    b.addEventListener('pointerdown', e => {
      if (e.button > 0 || held.has(b)) return; e.preventDefault(); held.set(b, { id:e.pointerId, t:performance.now(), up }); b.classList.add('dn');
      try { b.setPointerCapture(e.pointerId); } catch {} down();
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, end);
    b.addEventListener('click', e => { if (e.detail === 0) { down(); up?.({ t:0 }); } });          // keyboard and screen readers
  }
  let latched = false, wasLatched = false;
  const adsOn = on => { $('.ads').classList.toggle('on', on); call('ads', on); };
  press('fire', () => call('fire', true), () => call('fire', false));
  press('ads', () => { wasLatched = latched; latched = false; adsOn(true); }, h => { if (!wasLatched && performance.now() - h.t < 230) latched = true; else adsOn(false); });   // hold to aim, or tap to keep aiming
  press('reload', () => call('reload')); press('swap', () => { dropAim(); call('swap'); aimAgain(380); }); press('bomb', () => call('bomb')); press('recenter', () => call('recenter'));
  press('pause', () => pause(true)); press('board', () => { if (rows) { $('.big').hidden = !$('.big').hidden; paintBig(); } });
  $('.big').addEventListener('pointerdown', () => $('.big').hidden = true);
  const aimAgain = ms => setTimeout(() => { if ($('.ads').classList.contains('on') && $('.dead').hidden) call('ads', true); }, ms);   // the finger is still on ADS
  function dropAim() { if (latched) { latched = false; $('.ads').classList.remove('on'); } }
  function release() { for (const [b, h] of [...held]) { held.delete(b); b.classList.remove('dn'); if (b.dataset.hud === 'fire') call('fire', false); } if (latched || $('.ads').classList.contains('on')) { latched = false; adsOn(false); } }
  function pause(on) { if (on) release(); $('.play .paused').hidden = !on; $('.play .paused p').textContent = hudMode === 'online' ? 'The others did not stop. Hurry.' : 'Everything is frozen. Even the chicken.'; call('pause', on); }
  addEventListener('blur', () => screen === 'play' && release());
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') { release(); if (hudMode !== 'online' && $('.play .paused').hidden && $('.dead').hidden) pause(true); } });

  /* ---------- HUD output. Values are compared first, so calling these every frame costs nothing ---------- */
  const c = {}, set = (k, v) => c[k] !== v && (c[k] = v, true), q = s => $(s, P);
  const E = { hp:q('.hp'), hpn:q('.hp b'), hpu:q('.hp u'), hps:q('.hp s'), low:q('.lowhp'), score:q('.score'), time:q('.time'), tc:q('.tc'), t0:q('.t0'), t1:q('.t1'), left:q('.left'), amn:q('.am b'), amm:q('.am small'), wpn:q('.wpn'), wn:q('.wn b'), wo:q('.wn small'), bomb:q('.bomb'), bn:q('.bomb em'), xh:q('.xh'), arms:$$('.xh i', P), hm:q('.hm'), ring:q('.ring'), arc:q('.arc'), hint:q('.hint'), pts:q('.pts'), tgt:q('.tgt'), feed:q('.feed'), ban:q('.ban'), status:q('.status'), vig:q('.vig'), splats:q('.splats'), scope:q('.scope'), shield:q('.shield'), bubble:q('.bubble'), dead:q('.dead'), threat:q('.threat') };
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
      hud.dead(null); hud.shield(0); hud.scope(null); hud.reloading(0); hud.target(null); hud.status(null); hud.crosshair(12, 'none'); hud.left(null); E.feed.replaceChildren(); E.score.textContent = ''; c.score = '';
      for (const e of [E.ban, E.vig, E.hm, E.threat, ...ptEls, ...splatEls]) e.getAnimations().forEach(a => a.cancel());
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
      E.hpn.textContent = n; E.hpu.style.transform = E.hps.style.transform = `scaleX(${n / 100})`; E.hp.setAttribute('aria-valuenow', n); if (set('hplow', n <= 30)) { E.hp.classList.toggle('bad', c.hplow); } E.low.classList.toggle('on', c.hplow && n > 0);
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
    crosshair(px, kind = 'none') {
      const g = Math.round(Math.max(5, Math.min(120, px || 0)) * 2) / 2;
      if (set('gap', g)) for (let i = 0; i < 4; i++) E.arms[i].style.transform = `translate(${DIR[i][0] * g}px,${DIR[i][1] * g}px) rotate(${i * 90}deg)`;
      if (set('kind', kind)) E.xh.dataset.k = kind;
    },
    hitmarker(kind = 'hit') {
      if (set('hm', kind)) E.hm.dataset.k = kind; const big = kind === 'kill' ? 1.9 : kind === 'head' ? 1.5 : 1.15;
      E.hm.getAnimations().forEach(a => a.cancel()); E.hm.animate([{ opacity:1, transform:`scale(${big})` }, { opacity:1, transform:'scale(1)', offset:.35 }, { opacity:0, transform:'scale(.9)' }], { duration:kind === 'kill' ? 420 : 240, easing:'ease-out' });
    },
    points(text) {
      const e = ptEls[ptAt++ % 5], x = ptAt % 2 ? 1 : -1; e.textContent = text; e.classList.toggle('hs', /head/i.test(text)); e.getAnimations().forEach(a => a.cancel());
      e.animate([{ opacity:0, transform:'translate(-50%,0) scale(.6)' }, { opacity:1, transform:`translate(calc(-50% + ${x * 6}px),-16px) scale(1.15)`, offset:.14 }, { opacity:1, transform:`translate(calc(-50% + ${x * 10}px),-26px) scale(1)`, offset:.6 }, { opacity:0, transform:`translate(calc(-50% + ${x * 14}px),-58px) scale(1)` }], { duration:900, easing:'ease-out' });
    },
    feed(text, mine) {
      const e = make('div', mine ? 'mine' : '', text); E.feed.prepend(e); while (E.feed.children.length > 3) E.feed.lastChild.remove(); setTimeout(() => e.remove(), 5200);
    },
    banner(title, sub = '') {
      E.ban.firstChild.textContent = title; E.ban.lastChild.textContent = sub; E.ban.classList.toggle('long', title.length > 13); banT?.cancel();
      const still = calm(); banT = E.ban.animate([{ opacity:0, transform:still ? 'none' : 'translateX(-46%) skewX(-14deg)' }, { opacity:1, transform:'none', offset:.1 }, { opacity:1, transform:still ? 'none' : 'translateX(1.5%)', offset:.82 }, { opacity:0, transform:still ? 'none' : 'translateX(46%) skewX(-14deg)' }], { duration:/^\d$/.test(title) ? 950 : 2100, easing:'cubic-bezier(.2,.8,.3,1)' });
    },
    hurt(amount = 10, gun) {
      const k = Math.min(1, .45 + amount / 70); E.vig.getAnimations().forEach(a => a.cancel()); E.vig.animate({ opacity:[k, k * .8, 0] }, { duration:650, easing:'ease-out' });
      const e = splatEls[splatAt++ % 3], [word, art] = SPLATS[SPLAT_OF[gun] || 'paint'], side = Math.random() < .5, a = Math.random() * 40 - 20, size = Math.round(110 + Math.min(70, amount * 1.3));
      e.innerHTML = `<svg viewBox="0 0 100 100">${art}</svg><b>${word}</b>`; e.style.cssText = `width:${size}px;height:${size}px;${side ? 'left' : 'right'}:${Math.round(Math.random() * 12 - 4)}%;top:${Math.round(12 + Math.random() * 28)}%`;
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

  return {
    show, error, toast, lobby, results, hud, invite,
    setProfile(p) {
      if (p.name != null) { profile.name = p.name; nameIn.value = p.name; }
      if (p.loadout) { profile.loadout = p.loadout.map(g => ({ ...g })); profile.loadout.forEach(g => kits[g.id] = kitOf(g)); }
      if (p.sound != null) { soundOn = !!p.sound; paintToggles(); }
      if (screen === 'armory') paintArmory();
    },
  };
}
