// Every sound is made by code, so there is nothing to download and no licence to check.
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
  const { f, d, n, whistle, cluck } = g.snd, quiet = g.quiet, len = quiet ? d * 1.6 + .08 : d * 3 + .35;
  const l1 = low(), l2 = low(), l3 = low(), thump = tone(f), mech = tone(2300), wh = tone(900), ck = tone(500);
  return make(len, t => {
    const w = rnd();
    let s = l1(w, quiet ? .16 : .75 * Math.exp(-t / (d * .7)) + .06) * env(t, .0006, d * .5) * n * (quiet ? .8 : 2);
    s += thump(t, f * .35 + f * 1.3 * Math.exp(-t / .022)) * env(t, .001, d * .75) * (quiet ? .35 : 1.5);
    s += l2(w, .07) * env(t, .012, d * 1.5) * (quiet ? .2 : 1.8);
    if (!quiet) s += l3(rnd(), .025) * env(t, .08, .22) * 1.5;                 // the street answering back
    if (t > .045) s += mech(t) * env(t - .045, .0005, .006) * .22;
    if (whistle) s += wh(t, 700 + 1500 * t / len) * env(t, .05, .4) * .35;
    if (cluck) s += ck(t, 420 + 500 * Math.sin(t * 40)) * env(t, .008, .07) * 1.2;
    return s;
  }, quiet ? .4 : .95);
}
const boom = (len, body, crack) => () => { const a = low(), b = low(), o = tone(60); return make(len, t => a(rnd(), .5 * Math.exp(-t / .12) + .02) * env(t, .002, .35) * crack + b(rnd(), .02) * env(t, .02, len * .35) * 5 * body + o(t, 30 + 90 * Math.exp(-t / .06)) * env(t, .002, .28) * 1.6); };
const SOUNDS = {
  boom: boom(1.8, 1, 2.2),
  firework: () => { const a = low(), o = tone(1); return make(1.9, t => t < .55 ? o(t, 600 + 2400 * t) * .35 * env(t, .03, .5) : a(rnd(), .55) * env(t - .55, .002, .16) * 2 + (Math.abs(rnd()) > .985 ? rnd() * 1.4 : 0) * env(t - .7, .1, .5)); },
  cluck: () => { const o = tone(1), l = low(); return make(.34, t => { const u = t < .12 ? t : t - .13, e = u < 0 ? 0 : env(u, .008, t < .12 ? .03 : .07); const p = o(t, (t < .12 ? 520 : 760) + 240 * Math.sin(u * 30)); return l(Math.sign(p) * .4 + p, .5) * e; }); },
  crow: () => { const o = tone(1), v = tone(27), l = low(); return make(1.6, t => { const f = t < .18 ? 520 : t < .34 ? 700 : t < .6 ? 620 : 930 - 420 * Math.max(0, t - 1); const gate = (t > .16 && t < .2) || (t > .33 && t < .38) || (t > .58 && t < .63) ? .1 : 1; const p = o(t, f * (1 + .02 * v(t))); return l((p > 0 ? 1 : -1) * .5 + p * .6 + rnd() * .1, .42) * gate * Math.min(1, t * 30) * (t > 1.2 ? (1.6 - t) / .4 : 1); }); },
  drone: () => { const a = tone(118), b = tone(121.5), c = tone(236); return make(.9, t => (Math.sign(a(t)) * .4 + Math.sign(b(t)) * .4 + c(t) * .4) * Math.sin(Math.PI * t / .9)); },
  laser: () => { const o = tone(1); return make(.28, t => Math.sign(o(t, 260 + 1700 * Math.exp(-t / .06))) * env(t, .002, .08)); },
  hurt: () => { const o = tone(1), l = low(); return make(.3, t => o(t, 55 + 130 * Math.exp(-t / .03)) * env(t, .002, .09) * 1.6 + l(rnd(), .2) * env(t, .001, .03) * 2); },
  hit: () => { const o = tone(1900), l = low(); return make(.09, t => o(t) * env(t, .0005, .014) + l(rnd(), .6) * env(t, .0005, .006)); },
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
  tap: () => { const o = tone(1); return make(.07, t => o(t, 420 + 260 * Math.exp(-t / .008)) * env(t, .001, .016)); },
  back: () => { const o = tone(1); return make(.09, t => o(t, 300 + 120 * Math.exp(-t / .02)) * env(t, .001, .02)); },
  respawn: () => { const o = tone(1); return make(.6, t => o(t, 330 * 2 ** (Math.floor(t / .1) * 4 / 12)) * env(t % .1, .004, .09) * (1 - t / .6)); },
  beep: () => { const o = tone(880); return make(.14, t => o(t) * env(t, .003, .05)); },
  wave: () => { const l = low(), o = tone(1); let hit = [0, .16, .32, .4, .56]; return make(.95, t => { let s = 0; for (const h of hit) if (t >= h) s += env(t - h, .001, .05) * (o(t, 110 + 150 * Math.exp(-(t - h) / .02)) + l(rnd(), .4) * .6); return s; }); }, // a little rabana roll
};
const VOL = { hit:.45, head:.5, kill:.4, drone:.18, laser:.4, tap:.3, back:.3, beep:.35, shell:.12, empty:.4, out:.5, in:.6, rack:.6, cluck:.6, crow:.6, bounce:.5, throw:.5, wave:.8, respawn:.35 };

export function createAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, on = true, music = null, lanka = false, clip = null, clipEnd = -99; const bufs = new Map(), last = new Map();
  const buffer = (key, fn) => {
    let b = bufs.get(key); if (b) return b;
    const d = fn(); b = ctx.createBuffer(1, d.length, R); b.copyToChannel(d, 0); bufs.set(key, b); return b;
  };
  const emit = (b, { volume = 1, rate = 1, pan = 0 } = {}) => {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = volume;
    s.connect(g); let end = g;
    if (pan && ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(end); }
    end.connect(master); s.start();
  };
  const ready = () => ctx && on && ctx.state === 'running';
  const api = {
    /** Call inside a tap. iPhones stay silent until then. */
    unlock() {
      try {
        if (!ctx) {
          if (!AC) return;
          if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch {}
          ctx = new AC({ latencyHint:'interactive' }); const c = ctx.createDynamicsCompressor();
          c.threshold.value = -14; c.ratio.value = 6; c.attack.value = .002; c.release.value = .12;
          master = ctx.createGain(); master.gain.value = .9; master.connect(c); c.connect(ctx.destination);
        }
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      } catch {}
    },
    /** Build the sounds ahead of time so the first shot does not stutter. */
    async warm(guns = [], report = () => {}) {
      if (!ctx) return; const names = Object.keys(SOUNDS), all = names.length + guns.length; let i = 0;
      for (const n of names) { buffer(n, SOUNDS[n]); report(++i / all); if (i % 4 === 0) await new Promise(r => setTimeout(r)); }
      for (const g of guns) { buffer(`g:${g.id}:${g.quiet}`, () => gunSound(g)); report(++i / all); await new Promise(r => setTimeout(r)); }
    },
    play(name, o = {}) {
      if (!ready() || !SOUNDS[name]) return;
      const t = ctx.currentTime; if (t - (last.get(name) ?? -1) < .03) return; last.set(name, t);
      emit(buffer(name, SOUNDS[name]), { ...o, volume:(o.volume ?? 1) * (VOL[name] ?? 1) });
    },
    /** Lanka mode on or off. The clips are only downloaded when it is on. */
    async lanka(v) {
      lanka = !!v; if (!lanka) { api.hush(); return; } if (!ctx) return;
      await Promise.all([...new Set(Object.values(CLIPS).flat())].map(async n => {
        const key = `c:${n}`; if (bufs.has(key)) return;
        try { const r = await fetch(`/lanka/${n}.mp3`); if (!r.ok) return; const raw = await r.arrayBuffer(); bufs.set(key, await new Promise((ok, no) => ctx.decodeAudioData(raw, ok, no))); } catch {}      // a missing clip: the normal sounds go on
      }));
    },
    hush() { if (clip) { try { clip.s.stop(); } catch {} clip = null; } },
    /** Plays one clip for this moment. False when the mode is off or it is not the time for one. */
    meme(what) {
      if (!lanka || !ready()) return false; const [rank, quiet] = RULES[what], t = ctx.currentTime, all = CLIPS[what].filter(n => bufs.has(`c:${n}`));
      if (!all.length) return false; if (clip ? rank <= clip.rank : t - clipEnd < quiet) return false;
      const fresh = all.filter(n => n !== last.get('clip')), from = fresh.length ? fresh : all, n = from[Math.random() * from.length | 0]; last.set('clip', n); api.hush();
      const s = ctx.createBufferSource(), g = ctx.createGain(), me = { s, rank }; s.buffer = bufs.get(`c:${n}`); g.gain.value = .9; s.connect(g); g.connect(master); clip = me;
      s.onended = () => { if (clip === me) { clip = null; clipEnd = ctx.currentTime; } }; s.start(); return true;
    },
    gun(g) { if (ready()) emit(buffer(`g:${g.id}:${g.quiet}`, () => gunSound(g)), { volume:g.quiet ? .5 : .85, rate:.96 + Math.random() * .08 }); },
    /** Phone voice as the announcer. */
    say(text) {
      if (!on || !window.speechSynthesis) return;
      try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-GB'; u.rate = 1.12; u.pitch = .72; u.volume = .9; speechSynthesis.speak(u); } catch {}
    },
    /** Papare-style drum loop for the loading screen. */
    music(play) {
      if (!ctx) return;
      if (!play) { if (music) { const m = music; music = null; m.g.gain.setTargetAtTime(0, ctx.currentTime, .25); setTimeout(() => m.s.stop(), 1200); } return; }
      if (music || !on) return;
      const beat = 60 / 132, bars = 4, len = beat * 4 * bars;
      const b = buffer('music', () => {
        const kick = [0, .75, 1.5, 2, 2.75, 3.5], slap = [.5, 1, 1.25, 2.25, 2.5, 3, 3.25, 3.75], tune = [0, 0, 3, 5, 7, 5, 3, 0, 0, 0, 3, 5, 10, 7, 5, 3];
        const k = tone(1), s = low(), h = tone(1), h2 = tone(1), sh = low();
        return make(len, t => {
          const bt = (t / beat) % 4, bar = Math.floor(t / beat / 4); let v = 0;
          for (const x of kick) { const u = (bt - x) * beat; if (u >= 0 && u < .3) v += k(t, 58 + 140 * Math.exp(-u / .02)) * env(u, .002, .09) * 1.1; }
          for (const x of slap) { const u = (bt - x) * beat; if (u >= 0 && u < .12) v += s(rnd(), .55) * env(u, .001, .022) * .9; }
          const e = (bt * 4 % 1) / 4 * beat; v += sh(rnd(), .9) * env(e, .001, .012) * .16;
          const i = Math.floor(bt * 2) + (bar % 2) * 8, nu = (bt * 2 % 1) / 2 * beat, f = 293.7 * 2 ** (tune[i] / 12);
          if (bar > 0) v += (Math.sign(h(t, f)) + Math.sign(h2(t, f * 1.006))) * .13 * env(nu, .012, .16);
          return v;
        }, .7);
      });
      const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; src.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(.38, ctx.currentTime, .3);
      src.connect(g); g.connect(master); src.start(); music = { s:src, g };
    },
    get on() { return on; },
    set(v) { on = v; if (!v) { api.hush(); api.music(false); try { speechSynthesis.cancel(); } catch {} } },
  };
  document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend().catch(() => {}) : ctx.resume().catch(() => {}); });
  return api;
}
