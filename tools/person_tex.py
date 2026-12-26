# Cleans the picture of a generated person: cloth colour that ran into hair and face, then saves small copies. python3 -I tools/person_tex.py dump.json in.jpg out neck
import json, sys, numpy as np
from PIL import Image, ImageFilter
d = json.load(open(sys.argv[1])); S = 1024; im = Image.open(sys.argv[2]).convert('RGB').resize((S, S), Image.BOX); a = np.asarray(im).astype(np.float32) / 255
P = np.array(d['pos'], np.float32).reshape(-1, 3) / d['H']; U = np.array(d['uv'], np.float32).reshape(-1, 2) * S; I = np.array(d['idx']).reshape(-1, 3); K = d.get('set', {}); Z = d.get('mz', 0); P = np.c_[P, np.array(d['bare'], np.float32) if 'bare' in d else np.zeros(len(P), np.float32)]; pm = np.full((S, S, 4), -9, np.float32); sure = np.zeros((S, S), bool)
for t in I:
    u, p = U[t], P[t]
    x0, y0 = np.floor(u.min(0) - 1).astype(int).clip(0, S - 1); x1, y1 = np.ceil(u.max(0) + 1).astype(int).clip(0, S - 1); X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); A, B, C = u; D = (B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1])
    if abs(D) < 1e-6: continue
    w1 = ((X+.5-A[0])*(C[1]-A[1])-(C[0]-A[0])*(Y+.5-A[1]))/D; w2 = ((B[0]-A[0])*(Y+.5-A[1])-(X+.5-A[0])*(B[1]-A[1]))/D; m = (w1 > -.12) & (w2 > -.12) & (w1 + w2 < 1.12)
    q = p[0] + (p[1]-p[0]) * w1[..., None] + (p[2]-p[0]) * w2[..., None]; pm[Y[m], X[m]] = q[m]; m = (w1 > 0) & (w2 > 0) & (w1 + w2 < 1); sure[Y[m], X[m]] = True
core = sure.copy()
def soft(m, where, grow=5, blur=1.5):  # a mask with a soft edge that never runs over into another piece of the picture
    w = Image.fromarray(((m & core) * 255).astype(np.uint8)); w = w.filter(ImageFilter.MaxFilter(grow)) if grow else w; return (np.asarray(w.filter(ImageFilter.GaussianBlur(blur))).astype(np.float32) / 255 * (where & core))[..., None]
def spread():
    global a; sure = core.copy()
    for _ in range(14):
        k = sure.astype(np.float32); c = np.zeros_like(a); t = np.zeros((S, S), np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): q = np.roll(k, (dy, dx), (0, 1)); t += q; c += np.roll(a * k[..., None], (dy, dx), (0, 1))
        new = ~sure & (t > 0); a[new] = c[new] / t[new][:, None]; sure |= new
# the gaps between the pieces take the colour next to them, so no dark lines show on the seams
spread()
y, z = pm[..., 1], pm[..., 2]; neck = float(K['neck']); rz = z + Z; c1, l1, c2, l2 = K.get('collar') or [0, neck + .012, 1, neck + .012]; line = l1 + (l2 - l1) * ((rz - c1) / (c2 - c1)).clip(0, 1); r, g, b = a[..., 0], a[..., 1], a[..., 2]; blue = (b > r * 1.06)
L = a @ np.array([.3, .55, .15], np.float32); skin = (r > g * 1.15) & (g > b * 1.02) & (L > .12) & (L < .6); head = y > line
tone = np.median(a[head & skin], 0) if (head & skin).any() else np.array([.5, .33, .24]); print('skin', tone, 'head', head.sum())
hair = head & ((y > .945) | (z < .0) & (y > neck + .06)); rng = np.random.default_rng(3); n = np.asarray(Image.fromarray((rng.random((S, S)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255; n = (n - n.mean()) / n.std()
fix = head & blue; hx = fix & hair; low = K.get('jaw', neck + .042); sx = fix & ~hair & (y < low + .008)
if 'bun' in K: bun = (z < K['bun']) & (y > neck + .004); hair |= bun; hx |= bun & (L > .13)  # a knot of hair behind the neck
tint = np.array(K.get('hair', [.085, .075, .07]), np.float32); dark = (tint * (1 + .24 * n[..., None])).clip(0, 1)
if 'crown' in K:  # the top of the head was not in the picture: [back of the hairline, up, up at the front, front]
    cz, cy, cy2, cz2 = K['crown']; top = head & ((rz < cz) & (y > cy) | (y > cy2) & (rz < cz2)); hair |= top; hx |= top & (skin | (L > tint.max() * 1.9))
w = soft(hx, (y > neck + .004) & hair); a = a * (1 - w) + dark * w
# light grey spots on the face take the colour of the skin
pale = head & ~hair & (r < g * 1.12) & (L > .3) & (y < low); w = soft(sx | pale, head & ~hair, 5, 2); a = a * (1 - w) + tone * (.8 + L[..., None] * .5) * w; # bare arms: grey spots under them take the colour of the skin
x = np.abs(pm[..., 0]); arm = pm[..., 3] > .5; sat = a.max(-1) - a.min(-1); dull = arm & ((sat < .16) | (b > r)); v = soft(dull, arm, 5, 2); at = np.median(a[arm & ~dull], 0) if (arm & ~dull).any() else tone; a = a * (1 - v) + at * (.86 + .04 * n[..., None]) * v; print('arms', arm.sum(), dull.sum(), at)
if 'calm' in K:  # a blotchy forehead is made even: [from, up to, front of]
    c0, c1, cz = K['calm']; m = head & core & (y > c0) & (y < c1) & (rz > cz) & (L > .16); g1 = np.exp(-np.arange(-36, 37) ** 2 / 648.); blur = lambda q: np.apply_along_axis(np.convolve, 1, np.apply_along_axis(np.convolve, 0, q.astype(np.float32), g1, 'same'), g1, 'same').astype(np.float32); k = blur(m) + 1e-4; q = np.stack([blur(a[..., i] * m) / k for i in range(3)], -1); w = soft(m, m, 0, 5) * .85; a = a * (1 - w) + q * w
if 'peak' in K:  # the peak of a cap: the picture put the eyes on it
    p0, k0, z0, p1 = K['peak']; m = (y > p0 - k0 * x) & (rz > z0) & (y < p1); m = soft(m, y > p0 - k0 * x - .01, 0, 1); a = a * (1 - m) + np.array([.1, .062, .05], np.float32) * (1 + .06 * n[..., None]) * m;
if 'shoe' in K:  # grey spots on top of the feet
    top, c = K['shoe']; m = (y < top) & (a.max(-1) - a.min(-1) < .13) & (L > .22); m = soft(m, y < top); a = a * (1 - m) + (np.array(c, np.float32) if c else tone * .85) * (1 + .05 * n[..., None]) * m
print('hair', hx.sum(), 'face', (sx | pale).sum())
# deep red cloth gets a little blue, so that the dye of the game knows it from skin and gold
k = ((a[..., 0] / np.maximum(a[..., 1], .01) - 1.72) / .2).clip(0, 1) * (pm[..., 1] < neck); a[..., 2] = np.maximum(a[..., 2], a[..., 1] * 1.14 * k)
g0 = a @ np.array([.3, .55, .15], np.float32); a = (a * .82 + g0[..., None] * .18) * .96  # the light of the game is stronger than the light of the picture
spread(); o = Image.fromarray((a.clip(0, 1) * 255).astype(np.uint8)); o.save(sys.argv[3] + '.webp', quality=86, method=6); o.resize((512, 512), Image.LANCZOS).save(sys.argv[3] + '-s.webp', quality=78)
