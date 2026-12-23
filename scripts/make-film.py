#!/usr/bin/env python3
"""Cuts the generated trailer clip to the times of src/trailer.js -> public/art/film1.mp4 (no sound, 17.4 s). Needs ffmpeg.
usage: python3 -I scripts/make-film.py <clip.mp4> <empty work folder>"""
import subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor
SRC, TMP = sys.argv[1:3]; FPS = 30; DROP, CUT, STOP = 7.78, 1.275, 17.4
FULL = '1280:720:0:0'
# from, to in the clip (seconds), and the part of the picture that is used
SHOTS = [(.0, .92, '1024:576:128:72'), (1.0, 1.96, FULL), (2.04, 2.92, FULL), (3.0, 3.96, FULL),                     # island, street, gang, hero
         (4.04, 4.96, FULL), (5.04, 5.96, FULL), (6.08, 7.04, FULL), (7.12, 8.0, FULL), (8.12, 8.96, FULL),          # camera, room, friends, guns, missions
         (1.1, 1.9, '800:450:0:150'), (3.4, 3.96, '720:405:330:120'), (9.08, 9.92, FULL)]                            # town, no mercy, no brakes
times = [i * DROP / 4 for i in range(4)] + [DROP + i * CUT for i in range(8)] + [STOP]
def cut(i):
    a, b, crop = SHOTS[i]; n = round(times[i + 1] * FPS) - round(times[i] * FPS); k = n / FPS / (b - a)
    vf = f'crop={crop},scale=1280:720:flags=lanczos,setpts=(PTS-STARTPTS)*{k:.5f},minterpolate=fps={FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none,tpad=stop_mode=clone:stop_duration=1,format=yuv420p'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-t', f'{b - a:.4f}', '-i', SRC, '-an', '-vf', vf, '-frames:v', str(n), '-r', str(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '10', f'{TMP}/{i:02}.mp4'], check=True); return n
with ThreadPoolExecutor(3) as p: print(list(p.map(cut, range(len(SHOTS)))))
open(f'{TMP}/list.txt', 'w').write(''.join(f"file '{os.path.abspath(TMP)}/{i:02}.mp4'\n" for i in range(len(SHOTS))))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{TMP}/list.txt', '-an', '-c:v', 'libx264', '-profile:v', 'main', '-preset', 'slow', '-crf', '25', '-maxrate', '2600k', '-bufsize', '4000k', '-g', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-map_metadata', '0', 'public/art/film1.mp4'], check=True)
