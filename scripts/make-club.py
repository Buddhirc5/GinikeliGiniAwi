#!/usr/bin/env python3
"""Plays the music of the underground: public/snd/club.mp3 (124 beats a minute, 8 bars, a loop) and public/snd/piano.mp3. Everything is made here, nobody else's music. Needs ffmpeg and numpy."""
import subprocess, numpy as np
R = 44100; BPM = 124; B = 60 / BPM; rng = np.random.default_rng(7); N = int(round(32 * B * R)); mix = np.zeros((N, 2)); duck = np.ones(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(x, at, l=1.0, r=1.0, on=None):
    i = (int(at * B * R) + np.arange(len(x))) % N; o = mix if on is None else on; np.add.at(o[:, 0], i, x * l); np.add.at(o[:, 1], i, x * r)
def low(x, f):                                   # two soft poles; f may change with time
    a = 1 - np.exp(-2 * np.pi * np.broadcast_to(f, x.shape) / R); y = np.zeros_like(x); p = q = 0.0
    for i in range(len(x)): p += a[i] * (x[i] - p); q += a[i] * (p - q); y[i] = q
    return y
t = lambda s: np.arange(int(s * R)) / R
def saw(f, T, d=0): p = (T * f * (1 + d)) % 1; return 2 * p - 1
k = t(.34); kick = np.sin(2 * np.pi * (46 * k + 118 * .022 * (1 - np.exp(-k / .022)))) * np.exp(-k / .14) * np.minimum(1, k / .001) + .25 * rng.standard_normal(len(k)) * np.exp(-k / .003)
c = t(.22); n = rng.standard_normal(len(c)); clap = (n - low(n, 900)) * (np.exp(-c / .055) + .7 * (np.abs(c - .012) < .004) + .6 * (np.abs(c - .024) < .004)) * .26
h = t(.05); n = rng.standard_normal(len(h)); hat = np.diff(np.diff(n, prepend=0), prepend=0) * np.exp(-h / .012) * .07; o = t(.2); n = rng.standard_normal(len(o)); ohat = np.diff(np.diff(n, prepend=0), prepend=0) * np.exp(-o / .06) * .055
drums = np.zeros((N, 2))
for b in range(32):
    put(np.tanh(kick * 1.6) * .8, b, on=drums); put(ohat, b + .5, .9, 1.1, on=drums)
    if b % 2: put(clap, b, 1, .9, on=drums)
    for s in range(4): put(hat * (1 if s % 2 else .55), b + s / 4 + (.02 if s % 2 else 0), 1.1 if s % 2 else .8, .8 if s % 2 else 1.1, on=drums)
    i = (int(b * B * R) + np.arange(int(B * R))) % N; duck[i] = 1 - .78 * np.exp(-np.arange(len(i)) / R / .11)
CH = [[45, 57, 60, 64, 67, 71], [41, 57, 60, 65, 67, 72], [48, 55, 60, 64, 67, 74], [43, 55, 59, 62, 69, 74]]
for bar in range(8):
    ch = CH[bar // 2 % 4]
    for s, m, v in [(.5, 0, 1), (.75, 0, .7), (1.5, 0, 1), (2.25, 12, .6), (2.5, 0, 1), (3.5, 0, 1), (3.75, 7, .7)]:
        T = t(.24); f = hz(ch[0] - 12 + m); x = low(saw(f, T) * .6 + np.sin(2 * np.pi * f * T), 160 + 900 * np.exp(-T / .05)) * np.exp(-T / .16) * np.minimum(1, T / .004); put(x * .55 * v, bar * 4 + s)
    for s in [.75, 2.5, 3.25] if bar % 2 else [0, 1.5, 2.75]:
        T = t(.5); x = sum(saw(hz(m + 12), T, d) for m in ch[2:5] for d in (-.004, .003)); x = low(x, 500 + 2600 * np.exp(-T / .09)) * np.exp(-T / .15) * .05
        for e, g in enumerate([1, .5, .28, .15]): put(x * g, bar * 4 + s + e * .75, 1 if e % 2 else .55, .55 if e % 2 else 1)
    T = t(4 * B + .4); pad = sum(np.sin(2 * np.pi * hz(m) * T * (1 + d) + m) for m in ch[1:] for d in (-.002, .002)) * np.minimum(1, T / .5) * np.minimum(1, (T[-1] - T) / .4) * .022; put(pad, bar * 4, 1, .9)
    if bar >= 4:
        for s in range(16):
            m = ch[1 + [0, 2, 4, 3, 1, 4, 2, 3][s % 8]] + 12; T = t(.3); x = np.sin(2 * np.pi * hz(m) * T + 1.4 * np.sin(4 * np.pi * hz(m) * T) * np.exp(-T / .05)) * np.exp(-T / .09) * .085
            for e, g in enumerate([1, .4, .2]): put(x * g, bar * 4 + s / 4 + e * .75, .4 + .6 * (s % 2), 1 - .6 * (s % 2))
out = np.tanh((mix * duck[:, None] * 1.15 + drums * .9) * 1.05) * .82
def save(name, x, k): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-b:a', k, f'public/snd/{name}.mp3'], input=np.clip(x, -.97, .97).astype('<f4').tobytes(), check=True)
p = int(.15 * R); save('club', np.concatenate([out[-p:], out, out[:int(.3 * R)]]), '112k')
# a slow piece on the grand piano
L = int(15 * R); pi = np.zeros((L, 2))
for at, m, v in [(0, 45, .8), (0, 60, .5), (.5, 64, .5), (1, 67, .55), (1.5, 71, .7), (2.5, 72, .6), (3, 41, .8), (3, 60, .5), (3.5, 65, .5), (4, 69, .55), (4.5, 76, .7), (5.5, 74, .55), (6, 48, .8), (6, 64, .5), (6.5, 67, .5), (7, 72, .6), (7.5, 79, .7), (8.5, 76, .6), (9, 43, .8), (9, 59, .5), (9.5, 62, .5), (10, 67, .6), (10.5, 74, .65), (11.5, 71, .5), (12, 45, .7), (12.05, 57, .5), (12.1, 64, .5), (12.15, 69, .5), (12.2, 72, .6)]:
    T = t(2.8); f = hz(m); x = sum(np.sin(2 * np.pi * f * n * np.sqrt(1 + .0004 * n * n) * T) * np.exp(-T * (1.1 + n * .55) * (f / 260) ** .4) / n ** 1.35 for n in range(1, 9)) * np.minimum(1, T / .003) * np.minimum(1, (T[-1] - T) / .3) * v * .2; i = int(at * R); q = min(len(x), L - i); s = (m - 60) / 40; pi[i:i + q, 0] += x[:q] * (1 - s * .5); pi[i:i + q, 1] += x[:q] * (1 + s * .5)
save('piano', np.tanh(pi), '80k')
