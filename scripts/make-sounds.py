#!/usr/bin/env python3
"""Cuts and masters every recorded sound of the game. Needs ffmpeg and numpy.
usage: python3 -I scripts/make-sounds.py <folder with the source mp3 files> <music file> <folder with the raw Lanka clips>
Sources are listed in docs/SOUNDS.md. Everything goes through the same street echo and loudness, so it sounds like one place."""
import subprocess, sys, os, numpy as np
SRC, MUSIC, RAW = sys.argv[1:4]; R = 44100; OUT = 'public/snd'; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(5)
def load(p, ch=1):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', str(ch), '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(r, np.float32).astype(float); return a.reshape(-1, ch).T if ch > 1 else a
def save(name, a, kb=96, folder=OUT):
    a = np.atleast_2d(a); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', str(len(a)), '-i', '-', '-b:a', f'{kb}k', f'{folder}/{name}.mp3'], input=a.T.astype(np.float32).tobytes(), check=True)
def eq(a, lo=0, hi=22050, shelf=None):           # gentle band limits in the frequency domain
    N = len(a) + 16384; f = np.fft.rfftfreq(N, 1 / R) + 1e-6; g = 1 / np.sqrt(1 + (lo / f) ** 4) / np.sqrt(1 + (f / hi) ** 4)
    if shelf: g = g * (1 + (10 ** (shelf[1] / 20) - 1) / (1 + (f / shelf[0]) ** 2))
    return np.fft.irfft(np.fft.rfft(a, N) * g, N)[:len(a)]
def fade(a, out=.15): n = min(len(a), int(out * R)); a = a.copy(); a[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2; return a
def ir(sec, bright, early):                       # street: a few wall slaps, then a dark tail
    n = int(sec * R); t = np.arange(n) / R; h = rng.standard_normal(n) * np.exp(-t * 6.9 / sec) * .035; h = fade(eq(h, 150, bright), sec * .5)
    for ms, g in early: h[int(ms * R / 1000)] += g
    return h
STREET = ir(1.1, 2600, [(23, .22), (41, -.16), (67, .13), (109, .08), (160, .06)])
def conv(a, h): n = len(a) + len(h); N = 1 << (n - 1).bit_length(); return np.fft.irfft(np.fft.rfft(a, N) * np.fft.rfft(h, N), N)[:n]
def space(a, wet): w = conv(a, STREET) * wet * 2.2; w[:len(a)] += a; return w
def pitch(a, k): return np.interp(np.arange(0, len(a) - 1, k), np.arange(len(a)), a)
def loud(a, db, peak=.94):                        # loudest 100 ms at db, then a soft ceiling
    w = int(.1 * R); p = np.convolve(a ** 2, np.ones(w) / w, 'same').max() ** .5; a = a * 10 ** (db / 20) / (p + 1e-9)
    return np.where(np.abs(a) > .6, np.sign(a) * (.6 + (peak - .6) * np.tanh((np.abs(a) - .6) / (peak - .6))), a)
def attack(a, near, back=.06):                    # exact start of the hit near a time
    i = int(max(0, near - back) * R); s = np.abs(a[i:i + int((back + .12) * R)]); return i + max(0, int(np.argmax(s > .22 * s.max())) - 60)
def cut(name, at, sec): a = load(f'{SRC}/{name}.mp3'); i = attack(a, at, .01 if 'burst' in name or 'm249' in name or 'M79' in name else .06); return a[i:i + int(sec * R)]
def punch(n, f, d, g): t = np.arange(n) / R; return np.sin(2 * np.pi * np.cumsum(f * (1 + 2.2 * np.exp(-t / .012))) / R) * np.exp(-t / d) * g * np.minimum(1, t / .0015)

# ---- one recording per gun: file, start, seconds, speed, low punch Hz, decay, amount, echo, level
GUNS = {
 'podi9': ('gse-32-glock_g19_s', .02, .48, 1.0, 95, .05, .35, .30, -13),
 'loku50': ('gse-18-colt_python_s', .02, 1.0, .93, 62, .10, .55, .36, -10),
 'bambara': ('gse-147-Vector_s', .03, .3, 1.04, 110, .035, .3, .22, -14),
 'klb56':   ('ak-47-kalashnikov-firing', .9, .62, 1.0, 78, .06, .45, .26, -12),
 'thunpara': ('gse-24-famas_s', .01, .8, 1.03, 92, .045, .4, .20, -12.5),
 'mama12':  ('shotgun-sound-effect', .31, 1.7, .97, 52, .14, .7, .34, -9),
 'peek': ('gse-9-barrett_m82_a1_s', .05, 1.7, .92, 46, .17, .7, .46, -8.5),
 'kadala': ('gse-28-fn_m249_minimi_s', .01, .5, .94, 66, .06, .5, .24, -11.5),
 'ginikeli': ('gse-78-rpg_s', .05, 1.35, .95, 44, .16, .7, .30, -9.5),
 'kukula': ('gse-175-M79_s', .105, .32, .84, 58, .13, .9, .40, -10.5),
}
def shot(a, k, f, d, g, wet, db, end=.35):
    a = eq(pitch(a, k), 38, 17000); a = fade(a, min(end, len(a) / R * .6)); a = a / np.abs(a).max(); a = a + punch(len(a), f, d, g); return fade(loud(eq(space(a, wet), 32), db), .5)
for n, (f, at, sec, k, hz, d, g, wet, db) in GUNS.items(): save('g_' + n, shot(cut(f, at, sec), k, hz, d, g, wet, db))
q = cut('realistic-gunshot-supressed-sfx', .01, .75)
for n, k, hz, sec in (('light', 1.14, 120, .4), ('rifle', 1.0, 85, .5), ('heavy', .82, 58, .7)): save('q_' + n, shot(eq(q[:int(sec * R)], 0, 7000), k, hz, .04, .35, .14, -19))

# ---- hands: magazine out, magazine in, bolt. Three sets
def hand(f, a, b, db=-17, k=1): x = load(f'{SRC}/{f}.mp3')[int(a * R):int(b * R)]; x = pitch(x, k); x[:200] *= np.linspace(0, 1, 200); return loud(space(fade(eq(x, 120), .05), .12), db)
for n, a in {
 'out_pistol': hand('gse-21-desert_r', .3, .5), 'in_pistol': hand('gse-21-desert_r', .62, .93), 'rack_pistol': hand('gunreload', .74, 1.03, k=1.1),
 'out_rifle': hand('gse-68-mp5_r', .1, .5), 'in_rifle': hand('gse-68-mp5_r', 1.0, 1.45), 'rack_rifle': hand('gse-68-mp5_r', 1.74, 2.2),
 'out_heavy': hand('reloading-weapon1', .24, .56, k=.9), 'in_heavy': hand('reloading-weapon1', .7, 1.05, k=.86), 'rack_heavy': hand('winchester-rifle-loading', .5, .95, k=.94),
 'out_tube': hand('gse-78-rpg_r', .14, .42), 'in_tube': hand('gse-78-rpg_r', .58, 1.2),
 'rack_pump': hand('shotgun-pumping', .03, .54, -15), 'empty': hand('gse-68-mp5_e', .03, .2, -20),
}.items(): save(n, a, 80)

# ---- explosions
b1 = cut('barrel-exploding-soundbible', .01, 2.6); save('boom', fade(loud(space(b1 / np.abs(b1).max() + punch(len(b1), 38, .35, .9), .25), -9), .9))
b2 = cut('loud-explosion', .01, 2.4); save('firework', fade(loud(space(eq(b2, 40, 9000) / np.abs(b2).max() + punch(len(b2), 46, .22, .7), .3), -10), 1.0))

# ---- war orchestra for the short cues: big drum, low brass, strings
def saw(f, t, n=7, det=.006):
    y = np.zeros_like(t)
    for v in range(n): p = rng.random() + f * (1 + det * (v / (n - 1) * 2 - 1)) * t + .0015 * np.sin(2 * np.pi * (4.6 + v * .2) * t); y += 2 * (p % 1) - 1
    return y / n
def note(f, sec, bright, at=.05, rel=.3):
    t = np.arange(int((sec + rel) * R)) / R; y = saw(f, t); e = np.minimum(1, t / at) * np.where(t < sec, 1, np.maximum(0, 1 - (t - sec) / rel)) ** 1.5
    bright *= 2.4; dark = eq(y, 40, bright * .35); return (dark * (1 - e * .7) + eq(y, 40, bright) * e * .7) * e
def drum(f=52, d=.32, g=1): t = np.arange(int(1.3 * R)) / R; s = eq(rng.standard_normal(len(t)), 120, 3600) * np.exp(-t / .05); return g * (np.sin(2 * np.pi * np.cumsum(f * (1 + 1.6 * np.exp(-t / .02))) / R) * np.exp(-t / d) + 1.3 * s + .35 * np.sin(2 * np.pi * np.cumsum(f * 3.1 * (1 + .5 * np.exp(-t / .03))) / R) * np.exp(-t / .12))
HALL = ir(2.4, 3800, [(31, .2), (57, .14), (90, .1)])
def score(sec, parts):
    y = np.zeros(int((sec + 3) * R))
    for at, a in parts: i = int(at * R); y[i:i + len(a)] += a[:len(y) - i]
    w = conv(y, HALL); w[:len(y)] = w[:len(y)] * .8 + y; return w[:int((sec + 1.6) * R)]
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
chord = lambda ms, sec, br, g=1, at=.05: sum(note(hz(m), sec, br, at) for m in ms) / len(ms) * g * 1.6
CUES = {   # all in D, like a film trailer: short, dark, no jokes
 'wave': (1.5, [(0, drum(48, .4, 1.1)), (.0, chord([26, 38, 45], .9, 1500, 1.1)), (.42, drum(56, .2, .6)), (.56, drum(56, .2, .7)), (.7, drum(46, .45, 1.2)), (.7, chord([26, 38, 46, 50], .75, 1900, 1.2))]),
 'win': (2.6, [(0, drum(50, .35)), (0, chord([38, 45, 50, 57], .5, 2200)), (.55, drum(56, .2, .7)), (.55, chord([34, 46, 53, 58], .45, 2400)), (1.05, drum(44, .5, 1.3)), (1.05, chord([38, 50, 57, 62, 66], 1.5, 3000, 1.3))]),
 'lose': (2.6, [(0, drum(44, .5, 1.1)), (0, chord([38, 45, 53], .8, 1300, 1, .12)), (.9, drum(40, .6, 1.1)), (.9, chord([31, 43, 46, 50], .9, 1000, 1, .15)), (1.9, chord([26, 38, 41], .9, 700, 1.1, .2))]),
 'dead': (1.3, [(0, drum(40, .7, 1.4)), (.05, chord([26, 32, 38], 1.1, 700, 1, .02)), (.75, drum(38, .3, .5)), (.95, drum(38, .3, .35))]),
 'streak': (.5, [(0, drum(54, .25, 1)), (0, chord([38, 50, 57], .3, 2600, .9, .015))]),
 'respawn': (.8, [(.0, chord([38, 45, 50], .6, 1800, .7, .35)), (.55, drum(54, .25, .8))]),
 'go': (.7, [(0, drum(46, .5, 1.4)), (0, chord([26, 38, 50, 57], .55, 2600, 1.2, .015))]),
 'intro': (2.6, [(0, drum(40, .9, 1.6)), (0, chord([26, 38], 2.2, 800, 1.2, .03)), (.9, chord([45, 50, 53], 1.3, 2000, .8, .7)), (2.05, drum(50, .3, .9)), (2.2, drum(50, .3, 1.1))]),
}
for n, (sec, parts) in CUES.items(): save(n, fade(loud(eq(score(sec, parts), 34), -15 if n in ('streak', 'respawn') else -13), .9), 112)

# ---- music: the loop that joins best, with a far-away battle under it
m = load(MUSIC, 2); mono = m.mean(0); hop = 512; F = np.array([np.abs(np.fft.rfft(mono[i:i + 2048] * np.hanning(2048)))[:400] for i in range(0, len(mono) - 2048, hop)]); F = np.log1p(F); F /= np.linalg.norm(F, axis=1, keepdims=True) + 1e-9
w = int(3 * R / hop); best = (0, 0, 0)
for L in range(int(28 * R / hop), int(66 * R / hop)):
    d = np.convolve((F[:-L] * F[L:]).sum(1), np.ones(w) / w, 'valid'); d = d[int(.3 * R / hop):]
    if len(d) and d.max() > best[0]: best = (d.max(), int(d.argmax()) + int(.3 * R / hop), L)
_, s, L = best; s = s * hop; L = L * hop
ref = mono[s:s + 8192]; lag = max(range(-600, 601), key=lambda k: float(ref @ mono[s + L + k:s + L + k + 8192])); L += lag     # line the waves up
print('loop', round(best[0], 4), 'start', round(s / R, 2), 'length', round(L / R, 2), 'join', round(float(np.corrcoef(ref, mono[s + L:s + L + 8192])[0, 1]), 3))
n = int(.06 * R); k = np.linspace(0, 1, n); loop = m[:, s:s + L].copy(); loop[:, :n] = m[:, s + L:s + L + n] * np.sqrt(1 - k) + loop[:, :n] * np.sqrt(k)
far = np.zeros((2, L)); auto = eq(cut('ak-47-kalashnikov-firing', 3.72, 1.4), 90, 900); big = eq(b1, 25, 260)
for i in range(11):
    a, g = (big, .5) if i % 2 else (auto, .30); at = int((i + rng.random() * .6) * L / 12); a = a / np.abs(a).max(); a = conv(a, HALL); a = a[:L - at]; pan = rng.random(); far[0, at:at + len(a)] += a * g * (1 - pan * .7); far[1, at:at + len(a)] += a * g * (.3 + pan * .7)
rms = lambda x: np.sqrt((x ** 2).mean()); mix = loop / rms(loop) * .13 + far * .16; mix = np.tanh(mix * 1.1); g = int(.25 * R); save('music', np.concatenate([mix[:, -g:], mix, mix[:, :g]], 1), 112)     # a quarter second more on both ends: the game loops inside, so mp3 padding is never heard
print('LOOP seconds', L / R)

# ---- Lanka clips: cut the silence, same tone, same street, same loudness, soft end
for f in sorted(os.listdir(RAW)):
    a = load(f'{RAW}/{f}'); on = np.where(np.abs(a) > .04 * np.abs(a).max())[0]; a = a[on[0]:on[-1]]; name = f[:-4]
    a = a[:int((3.6 if name in ('violin', 'yay', 'laugh', 'raththaran', 'light', 'beesam') else 2.6) * R)]; a = fade(eq(a, 110, 9500, (260, -2)), .4); a[:300] *= np.linspace(0, 1, 300)
    save(name, fade(loud(space(a, .16), -15, .8), .5), 80, 'public/lanka')
