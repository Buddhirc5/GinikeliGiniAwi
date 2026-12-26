# Cleans the picture of a generated person: cloth colour that ran into hair and face, then saves small copies. python3 -I tools/person_tex.py dump.json in.jpg out neck
import json, sys, numpy as np
from PIL import Image, ImageFilter
d = json.load(open(sys.argv[1])); S = 1024; im = Image.open(sys.argv[2]).convert('RGB').resize((S, S), Image.BOX); a = np.asarray(im).astype(np.float32) / 255
P = np.array(d['pos'], np.float32).reshape(-1, 3) / d['H']; U = np.array(d['uv'], np.float32).reshape(-1, 2) * S; I = np.array(d['idx']).reshape(-1, 3); pm = np.full((S, S, 3), -9, np.float32); sure = np.zeros((S, S), bool)
for t in I:
    u, p = U[t], P[t]
    x0, y0 = np.floor(u.min(0) - 1).astype(int).clip(0, S - 1); x1, y1 = np.ceil(u.max(0) + 1).astype(int).clip(0, S - 1); X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); A, B, C = u; D = (B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1])
    if abs(D) < 1e-6: continue
    w1 = ((X+.5-A[0])*(C[1]-A[1])-(C[0]-A[0])*(Y+.5-A[1]))/D; w2 = ((B[0]-A[0])*(Y+.5-A[1])-(X+.5-A[0])*(B[1]-A[1]))/D; m = (w1 > -.12) & (w2 > -.12) & (w1 + w2 < 1.12)
    q = p[0] + (p[1]-p[0]) * w1[..., None] + (p[2]-p[0]) * w2[..., None]; pm[Y[m], X[m]] = q[m]; m = (w1 > 0) & (w2 > 0) & (w1 + w2 < 1); sure[Y[m], X[m]] = True
# the gaps between the pieces take the colour next to them, so no dark lines show on the seams
for _ in range(14):
    k = sure.astype(np.float32); c = np.zeros_like(a); t = np.zeros((S, S), np.float32)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): q = np.roll(k, (dy, dx), (0, 1)); t += q; c += np.roll(a * k[..., None], (dy, dx), (0, 1))
    new = ~sure & (t > 0); a[new] = c[new] / t[new][:, None]; sure |= new
y, z = pm[..., 1], pm[..., 2]; neck = float(sys.argv[4]); r, g, b = a[..., 0], a[..., 1], a[..., 2]; blue = (b > r * 1.06)
L = a @ np.array([.3, .55, .15], np.float32); skin = (r > g * 1.15) & (g > b * 1.02) & (L > .12) & (L < .6); head = y > neck + .012
tone = np.median(a[head & skin], 0) if (head & skin).any() else np.array([.5, .33, .24]); print('skin', tone, 'head', head.sum())
hair = head & ((y > .945) | (z < .0) & (y > neck + .06)); rng = np.random.default_rng(3); n = np.asarray(Image.fromarray((rng.random((S, S)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255; n = (n - n.mean()) / n.std()
fix = head & blue; hx = fix & hair; sx = fix & ~hair & (y > neck + .014) & (y < neck + .05)
if len(sys.argv) > 6: bun = (z < float(sys.argv[6])) & (y > neck + .004); hair |= bun; hx |= bun & (L > .13)  # a knot of hair behind the neck
dark = np.stack([.085 + .02 * n, .075 + .018 * n, .07 + .016 * n], -1).clip(0, 1)
w = np.asarray(Image.fromarray(((hx) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32)[..., None] / 255; w *= ((y > neck + .004) & hair)[..., None]; a = a * (1 - w) + dark * w
# light grey spots on the face take the colour of the skin
pale = head & ~hair & (r < g * 1.12) & (L > .3) & (y < neck + .042); w = np.asarray(Image.fromarray(((sx | pale) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)[..., None] / 255; a = a * (1 - w) + tone * (.8 + L[..., None] * .5) * w; # bare arms: grey spots under them take the colour of the skin
x = np.abs(pm[..., 0]); arm = (x > float(sys.argv[5])) & (y > .4) & (y < neck); sat = a.max(-1) - a.min(-1); dull = arm & ((sat < .16) | (b > r)); v = np.asarray(Image.fromarray((dull * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)[..., None] / 255; at = np.median(a[arm & ~dull], 0) if (arm & ~dull).any() else tone; a = a * (1 - v) + at * (.86 + .04 * n[..., None]) * v; print('arms', arm.sum(), dull.sum(), at)
print('hair', hx.sum(), 'face', (sx | pale).sum())
# deep red cloth gets a little blue, so that the dye of the game knows it from skin and gold
k = ((a[..., 0] / np.maximum(a[..., 1], .01) - 1.72) / .2).clip(0, 1) * (pm[..., 1] < neck); a[..., 2] = np.maximum(a[..., 2], a[..., 1] * 1.14 * k)
g0 = a @ np.array([.3, .55, .15], np.float32); a = (a * .82 + g0[..., None] * .18) * .96  # the light of the game is stronger than the light of the picture
o = Image.fromarray((a.clip(0, 1) * 255).astype(np.uint8)); o.save(sys.argv[3] + '.webp', quality=86, method=6); o.resize((512, 512), Image.LANCZOS).save(sys.argv[3] + '-s.webp', quality=78)
