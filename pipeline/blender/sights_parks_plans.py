"""Outlines for sights_parks.py from the map cache: writes sights_parks.json, points in metres in the frame of each row of data/sights/parks.json.

  python pipeline/blender/sights_parks_plans.py
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from geo import *
# id: {name: (layer, x, y)}: the smallest shape of the layer around that point, or the line that starts nearest to it
SPEC = dict(
    hindu_temple=dict(base=('building', -18868, -24144)),
    wasl_plaza=dict(base=('building', -15073, -31468)),
    wasl_ring=dict(office4=('building', -15130, -31536), hotel=('building', -15164, -31467), hotel2=('building', -15113, -31389), office2=('building', -15039, -31387), office3=('building', -14997, -31514)),
    alif=dict(base=('building', -15431, -31831)),
    uae_pavilion=dict(base=('building', -14900, -31400)),
    motiongate=dict(mid=('building', -29853, -35922), left=('building', -29870, -35945), right=('building', -29868, -35891), lodge=('building', -29845, -35885)),
    motiongate_hall=dict(base=('building', -30120, -35720)),
    legoland_dubai=dict(sign=('building', -29328.9, -36097.7), shop=('building', -29255, -36080), shop2=('building', -29217, -36088), guest=('building', -29298, -36054), guest2=('building', -29287, -36055), hall=('building', -29268, -36058), office=('building', -29277, -36138), store=('building', -29232, -36135)),
    legoland_castle=dict(base=('building', -29030, -36251)), legoland_hotel=dict(base=('building', -29340, -36215)),
    legoland_miniland=dict(base=('building', -29146, -36136)),
    legoland_water_park=dict(house=('building', -29135, -35927), t0=('building', -29097.2, -35847.9), t1=('building', -29087.2, -35867.4), t2=('building', -29227.1, -35929.8), t3=('building', -29269.2, -35947.1)),
    real_madrid_world=dict(a=('building', -29310, -35850), b=('building', -29365, -35852)),
    riverland_dubai=dict(west=('building', -29545, -36260), east=('building', -29495, -36250), east2=('building', -29473, -36277)),
    img_worlds=dict(base=('building', 1850, -18123)),
    gv_gate=dict(base=('building', 855, -19190)), gv_landmarks=dict(taj=('building', 780, -19285), ben=('building', 832, -19260), pisa=('building', 825, -19270), col=('building', 815, -19275), eiffel=('building', 820, -19288), opera=('building', 810, -19298)),
    autodrome=dict(base=('building', -6270, -21838)), autodrome_stand=dict(base=('building', -6153, -21917)),
)
rows = {r['id']: r for r in json.load(open(os.path.join(HERE, '../../data/sights/parks.json')))['landmarks']}
T = {}
def layer(f):
    if f not in T: T[f] = to_local(shapely.from_wkb(pq.read_table(RAW / f'{f}.parquet', columns=['geometry'])['geometry'].to_numpy(zero_copy_only=False)))
    return T[f]
def local(r, P): a = np.radians(r['rot']); d = np.asarray(P)[:, :2] - (r['x'], r['y']); return np.round(np.c_[d[:, 0] * np.cos(a) + d[:, 1] * np.sin(a), d[:, 1] * np.cos(a) - d[:, 0] * np.sin(a)], 2).tolist()
out = {}
for i, S in SPEC.items():
    if i not in rows: continue
    out[i] = {}
    for k, (f, x, y) in S.items():
        G = layer(f); p = shapely.Point(x, y); hit = [g for g in G[shapely.intersects(G, p)] if g.geom_type == 'Polygon'] or [G[int(np.argmin(shapely.distance(G, p)))]]; g = shapely.orient_polygons(min(hit, key=lambda g: g.area)); out[i][k] = local(rows[i], g.exterior.coords[:-1])
        print(i, k, len(out[i][k]), round(g.area), [round(v, 1) for v in g.centroid.coords[0]])
# The course of the wooden coaster is a closed line in the map. Heights: 34.4 m at the top (RCDB, 112.9 ft); the rest is a guess that keeps the crossings clear.
KEYS = [(36, -87, 2.5), (50, -68, 3), (-5, 53, 33.6), (-26.8, 83, 32.5), (-40.7, 74, 30), (-35.6, 59.6, 20), (-15.6, 47, 5), (0, 38, 12), (12.8, 22.7, 19), (25.5, 3.4, 10), (30, -16, 8), (23, -24, 14), (13, -25, 15), (4, -14, 8), (-9, 8, 4), (-14.7, 21, 14), (-15.3, 34, 19), (-15.6, 46.9, 18), (-15.5, 69, 12), (-24.7, 80, 13), (-38, 75, 12), (-37, 63, 10), (-16.9, 21, 8), (-1, -10, 12), (9, -26, 10), (18.5, -32, 9), (26, -38, 5), (41.5, -39.4, 4.5), (50, -26, 9), (44, -15, 12), (34.8, -17.5, 9), (18.5, -32, 4.5), (5, -24, 7), (-17, 21, 13), (-17.4, 48, 11.5), (-18.7, 70, 6), (-27, 78, 6), (-37, 66, 5), (-37.5, 61.6, 5), (-32, 48, 3.5), (-18.5, 17.7, 3.2), (1.8, -20.5, 3), (9, -41, 2.5), (33, -86, 2.5)]
if 'real_madrid_coaster' in rows:
    t = pq.read_table(RAW / 'infrastructure.parquet', columns=['class', 'geometry']); G = to_local(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False))); c = np.array(t['class'].to_pylist(), object) == 'roller_coaster'; o = np.array([-29470., -35580.])
    m = shapely.line_merge(shapely.multilinestrings(list(G[c & (shapely.distance(G, shapely.Point(*o)) < 90)]))); l = max(getattr(m, 'geoms', [m]), key=lambda g: g.length); P = np.array(l.coords)[:, :2] - o; P = P[:-1] if np.allclose(P[0], P[-1]) else P
    def even(P, s): Q = shapely.LineString(np.vstack([P, P[:1]])); n = int(round(Q.length / s)); return np.array([Q.interpolate(i * Q.length / n).coords[0] for i in range(n)])
    def fit(P):  # places of the heights along the course: nearest points in this order
        K = np.array(KEYS); D = np.hypot(*(P[None] - K[:, None, :2]).transpose(2, 0, 1)) ** 2; C = D[0].copy(); B = []
        for d in D[1:]: b = np.minimum.accumulate(C); a = np.where(C == b, np.arange(len(C)), 0); a = np.maximum.accumulate(a); B.append(np.r_[0, a[:-1]]); C = d + np.r_[1e9, b[:-1]]
        j = [int(np.argmin(C))]
        for b in B[::-1]: j.append(int(b[j[-1]]))
        return j[::-1], float(C.min()), [round(float(D[k, q]) ** .5, 1) for k, q in enumerate(j[::-1])]
    best = None
    for Q in (P, P[::-1]): E = even(Q, 2.0); E = np.roll(E, -int(np.argmin(np.hypot(*(E - (34, -87)).T))), 0); f = fit(E); best = min(best, (f[1], E, f), key=lambda v: v[0]) if best else (f[1], E, f)
    _, E, (J, err, dd) = best; n = len(E); from scipy.interpolate import PchipInterpolator; Z = np.array([k[2] for k in KEYS])
    z = PchipInterpolator(np.r_[J[-3] - n, J[-2] - n, J[-1] - n, J, J[0] + n, J[1] + n], np.r_[Z[-3], Z[-2], Z[-1], Z, Z[0], Z[1]])(np.arange(n))
    sm = lambda a, k, w=3: a if k == 0 else sm((np.roll(a, 1, 0) + a * 2 + np.roll(a, -1, 0)) / 4, k - 1)
    z = sm(z, 6); E = sm(E, 3); t1 = np.roll(E, -2, 0) - np.roll(E, 2, 0); h = np.unwrap(np.arctan2(t1[:, 1], t1[:, 0])); k = np.roll(h, -1) - np.roll(h, 1); k = (k + np.pi) % (2 * np.pi) - np.pi; roll = sm(np.clip(k * 1.9, -.5, .5), 4)
    a, b = np.array(rows['real_madrid_coaster']['x']) - o[0], rows['real_madrid_coaster']['y'] - o[1]; out['real_madrid_coaster'] = dict(path=[[round(float(v), 2) for v in (x - a, y - b, q, -r)] for (x, y), q, r in zip(E, z, roll)])
    X = [(i, j) for i in range(n) for j in range(i + 12, n) if n - (j - i) > 12 and np.hypot(*(E[i] - E[j])) < 3.4]; order = {q: np.sign(z[q[0]] - z[q[1]]) or 1 for q in X}; fixed = z.copy(); hold = np.arange(n) < J[6]
    lane = shapely.LineString([(66.4, 3.2), (14.5, -16.7), (1.5, -21.6), (-4.5, -25.9), (-6.6, -29.8), (-7.3, -34.3), (-6.7, -40.5), (-5.3, -45.7), (22.6, -119.5)]); floor = np.where(shapely.distance(shapely.points(E), lane) < 5.5, 6.6, 2.4)  # a service road (OpenStreetMap way 1022707619) runs under the track
    seen = []  # neighbours of one crossing keep one order, then the two tracks are pushed apart until 4.4 m are clear
    for q in X:
        g = next((g for g in seen if any(abs(q[0] - r[0]) < 4 and abs(q[1] - r[1]) < 4 for r in g)), None); g.append(q) if g else seen.append([q])
    for g in seen: s = np.sign(sum(z[i] - z[j] for i, j in g)) or 1; order.update({q: s for q in g})
    for it in range(4000):
        d = np.zeros(n)
        for g in seen:
            i, j = min(g, key=lambda q: (z[q[0]] - z[q[1]]) * order[q]); v = 4.6 - (z[i] - z[j]) * order[(i, j)]
            if v > 0: w = np.arange(-9, 10); e = .06 * v * np.exp(-(w / 5) ** 2); np.add.at(d, (i + w) % n, e * order[(i, j)]); np.add.at(d, (j + w) % n, -e * order[(i, j)])
        z = np.clip(np.where(hold, fixed, z + d), floor, 33.6); z = z * .9 + .1 * sm(z, 1)
    gaps = [round(float(min((z[i] - z[j]) * order[(i, j)] for i, j in g)), 1) for g in seen]; out['real_madrid_coaster']['path'] = [[*q[:2], round(float(h), 2), q[3]] for q, h in zip(out['real_madrid_coaster']['path'], z)]
    print('coaster', n, 'points, worst fit', max(dd), 'top', z.max().round(1), 'crossings', gaps, 'steepest', round(float(np.abs(np.diff(z)).max() / 2), 2), 'over the lane', z[floor > 6].min().round(1), 'bend', round(float(np.abs(np.roll(z, 2) - 2 * z + np.roll(z, -2)).max() / 16), 3), [(tuple(E[g[0][0]].round()), round(float(z[g[0][0]]), 1), round(float(z[g[0][1]]), 1)) for g, q in zip(seen, gaps) if q < 4]); out['real_madrid_coaster']['lane'] = (np.array(lane.coords) - (a, b)).round(2).tolist(); u, v = np.array([.463, -.887]), np.array([.887, .463]); S = np.array([9., -41.]) - (a, b)
    for q, s0, s1 in (('st0', 4, 25), ('st1', 28, 48)): out['real_madrid_coaster'][q] = [(S + u * s + v * w).round(2).tolist() for s, w in ((s0, -4.6), (s1, -4.6), (s1, 4.6), (s0, 4.6))]
if 'terra' in rows:  # the round "generator" shapes are the solar trees
    t = pq.read_table(RAW / 'building.parquet', columns=['geometry', 'height']); near = []; [near.append(c) for c in (g.centroid for g, h in zip(layer('building'), t['height'].to_pylist()) if h == 12 and 40 < g.area < 200 and abs(g.centroid.x + 14700) < 130 and abs(g.centroid.y + 31690) < 115) if all(c.distance(q) > 3 for q in near)]; out['terra'] = dict(trees=local(rows['terra'], [(p.x, p.y) for p in near])); print('trees', len(near))
for i, k, P in (('legoland_dubai', 'gate', [(-29329, -36097.5)]), ('legoland_castle', 'towers', [(-29044.5, -36240.5), (-29062, -36244), (-28994, -36256)]), ('legoland_water_park', 'towers', [(-29097.2, -35848), (-29087, -35867.5), (-29222, -35934.5), (-29269, -35947)]), ('legoland_water_park', 'sign', [(-29040, -35851)]), ('legoland_hotel', 'door', [(-29343, -36242)]),
    ('real_madrid_world', 'front', [(-29354, -35852), (-29332, -35868)]), ('riverland_dubai', 'gate', [(-29523.5, -36337.5), (-29505.5, -36337.5)])):
    if i in rows: out[i][k] = local(rows[i], P)
for i, k, a in (('legoland_water_park', 'sign', 200.0), ('legoland_hotel', 'door', -3.5)):  # direction of the wall, degrees on the map
    if i in rows: out[i][k].append([round(float(np.radians(a - rows[i]['rot'])), 3)])
if 'riverland_dubai' in rows: out['riverland_dubai']['turrets'] = [q + e for q, e in zip(local(rows['riverland_dubai'], [(-29526.5, -36331), (-29503, -36327), (-29544.5, -36261), (-29503.5, -36253)]), ([2.8, 12], [2.5, 11], [3.0, 13], [2.2, 10.5]))]
if 'img_worlds' in rows: r = rows['img_worlds']; out['img_worlds'].update(lobe=local(r, [(1980.9, -18062)]), r=66.9)  # circle through the round part of the outline
if 'gv_gate' in rows:
    r = rows['gv_gate']; P = out['gv_gate']['base']; out['gv_gate']['doors'] = local(r, [(825, -19186), (849, -19187), (877, -19212), (886, -19227)]); A, B = local(r, [(797, -19184), (891, -19246)]); near = lambda q: int(np.argmin(np.hypot(*(np.array(P) - q).T))); i, j = near(A), near(B)
    side = lambda i, j: np.mean([P[k % len(P)][1] for k in range(i, i + (j - i) % len(P) + 1)]); out['gv_gate']['outer'] = [i, j] if side(i, j) < side(j, i) else [j, i]; print('gate', out['gv_gate']['outer'], len(P), out['gv_gate']['doors'])
if 'autodrome' in rows: r = rows['autodrome']; P = local(r, [(-6405.7, -21846.7), (-6143.7, -21860.4)]); out['autodrome'].update(x=[P[0][0], P[1][0]], yf=[P[0][1], P[1][1]]); print('pits', P)
# The race track is on no map layer here. These points follow the course as it shows in Sentinel-2 (10 m to a pixel), so they are good to about 5 m.
TRACK = {"gp": [[-6500, -21847], [-6450, -21853], [-6280, -21866], [-6100, -21878], [-5950, -21888], [-5875, -21891], [-5845, -21880], [-5835, -21852], [-5842, -21820], [-5875, -21770], [-5950, -21687], [-6008, -21632], [-6058, -21608], [-6117, -21613], [-6158, -21645], [-6183, -21674], [-6217, -21684], [-6250, -21664], [-6262, -21628], [-6250, -21595], [-6250, -21562], [-6271, -21528], [-6283, -21497], [-6315, -21483], [-6400, -21507], [-6500, -21541], [-6583, -21574], [-6658, -21595], [-6696, -21582], [-6717, -21549], [-6718, -21512], [-6696, -21462], [-6650, -21432], [-6542, -21424], [-6450, -21424], [-6408, -21403], [-6398, -21370], [-6417, -21324], [-6458, -21291], [-6508, -21278], [-6546, -21295], [-6583, -21341], [-6608, -21355], [-6708, -21378], [-6800, -21407], [-6838, -21437], [-6852, -21487], [-6846, -21553], [-6829, -21637], [-6824, -21700], [-6846, -21737], [-6852, -21787], [-6832, -21828], [-6783, -21847], [-6667, -21849]], "east": [[-6340, -21490], [-6300, -21474], [-6200, -21437], [-6142, -21407], [-6000, -21362], [-5867, -21312], [-5742, -21272], [-5712, -21271], [-5696, -21291], [-5704, -21320], [-5742, -21362], [-5768, -21395], [-5771, -21428], [-5750, -21462], [-5700, -21499], [-5617, -21541], [-5550, -21574], [-5512, -21603], [-5506, -21632], [-5529, -21653], [-5583, -21660], [-5667, -21649], [-5742, -21632], [-5867, -21587], [-5950, -21549], [-6017, -21528], [-6058, -21520], [-6108, -21499], [-6142, -21466], [-6152, -21432], [-6135, -21405]], "l1": [[-6850, -21500], [-6838, -21530], [-6817, -21541], [-6783, -21541], [-6742, -21512], [-6690, -21458], [-6660, -21437]], "l2": [[-6480, -21536], [-6506, -21552], [-6508, -21620], [-6525, -21657], [-6550, -21670], [-6667, -21672], [-6750, -21678], [-6800, -21692], [-6824, -21712]]}
if 'autodrome_track' in rows:
    r = rows['autodrome_track']; G = Terrain(); ACROSS = [-11, -6.5, 0, 6.5, 11]
    def ground(x, y): fx, fy = (x - G.x0) / G.s, (y - G.y0) / G.s; i, j = int(fx), int(fy); a, b = fx - i, fy - j; h = G.h; return float((h[j, i] * (1 - a) + h[j, i + 1] * a) * (1 - b) + (h[j + 1, i] * (1 - a) + h[j + 1, i + 1] * a) * b)
    z0 = r.get('base', ground(r['x'], r['y'])); lines = {}
    for k, P in TRACK.items():
        P = np.array(P, float); closed = k == 'gp'
        for _ in range(3): Q = np.roll(P, -1, 0); C = np.stack([P * .75 + Q * .25, P * .25 + Q * .75], 1).reshape(-1, 2); P = C if closed else np.vstack([P[:1], C[1:-3], P[-1:]])
        l = shapely.LineString(np.vstack([P, P[:1]]) if closed else P); n = int(l.length / 6); X = np.array([l.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)]); d = np.gradient(X, axis=0); d /= np.hypot(*d.T)[:, None]
        if closed: d[0] = d[-1] = (d[0] + d[-1]) / np.hypot(*(d[0] + d[-1]))
        lines[k] = [[*q, *(round(ground(p[0] + s[1] * o, p[1] - s[0] * o) - z0, 2) for o in ACROSS)] for q, p, s in zip(local(r, X), X, d)]; print('track', k, round(l.length), 'ground', min(min(q[2:]) for q in lines[k]), max(max(q[2:]) for q in lines[k]))
    s = (-6200, -21871.5); a = np.arctan2(-7, 100) - np.radians(r['rot']); out['autodrome_track'] = dict(lines=lines, across=ACROSS, start=[[*local(r, [s])[0], round(ground(*s) - z0, 2)], [round(float(a), 4)]], dir=1); print('base', round(z0, 2))
json.dump(out, open(os.path.join(HERE, 'sights_parks.json'), 'w'), separators=(',', ':'))
