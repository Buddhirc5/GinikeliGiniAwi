#!/usr/bin/env python3
"""Mixes the trailer sound: music, the voice of the narrator on its shots, the last hit -> public/snd/trailer.mp3. Needs ffmpeg and numpy.
usage: python3 -I scripts/make-trailer.py <voice recording>   (ElevenLabs voice "Atlas"; run make-theme.py first)"""
import subprocess, sys, numpy as np
R = 44100; END = 20.6; N = int(END * R)
# start and end of each line in the recording, and when it is said in the trailer (src/trailer.js has the shots)
LINES = [(.12, 2.3, .1), (3.62, 5.4, 2.15), (6.74, 8.95, 3.66), (9.88, 12.2, 5.8), (12.92, 14.2, 7.84), (15.08, 16.3, 9.1), (17.08, 18.4, 10.38), (19.24, 20.62, 15.45), (21.24, 22.62, 16.72), (23.16, 24.56, 18.2)]
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').reshape(-1, 2).astype(float)
v = load(sys.argv[1]).mean(1); voice = np.zeros(N); duck = np.zeros(N)
for a, b, at in LINES:
    x = v[int(a * R):int(b * R)].copy(); loud = np.where(np.abs(x) > .02 * np.abs(x).max())[0]; x = x[loud[0]:loud[-1] + int(.05 * R)]; f = int(.012 * R); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    x *= .16 / np.sqrt((x[np.abs(x) > .05 * np.abs(x).max()] ** 2).mean()); i = int(at * R); x = x[:N - i]; voice[i:i + len(x)] += x; duck[i:i + len(x)] = 1; print(round(at, 2), 'to', round(at + len(x) / R, 2))
voice = np.tanh(voice * 2.1) / 1.5                                            # close and strong, no peaks
k = int(.09 * R); duck = np.convolve(duck, np.hanning(k) / np.hanning(k).sum(), 'same')
rng = np.random.default_rng(4); n = int(1.1 * R); ir = rng.normal(size=(n, 2)) * np.exp(-np.arange(n) / R / .24)[:, None]; ir[:int(.02 * R)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
F = 2 ** 21; wet = np.stack([np.fft.irfft(np.fft.rfft(voice, F) * np.fft.rfft(ir[:, c], F))[:N] for c in (0, 1)], 1)
m = load('public/snd/theme.mp3')[int(.15 * R):]; m = m[:int(17.98 * R)]; mix = np.zeros((N, 2)); mix[:len(m)] = m; s = load('public/snd/sting.mp3'); i = int(17.98 * R); s = s[:N - i]; mix[i:i + len(s)] += s * .75
mix *= (1 - .62 * duck)[:, None]; mix += voice[:, None] + wet * .13; mix[-6000:] *= np.linspace(1, 0, 6000)[:, None]
print('voice over music dB', round(20 * np.log10(np.sqrt((voice[duck > .9] ** 2).mean()) / .1), 1), 'peak', np.abs(mix).max().round(2)); mix = np.tanh(mix * .95)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', '-', '-b:a', '128k', 'public/snd/trailer.mp3'], input=np.clip(mix, -.97, .97).astype('<f4').tobytes(), check=True)
