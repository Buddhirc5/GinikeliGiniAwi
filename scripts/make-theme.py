#!/usr/bin/env python3
"""Cuts the owner's trailer sound into the music loop (public/snd/theme.mp3) and the end hit (public/snd/sting.mp3). Needs ffmpeg and numpy.
usage: python3 -I scripts/make-theme.py <video or sound file>"""
import subprocess, sys, numpy as np
R = 44100; LOOP = 17.98
r = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-vn', '-ac', '2', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
a = np.frombuffer(r, '<f4').reshape(-1, 2).astype(float); n = int(LOOP * R); t = np.arange(n) / R
x = a[:n] * (10 ** (np.interp(t, [0, 5.6, 7.6, 7.78], [6, 6, 3, 0]) / 20))[:, None] * .72                 # the quiet start is lifted so phones play it clearly
x[-900:] *= np.linspace(1, 0, 900)[:, None]
def save(name, x, k): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-b:a', k, f'public/snd/{name}.mp3'], input=np.clip(x, -.97, .97).astype('<f4').tobytes(), check=True)
p = int(.15 * R); save('theme', np.concatenate([x[-p:], x, x[:int(.3 * R)]]), '128k')                     # a little of both ends, so the loop has no gap
e = a[int(17.8 * R):].copy(); i = int(np.argmax(np.abs(e).max(1) > .15 * np.abs(e).max())); e = e[max(0, i - 60):]; e[-4000:] *= np.linspace(1, 0, 4000)[:, None]; save('sting', e * .8, '112k'); print('hit at', 17.8 + i / R)
