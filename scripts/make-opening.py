#!/usr/bin/env python3
"""The sound of the opening: the theme, a breath of silence, the last hit -> public/snd/opening.mp3. One file, so it always fits src/trailer.js.
usage: python3 -I scripts/make-opening.py   (needs ffmpeg and numpy; run make-theme.py first)"""
import subprocess, numpy as np
R = 44100; HIT = 17.98; N = int(20.6 * R)
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').reshape(-1, 2)
# theme.mp3 has .15 s of lead-in (loopStart in src/audio.js)
out = np.zeros((N, 2)); m = load('public/snd/theme.mp3')[int(.15 * R):][:int(HIT * R)]; out[:len(m)] = m
i = int(HIT * R); s = load('public/snd/sting.mp3')[:N - i]; out[i:i + len(s)] += s; out[-6000:] *= np.linspace(1, 0, 6000)[:, None]
print('peak', np.abs(out).max().round(2))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-b:a', '128k', 'public/snd/opening.mp3'], input=np.clip(out, -.97, .97).astype('<f4').tobytes(), check=True)
