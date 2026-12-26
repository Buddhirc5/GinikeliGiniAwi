// Ties everything together: screens, camera, gun, solo waves, practice and online matches.
import './style.css';
import './look.css';
import * as THREE from 'three';
import { lockSideways, sideways } from './sideways.js';
import { createTrailer } from './trailer.js';
import { runLoader } from './loader.js';
import { createUI, needsGate } from './ui.js';
import { act } from './story/keys.js';
import { createAudio } from './audio.js';
import { GUN, PLAYABLE, resolveGun, damage } from '../shared/guns.js';
import { DEATHS, HEADS, STREAK } from '../shared/match.js';
import { MAPS } from './maps.js';

const $ = id => document.getElementById(id), video = $('cam'), canvas = $('gl');
const params = new URLSearchParams(location.search);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('gini.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('gini.' + k, JSON.stringify(v)); } catch {} },
};
const phone = !needsGate();
const audio = createAudio();
const profile = { name:store.get('name', ''), loadout:store.get('loadout', null) };
if (!Array.isArray(profile.loadout) || profile.loadout.length !== 2 || profile.loadout.some(g => !GUN[g?.id] || GUN[g.id].soon)) profile.loadout = [{ id:'klb56', optic:'reddot' }, { id:'mama12' }];

let stage, motion, vision, net, camera = null, solo = null, soloKey = '', mods = {};
let screen = 'boot', plan = null, loading = false;         // plan: what the player picked, e.g. {kind:'solo', map, world}
let live = null;                                           // state while playing
let room = null, me = null, joined = null, pendingStart = 0, lock = null;
const slots = [null, null];                                // {kit, gun, ammo}
let slot = 0;

/* ---------- weapons ---------- */
const kitOf = ({ id, ...kit }) => kit;
function fillSlots() { profile.loadout.forEach((g, i) => { const gun = resolveGun(g.id, kitOf(g)); slots[i] = { id:g.id, kit:kitOf(g), gun, ammo:gun.mag }; }); }
fillSlots();
const cur = () => slots[slot];
/** Everything you shoot is made of 3D, not a person in front of the camera. */
const solid = () => plan.kind === 'solo' || plan.kind === 'story';
async function hold(i, quietly) {
  slot = i; const w = cur(); if (live) Object.assign(live, { reloadEnd:0, burst:0, trigger:false, ads:false, busyUntil:now() + 380 });
  stage.setZoom(1); stage.gun.setAds(false); ui.hud.scope(null); ui.hud.reloading(0);
  ui.hud.weapon(w.gun.name, slots.map(s => s.gun.name)); ui.hud.ammo(w.ammo, w.gun.mag);
  audio.hold(w.gun); if (!quietly) audio.play('rack', { rate:1.08 });
  await stage.gun.equip(w.id, w.kit);
}
const now = () => performance.now();
function startReload() {
  const w = cur(); if (!live || live.dead || live.reloadEnd || w.ammo >= w.gun.mag || now() < live.busyUntil) return;
  const s = w.gun.reload; live.reloadEnd = now() + s * 1000; live.steps = [[.14, 'out'], [.6, 'in'], [.84, 'rack']]; live.reloadAt = now(); live.burst = 0;
  aim(false); stage.gun.reload(s); ui.hud.reloading(s);
}
function aim(on) {
  if (!live) return; if (on && (live.dead || live.reloadEnd)) return;
  live.ads = on; stage.gun.setAds(on); stage.setZoom(on ? cur().gun.zoom : 1);
}
const V = { dir:new THREE.Vector3(), muzzle:new THREE.Vector3(), to:new THREE.Vector3(), aim:new THREE.Vector3() };
function rayDir(out, spreadDeg) {
  const r = Math.sqrt(Math.random()) * spreadDeg * Math.PI / 180, a = Math.random() * 6.283;
  return out.set(Math.cos(a) * Math.tan(r), Math.sin(a) * Math.tan(r), -1);
}
const spreadNow = () => { const g = cur().gun; return (live.ads && stage.gun.adsAmount > .6 ? g.adsSpread : g.spread) * (1 + live.bloom); };
const toPx = deg => Math.tan(deg * Math.PI / 180) / Math.tan(stage.fovY / 2) * stage.h / 2 * stage.zoom;

const TRAIL = { jungle:6, night:4, tiger:2, gold:7, carbon:0, rust:1, lacquer:3, lava:2, batik:5 };   // the paint of the gun colours its bullets
function shot() {
  const w = cur(), g = w.gun, t = now();
  if (w.ammo <= 0) { if (live.trigger && !live.clicked) { audio.play('empty'); audio.meme('empty'); live.clicked = true; } startReload(); return false; }
  w.ammo--; ui.hud.ammo(w.ammo, g.mag); live.next = t + 60000 / g.rpm; live.shots++;
  stage.gun.fire(); audio.gun(g); if (navigator.vibrate) try { navigator.vibrate(g.recoil > 2 ? 40 : 12); } catch {}
  if (!g.chicken && g.cls !== 'Revolver') setTimeout(() => audio.play('shell', { pan:.4 }), 330);
  const spread = spreadNow(); live.bloom = Math.min(2.2, live.bloom + g.recoil * .22);
  stage.gun.muzzleWorld(V.muzzle);
  if (solid()) {
    const n = g.pellets || 1; let best = null, points = 0;
    const pellet = n > 1 ? { ...g, dmg:g.dmg / n } : g;
    for (let i = 0; i < n; i++) {
      rayDir(V.dir, spread).normalize().applyQuaternion(stage.camera.quaternion);
      const h = solo.shoot({ origin:stage.camera.position, dir:V.dir, gun:pellet });
      if (h?.point) V.to.copy(h.point); else V.to.copy(V.dir).multiplyScalar(30).add(stage.camera.position);
      if (i < 4) stage.fx.tracer(V.muzzle, V.to, undefined, TRAIL[w.kit.skin] ?? 1);
      if (h) { if (h.part !== 'prop') { points++; if (!best || h.killed || (h.part === 'head' && !best.killed)) best = h; } if (!g.boom) stage.fx.impact(h.point, h.kind || (h.part === 'prop' ? 'dust' : h.part === 'head' && !h.fly ? 'head' : plan.kind === 'story' ? 'blood' : 'spark')); }
      if (i === 0) special(g, V.to, !!h);
    }
    solo.kick?.(g);
    if (points) { live.hits++; mark(best.killed ? 'kill' : best.part === 'head' ? 'head' : 'hit'); }
  } else {
    rayDir(V.dir, g.pellets ? spread * .35 : spread);
    const k = stage.h / 2 / Math.tan(stage.fovY / 2) * stage.zoom, dx = V.dir.x * k, dy = -V.dir.y * k;
    V.dir.normalize().applyQuaternion(stage.camera.quaternion); V.to.copy(V.dir).multiplyScalar(9).add(stage.camera.position);
    stage.fx.tracer(V.muzzle, V.to, undefined, TRAIL[w.kit.skin] ?? 1); const dir = V.dir.clone(), run = live; let done = false;
    vision.shoot({ dx, dy }).then(h => { if (h && live === run && !done) { done = true; landed(g, h, dir); } }).catch(() => {});
    special(g, V.to, false);
  }
  if (w.ammo === 0) setTimeout(() => live && cur() === w && startReload(), 260);
  return true;
}
function special(g, at, hit) {
  if (g.boom) { stage.fx.fireworks(at); audio.play('firework', { volume:.7 }); }
  else if (g.chicken) { stage.fx.egg(at); if (hit) stage.fx.feathers(at, 8); }
}
const sureOf = h => { if (!room || room.phase !== 'live') return false; if (room.open) return true; const v = room.players.length === 2 ? room.players.find(p => p.id !== joined?.id) : room.players.find(p => p.marker === h.marker); return !!v && v !== me && v.alive && v.online && !(room.mode === 'tdm' && v.team === me?.team); };
/** The camera says a real person was hit. */
function landed(g, h, dir) {
  V.aim.copy(dir).multiplyScalar(Math.max(1.2, Math.min(12, h.dist || 4))).add(stage.camera.position);
  if (g.chicken) { stage.fx.egg(V.aim); stage.fx.feathers(V.aim, 10); } else stage.fx.impact(V.aim, h.part === 'head' ? 'head' : 'blood');
  live.hits++;
  // We know who it is, so the mark comes now and not after the trip to the server. The server still decides the points.
  if (plan.kind === 'online') { live.told = sureOf(h); if (live.told) mark(h.part === 'head' ? 'head' : 'hit'); net.send({ type:'hit', gun:g.id, part:h.part, dist:h.dist, marker:h.marker ?? undefined, who:h.id }); return; }
  // Practice: the friend has a pretend 100 health on this phone.
  if (now() < live.friendBack) return;
  const dmg = damage(g, h.part, h.dist || 4), head = h.part === 'head'; live.friendHp -= dmg;
  if (live.friendHp > 0) { live.score += Math.round(dmg / 5); mark(head ? 'head' : 'hit'); ui.hud.points(`+${Math.round(dmg / 5)}`); }
  else {
    live.friendHp = 100; live.friendBack = now() + 1500; live.kills++; live.streak++; if (head) live.heads++;
    const p = 100 + (head ? 50 : 0) + (live.streak > 1 ? 25 * live.streak : 0), pool = head ? HEADS : DEATHS;
    live.score += p; mark('kill'); ui.hud.points(`+${p}`); if (head) audio.play('head');
    ui.hud.feed(pool[Math.floor(Math.random() * pool.length)].replace('{k}', profile.name || 'You').replace('{v}', 'your friend'), true);
    streak(STREAK[live.streak], head);
  }
  ui.hud.score(String(live.score));
}
const cheer = (head, run) => audio.meme(run ? 'streak' : head ? 'head' : 'kill');
function mark(kind) { ui.hud.hitmarker(kind); audio.play(kind); if (kind === 'kill') audio.play('hit'); }
/** The kill mark under the aim. Two or more quick kills write their name there. */
function streak(name, head) { ui.hud.medal(head, name || ''); if (name) audio.play('streak'); }

/* ---------- starting a game ---------- */
const VISION = () => !solid();
/** Runs inside the player's tap, because iPhones only allow permissions there. */
function grant() {
  if (loading || !plan) return; loading = true;
  audio.unlock(); const asked = motion.request().catch(() => 'denied');
  lockSideways();
  begin(asked).catch(e => { console.warn(e); fail('Something broke while loading. Please try again.'); }).finally(() => loading = false);
}
function fail(text) { home(); ui.error(text); }
async function openCamera() { const { startCamera } = await mods.camera; camera?.stop?.(); camera = await startCamera(video); return camera; }
const CAMERA_HELP = {
  insecure:'The camera needs a secure https link.',
  denied:'Camera is blocked. Allow it for this site in your browser settings, then try again.',
  busy:'Another app is using the camera. Close it and try again.', none:'No camera found on this phone.',
};
async function begin(asked) {
  const p = plan; let cam = null; const story = p.kind === 'story', useCam = !story && !(p.kind === 'solo' && p.world);
  audio.play('sting'); audio.music(1); screen = 'loading'; ui.show('ready'); document.body.classList.add('loading');
  await runLoader({ minMs:params.has('fast') ? 0 : 5200, slide:story ? 'chase' : '', tasks:[
    { label:story ? 'Making the tea' : 'Waking the camera', run:async r => { if (useCam) cam = await openCamera(); r(1); } },
    { label:'Cleaning the guns', run:async r => { fillSlots(); await stage.gun.preload(slots.map(s => s.id)); r(1); } },
    { label:story ? 'Calling the three-wheelers' : 'Teaching the phone what a head is', run:async r => { if (VISION()) await loadVision(r); r(1); } },
    { label:story ? 'Building the town and the forest' : 'Building the junction', weight:story ? 8 : 1, run:async r => { if (story) { await buildStory(v => r(p.back?.w ? v * .8 : v)); if (p.back?.w) await solo.game.loadCity(p.back.w).catch(e => { console.warn('back', e); p.back.w = ''; p.back.x = 0; p.back.z = 14; }); } if (p.kind === 'solo') await buildSolo(cam?.ok ? p.world : true); r(1); } },
    { label:'Loading the bullets', run:async r => { await Promise.all([audio.warm(slots.map(s => s.gun), r), audio.lanka(store.get('lanka', false))]); r(1); } },
  ] });
  audio.music(.6); document.body.classList.remove('loading');
  if (plan !== p) return;                                                   // left while loading
  if (useCam && !cam?.ok && p.kind !== 'solo') { net?.leave(); return fail(CAMERA_HELP[cam?.reason] || 'The camera did not start.'); }
  if (VISION() && !vision?.ok) { net?.leave(); return fail('Player detection could not start on this phone. Solo still works.'); }
  const m = await asked;
  await sideways(); if (plan !== p) return; stage.resize();
  if (useCam && !cam?.ok) ui.toast('No camera, so you get the full 3D street.');
  else if (story) {}
  else if (m === 'denied') ui.toast('Motion is off. Drag the screen to look around.');
  if (p.kind === 'online') { if (room?.phase === 'live') play(); else { showLobby(); } }
  else play();
}
async function loadVision(report) {
  const { createVision } = await mods.vision;
  vision ||= createVision({ video, getFovY:() => stage.fovY, turnAt:motion?.turnAt });
  if (!vision.ok) vision.ok = await vision.load(report);
}
async function buildSolo(world) {
  const map = MAPS.find(m => m.id === plan.map) || MAPS[0], key = map.id + world;
  if (solo && soloKey === key) return;
  solo?.dispose(); solo = null; const { createSolo } = await mods.solo;
  solo = await createSolo({ stage, audio, map, world, onEvent:e => onSolo(e) }); soloKey = key; solo.night = map.night; solo.world = world;
}
async function buildStory(report) {
  if (solo && soloKey === 'story') return; dropSolo(); const { createStory } = await mods.story;
  solo = await createStory({ stage, audio, motion, play:document.querySelector('.scr.play'), onEvent:onStory, report }); soloKey = 'story'; solo.weather(store.get('weather', 'auto')); await solo.warm();
}
function dropSolo() { solo?.dispose(); solo = null; soloKey = ''; }

function play() {
  slots.forEach(s => s.ammo = s.gun.mag);
  live = { started:now(), next:0, busyUntil:0, reloadEnd:0, steps:null, trigger:false, ads:false, bloom:0, burst:0, shots:0, hits:0, kills:0, heads:0, streak:0, score:0, dead:false, paused:false, friendHp:100, friendBack:0, endsAt:0, sec:-1 };
  audio.music(false); screen = 'play'; ui.show('play'); ui.hud.mode(plan.kind); ui.hud.dead(null); ui.hud.hp(100); ui.hud.score('0'); ui.hud.status(null); ui.hud.timer(null); ui.hud.board(null); ui.hud.target(null);
  document.body.classList.toggle('no-cam', !camera?.ok || (solid() && !!solo?.world));
  stage.setLight(.7, false); stage.resize(); stage.gun.inspect(false); stage.gun.show(true); motion.recenter(); hold(0, true); wake(true);
  if (vision) { VISION() ? vision.start() : vision.stop(); vision.setZoom(1); }
  stage.anchored = !(solid() && solo.world); motion.gyro = plan.kind !== 'story';
  if (plan.kind === 'solo') { stage.setLight(solo.night ? .45 : .75, !!solo.night); stage.camera.quaternion.copy(motion.quaternion); solo.start(); placing(!solo.world); }
  else if (plan.kind === 'story') { live.score = 0; const b = plan.back; plan.back = null; solo.start(plan.chapter, b?.cp || 0); if (b && plan.chapter === 9) solo.back(b).catch(e => console.warn('back', e)); }
  else if (plan.kind === 'practice') { live.endsAt = now() + 90000; ui.hud.banner('PRACTICE', '90 seconds. Aim at a friend.'); audio.play('go'); }
  else { needIds(); if (pendingStart) countdown(); if (joined && joined.alive === false) lieDown(); else if (joined?.hp < 100) ui.hud.hp(live.hp = joined.hp); if (room) live.endsAt = now() + room.left; }
}
/** AR solo: the player chooses the place for the items before the fight. */
function placing(on) { live.placing = on; live.trigger = live.pulled = false; if (on) aim(false); ui.hud.place(on); stage.gun.show(!on); }
function lieDown() { live.dead = true; live.trigger = false; aim(false); stage.gun.show(false); ui.hud.hp(0); ui.hud.dead({ text:'You were still on the floor.', seconds:5 }); }
function stopPlay() {
  live = null; store.set('run', null); if (soloKey === 'story') solo.stop(); if (motion) motion.gyro = true; vision?.stop(); stage?.gun.show(false); stage?.setZoom(1); ui.hud.scope(null); ui.hud.dead(null); wake(false); video.style.transform = '';
}
function home() {
  stopPlay(); dropSolo(); plan = null; room = null; joined = null; pendingStart = 0; camera?.stop?.(); camera = null; audio.music(.7);
  screen = 'home'; document.body.classList.remove('no-cam', 'loading'); ui.show('home');
}
async function wake(on) { try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch {} }

/* ---------- solo events ---------- */
function onSolo(e) {
  if (!live) return; const h = ui.hud;
  if (e.type === 'wave') { h.banner(`WAVE ${e.n}`, e.title); h.bombs(e.bombs); live.wave = e.n; if (!audio.meme(e.n === 1 ? 'start' : 'wave')) audio.play('wave'); }
  else if (e.type === 'kill') {
    live.kills = e.kills; live.score = e.score; h.score(String(e.score)); h.points(`+${e.points}`); if (e.head) live.heads++;
    h.feed(e.text, true); streak(STREAK[e.streak], e.head); if (e.head) audio.play('head'); cheer(e.head, STREAK[e.streak]);
  }
  else if (e.type === 'hurt') { h.hp(e.hp); h.hurt(Math.max(5, (live.hp ?? 100) - e.hp), null); live.hp = e.hp; stage.fx.shake(2.5); audio.play('hurt'); if (navigator.vibrate) try { navigator.vibrate(60); } catch {} }
  else if (e.type === 'heal') { h.hp(e.hp); live.hp = e.hp; }
  else if (e.type === 'power') { h.got('powers', e.icon, e.text); audio.play('bounce', { rate:1.6 }); if (e.ammo) { slots.forEach(s => s.ammo = s.gun.mag); h.ammo(cur().ammo, cur().gun.mag); h.bombs(e.bombs); audio.play('in'); } }
  else if (e.type === 'left') h.left(e.n);
  else if (e.type === 'threat') h.threat?.(e.side);
  else if (e.type === 'over') { if (!audio.meme('dead')) audio.play('lose'); finish({ title:'GAME OVER', solo:{ score:e.score, kills:e.kills, wave:e.wave, text:e.text } }); }
}
function onStory(e) {
  if (!live) return; const h = ui.hud;
  if (e.type === 'kill' || e.type === 'hurt' || e.type === 'heal') onSolo(e);
  else if (e.type === 'map') { if (e.on) ui.release(); handlers.pause(e.on); if (e.on) audio.play('tap'); }
  else if (e.type === 'bombs') h.bombs(e.n);
  else if (e.type === 'ammo') { slots.forEach(s => s.ammo = s.gun.mag); h.ammo(cur().ammo, cur().gun.mag); audio.play('in'); }
  else if (e.type === 'gun') { const o = slots.findIndex(s => s.id === e.id); if (o >= 0) hold(o); else handlers.equip(slot, { id:e.id }).then(() => { if (live) hold(slot); }); }
  else if (e.type === 'begin') { if (!audio.meme('start')) audio.play('go'); }
  else if (e.type === 'warn') { h.feed(e.text, false); audio.play('beep'); } else if (e.type === 'note') { h.feed(e.text, true); audio.play('beep'); }
  else if (e.type === 'rest') { live.trigger = live.pulled = false; live.driving = e.on; aim(false); }
  else if (e.type === 'drive') { live.trigger = live.pulled = false; live.driving = e.on; aim(false); if (live.reloadEnd) { live.reloadEnd = 0; h.reloading(0); } if (!e.on && !live.dead) hold(slot, true); }
  else if (e.type === 'dead') { live.dead = true; live.trigger = false; aim(false); stage.gun.show(false); h.hp(0); h.dead({ text:e.text, seconds:3 }); if (!audio.meme('dead')) audio.play('dead'); }
  else if (e.type === 'back') { live.dead = false; live.hp = 100; slots.forEach(s => s.ammo = s.gun.mag); h.dead(null); h.hp(100); hold(slot, true); audio.play('respawn'); }
  else if (e.type === 'win') {
    const n = Math.min(9, e.chapter + 1), run = live; store.set('story', Math.max(store.get('story', 0), n)); if (!audio.meme('win')) audio.play('win'); h.banner('MISSION DONE');
    setTimeout(() => { if (live !== run) return; finish({ title:'MISSION DONE', next:n === 9 ? 'Free roam' : 'Next mission', solo:{ score:e.score, kills:e.kills, text:e.text } }); plan = { kind:'story', chapter:n }; }, 1600);
  }
}
function finish(r) {
  const acc = live.shots ? Math.round(live.hits / live.shots * 100) : 0, run = live; live.trigger = false; run.dead = true; aim(false);
  if (r.solo) {
    const k = `best.${plan.kind}${{ 5:'w', 6:'r', 7:'t', 8:'c', 9:5 }[plan.chapter] ?? plan.chapter ?? ''}`, best = store.get(k, 0); r.solo = { ...r.solo, accuracy:Math.min(100, acc), heads:run.heads, best:Math.max(best, r.solo.score), record:r.solo.score > best && r.solo.score > 0 };
    if (r.solo.record) store.set(k, r.solo.score);
  }
  setTimeout(() => { if (live !== run) return; stopPlay(); screen = 'results'; ui.results(r); ui.show('results'); setTimeout(() => screen === 'results' && audio.music(.5), 3200); }, r.solo ? 1100 : 600);
}

/* ---------- online ---------- */
const needIds = () => vision?.setNeedIds(!room?.open && (room?.players.length || 0) > 2);
async function connect(opts) {
  if (loading) return; loading = true; ui.toast('Connecting...');
  try {
    const { createNet } = await mods.net; net?.leave(); joined = room = null;
    net = createNet({ onMessage, onStatus:s => { if (live && plan?.kind === 'online') ui.hud.status(s === 'online' ? null : 'Reconnecting...'); } });
    plan = { kind:'online', opts }; net.join({ name:profile.name || 'Nameless', loadout:profile.loadout, ...opts });
    const mine = plan; setTimeout(() => { if (plan === mine && !joined) { net.leave(); plan = null; ui.error('No answer from the game server. Check your internet and try again.'); } }, 9000);
  } catch (e) { console.warn(e); ui.error('Could not connect.'); } finally { loading = false; }
}
function showLobby() { screen = 'lobby'; ui.show('lobby'); paintLobby(); const tell = () => { if (screen !== 'lobby') return; ui.ping(net?.ping); setTimeout(tell, 1500); }; tell(); }
/** While the "With friends" page is open: rooms on the same internet, and the QR reader. */
let nearby = null, scan = null, asking = false;
async function lookAround(on) { if (!on) { nearby?.stop(); nearby = null; return; } if (nearby) return; const { findNear } = await mods.net; if (!nearby && ui.at === 'online') { ui.near([]); nearby = findNear(ui.near); } }
async function knockOn(key) {
  if (asking || !nearby) return; asking = true; ui.toast('Asking the host...'); const code = await nearby.knock(key, profile.name || 'Nameless'); asking = false;
  if (code) connect({ code }); else if (ui.at === 'online') ui.toast('The host did not let you in.');
}
function paintLobby() { if (room && joined) ui.lobby(room, joined.id, joined.code, `${location.origin}${location.pathname}?room=${joined.code}`); }
function onMessage(m) {
  const h = ui.hud;
  if (m.type === 'joined') { const first = !joined; joined = m; if (first) { screen = 'ready'; ui.show('ready'); } else if (live) { if (!m.alive) lieDown(); else { if (live.dead) { live.dead = false; stage.gun.show(true); } h.dead(null); h.hp(live.hp = m.hp); } } }
  else if (m.type === 'error') { if (m.gone) { net.leave(); if (plan?.kind === 'online') home(); } else if (!joined) { net.leave(); plan = null; } ui.error(m.text); }
  else if (m.type === 'state') {
    room = m; me = m.players.find(p => p.id === joined?.id); needIds();
    if (screen === 'lobby') paintLobby();
    if (live && plan.kind === 'online' && m.phase === 'live') { live.endsAt = now() + m.left; live.score = me?.score || 0; h.score(String(live.score)); h.board(m.players); }
  }
  else if (m.type === 'knock') { if (screen === 'lobby' || screen === 'ready' || screen === 'armory') { ui.knock(m); audio.play('beep'); if (screen !== 'lobby') ui.toast(`${m.name} wants to join`); } }
  else if (m.type === 'start') { pendingStart = now() + m.liveIn; if (screen === 'lobby' || screen === 'results' || screen === 'armory') play(); }
  else if (!live) return;
  else if (m.type === 'hitok') { if (!live.told) mark(m.part === 'head' ? 'head' : 'hit'); h.points(`+${Math.round(m.dmg / 5)}`); }
  else if (m.type === 'hurt') { h.hp(m.hp); h.hurt(m.dmg || Math.max(8, (live.hp ?? 100) - m.hp), m.gun); live.hp = m.hp; stage.fx.shake(3); audio.play('hurt'); if (navigator.vibrate) try { navigator.vibrate(80); } catch {} }
  else if (m.type === 'heal') { h.hp(m.hp); live.hp = m.hp; }
  else if (m.type === 'kill') {
    const mine = m.killer === joined.id; h.feed(m.text, mine);
    if (mine) { mark('kill'); h.points(`+${m.head ? 150 : 100}`); live.kills++; if (m.head) live.heads++; streak(m.streak, m.head); cheer(m.head, m.streak); }
    if (m.victim === joined.id) { live.dead = true; live.trigger = false; aim(false); stage.gun.show(false); h.hp(0); h.dead({ text:m.text, seconds:m.respawn / 1000 }); if (!audio.meme('dead')) audio.play('dead'); }
  }
  else if (m.type === 'respawn') { live.dead = false; live.hp = 100; slots.forEach(s => s.ammo = s.gun.mag); h.dead(null); h.hp(100); h.shield(m.shield / 1000); stage.gun.show(true); hold(slot, true); audio.play('respawn'); }
  else if (m.type === 'noid') { if (now() > (live.noidAt || 0)) { live.noidAt = now() + 2500; ui.toast('Hit, but no number seen. Aim at their printed marker.'); } }
  else if (m.type === 'down') { if (now() > (live.noidAt || 0)) { live.noidAt = now() + 2500; ui.toast('Already down. Find somebody else!'); } }
  else if (m.type === 'friendly') { h.hitmarker('hit'); if (now() > (live.noidAt || 0)) { live.noidAt = now() + 2500; ui.toast(`${m.name} is on your team!`); audio.meme('friendly'); } }
  else if (m.type === 'shielded') { if (now() > (live.noidAt || 0)) { live.noidAt = now() + 1500; ui.toast(`${m.name} is still protected`); } }
  else if (m.type === 'over') {
    const top = m.board[0], won = room?.mode === 'tdm' ? teamWon(m.board) : top?.id === joined.id; 
    if (!audio.meme(won ? 'win' : 'lose')) audio.play(won ? 'win' : 'lose'); finish({ title:won ? 'VICTORY' : 'DEFEAT', board:m.board, me:joined.id, mode:room?.mode });
  }
}
function teamWon(board) { const s = [0, 0]; board.forEach(p => s[p.team] += p.kills); const t = board.find(p => p.id === joined.id)?.team ?? 0; return s[t] > s[1 - t]; }
function countdown() {
  const run = live, until = pendingStart; pendingStart = 0; let shown = 9; live.busyUntil = until;
  const step = () => { if (live !== run) return; const n = Math.ceil((until - now()) / 1000); if (n <= 0) { ui.hud.banner('GO!', room?.open ? 'Shoot anyone you see' : 'Nobody is your friend now'); if (!audio.meme('start')) audio.play('go'); return; } if (n < shown) { shown = n; ui.hud.banner(String(n), 'Spread out'); audio.play('beep'); } setTimeout(step, 100); };
  step();
}

/* ---------- screens ---------- */
let prev = 'home';
const handlers = {
  solo:o => { plan = { kind:'solo', ...o }; screen = 'ready'; ui.show('ready'); },
  story:n => { plan = { kind:'story', chapter:n }; screen = 'ready'; grant(); },
  goback:() => { if (left) { plan = { kind:'story', chapter:left.c, back:left }; left = null; screen = 'ready'; grant(); } },
  practice:() => { plan = { kind:'practice' }; screen = 'ready'; ui.show('ready'); },
  create:o => connect(o), join:code => connect({ code:String(code).trim().toUpperCase() }),
  at:name => { lookAround(name === 'online'); if (name !== 'online') ui?.closeScan(); }, knock:knockOn, letin:(id, ok) => net?.send({ type:'letin', id, ok }),
  async scan(v) { const my = scan = {}, { startScan } = await import('./scan.js'); const s = await startScan(v, code => { if (scan === s) { ui.closeScan(); connect({ code }); } }); if (scan !== my) return s.stop(); scan = s; if (!s.ok) { ui.closeScan(); ui.error(CAMERA_HELP[s.reason]); } },
  scanoff() { scan?.stop?.(); scan = null; },
  start:() => net?.send({ type:'start' }), team:() => net?.send({ type:'team' }), leave:() => { net?.leave(); home(); },
  marker:async () => { if (!joined) return; const { printMarker } = await mods.marker; printMarker(joined.marker, profile.name); },
  async armory(open) {
    audio.unlock();
    if (open) { prev = screen === 'armory' ? prev : screen; screen = 'armory'; ui.show('armory'); stage.setLight(.85, false); stage.resize(); stage.gun.show(true); stage.gun.inspect(true); const g = profile.loadout[slot]; await stage.gun.equip(g.id, kitOf(g)); }
    else { stage.gun.inspect(false); stage.gun.show(false); screen = prev; ui.show(prev); if (prev === 'lobby') { paintLobby(); net?.send({ type:'loadout', loadout:profile.loadout }); } }
  },
  async equip(i, g) { const was = profile.loadout[i], same = slot === i && was.id === g.id && was.muzzle === g.muzzle; slot = i; profile.loadout[i] = g; store.set('loadout', profile.loadout); fillSlots(); if (screen === 'armory') { if (same) audio.play('in', { volume:.6 }); else audio.try(slots[i].gun); await stage.gun.equip(g.id, kitOf(g)); } },
  inspectDrag:dx => stage.gun.inspectDrag(dx),
  grant,
  fire(down) {
    if (live?.driving && down && !live.paused) solo?.rocket?.(); if (!live || live.paused || live.placing || live.driving) return; if (down && !live.trigger) { live.clicked = false; live.pulled = true; } live.trigger = down;
  },
  ads:on => { if (!live?.paused) aim(on && !live?.placing && !live?.driving); }, reload:() => { if (!live?.placing && !live?.driving) startReload(); },
  swap:() => { if (live && !live.dead && !live.paused && !live.placing && !live.driving) hold(1 - slot); },
  bomb:() => { if (live && !live.dead && !live.placing && solo && solid()) { if (solo.throwBomb()) audio.play('throw'); else audio.play('empty'); } },
  pause(on) { if (!live || !on && soloKey === 'story' && solo.bigMap.on) return; if (plan.kind !== 'online') { if (on && !live.paused) live.pausedAt = now(); if (!on && live.paused) { const d = now() - live.pausedAt; for (const k of ['endsAt', 'reloadEnd', 'reloadAt']) if (live[k]) live[k] += d; } live.paused = on; if (soloKey === 'story') solo.pause(on); } live.trigger = false; },
  again() { if (plan?.kind === 'online') return room?.phase === 'live' ? play() : showLobby(); if (plan) play(); else home(); },
  home:() => { if (plan?.kind === 'online') net?.leave(); home(); },
  name:t => { profile.name = String(t).trim().slice(0, 14); store.set('name', profile.name); },
  sound:on => { audio.set(on); store.set('sound', on); },
  weather:w => { if (soloKey === 'story') solo.weather(w); },
  lanka:on => { store.set('lanka', on); audio.unlock(); audio.lanka(on).then(() => { if (on && !live) audio.meme('start'); }); }, recenter() { if (live && plan.kind === 'solo' && !solo.world) { if (solo.move()) placing(true); } else motion.recenter(); },
  place() { if (live?.placing) { solo.drop(); placing(false); hold(slot, true); } }, tap:() => { audio.unlock(); audio.play('tap'); },
};
const ui = createUI(handlers); Object.assign(act, { fire:handlers.fire, ads:handlers.ads, reload:handlers.reload, swap:handlers.swap, bomb:handlers.bomb });
ui.setProfile(profile); audio.set(store.get('sound', true)); audio.music(.7);
// Phones allow sound only after a touch, so the music begins with the first one.
for (const k of ['pointerup', 'touchend', 'click']) addEventListener(k, function go() { audio.unlock(); if (!live && screen !== 'play' && !audio.state.trailer) audio.music(screen === 'loading' ? 1 : .7); removeEventListener(k, go); });

/* ---------- frame ---------- */
let last = now(), lightAt = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, Math.max(.001, (t - last) / 1000)); last = t;
  if (screen === 'armory') { stage.update(dt); stage.render(); return; }
  if (!live) return;
  if (live.paused) return;
  // AR things sit on the camera picture, so they wait for it. A full 3D place has no camera to wait for.
  motion.delay = camera?.ok && plan.kind !== 'story' && !(solid() && solo?.world) ? Math.max(0, Math.min(130, camera.lag - 12)) : 0;
  motion.update(dt); stage.camera.quaternion.copy(motion.quaternion);
  const n = now(), w = cur(), g = w.gun;
  live.bloom = Math.max(0, live.bloom - dt * (live.bloom + .6) * 3.2);
  if (live.reloadEnd) {
    const k = (n - live.reloadAt) / (g.reload * 1000); while (live.steps?.length && k >= live.steps[0][0]) audio.play(live.steps.shift()[1]);
    if (n >= live.reloadEnd) { live.reloadEnd = 0; w.ammo = g.mag; live.clicked = false; ui.hud.ammo(w.ammo, g.mag); }
  } else if (!live.dead && n >= live.busyUntil && n >= live.next) {
    if (g.burst) {
      if (live.pulled && !live.burst) live.burst = g.burst; live.pulled = false;
      if (live.burst) { if (!shot()) live.burst = 0; else if (--live.burst === 0) live.next = n + g.gap; }
    } else if (g.auto ? live.trigger || live.pulled : live.pulled) { live.pulled = false; shot(); }
  }
  if (live && !live.trigger && n < live.busyUntil) live.pulled = false;
  if (!live) return;
  if (solid()) { solo.update(dt); if (live && solo.score !== live.score) { live.score = solo.score; ui.hud.score(String(solo.score)); } }
  if (!live) return;
  if (live.endsAt) {
    const s = Math.max(0, Math.ceil((live.endsAt - n) / 1000)); if (s !== live.sec) { live.sec = s; ui.hud.timer(s); if (s <= 5 && s > 0) audio.play('beep'); if (s === 0 && plan.kind === 'practice' && !live.dead) finish({ title:'TIME UP', solo:{ score:live.score, kills:live.kills, text:live.kills ? `Your friend was sent to buy bread ${live.kills} times.` : 'Your friend is still alive. Embarrassing.' } }); }
  }
  stage.update(dt);
  const z = stage.zoom; if (z !== live.z) { live.z = z; video.style.transform = z > 1.001 ? `scale(${z.toFixed(3)})` : ''; vision?.setZoom(z); motion.sensitivity = (plan.kind === 'story' ? 1.9 : 1) / z; }
  ui.hud.scope(live.ads && g.scope && stage.gun.adsAmount > .92 ? g.zoom : null);
  let kind = 'none';
  if (VISION()) {
    const tg = vision.target; if (tg) { kind = tg.part === 'head' ? 'head' : 'body'; if (plan.kind === 'online' && !room?.open && room?.players.length > 2 && tg.marker != null) { const p = room.players.find(p => p.marker === tg.marker); if (p) { if (room.mode === 'tdm' && p.team === me?.team) kind = 'friend'; } } }
    const p = live.dead ? null : vision.near, who = p && plan.kind === 'online' && !room?.open ? room?.players.length === 2 ? room.players.find(o => o.id !== joined?.id) : p.marker != null ? room?.players.find(o => o.marker === p.marker) : null : null;
    ui.hud.lock(p, who?.name, !!who && room.mode === 'tdm' && who.team === me?.team);
    if (t > lightAt) { lightAt = t + 500; stage.setLight(vision.brightness ?? .7, false); if (vision.brightness < .2 && n - live.started > 3000 && !live.dim) { live.dim = true; camera?.dim?.(); } }
  } else if (solo.aim) kind = solo.aim(stage.camera) || 'none';
  ui.hud.crosshair(toPx(spreadNow()), kind);
  stage.render();
}

/* ---------- when the phone closes the page ---------- */
// An iPhone short of memory restarts a page without a word. The story writes down where you are, so you can go on from there.
const DAY = 864e5; let gone = false, left = store.get('run', null);
if (left && !(Date.now() - left.t < DAY / 24)) left = null;
if (left && !left.bg) { if (left.light && left.w) { left.w = ''; left.x = 0; left.y = 0; left.z = 14; } store.set('light', Date.now()); }      // it stopped while you played: smaller pictures from now on
store.set('run', null);
const light = Date.now() - store.get('light', 0) < 7 * DAY;
function note() { if (!gone && live && plan?.kind === 'story' && soloKey === 'story' && solo) store.set('run', { ...solo.mark(), t:Date.now(), bg:document.hidden, light }); }
setInterval(note, 4000); document.addEventListener('visibilitychange', note);
addEventListener('pagehide', () => { if (!gone) store.set('run', null); }); addEventListener('pageshow', e => { if (e.persisted) note(); });

/* ---------- boot ---------- */
async function boot() {
  mods = { camera:import('./camera.js'), net:import('./net.js'), marker:import('./marker.js') };
  const lazy = (k, f) => Object.defineProperty(mods, k, { configurable:true, get() { const p = f(); Object.defineProperty(mods, k, { value:p }); return p; } });
  lazy('vision', () => import('./vision.js')); lazy('solo', () => import('./solo.js')); lazy('story', () => import('./story/story.js'));
  screen = 'loading'; const invited = /^[A-Z]{4}$/i.test(params.get('room') || ''), opening = !invited && (!params.has('fast') || params.has('trailer')) ? createTrailer(audio) : null;
  await runLoader({ minMs:params.has('fast') ? 0 : 3800, tasks:[
    { label:'Waking the uncle', run:async r => { const { createStage } = await import('./stage.js'); stage = await createStage({ canvas, light }); r(1); } },
    { label:'Polishing two guns', run:async r => { while (!stage) await new Promise(s => setTimeout(s, 30)); await stage.gun.preload(slots.map(s => s.id)); r(1); } },
    { label:'Finding which way is up', run:async r => { const { createMotion } = await mods.camera; motion = createMotion(canvas); r(1); } },
    { label:'Tuning the drums', run:async r => { await Promise.race([Promise.all([audio.early, opening?.ready]), new Promise(s => setTimeout(s, 4000))]); r(1); } },
  ] });
  if (opening) { const close = await opening.run(); requestAnimationFrame(() => requestAnimationFrame(close)); }
  stage.gun.show(false); last = now(); requestAnimationFrame(frame); addEventListener('resize', () => stage.resize()); addEventListener('orientationchange', () => setTimeout(() => stage.resize(), 250));
  screen = 'home'; ui.show('home');
  const code = (params.get('room') || '').toUpperCase(); if (/^[A-Z]{4}$/.test(code)) { history.replaceState(null, '', location.pathname); if (!phone) ui.show('gate'); else if (profile.name) connect({ code }); else ui.invite?.(code); }
  else if (left) ui.back(left);
}
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); note(); gone = true; ui.error('The phone ran out of graphics memory. Reloading...'); setTimeout(() => location.reload(), 1200); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && live) wake(true); last = now(); });
for (const ev of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(ev, e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }, { passive:false });
if (import.meta.env.DEV || params.has('dev')) window.__gini = { audio, get live() { return live; }, get stage() { return stage; }, get solo() { return solo; }, get vision() { return vision; }, get motion() { return motion; }, get room() { return room; }, get screen() { return screen; }, slots, handlers, ui };
boot().catch(e => { console.error(e); ui.error('The game could not start. Your browser may be too old. Try Safari or Chrome, updated.'); });
// Chrome on iPhone changes the page width when the phone turns and can keep old sizes on screen. One forced layout clears them.
if (document.documentElement.classList.contains('inset')) {
  let w = innerWidth, t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => {
    if (innerWidth === w || document.activeElement?.matches('input')) return;
    w = innerWidth; const u = document.getElementById('ui'); u.style.display = 'none'; void u.offsetWidth; u.style.display = '';
  }, 250); });
}
