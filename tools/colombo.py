"""Makes public/story/colombo1.bin from Overture Maps parquet files (map data (c) OpenStreetMap contributors, ODbL).
usage: python3 tools/colombo.py <folder with parquet files> <out.bin>"""
import sys, json, math, struct, collections, zlib
import numpy as np, pyarrow.parquet as pq, shapely
from shapely.geometry import box, Polygon, LineString, Point
from shapely.ops import unary_union, linemerge, substring
SRC, OUT = sys.argv[1], sys.argv[2]
LON, LAT, KX, KZ = 79.8541, 6.9235, 111320 * math.cos(math.radians(6.9235)), 110574
X0, X1, Z0, Z1, T = -1440, 1120, -1760, 1760, 320
AREA = box(X0, Z0, X1, Z1)
load = lambda n: pq.read_table(f'{SRC}/{n}.parquet').to_pylist()
def geo(x): return shapely.transform(shapely.from_wkb(x['geometry']), lambda a: np.column_stack([(a[:, 0] - LON) * KX, -(a[:, 1] - LAT) * KZ]))
name = lambda x: (x.get('names') or {}).get('primary') or ''
fix = lambda g: g if g.is_valid else g.buffer(0)
polys = lambda g: [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > .6]
lines = lambda g: [l for l in (g.geoms if hasattr(g, 'geoms') else [g]) if l.geom_type in ('LineString', 'LinearRing') and l.length > .5]

# water
water = unary_union([fix(geo(x)).intersection(AREA) for x in load('water') if x['class'] in ('lake', 'river', 'canal', 'ocean', 'water', 'pond') and shapely.from_wkb(x['geometry']).geom_type != 'LineString' and shapely.from_wkb(x['geometry']).area * 1.23e10 > 200]).simplify(.5)
sea = max(polys(water), key=lambda p: p.area)
# roads
W = dict(motorway=15, trunk=15, primary=13, secondary=10.5, tertiary=8.6, residential=6, unclassified=6.4, living_street=5, service=4.4, unknown=4.4, pedestrian=6)
roads, walk, rails = [], [], []
for s in load('segment'):
    g = geo(s).intersection(AREA)
    if g.is_empty: continue
    for l in lines(g):
        c = s['class']
        if s['subtype'] == 'rail': rails.append(l)
        elif c in W: roads.append((l.simplify(.35), c, W[c], name(s)))
        elif c in ('footway', 'path', 'steps') and l.length > 12: walk.append(l.simplify(.4))
big = ('trunk', 'primary', 'secondary', 'tertiary', 'motorway')
asph = unary_union([l.buffer(w / 2, quad_segs=3) for l, c, w, _ in roads]).buffer(2.2, quad_segs=2).buffer(-2.2, quad_segs=2).simplify(.22)
side = unary_union([l.buffer(w / 2 + (3 if c in big else 1.7), quad_segs=3) for l, c, w, _ in roads if c not in ('service', 'unknown')] + [l.buffer(1.3, quad_segs=1) for l in walk]).simplify(.25).difference(asph)
# every road gets a bridge: the water stops at its pavements
deck = unary_union([l.buffer(w / 2 + (3 if c in big else 1.7), cap_style='flat') for l, c, w, _ in roads if l.intersects(water)]).union(asph.intersection(water.buffer(4)))
water = unary_union([p for p in polys(water.difference(deck).buffer(-.5).buffer(.5).simplify(.3)) if p.area > 60])
sea = max(polys(water), key=lambda p: p.area)
side = side.difference(water.buffer(.3))
bs = [b for b in load('building')]
G = []
for b in bs:
    g = fix(geo(b))
    if g.geom_type != 'Polygon': g = max(polys(g), key=lambda p: p.area, default=None)
    if g is None or g.area < 20 or not AREA.contains(g.centroid): continue
    G.append((b, Polygon(g.exterior)))
print('buildings', len(G))
# hand-made landmarks take the place of these
HAND = {'Colombo Lotus Tower': 'lotus', 'Altair Building': 'altair', 'Nelum Pokuna Mahinda Rajapaksa Theatre': 'pokuna', 'Jami Ul Alfar Mosque': 'mosque', 'Old Parliament': 'parliament', 'Presidential Secretariat Office': 'parliament', 'Town Hall, Colombo': 'townhall', 'Lotus Tower Tickets': 'skip'}
marks = {}; tree = shapely.STRtree([g for _, g in G])
green = unary_union([fix(geo(x)).intersection(AREA) for x in load('land_use') if x['geometry'] and x['class'] in ('park', 'grass', 'pitch', 'garden', 'recreation_ground', 'golf_course', 'cemetery', 'playground', 'village_green', 'meadow', 'track', 'stadium') and shapely.from_wkb(x['geometry']).geom_type in ('Polygon', 'MultiPolygon')]).difference(water).simplify(.5)
print('green', green.area)
ROOF = []
out_b = []
for n, (b, g) in enumerate(G):
    nm = name(b); q = g.simplify(.7)
    if q.geom_type != 'Polygon' or len(q.exterior.coords) < 4: q = g
    cx, cz = g.centroid.coords[0]
    if nm in HAND and HAND[nm] != 'skip': marks.setdefault(HAND[nm], []).append([[round(a, 1), round(c, 1)] for a, c in shapely.geometry.polygon.orient(g.simplify(.6)).exterior.coords[:-1]]); continue
    if nm == 'Lotus Tower Tickets' or math.hypot(cx - 465, cz + 390) < 62: continue
    if b['class'] == 'roof': continue
    a = g.area; h = (n * 7919 % 997) / 997; H = b['height'] or (b['num_floors'] or 0) * 3.35
    fort = cx < -560 and cz < -900; pettah = cz < -1080 and cx > -560; c = b['class'] or ''
    if not H:
        f = 2 + int(h * 2.4) if pettah else 3 + int(h * 4) if fort and a > 220 else 1 if a < 70 else 1 + int(h * 2) if a < 260 else 2 + int(h * 3) if a < 700 else 2 + int(h * 4.5) if a < 2500 else 1 + int(h * 3)
        if c in ('roof', 'garage', 'shed', 'hut', 'service'): f = 1
        H = f * 3.35
    fl = H / 3.35
    # style: 0 old shop, 1 colonial, 2 mid-rise, 3 glass office, 4 flats, 5 house, 6 hall
    st = 6 if c in ('warehouse', 'industrial', 'hangar', 'roof', 'train_station') or a > 1800 and fl < 2.6 else 3 if fl >= 9 and (c in ('office', 'commercial') or h < .5) else 4 if fl >= 9 else 1 if fort and fl < 8 else 0 if pettah and fl < 6 else 5 if a < 330 and fl < 3.2 else 2
    if c in ('mosque', 'church', 'temple', 'religious') and fl < 5: st = 5
    out_b.append((q, H, st, nm))
# keep the roads free: a building that stands far into the asphalt is an error in the map or a covered way
pa = shapely.prepared.prep(asph); keep = []; line = unary_union([l.buffer(1.3) for l in rails] + [fix(geo(x)) for x in load('infrastructure') if x['class'] == 'platform'])
for q, H, st, nm in out_b:
    if not nm and q.area < 160 and -425 < q.centroid.x < -195 and -1172 < q.centroid.y < -1108: continue
    if pa.intersects(q) and q.intersection(asph).area > .35 * q.area: continue
    if q.intersects(line) and q.intersection(line).area > 6: continue
    keep.append((q, H, st, nm))
# plots the map leaves empty: houses in rows along the real streets
rng = np.random.default_rng(7); grid = shapely.STRtree([k[0] for k in keep]); solid_ = [k[0] for k in keep]; hand = [Polygon(r) for l in marks.values() for r in l] + [Point(465, -390).buffer(75), Point(1002, 1409).buffer(75), Point(52, 716).buffer(60)]
yard = box(-425, -1172, -195, -1108)  # the open yard in front of Fort station
bad = shapely.prepared.prep(unary_union([asph.buffer(2), side.buffer(.4), water.buffer(5), green.buffer(1), line.buffer(5)] + [h.buffer(14) for h in hand] + [yard] + [fix(geo(x)) for x in load('land_use') if x['geometry'] and x['class'] in ('military', 'pier', 'school', 'college') and False])); fill = []; cells = collections.defaultdict(list)
for x in load('segment'):
    c = x['class']
    if x['subtype'] != 'road' or c not in W or c in ('unknown', 'pedestrian'): continue
    l = geo(x)
    if l.geom_type != 'LineString' or not l.intersects(AREA): continue
    for sd in (1, -1):
        for row in range(3):
            s0 = rng.uniform(3, 9)
            while s0 < l.length - 4:
                w = rng.uniform(8, 15); d = rng.uniform(9, 14); p, q = l.interpolate(s0), l.interpolate(min(l.length, s0 + w)); ux, uz = q.x - p.x, q.y - p.y; m = math.hypot(ux, uz) or 1; ux /= m; uz /= m; nx, nz = -uz * sd, ux * sd; o = W[c] / 2 + 4.6 + row * 18; s0 += w + rng.choice([.5, 1.5, 4])
                r = Polygon([(p.x + ux * a + nx * b, p.y + uz * a + nz * b) for a, b in ((0, o), (w, o), (w, o + d), (0, o + d))]); k = (int(r.centroid.x // 30), int(r.centroid.y // 30))
                if not AREA.contains(r) or r.centroid.x < -900 or bad.intersects(r) or len(grid.query(r.buffer(1.5), predicate='intersects')) or any(z.intersects(r) for i in (-1, 0, 1) for j in (-1, 0, 1) for z in cells[k[0] + i, k[1] + j]): continue
                cells[k].append(r); north = r.centroid.y < -1080; f = int(rng.integers(2, 5)) if row == 0 and (north or W[c] > 8) else int(rng.integers(1, 4)); fill.append((shapely.geometry.polygon.orient(r), f * 3.35, (0 if north or W[c] > 8 else 5) if row == 0 else 5, ''))
print('filled', len(fill)); keep += fill
print('kept', len(keep), collections.Counter(k[2] for k in keep), 'verts', sum(len(k[0].exterior.coords) - 1 for k in keep))
# lines in the middle of the road, not where roads meet
marksL = []
main = [(l, w, c) for l, c, w, _ in roads if c in big]; tb = shapely.STRtree([l for l, *_ in roads])
for i, (l, c, w, _) in enumerate(roads):
    if c not in big or l.length < 14: continue
    cut = []
    for j in tb.query(l.buffer(9)):
        if j == i: continue
        o, oc, ow, _ = roads[j]
        if oc in ('service', 'unknown') : continue
        p, q2 = o.coords[0], o.coords[-1]
        ends = [Point(l.coords[0]), Point(l.coords[-1])]
        if any(e.distance(o) < .5 for e in ends) and oc in big and abs(ow - w) < 3 and min(Point(p).distance(ends[0]), Point(p).distance(ends[1]), Point(q2).distance(ends[0]), Point(q2).distance(ends[1])) < .5:
            continue
        cut.append(o.buffer(ow / 2 + 2))
    r = l.difference(unary_union(cut)) if cut else l
    for k in lines(r):
        if k.length > 6: marksL.append((k, w))
trees = [geo(x) for x in load('land') if x['class'] == 'tree' and shapely.from_wkb(x['geometry']).geom_type == 'Point']
trees = [t for t in trees if AREA.contains(t)]
print('trees', len(trees), 'marks', len(marksL), 'rails', len(rails))
# file: magic, json length, json, int16 stream (unit 0.1 m)
D = []
def ring(co):
    a = np.round(np.array(co)[:, :2] * 10).astype(int)
    if (a[0] == a[-1]).all(): a = a[:-1]
    k = [a[0]]
    for p in a[1:]:
        if (p != k[-1]).any(): k.append(p)
    return k
def put_ring(co):
    k = ring(co); D.append(len(k)); p = (0, 0)
    for i, q in enumerate(k):
        D.extend((int(q[0]), int(q[1])) if i == 0 else (int(q[0] - p[0]), int(q[1] - p[1]))); p = q
def put_poly(p):
    hs = [h for h in p.interiors if Polygon(h).area > 1.2]; D.append(1 + len(hs)); put_ring(p.exterior.coords)
    for h in hs: put_ring(h.coords)
tiles = []
road = asph.difference(sea.buffer(-3)); side = side.difference(road); green = green.difference(road).difference(side).buffer(-.2).simplify(.3)
layers = [('base', AREA.difference(water).difference(road).difference(side).difference(green)), ('green', green), ('side', side), ('road', road)]
for tz in range(Z0, Z1, T):
    for tx in range(X0, X1, T):
        bx = box(tx, tz, tx + T, tz + T); t = dict(x=tx, z=tz)
        for n, g in layers:
            ps = polys(g.intersection(bx)); t[n] = len(D); D.append(len(ps)); [put_poly(p) for p in ps]
        tiles.append(t)
idx = {}
idx['water'] = len(D); ps = sorted(polys(water), key=lambda p: -p.area); D.append(len(ps)); [put_poly(p) for p in ps]
def put_lines(ls):
    D.append(len(ls))
    for l, w in ls: D.append(int(w * 10)); put_ring(l.coords)
idx['marks'] = len(D); put_lines(marksL)
rl = [(l.simplify(.15), 1) for l in rails]; idx['rails'] = len(D); put_lines(rl)
# the road graph: pieces between places where roads meet
E, nodes, names = [], {}, []; segs = [x for x in load('segment') if x['subtype'] == 'road' and x['class'] in W and x['class'] not in ('service', 'unknown', 'pedestrian')]
seen = collections.Counter(q for x in segs for q in set(shapely.from_wkb(x['geometry']).coords))
for x in segs:
    c = x['class']; ll = list(shapely.from_wkb(x['geometry']).coords); xy = list(geo(x).coords); cut = [0] + [i for i in range(1, len(ll) - 1) if seen[ll[i]] > 1] + [len(ll) - 1]
    for u, v in zip(cut, cut[1:]):
        l = LineString(xy[u:v + 1])
        if l.length < 1 or not AREA.buffer(-12).contains(l): continue
        k = [nodes.setdefault(ll[q], len(nodes)) for q in (u, v)]; n = name(x); names.append(n) if n not in names else 0; E.append((l.simplify(.3), W[c], *k, names.index(n)))
print('edges', len(E), 'nodes', len(nodes)); idx['edges'] = len(D); D.append(len(E))
for l, w, a, b, n in E: D += [int(w * 10), a, b, n]; k = np.round(np.array(l.coords) * 10).astype(int); D.append(len(k)); D += k[0].tolist(); D += np.diff(k, axis=0).ravel().tolist()
idx['roadNames'] = names
idx['trees'] = len(D); D.append(len(trees)); [D.extend((round(t.x * 10), round(t.y * 10))) for t in trees]
keep.sort(key=lambda k: (int((k[0].centroid.y - Z0) // 160), int((k[0].centroid.x - X0) // 160)))
idx['buildings'] = len(D); D.append(len(keep) & 0x7fff)
for q, H, st, n in keep: D.append(round(H * 10)); D.append(st); put_ring(shapely.geometry.polygon.orient(q).exterior.coords)
idx['names'] = {i: k[3] for i, k in enumerate(keep) if k[3]}
plats = [fix(geo(x)) for x in load('infrastructure') if x['class'] == 'platform' and shapely.from_wkb(x['geometry']).geom_type == 'Polygon']
marks['platform'] = [[[round(a, 1), round(c, 1)] for a, c in shapely.geometry.polygon.orient(max(polys(g), key=lambda q: q.area).simplify(.4)).exterior.coords[:-1]] for g in plats if AREA.contains(g.centroid) and g.area > 300]
idx.update(tiles=tiles, marksHand=marks, area=[X0, X1, Z0, Z1, T])
bad = [v for v in D if not -32768 <= v <= 32767]; print('out of range', len(bad))
js = json.dumps(idx, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
# deltas as int16; the server compresses the file on the way
data = b'CMB1' + struct.pack('<I', len(js)) + js + np.array(D, dtype='<i2').tobytes()
open(OUT, 'wb').write(data); print('bytes', len(data), 'gz', len(zlib.compress(data, 9)), marks)
