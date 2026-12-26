// Recorded guns, reloads, explosions and war cues live in public/snd (docs/SOUNDS.md). Small clicks are made by code,
// and code also stands in for any recording that did not arrive.
import { CLIPS, RULES } from './lanka.js';
const R = 32000, TAU = Math.PI * 2;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
/** Render seconds of mono sound. fn(t, i) -> sample. */
function make(sec, fn, gain = .9) {
  const n = Math.floor(sec * R), a = new Float32Array(n); let peak = 0;
  for (let i = 0; i < n; i++) { const v = fn(i / R, i); a[i] = v; if (Math.abs(v) > peak) peak = Math.abs(v); }
  const k = gain / (peak || 1), fade = Math.min(n, 400);
  for (let i = 0; i < n; i++) a[i] = Math.tanh(a[i] * k * 1.4) * (i > n - fade ? (n - i) / fade : 1);
  return a;
}
const low = () => { let y = 0; return (x, k) => y += (x - y) * k; };          // one-pole low-pass, k 0..1
const tone = f => { let p = 0; return (t, hz = f) => Math.sin(p += TAU * hz / R); };
const env = (t, a, d) => t < a ? t / a : Math.exp(-(t - a) / d);

function gunSound(g) {
  const { f, d, n } = g.snd, quiet = g.quiet, len = quiet ? d * 1.6 + .08 : d * 3 + .35;
  const l1 = low(), l2 = low(), l3 = low(), thump = tone(f), mech = tone(2300);
  return make(len, t => {
    const w = rnd();
    let s = l1(w, quiet ? .16 : .75 * Math.exp(-t / (d * .7)) + .06) * env(t, .0006, d * .5) * n * (quiet ? .8 : 2);
    s += thump(t, f * .35 + f * 1.3 * Math.exp(-t / .022)) * env(t, .001, d * .75) * (quiet ? .35 : 1.5);
    s += l2(w, .07) * env(t, .012, d * 1.5) * (quiet ? .2 : 1.8);
    if (!quiet) s += l3(rnd(), .025) * env(t, .08, .22) * 1.5;                 // the street answering back
    if (t > .045) s += mech(t) * env(t - .045, .0005, .006) * .22;
    return s;
  }, quiet ? .4 : .95);
}
const boom = (len, body, crack) => () => { const a = low(), b = low(), o = tone(60); return make(len, t => a(rnd(), .5 * Math.exp(-t / .12) + .02) * env(t, .002, .35) * crack + b(rnd(), .02) * env(t, .02, len * .35) * 5 * body + o(t, 30 + 90 * Math.exp(-t / .06)) * env(t, .002, .28) * 1.6); };
const SOUNDS = {
  boom: boom(1.8, 1, 2.2),
  firework:boom(1.6, .8, 2.4),
  // Enemies growl and roar. Low, rough and short.
  cluck: () => { const o = tone(1), r = tone(31), l = low(); return make(.38, t => { const p = o(t, 96 - 60 * t + 14 * r(t)); return l((p > 0 ? 1 : -1) * .7 + p * .5 + rnd() * .55, .2) * (.65 + .35 * r(t)) * env(t, .03, .11); }); },
  crow: () => { const o = tone(1), p2 = tone(1), r = tone(24), l = low(); return make(1.5, t => { const f = 70 + 75 * Math.sin(Math.PI * Math.min(1, t / 1.1)) - 20 * t; const a = o(t, f), b = p2(t, f * 1.51); return l((a > 0 ? 1 : -1) * .6 + (b > 0 ? 1 : -1) * .35 + rnd() * .7, .26) * (.6 + .4 * r(t)) * Math.min(1, t * 9) * Math.min(1, (1.5 - t) * 2.2); }); },
  drone: () => { const a = tone(118), b = tone(121.5), c = tone(236); return make(.9, t => (Math.sign(a(t)) * .4 + Math.sign(b(t)) * .4 + c(t) * .4) * Math.sin(Math.PI * t / .9)); },
  laser: () => { const o = tone(1), l = low(); return make(.36, t => (Math.sign(o(t, 90 + 760 * Math.exp(-t / .035))) * .6 + l(rnd(), .5 * Math.exp(-t / .05) + .05) * 1.6) * env(t, .001, .075)); },
  hurt: () => { const o = tone(1), l = low(); return make(.3, t => o(t, 55 + 130 * Math.exp(-t / .03)) * env(t, .002, .09) * 1.6 + l(rnd(), .2) * env(t, .001, .03) * 2); },
  hit: () => { const o = tone(2450), l = low(); return make(.07, t => o(t) * env(t, .0004, .007) * .5 + l(rnd(), .7) * env(t, .0003, .006) * 1.3); },
  // Headshot: a hard metal "dink" on top of a short thump. Kill: one dry punch with a low ring.
  head: () => { const o = tone(3150), p = tone(4730), q = tone(7100), b = tone(1), l = low(); return make(.42, t => (o(t) * .8 + p(t) * .5 + q(t) * .3) * env(t, .0004, .06) + l(rnd(), .8) * env(t, .0003, .007) * 1.4 + b(t, 70 + 170 * Math.exp(-t / .018)) * env(t, .001, .055) * 1.1); },
  kill: () => { const o = tone(1), p = tone(620), l = low(); return make(.3, t => o(t, 62 + 150 * Math.exp(-t / .02)) * env(t, .001, .07) * 1.5 + l(rnd(), .35) * env(t, .0005, .018) * 1.3 + p(t) * env(t, .002, .05) * .35); },
  throw: () => { const l = low(); return make(.3, t => l(rnd(), .08 + .25 * Math.sin(Math.PI * t / .3)) * Math.sin(Math.PI * t / .3)); },
  bounce: () => { const o = tone(1); return make(.14, t => o(t, 170 + 180 * Math.exp(-t / .01)) * env(t, .001, .03)); },
  crate: () => { const l = low(), o = tone(140); return make(.4, t => l(rnd(), .35) * env(t, .001, .05) * 1.6 + o(t) * env(t, .002, .05) + (Math.abs(rnd()) > .97 ? rnd() : 0) * env(t, .02, .12)); },
  shell: () => { const o = tone(4200), p = tone(6100); return make(.22, t => (o(t) + p(t) * .5) * (env(t % .09, .0004, .012)) * Math.exp(-t / .09)); },
  out: () => { const l = low(), o = tone(1400); return make(.12, t => l(rnd(), .4) * env(t, .0005, .012) + o(t) * env(t, .0005, .01)); },
  in: () => { const l = low(), o = tone(320); return make(.16, t => l(rnd(), .5) * env(t, .0005, .016) * 1.4 + o(t) * env(t, .0005, .03)); },
  rack: () => { const l = low(); return make(.3, t => l(rnd(), .5) * (env(t, .001, .02) + (t > .12 ? env(t - .12, .001, .028) * 1.3 : 0))); },
  empty: () => { const o = tone(2600); return make(.05, t => o(t) * env(t, .0004, .006)); },
  tap: () => { const o = tone(1750), l = low(); return make(.06, t => o(t) * env(t, .0004, .006) * .5 + l(rnd(), .45) * env(t, .0004, .009)); },
  back: () => { const o = tone(1); return make(.09, t => o(t, 300 + 120 * Math.exp(-t / .02)) * env(t, .001, .02)); },
  step: () => { const l = low(), m = low(); return make(.13, t => l(rnd(), .16) * env(t, .003, .018) * 1.6 + m(rnd(), .5) * env(t - .03 > 0 ? t - .03 : 0, .004, .012) * .35); },
  land: () => { const l = low(), o = tone(1); return make(.2, t => l(rnd(), .14) * env(t, .002, .035) * 1.8 + o(t, 60 + 60 * Math.exp(-t / .02)) * env(t, .002, .04)); },
  whistle: () => { const o = [1, 2, 3, 4, 5].map(() => tone(1)), l = low(); return make(2.1, t => { let v = 0; const f = [311, 370, 466, 622, 740]; for (let i = 0; i < 5; i++) { const w = o[i](t, f[i] * (1 - .02 * Math.exp(-t / .08))); v += Math.tanh(w * 2.4) * (.3 - i * .035); } const g = Math.min(1, t / .06) * Math.min(1, (2.1 - t) / .5) * (t > .62 && t < .78 ? .12 : 1); return l(v + rnd() * .05, .34) * g; }, .8); },
  clack: () => { const l = low(), m = low(), o = tone(92); return make(.42, t => { let v = 0; for (const d of [0, .13]) { const u = t - d; if (u > 0) v += l(rnd(), .3) * env(u, .001, .016) * 1.4 + m(rnd(), .06) * env(u, .002, .05) * 1.8 + o(u) * env(u, .002, .045) * .8; } return v; }); },
  horn: () => { const a = tone(1), b = tone(1), l = low(); return make(.42, t => { const f = 415 * (1 - .04 * Math.exp(-t / .03)); return l((a(t, f) > 0 ? 1 : -1) * .6 + (b(t, f * 1.26) > 0 ? 1 : -1) * .45, .3) * Math.min(1, t / .01) * Math.min(1, (.42 - t) / .04); }, .7); },
  siren: () => { const a = tone(1), b = tone(1), l = low(); return make(1.2, t => { const f = 690 + 330 * Math.sin(t / 1.2 * 6.2832 - 1.57); return l(Math.tanh(a(t, f) * 2.2) * .6 + b(t, f * 2.01) * .22, .42) * Math.min(1, t / .02) * Math.min(1, (1.2 - t) / .02); }, .8); },
  crash: () => { const l = low(), m = tone(510), n = tone(830); return make(.6, t => l(rnd(), .4) * env(t, .001, .06) * 1.8 + (m(t) + n(t) * .6) * env(t, .002, .09) * .5 + (Math.abs(rnd()) > .95 ? rnd() : 0) * env(t, .03, .16)); },
  skid: () => { const l = low(), a = tone(1), b = tone(1); return make(.42, t => { const w = 1 + .05 * Math.sin(t * 90) + .03 * Math.sin(t * 217), n = l(rnd(), .35); return (a(t, 760 * w + n * 160) * .4 + b(t, 1130 * w + n * 220) * .28 + n * .5) * Math.min(1, t / .05) * Math.min(1, (.42 - t) / .14); }); },
  splash: () => { const l = low(); return make(.8, t => l(rnd(), .1 + .3 * Math.exp(-t / .1)) * env(t, .01, .18) * 1.6); },
  beep: () => { const o = tone(880); return make(.14, t => o(t) * env(t, .003, .05)); },
};
const VOL = { hit:.4, head:.5, kill:.4, drone:.18, laser:.4, tap:.3, back:.3, beep:.35, shell:.12, empty:.6, out:.7, in:.75, rack:.75, cluck:.5, crow:.6, bounce:.5, throw:.5, step:.16, land:.35, horn:.22, siren:.3, whistle:.5, clack:.45, crash:.5, skid:.4, splash:.5, wave:.85, respawn:.6, streak:.6, dead:.9, win:.95, lose:.95, go:.9, intro:.95, sting:.8, firework:.9 };
const CUES = ['boom', 'firework', 'empty', 'wave', 'win', 'lose', 'dead', 'streak', 'respawn', 'go'];
/** Hands: which magazine and bolt each kind of gun has, and how fast the recording runs. */
const HANDS = { Pistol:['pistol', 'pistol', 1], SMG:['rifle', 'pistol', 1.12], Revolver:['pistol', 'pistol', .88], Assault:['rifle', 'rifle', 1], Burst:['rifle', 'rifle', 1.07], Shotgun:['heavy', 'pump', 1], Sniper:['heavy', 'heavy', 1], LMG:['heavy', 'rifle', .86], Fireworks:['tube', 'heavy', .92], Chicken:['tube', 'pump', 1.06] };
/** With a silencer: which recording, and its speed. */
const QUIET = { podi9:['light', 1], loku50:['rifle', .92], bambara:['light', 1.1], klb56:['rifle', 1], thunpara:['rifle', 1.09], mama12:['heavy', .96], peek:['heavy', 1.06], kadala:['rifle', .88], ginikeli:['heavy', .86], kukula:['heavy', .9] };
/** Guns you work by hand after each shot: seconds until the pump or bolt. */
const PUMP = { mama12:.36, peek:.62 };
const LOOP = 17.98;                                                       // seconds in the music loop, set in scripts/make-theme.py
const handFile = (g, what) => `${what}_${(HANDS[g.cls] || HANDS.Assault)[what === 'rack' ? 1 : 0]}`;
const gunFile = g => g.quiet ? `q_${QUIET[g.id][0]}` : `g_${g.id}`;

export function createAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const tunes = {}; let ctx = null, master = null, sfx = null, on = true, music = null, want = 0, motor = null, air = null, pour = null, lanka = false, clip = null, clipEnd = -99, held = null, side = 1, waiting = false, show = null;
  const bufs = new Map(), last = new Map(), asked = new Map(), voices = [];
  const buffer = (key, fn) => {
    let b = bufs.get(key); if (b) return b;
    const d = fn(); b = ctx.createBuffer(1, d.length, R); b.copyToChannel(d, 0); bufs.set(key, b); return b;
  };
  // The music is downloaded and unpacked before the first touch, so it starts with the touch and not seconds later.
  const early = (async () => {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return;
    try { const o = new O(2, 1, 44100); await Promise.all(['opening', 'theme', 'sting'].map(async n => { const r = await fetch(`/snd/${n}.mp3`); if (!r.ok) return; const raw = await r.arrayBuffer(); bufs.set(`f:${n}`, await new Promise((ok, no) => o.decodeAudioData(raw, ok, no))); })); } catch {}
  })();
  /** Downloads one recording once. b.lead is the silence mp3 puts in front, which we skip so shots are instant. */
  const load = (name, path = `/snd/${name}.mp3?v=2`, key = `f:${name}`) => {
    if (!ctx) return Promise.resolve(); if (asked.has(key)) return asked.get(key);
    const p = (async () => {
      try {
        const r = await fetch(path); if (!r.ok) throw 0; const raw = await r.arrayBuffer(), b = await new Promise((ok, no) => ctx.decodeAudioData(raw, ok, no));
        const d = b.getChannelData(0); let i = 0; const top = Math.min(d.length, b.sampleRate * .12); while (i < top && Math.abs(d[i]) < .02) i++; b.lead = i < top ? Math.max(0, i / b.sampleRate - .001) : 0; bufs.set(key, b);
      } catch { asked.delete(key); }                                        // a missing file: the sound made by code plays
    })();
    asked.set(key, p); return p;
  };
  const emit = (b, { volume = 1, rate = 1, pan = 0, wait = 0 } = {}) => {
    const s = ctx.createBufferSource(), g = ctx.createGain(), at = ctx.currentTime + wait; s.buffer = b; s.playbackRate.value = rate; g.gain.value = volume;
    s.connect(g); let end = g;
    if (pan && ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(end); }
    end.connect(sfx); s.start(at, b.lead || 0); return { s, g };
  };
  const ready = () => ctx && on && ctx.state === 'running';
  /** Guns and blasts step back while a Lanka clip talks, then return. */
  const duck = v => { sfx.gain.setTargetAtTime(v, ctx.currentTime, v < 1 ? .03 : .18); if (music) music.g.gain.setTargetAtTime(want * (v < 1 ? .35 : 1), ctx.currentTime, v < 1 ? .05 : .3); };
  const api = {
    /** Call inside a tap. iPhones stay silent until then. */
    unlock() {
      try {
        if (!ctx) {
          if (!AC) return;
          if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch {}
          ctx = new AC({ latencyHint:'interactive' }); const c = ctx.createDynamicsCompressor();
          c.threshold.value = -12; c.ratio.value = 5; c.attack.value = .003; c.release.value = .14;
          master = ctx.createGain(); master.gain.value = .95; master.connect(c); c.connect(ctx.destination); sfx = ctx.createGain(); sfx.connect(master);
        }
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      } catch {}
    },
    /** Load the recordings and build the small sounds ahead of time, so the first shot does not stutter. */
    async warm(guns = [], report = () => {}) {
      if (!ctx) return; const files = new Set(CUES);
      for (const g of guns) { files.add(gunFile(g)); for (const w of ['out', 'in', 'rack']) files.add(handFile(g, w)); }
      const names = Object.keys(SOUNDS), all = names.length + files.size; let i = 0; const got = Promise.all([...files].map(f => load(f).then(() => report(++i / all))));
      for (const n of names) { buffer(n, SOUNDS[n]); report(++i / all); if (i % 4 === 0) await new Promise(r => setTimeout(r)); }
      await Promise.race([got, new Promise(r => setTimeout(r, 9000))]);     // slow internet must not stop the game
      for (const g of guns) if (!bufs.has(`f:${gunFile(g)}`)) buffer(`g:${g.id}:${g.quiet}`, () => gunSound(g));
    },
    play(name, o = {}) {
      if (!ready()) return; let b = bufs.get(`f:${name}`), rate = o.rate ?? 1;
      if (held && (name === 'out' || name === 'in' || name === 'rack')) { b = bufs.get(`f:${handFile(held, name)}`); rate *= (HANDS[held.cls] || HANDS.Assault)[2]; }
      if (!b && !SOUNDS[name]) { load(name); return; }
      const t = ctx.currentTime; if (t - (last.get(name) ?? -1) < .03) return; last.set(name, t);
      emit(b || buffer(name, SOUNDS[name]), { ...o, rate, volume:(o.volume ?? 1) * (VOL[name] ?? 1) });
    },
    /** One recorded footstep: six on the street, six in dry leaves (public/snd/steps.mp3, .4 s each). Never the same one twice in a row. */
    step(leaves, volume = 1) {
      if (!ready()) return; const b = bufs.get('f:steps'); if (!b) { load('steps'); if (volume) api.play('step', { volume }); return; } if (!volume) return;
      const was = last.get('foot'); let i = Math.random() * 6 | 0; if (i === was) i = (i + 1 + (Math.random() * 5 | 0)) % 6; last.set('foot', i); side = -side;
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = .95 + Math.random() * .1; g.gain.value = volume * (.88 + Math.random() * .2); s.connect(g); let end = g;
      if (ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = side * .12; g.connect(end); } end.connect(sfx); s.start(ctx.currentTime, (b.lead || 0) + (i + (leaves ? 6 : 0)) * .4, .37);
    },
    /** The gun in the hands: reload sounds follow it. */
    hold(g) { held = g; },
    /** In the armory: hear the gun you just picked. */
    async try(g) { held = g; if (!ctx) return; await Promise.all([load(gunFile(g)), load(handFile(g, 'rack'))]); if (held !== g) return; api.play('rack', { volume:.8 }); if (bufs.has(`f:${gunFile(g)}`)) api.gun(g, .5, true); },
    /** Lanka mode on or off. The clips are only downloaded when it is on. */
    async lanka(v) {
      lanka = !!v; if (!lanka) { api.hush(); return; } if (!ctx) return;
      await Promise.all([...new Set(Object.values(CLIPS).flat())].map(async n => {
        await load(n, `/lanka/${n}.mp3?v=2`, `c:${n}`);
      }));
    },
    hush() { if (clip) { const c = clip; clip = null; try { c.g.gain.setTargetAtTime(0, ctx.currentTime, .04); c.s.stop(ctx.currentTime + .2); } catch {} duck(1); } },
    /** Plays one clip for this moment. False when the mode is off or it is not the time for one. */
    meme(what) {
      if (!lanka || !ready()) return false; const [rank, quiet] = RULES[what], t = ctx.currentTime, all = CLIPS[what].filter(n => bufs.has(`c:${n}`));
      if (!all.length) return false; if (clip ? rank <= clip.rank : t - clipEnd < quiet) return false;
      const fresh = all.filter(n => n !== last.get('clip')), from = fresh.length ? fresh : all, n = from[Math.random() * from.length | 0]; last.set('clip', n); api.hush();
      const s = ctx.createBufferSource(), g = ctx.createGain(), me = { s, g, rank }; s.buffer = bufs.get(`c:${n}`); g.gain.value = .78; s.connect(g); g.connect(master); clip = me;
      s.onended = () => { if (clip === me) { clip = null; clipEnd = ctx.currentTime; duck(1); } };
      s.start(ctx.currentTime + (rank < 2 ? .14 : .05), s.buffer.lead || 0); duck(.42); return true;      // the shot lands first, then the clip answers
    },
    gun(g, volume = 1, later = false, pan = 0) {
      if (!ready()) return; const b = bufs.get(`f:${gunFile(g)}`), k = g.quiet && b ? QUIET[g.id][1] : 1;
      if (!b) load(gunFile(g));
      const v = emit(b || buffer(`g:${g.id}:${g.quiet}`, () => gunSound(g)), { volume:volume * (g.quiet ? .75 : .85) * (.92 + Math.random() * .08), rate:k * (.975 + Math.random() * .05), wait:later ? .45 : 0, pan });
      voices.push(v); if (voices.length > 7) { const o = voices.shift(), t = ctx.currentTime; try { o.g.gain.setTargetAtTime(0, t, .03); o.s.stop(t + .2); } catch {} }      // old echoes make room in full auto
      const pump = bufs.get(`f:${handFile(g, 'rack')}`); if (PUMP[g.id] && pump && !later) emit(pump, { volume:.5, wait:PUMP[g.id] });
    },
    /** The sound of the opening, in step with the pictures. null stops it. */
    trailer(go) {
      if (!ctx) return; const t = ctx.currentTime; if (show) { show.g.gain.setTargetAtTime(0, t, .06); show.s.stop(t + .4); show = null; } if (!go || !on) return;
      if (music) { const m = music; music = null; m.g.gain.setTargetAtTime(0, t, .02); m.s.stop(t + .2); } want = 0;
      const b = bufs.get('f:opening'); if (!b) return api.music(1);
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.connect(g); g.connect(master); s.start(t); show = { s, g };
    },
    get early() { return early; },
    /** Music loop for the menus and loading. level 0..1, or false to stop. It starts as soon as a tap allows sound. */
    music(level) {
      want = level || 0; if (!ctx) return; const t = ctx.currentTime;
      if (!want || !on) { if (music) { const m = music; music = null; m.g.gain.setTargetAtTime(0, t, .22); m.s.stop(t + 1.3); } return; }
      if (music) { music.g.gain.setTargetAtTime(want, t, .4); return; }
      const b = bufs.get('f:theme'); if (!b) { if (!waiting) { waiting = true; early.then(() => bufs.has('f:theme') || load('theme')).then(() => { waiting = false; if (bufs.has('f:theme') && want && !music) api.music(want); }); } return; }
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + LOOP; g.gain.value = 0; g.gain.setTargetAtTime(want, t, .03);
      s.connect(g); g.connect(master); s.start(t, .15); music = { s, g };
    },
    /** The three-wheeler: a small one-cylinder engine. speed 0..1, or null to switch it off. */
    engine(speed, kind = 'tuk') {
      if (!ready() || speed == null) { if (motor) { const m = motor; motor = null; const t = ctx.currentTime; m.g.gain.setTargetAtTime(0, t, .12); m.a.stop(t + .8); m.b.stop(t + .8); m.n.stop(t + .8); } return; }
      const t = ctx.currentTime; if (!motor) {
        const a = ctx.createOscillator(), b = ctx.createOscillator(), n = ctx.createBufferSource(), chop = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain(), k = ctx.createGain(); a.type = 'sawtooth'; b.type = 'square'; n.buffer = buffer('noise', () => make(1.5, () => rnd())); n.loop = true; k.gain.value = .35; chop.gain.value = .5; f.type = 'lowpass'; f.Q.value = 1.2; g.gain.value = 0;
        b.connect(chop.gain); a.connect(chop); n.connect(k); k.connect(chop); chop.connect(f); f.connect(g); g.connect(sfx); a.start(); b.start(); n.start(); motor = { a, b, n, f, g };
      }
      const [low, more, cut, loud] = { tuk:[24, 46, 420, .1], scooter:[38, 78, 620, .075], jeep:[19, 40, 300, .13], boat:[26, 58, 340, .13], bus:[13, 24, 210, .15], plane:[36, 40, 380, .15], super:[30, 118, 640, .12], electric:[46, 150, 300, .05], bike:[42, 150, 820, .09], jet:[88, 64, 1300, .13], heli:[11, 3.5, 330, .26], yacht:[13, 14, 190, .17], speedboat:[30, 78, 460, .13], train:[9, 17, 170, .24] }[kind] || [24, 46, 420, .1], r = low + speed * more; motor.a.frequency.setTargetAtTime(r * 2, t, .08); motor.b.frequency.setTargetAtTime(r, t, .08); motor.f.frequency.setTargetAtTime(cut + speed * cut * 3.5, t, .1); motor.g.gain.setTargetAtTime(loud * (1 + speed), t, .1);
    },
    /** Music that belongs to a place: 'club' (124 beats a minute) or 'piano'. level 0 stops it. cut: how much of it comes through a wall, in Hz. */
    tune(name, level, cut = 18000) {
      const q = tunes[name] ||= {}; if (!ready() || !level) { if (q.s) { const { s, g } = q; q.s = null; g.gain.setTargetAtTime(0, ctx.currentTime, .15); s.stop(ctx.currentTime + 1); } return; }
      const b = bufs.get(`f:${name}`), t = ctx.currentTime; if (!b) { load(name); return; }
      if (!q.s) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = .15; s.loopEnd = name === 'club' ? .15 + 32 * 60 / 124 : b.duration - .05; f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(master); s.start(t, .15); Object.assign(q, { s, f, g, at:t, level:-1, cut }); }
      if (Math.abs(level - q.level) > .01) { q.level = level; q.g.gain.setTargetAtTime(level, t, .25); } if (Math.abs(cut - q.cut) > cut * .03) { q.cut = cut; q.f.frequency.setTargetAtTime(cut, t, .2); }
    },
    /** Where the club music is, in beats, or null when it is silent. */
    get beat() { const q = tunes.club; return q?.s ? (ctx.currentTime - q.at) * 124 / 60 : null; },
    /** Air around you: wind always, birds and insects in the trees, far engines and voices in town. wild, wind, busy 0..1. null stops it. */
    air(wild, wind = .4, busy = 0) {
      if (!ready() || wild == null) { if (air) { const m = air, t = ctx.currentTime; air = null; m.g.gain.setTargetAtTime(0, t, .2); m.n.stop(t + 1.2); m.i.stop(t + 1.2); m.h.stop(t + 1.2); m.c.stop(t + 1.2); } return; }
      const t = ctx.currentTime; if (!air) {
        const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), w = ctx.createGain(), i = ctx.createBufferSource(), ig = ctx.createGain(); n.buffer = buffer('noise', () => make(1.5, () => rnd())); n.loop = true; n.playbackRate.value = .6; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = 1; w.gain.value = 0; ig.gain.value = 0;
        i.buffer = buffer('insects', () => { const o = tone(4350), p = tone(4720); return make(2.4, t => (o(t) * Math.max(0, Math.sin(t * 6.2832 * 27.5)) + p(t) * .7 * Math.max(0, Math.sin(t * 6.2832 * 35))) * (.55 + .45 * Math.sin(t * 6.2832 / 2.4 * 2)), .5); }); i.loop = true;
        n.connect(f); f.connect(w); w.connect(g); i.connect(ig); ig.connect(g); g.connect(sfx); n.start(); i.start();
        // the hum of many engines, and a crowd: a few low voices that come and go
        const h = ctx.createBufferSource(), hg = ctx.createGain(), c = ctx.createBufferSource(), cg = ctx.createGain(); hg.gain.value = cg.gain.value = 0;
        h.buffer = buffer('hum', () => { const l = low(), m = low(); return make(3, t => { let s = 0; for (const [q, a] of [[54, 1], [81, .7], [67.2, .8], [108.4, .4]]) s += a * Math.sin(6.2832 * (q * t + .6 * Math.sin(6.2832 * .2 * t * (q > 60 ? 2 : 1)))) * (.6 + .4 * Math.sin(6.2832 * t * .4 + q)); return s * .3 + l(m(rnd(), .09), .09) * 2.6; }, .5); }); h.loop = true;
        c.buffer = buffer('voices', () => { const v = Array.from({ length:6 }, (_, k) => ({ p:104 + k * 17.4, o:k * 2.1, f:380 + k * 130, l:low(), r:3 + k % 4 })); return make(3, t => { let s = 0; for (const q of v) { const on = Math.max(0, Math.sin(6.2832 * t * q.r / 6 * 3 + q.o)) * Math.max(0, Math.sin(6.2832 * t * (1 + q.r % 3) / 6 + q.o * 1.7)), x = (t * q.p * (1 + .03 * Math.sin(6.2832 * t * q.r / 3)) + q.o) % 1; s += q.l((x < .3 ? 1 - x * 3 : 0) * Math.sin(6.2832 * q.f * t), .25) * on; } return s; }, .5); }); c.loop = true;
        h.connect(hg); hg.connect(g); c.connect(cg); cg.connect(g); h.start(); c.start(); air = { n, i, f, w, ig, g, h, hg, c, cg, next:t + 1 };
      }
      air.w.gain.setTargetAtTime(.05 + wind * .1, t, .5); air.f.frequency.setTargetAtTime(260 + wind * 420, t, .6); air.ig.gain.setTargetAtTime(.022 * wild, t, 1); air.hg.gain.setTargetAtTime(.13 * busy, t, .8); air.cg.gain.setTargetAtTime(.055 * busy, t, .8);
      if (t > air.next) { air.next = t + 1.2 + Math.random() * (6 - 4 * wild); const k = Math.random() * 3 | 0; emit(buffer(`bird${k}`, () => { const o = tone(1); return make(.7, t => { const n = [4, 2, 6][k], u = t / .7 * n, s = u % 1; return s < .62 ? o(t, [2900, 1750, 3600][k] + [900, 420, -700][k] * Math.sin(s * 5) + (Math.floor(u) % 2) * 180) * Math.sin(s / .62 * Math.PI) : 0; }, .5); }), { volume:.05 + .07 * wild, pan:Math.random() * 1.6 - .8, rate:.9 + Math.random() * .25 }); }
    },
    /** Rain on the ground, waves on the shore. All 0..1. */
    rain(v = 0, roof = 0, sea = 0) {
      if (!ready() || v < .02 && sea < .02) { if (pour) { const m = pour, t = ctx.currentTime; pour = null; m.g.gain.setTargetAtTime(0, t, .4); for (const k of ['n', 'l', 's', 'o']) m[k].stop(t + 2); } return; }
      const t = ctx.currentTime; if (!pour) {
        const n = ctx.createBufferSource(), l = ctx.createBufferSource(), s = ctx.createBufferSource(), h = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), f = ctx.createBiquadFilter(), sf = ctx.createBiquadFilter(), a = ctx.createGain(), b = ctx.createGain(), c = ctx.createGain(), g = ctx.createGain(), o = ctx.createOscillator(), og = ctx.createGain(), buf = buffer('hiss', () => make(3, () => rnd()));
        n.buffer = l.buffer = s.buffer = buf; n.loop = l.loop = s.loop = true; l.playbackRate.value = .37; s.playbackRate.value = .7; hp.type = 'highpass'; hp.frequency.value = 900; h.type = 'lowpass'; h.frequency.value = 6500; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .6; sf.type = 'lowpass'; sf.frequency.value = 700; a.gain.value = b.gain.value = c.gain.value = 0; g.gain.value = 1; o.frequency.value = .135; og.gain.value = 0;
        n.connect(hp); hp.connect(h); h.connect(a); a.connect(g); l.connect(f); f.connect(b); b.connect(g); s.connect(sf); sf.connect(c); c.connect(g); o.connect(og); og.connect(c.gain); g.connect(sfx); n.start(); l.start(t, 1.1); s.start(t, 2); o.start(); pour = { n, l, s, o, og, h, a, b, c, g };
      }
      pour.a.gain.setTargetAtTime(.075 * v * (roof ? .45 : 1), t, .5); pour.h.frequency.setTargetAtTime(roof ? 1700 : 6500, t, .4); pour.b.gain.setTargetAtTime(.16 * v * (roof ? 1.7 : .8), t, .5); pour.c.gain.setTargetAtTime(.17 * sea, t, .6); pour.og.gain.setTargetAtTime(.11 * sea, t, .6);
    },
    thunder() { if (ready()) emit(buffer('thunder', () => { const l = low(), m = low(), q = low(); return make(4.2, t => { const r = m(l(rnd(), .05), .05), c = q(rnd(), .3); return r * 9 * (Math.exp(-t * .9) * (.6 + .4 * Math.sin(t * 9 + Math.sin(t * 23) * 2)) + .5 * Math.exp(-((t - 1.5) ** 2) * 3)) * Math.min(1, t * 9) + c * .5 * Math.exp(-t * 7); }, .8); }), { volume:.55, pan:Math.random() * 1.2 - .6, rate:.8 + Math.random() * .3 }); },
    get on() { return on; },
    set(v) { on = v; if (!v) { api.hush(); for (const n in tunes) api.tune(n, 0); const w = want; api.music(false); want = w; } else if (want) api.music(want); },
    /** For tests. */
    get state() { return { files:[...bufs.keys()], music:!!music, trailer:!!show, want, ctx:ctx?.state, clip:!!clip }; },
  };
  document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend().catch(() => {}) : ctx.resume().catch(() => {}); });
  return api;
}
