"""Turns the source pictures into game files.
  python scripts/build_art.py <folder with source pictures> <folder for raw glb> [names to rebuild, default all]
Flat pictures -> cut-outs, icons, and rounded 3D meshes ("inflated" from the silhouette)."""
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
from skimage.morphology import medial_axis
import trimesh
SRC, OUT = sys.argv[1:3]
ONLY = set(sys.argv[3:]); want = lambda n: not ONLY or n in ONLY
PUB = os.path.join(os.path.dirname(__file__), '..', 'public', 'art'); os.makedirs(PUB, exist_ok=True)
load = lambda n: Image.open(next(f'{SRC}/{n}.{e}' for e in ('png', 'jpg') if os.path.exists(f'{SRC}/{n}.{e}'))).convert('RGB')
def save(im, name, w, q=82):
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS); im.save(f'{PUB}/{name}.webp', quality=q, method=6)

def green(name):
    a = np.asarray(load(name)).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; m = np.maximum(r, b); k = g - m
    alpha = np.clip(1 - (k - 14) / 90, 0, 1)
    out = a.copy(); out[..., 1] = np.minimum(g, m + 4)             # take the green spill out
    out[alpha < .02] = 0
    im = Image.fromarray(np.dstack([out, alpha * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
    return im.crop(im.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox())

def grey(name, solid=()):
    """Cut a prop off a plain light background. `solid` boxes keep see-through plastic."""
    a = np.asarray(load(name)).astype(np.float32); H, W, _ = a.shape
    # The backdrop is a soft gradient: fit it from the border.
    yy, xx = np.mgrid[0:H, 0:W]; e = np.zeros((H, W), bool); e[:40] = e[-40:] = True; e[:, :40] = e[:, -40:] = True
    F = lambda x, y: np.stack([np.ones_like(x), x, y, x*x, y*y, x*y], -1)
    X = F(xx / W, yy / H); co = np.linalg.lstsq(X[e][::23], a[e][::23], rcond=None)[0]
    d = np.abs(a - X @ co).max(-1); d = ndi.gaussian_filter(d, .8)
    bg = d < 15
    lab, n = ndi.label(bg); edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
    area = ndi.sum(bg, lab, range(n + 1)); keep = np.zeros(n + 1, bool)
    for i in range(1, n + 1): keep[i] = i in edge or area[i] > 900
    out = keep[lab]
    for x0, y0, x1, y1 in solid: 
        box = np.zeros_like(out); box[y0:y1, x0:x1] = True
        inner = out & box & ~np.isin(lab, list(edge)); out &= ~inner
    m = ~out; lab, n = ndi.label(m); sz = ndi.sum(m, lab, range(n + 1)); m = lab == sz.argmax()
    m = ndi.binary_erosion(m, iterations=1)
    grey.diff = d
    return a, m

def inflate(m, cap, step):
    """Union of balls along the skeleton: thin parts turn into round tubes, thick parts into rounded slabs."""
    pad = np.pad(m[::step, ::step], 2); sk, dist = medial_axis(pad, return_distance=True)
    z = np.zeros(pad.shape, np.float32); H, W = pad.shape
    for y, x in np.argwhere(sk):
        r = dist[y, x]; R = int(np.ceil(r)); y0, y1, x0, x1 = max(0, y-R), min(H, y+R+1), max(0, x-R), min(W, x+R+1)
        yy, xx = np.ogrid[y0:y1, x0:x1]; h = np.sqrt(np.maximum(r*r - (yy-y)**2 - (xx-x)**2, 0)); np.maximum(z[y0:y1, x0:x1], h, out=z[y0:y1, x0:x1])
    c = cap / step; z = c * (1 - np.exp(-z / c * 1.35))            # soft limit keeps flat sides
    return pad, ndi.gaussian_filter(z, .7) * pad

def mesh(a, m, cap, step, origin, scale, tex, name, front='side'):
    """Mesh in metres. side: picture-right becomes -Z (forward). face: picture stays facing +Z."""
    pad, z = inflate(m, cap, step); H, W = pad.shape
    cell = pad[:-1, :-1] & pad[1:, :-1] & pad[:-1, 1:] & pad[1:, 1:]
    used = np.zeros_like(pad); 
    for dy in (0, 1):
        for dx in (0, 1): used[dy:H-1+dy, dx:W-1+dx] |= cell
    idx = -np.ones(pad.shape, int); idx[used] = np.arange(used.sum()); ys, xs = np.nonzero(used); n = len(ys)
    border = np.zeros_like(pad); border[1:-1, 1:-1] = ~(cell[:-1, :-1] & cell[1:, :-1] & cell[:-1, 1:] & cell[1:, 1:])
    zz = np.where(border, 0, z)[ys, xs] * step
    px, py = (xs - 2) * step, (ys - 2) * step
    cy, cx = np.nonzero(cell); A, B, C, D = idx[cy, cx], idx[cy, cx+1], idx[cy+1, cx], idx[cy+1, cx+1]
    f = np.concatenate([np.stack([A, C, B], 1), np.stack([B, C, D], 1)])
    fwd, up, side = (px - origin[0]) * scale, (origin[1] - py) * scale, zz * scale
    if front == 'side': P = lambda s: np.stack([s * side, up, -fwd], 1)
    else: P = lambda s: np.stack([fwd, up, s * side], 1)
    # Picture looks at the gun's right side (+X) with the muzzle to the right (-Z).
    v = np.concatenate([P(1), P(-1)]); f = np.concatenate([f, f[:, ::-1] + n])
    uv = np.stack([px / a.shape[1], 1 - py / a.shape[0]], 1); uv = np.concatenate([uv, uv])
    # Weld the rim so shading is smooth round the edge.
    rim = np.nonzero(border[ys, xs])[0]; mp = np.arange(2*n); mp[rim + n] = rim; f = mp[f]
    t = trimesh.Trimesh(v, f, process=False, visual=trimesh.visual.TextureVisuals(uv=uv, material=trimesh.visual.material.PBRMaterial(baseColorTexture=tex, metallicFactor=.35, roughnessFactor=.5, name='art')))
    t.remove_unreferenced_vertices(); return t

def texture(a, m, w):
    # Bleed colour outside the silhouette so no grey halo shows.
    i = ndi.distance_transform_edt(~ndi.binary_erosion(m, iterations=2), return_distances=False, return_indices=True)
    return Image.fromarray(a[i[0], i[1]].clip(0, 255).astype(np.uint8)).resize((w, w * a.shape[0] // a.shape[1]), Image.LANCZOS)

def cutout(a, m, name, w):
    im = Image.fromarray(np.dstack([a, ndi.gaussian_filter(m * 255., .8)]).clip(0, 255).astype(np.uint8), 'RGBA'); save(im.crop(im.getchannel('A').getbbox()), name, w, 80)

def poly(shape, pts):
    from skimage.draw import polygon
    k = np.zeros(shape, bool); p = np.array(pts) * K; r, c = polygon(p[:, 1], p[:, 0], shape); k[r, c] = True; return k
K = 2720 / 2576
# Pixel positions below were read off the pictures at 2576 px wide. grip = trigger hand (model origin).
GUNS = {
 'klb56': dict(len=.86, grip=(900, 800), muzzle=(2450, 586), sight=392, rail=436, cap=95, mag=[(1150,850),(1400,800),(1480,1200),(1200,1220)], eject=(1230,577)),
 'bambara': dict(len=.66, grip=(1120, 800), muzzle=(2397, 557), sight=355, rail=398, cap=95, mag=[(1500,858),(1700,826),(1720,1320),(1490,1320)], eject=(1590,535)),
 'mama12': dict(len=.92, grip=(860, 740), muzzle=(2480, 570), sight=466, rail=496, cap=85, mag=[(1655,590),(2150,590),(2150,790),(1655,790)], eject=(1280,570)),
 'kadala': dict(len=.98, grip=(830, 800), muzzle=(2490, 594), sight=410, rail=470, cap=100, mag=[(950,722),(1110,735),(1330,735),(1500,860),(1500,1290),(950,1290)], eject=(1180,540)),
 'ginikeli': dict(len=.95, grip=(1500, 900), muzzle=(2300, 600), sight=360, rail=366, cap=190, mag=None, eject=(1000,600)),
 'loku50': dict(len=.37, grip=(700, 790), muzzle=(2335, 418), sight=212, rail=265, cap=95, fat=1.9, mag=[(888,338),(1284,338),(1284,698),(888,698)], eject=(1085,345), solid=[(958,366,1338,728), (1480,350,2420,480)]),
 'thunpara': dict(len=.8, grip=(930, 800), muzzle=(2415, 632), sight=490, rail=492, cap=90, fat=.7, mag=[(1198,888),(1412,850),(1445,950),(1440,1005),(1205,1045)], eject=(1280,612)),
 'kukula': dict(len=.86, grip=(790, 830), muzzle=(2230, 610), sight=358, rail=412, cap=135, mag=[(935,800),(1040,665),(1300,665),(1420,935),(1540,935),(1540,1330),(935,1330)], eject=(1190,540), solid=[(990,420,1800,1390)]),
}
META = os.path.join(os.path.dirname(__file__), '..', 'src', 'gunmeta.json'); meta = json.load(open(META)) if ONLY else {}
for id, g in GUNS.items():
    if not want(id): continue
    a, m = grey('gun_' + id, g.get('solid', ())); cutout(a, m, 'gun_' + id, 640)
    x = np.nonzero(m.any(0))[0]; s = g['len'] / (x[-1] - x[0]); o = (g['grip'][0]*K, g['grip'][1]*K); tex = texture(a, m, 1024)
    sc = trimesh.Scene(); part = poly(m.shape, g['mag']) & m if g['mag'] else np.zeros_like(m)
    sc.add_geometry(mesh(a, m & ~part, g['cap'], 7, o, s, tex, id), node_name='body', geom_name='body')
    if part.any(): sc.add_geometry(mesh(a, part, g['cap'] * g.get('fat', .62 if id in ('klb56','bambara') else 1.1), 7, o, s, tex, id), node_name='mag', geom_name='mag')
    sc.export(f'{OUT}/{id}.glb')
    p = lambda q: [round((q[0]*K - o[0]) * s, 4), round((o[1] - q[1]*K) * s, 4)]
    meta[id] = dict(muzzle=p(g['muzzle']), eject=p(g['eject']), sight=p((0, g['sight']))[1], rail=p((0, g['rail']))[1], back=round((x[0] - o[0]) * s, 4))
    print(id, meta[id], [len(q.faces) for q in sc.geometry.values()])
# Enemies face the player. Parts are cut so wings and legs can swing.
K = 2048 / 1932
if want('rooster'):
    a, m = grey('enemy_rooster'); cutout(a, m, 'enemy_rooster', 420); s = 1.9 / 1950; o = (966*K, 1895*K); tex = texture(a, m, 1024); sc = trimesh.Scene()
    P = { 'wingL': poly(m.shape, [(0,500),(690,560),(660,900),(640,1050),(600,1160),(0,1500)]), 'wingR': poly(m.shape, [(1932,500),(1240,560),(1270,900),(1290,1050),(1330,1160),(1932,1500)]),
          'legL': poly(m.shape, [(500,1330),(905,1390),(965,1450),(965,1932),(500,1932)]), 'legR': poly(m.shape, [(1430,1330),(1030,1390),(967,1450),(967,1932),(1430,1932)]) }
    rest = m.copy()
    for k, v in P.items():
        sc.add_geometry(mesh(a, m & v, 110, 9, o, s, tex, k, 'face'), node_name=k, geom_name=k); rest &= ~ndi.binary_erosion(v, iterations=26)
    sc.add_geometry(mesh(a, rest, 330, 9, o, s, tex, 'body', 'face'), node_name='body', geom_name='body'); sc.export(f'{OUT}/rooster.glb')
if want('drone'):
    a, m = grey('enemy_drone'); cutout(a, m, 'enemy_drone', 420); s = 1.0 / 1870; sc = trimesh.Scene()
    sc.add_geometry(mesh(a, m, 170, 9, (960*K, 960*K), s, texture(a, m, 1024), 'drone', 'face'), node_name='body', geom_name='body'); sc.export(f'{OUT}/drone.glb')
if want('crow'):
    a, m = grey('enemy_crow'); cutout(a, m, 'enemy_crow', 420); s = 1.6 / 1940; o = (966*K, 900*K); tex = texture(a, m, 1024); sc = trimesh.Scene(); rest = m.copy()
    left = [(0,450),(640,540),(790,780),(850,800),(838,1000),(818,1150),(0,1150)]
    for k, v in { 'wingL': left, 'wingR': [(1932 - x, y) for x, y in left] }.items():
        v = poly(m.shape, v); sc.add_geometry(mesh(a, m & v, 40, 8, o, s, tex, k, 'face'), node_name=k, geom_name=k); rest &= ~ndi.binary_erosion(v, iterations=22)
    sc.add_geometry(mesh(a, rest, 210, 8, o, s, tex, 'body', 'face'), node_name='body', geom_name='body'); sc.export(f'{OUT}/crow.glb')
if want('mosquito'):
    a, m = grey('enemy_mosquito'); d = grey.diff; s = 1.5 / 1860; o = (966*K, 900*K); H, W = m.shape
    left = [(50,200),(480,300),(772,565),(800,600),(792,722),(700,822),(480,828),(235,812),(235,650),(50,330)]
    wings = poly(m.shape, left) | poly(m.shape, [(1932 - x, y) for x, y in left])
    body = ndi.binary_opening(m & ~ndi.binary_erosion(wings, iterations=14), iterations=2); lab, n = ndi.label(body); body = lab == ndi.sum(body, lab, range(n + 1)).argmax()
    # Clear wings: wires stay solid, the film between them is mostly see-through.
    film = ndi.binary_fill_holes(ndi.binary_closing((d > 5) & wings, iterations=3)) & wings; film = ndi.binary_opening(film, iterations=4) | (m & wings)
    al = np.clip((d - 12) / 34, 0, 1) * .8 + .2; al = ndi.gaussian_filter(np.where(film, al, 0) * 255, .8); al[body] = 255
    rgba = Image.fromarray(np.dstack([np.asarray(texture(a, m | film, W)), al]).clip(0, 255).astype(np.uint8), 'RGBA'); save(rgba.crop(rgba.getchannel('A').getbbox()), 'enemy_mosquito', 420, 80)
    sc = trimesh.Scene(); sc.add_geometry(mesh(a, body, 230, 8, o, s, texture(a, m, 1024), 'body', 'face'), node_name='body', geom_name='body')
    wt = rgba.resize((1024, 1024), Image.LANCZOS)
    for k, (x0, x1) in { 'wingL': (40, 805), 'wingR': (1127, 1892) }.items():
        y0, y1 = 200, 832; q = [(x0,y0),(x0,y1),(x1,y1),(x1,y0)]
        t = trimesh.Trimesh([((x*K - o[0]) * s, (o[1] - y*K) * s, -.02) for x, y in q], [[0,1,2],[0,2,3]], process=False)
        t.visual = trimesh.visual.TextureVisuals(uv=[(x / 1932, 1 - y / 1932) for x, y in q], material=trimesh.visual.material.PBRMaterial(baseColorTexture=wt, metallicFactor=.1, roughnessFactor=.35, alphaMode='BLEND', doubleSided=True, name='wing'))
        sc.add_geometry(t, node_name=k, geom_name=k)
    sc.export(f'{OUT}/mosquito.glb')
if want('polbomba'):
    a, m = grey('prop_polbomba'); m = ndi.binary_opening(m, iterations=9); lab, n = ndi.label(m); m = lab == ndi.sum(m, lab, range(n + 1)).argmax()
    cutout(a, m, 'polbomba', 256); sc = trimesh.Scene(); sc.add_geometry(mesh(a, m, 620, 9, (966*K, 1180*K), .24 / (1637*K), texture(a, m, 512), 'body', 'face'), node_name='body', geom_name='body'); sc.export(f'{OUT}/polbomba.glb')
json.dump(meta, open(META, 'w'), indent=1)
for n in ('uncle', 'aunty', 'driver', 'chicken', 'grandma', 'conductor', 'kottu', 'lawyer'):
    if want('load_' + n): save(green('load_' + n), 'load_' + n, 900, 80)
if want('logo'): save(green('logo'), 'logo', 900, 86)
for n in ('colombo', 'fireworks', 'market', 'train', 'teahills'):
    if want('bg_' + n): save(load('bg_' + n), 'bg_' + n, 900, 70)
if want('icon'):
  ic = load('icon')
  for w in (180, 512): ic.resize((w, w), Image.LANCZOS).save(f'{PUB}/icon-{w}.png', optimize=True)
