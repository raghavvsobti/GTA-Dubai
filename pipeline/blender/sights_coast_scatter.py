"""Shorelines, sand, palms, umbrellas, boats and kites of the coast group. Called by sights_coast_plan.py, writes src/render/models/sights/coast.json.

Everything in that file is in the frame of its model: x along rot, y to the left, z up, metres.
"""
import math, pickle
import numpy as np, shapely
from shapely.geometry import LineString, Point, Polygon
from config import BUILD

# kind of plant: 0 date palm, 1 washingtonia, 5 hedge, 6 shrub
BEACH = dict(
    kite_beach=dict(beach=(-9348, -8976), axis=54.5, span=(-560, 700), close=60, rows=[(16, 5.4), (22, 5.4)], runs=(38, 62), kites=9, palms=17, track=True, spots=dict(tower=(8, 27, 7), kiosk=(9, 'track', 9), rack=(7, 34, 5), net=(5, 46, 12), shower=(8, 'track', 6))),
    public_beach=dict(beach=(-10638, -10665), axis=54, span=(-390, 400), close=12, rows=[(17, 6.0), (23, 6.0)], runs=(48, 42), kites=0, palms=12, track=True, spots=dict(tower=(4, 30, 7), shade=(26, 52, 6), kiosk=(4, 'track', 9), shower=(4, 'track', 6))),
    j1_beach=dict(beach=(-4457, -2010), axis=55.9, span=(-400, 400), close=12, rows=[(9, 4.6), (13.5, 4.6), (18, 4.6)], runs=(58, 12), kites=0, palms=11, track=False, spots=dict(tower=(3, 26, 5))),
    la_mer=dict(beach=(-4134, -1495), axis=55.9, span=(-400, 400), close=12, rows=[], runs=(50, 50), kites=0, palms=16, track=False, cover=[(-4505, -1785), (-4300, -1560)], spots=dict(tower=(2, 24, 6), shade=(8, 40, 6))))
# palms round these: outline names of the plan, how many, how far from the walls, least distance between two
GREEN = dict(souk_madinat=(['souk'], 90, 16, 5.5), mina_salam=(['hotel'], 60, 20, 6), al_qasr=(['hotel'], 60, 20, 6), madinat_arena=(['hall'], 26, 14, 8), dar_al_masyaf=([f'v{i}' for i in range(8)], 70, 12, 5), wild_wadi=([], 95, 0, 5.5), concrete=([], 0, 0, 5), kempinski_moe=(['hotel'], 26, 9, 7), mall_emirates=(['mall'], 60, 13, 8), ibn_gate=(['oaks', 'offices'], 30, 12, 8), hills_mall=(['mall'], 46, 16, 9))


def roads(area):
    """Centre lines with half their width, from the road build."""
    n = pickle.load(open(BUILD / 'net.pkl', 'rb')); L = [LineString(e['P'][:, :2]) for e in n['E']]; hw = lambda e: e['lw'] * sum(e['l']) / 2 + (2.2 if e['c'] < 9 else .3)
    return [(L[i], hw(n['E'][i]), n['E'][i]['c']) for i in shapely.STRtree(L).query(area, predicate='intersects')]


def shoreline(land, b, sea):
    """Smooth water edge along one beach, sand on its left. land: ground without the sea."""
    a = math.radians(b['axis']); u = (math.cos(a), math.sin(a)); c = b['centre']; f = lambda s, d: (c[0] + u[0] * s - u[1] * d, c[1] + u[1] * s + u[0] * d); win = Polygon([f(b['span'][0], -260), f(b['span'][1], -260), f(b['span'][1], 330), f(b['span'][0], 330)])
    near = land.intersection(win.buffer(200)); k = b['close']; full = shapely.union_all([near, near.buffer(k).buffer(-k).intersection(b['shape'].buffer(k * 1.5))]); edge = full.boundary.intersection(win.buffer(-1)).intersection(b['shape'].buffer(k * 1.5)).difference(near.buffer(-1)); edge = shapely.line_merge(shapely.union_all([q for q in shapely.get_parts(edge) if q.length > .5])); line = max(shapely.get_parts(edge), key=lambda q: q.length)
    n = max(8, int(line.length / 9)); P = np.array([line.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)])
    for _ in range(10): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
    m = len(P) // 2; t = P[m + 1] - P[m]; left = Point(P[m] + np.array([-t[1], t[0]]) / np.linalg.norm(t) * 12)
    if not full.contains(left): P = P[::-1]
    S = np.vstack([P, [P[-1] + np.array(q) for q in ()]]) if False else P; nn = normals(S); inland = Polygon(np.vstack([S, (S + nn * -34)[::-1]])).buffer(0); fill = inland.difference(near.buffer(.01)); fills = [q for q in shapely.get_parts(fill.buffer(-.4).buffer(.8)) if q.geom_type == 'Polygon' and q.area > 12]
    return P, fills


def normals(P):
    """Unit vectors towards the sea, for a line with the sand on its left."""
    t = np.gradient(np.asarray(P, float), axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; return np.stack([t[:, 1], -t[:, 0]], 1)


def scatter(zone, n, gap, r, keep=()):
    out = list(keep); x0, y0, x1, y1 = zone.bounds; shapely.prepare(zone); new = []
    for _ in range(n * 60):
        if len(new) >= n: break
        p = (r.uniform(x0, x1), r.uniform(y0, y1))
        if zone.contains(Point(p)) and all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > gap * gap for q in out): out.append(p); new.append(p)
    return new


def run(plan, rows, layer):
    """Adds the shore outlines to the plan, positions to the beach rows, and returns the scatter."""
    out = {}; by = {r['id']: r for r in rows}; W = [g for q, g in layer('water')]; B = [g for q, g in layer('building')]; sea = max(W, key=lambda g: g.area); beach = [g for q, g in layer('land') if q['class'] in ('beach', 'sand')]; track = [g for q, g in layer('land_use') if g.geom_type == 'LineString' and 'Running Track' in str(q['names'])]; rnd = lambda P: [[round(float(v), 2) for v in p] for p in P]
    for i, b in BEACH.items():
        r = by[i]; g = np.random.default_rng(len(i)); p = Point(b['beach']); shape = min(beach, key=lambda q: (q.distance(p), q.area)); b |= dict(shape=shape, centre=b['beach']); land = shapely.box(*shape.buffer(900).bounds).difference(sea); P, fills = shoreline(land, b, sea); N = normals(P); line = LineString(P); o = plan[i]; o['_shore'] = rnd(P)
        for k, q in enumerate(fills): o[f'_fill{k}'] = rnd(list(shapely.simplify(q, .3).exterior.coords)[:-1])
        near = shape.buffer(80); R = roads(shapely.box(*shape.bounds)); houses = shapely.union_all([q for q in B if q.distance(line) < 400]); streets = shapely.union_all([q.buffer(w + 1.5) for q, w, c in R if q.intersects(near)] or [Polygon()]); sand = shapely.union_all([shape, *fills])
        if b['track'] and track:
            t = min(track, key=lambda q: q.distance(line)); a = math.radians(b['axis']); u = np.array([math.cos(a), math.sin(a)]); s0, s1 = sorted(((P[0] - P[len(P) // 2]) @ u, (P[-1] - P[len(P) // 2]) @ u)); c = P[len(P) // 2]; f = lambda s, d: tuple(c + u * s + np.array([-u[1], u[0]]) * d); t = t.intersection(Polygon([f(s0, -500), f(s1, -500), f(s1, 300), f(s0, 300)])); t = max(shapely.get_parts(shapely.line_merge(t) if t.geom_type != 'LineString' else t), key=lambda q: q.length); o['_track'] = rnd(shapely.simplify(t, .3).coords)
        # frame of the row from what the model covers
        a = math.radians(r['rot']); u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); A = np.vstack([P + N * 14, P] + [np.array(o[k]) for k in o if k != '_shore' and k[:2] != '__' and len(o[k])] + [np.array(b.get('cover', [P[0]]))]); s, d = A @ u, A @ v; cs, cd = (s.min() + s.max()) / 2, (d.min() + d.max()) / 2; r |= dict(x=round(cs * u[0] + cd * v[0], 1), y=round(cs * u[1] + cd * v[1], 1), size=[round(float(np.ptp(s)), 1), round(float(np.ptp(d)), 1)])
        F = lambda x, y: (round((x - r['x']) * u[0] + (y - r['y']) * u[1], 2), round((x - r['x']) * v[0] + (y - r['y']) * v[1], 2)); L = line.length; free = sand.buffer(-1).difference(houses.buffer(3.5)).difference(streets); shapely.prepare(free); seats = []
        used = []; ln = {'track': LineString(o['_track'])} if '_track' in o else {} # towers, kiosks and shades, evenly spaced along the shore or the track
        for k, (cnt, at, room) in b['spots'].items():
            base, away = (ln['track'], -8.5) if at == 'track' else (line, at); got = []; phase = {'tower': .5, 'kiosk': .35, 'shower': .8, 'rack': .15, 'net': .62, 'shade': .5}[k]
            for j in range(cnt):
                for shift in (0, .12, -.12, .25, -.25, .4, -.4):
                    s = base.length * min(.995, max(.005, (j + phase + shift) / cnt)); q = np.array(base.interpolate(s).coords[0]); e = np.array(base.interpolate(min(base.length, s + .5)).coords[0]) - np.array(base.interpolate(max(0, s - .5)).coords[0]); e /= np.linalg.norm(e); n = np.array([e[1], -e[0]])
                    if (np.array(line.interpolate(line.project(Point(q))).coords[0]) - q) @ n < 0 and at == 'track': n = -n
                    p = q - n * away; c = Point(p).buffer(room / 2)
                    if free.contains(c) and all(Point(p).distance(Point(z[:2])) > (room + z[2]) / 2 + 1 for z in used): used.append((*p, room)); got.append([round(float(p[0]), 2), round(float(p[1]), 2), round(math.atan2(n[1], n[0]), 3)]); break
            o['_' + k] = got
        on, gap = b['runs']; taken = shapely.union_all([Point(z[:2]).buffer(z[2] / 2 + 1.2) for z in used] or [Polygon()]); free = free.difference(taken); shapely.prepare(free)
        for j, (dist, step) in enumerate(b['rows']):
            s = 6.0
            while s < L - 6:
                if (s % (on + gap)) < on:
                    q = np.array(line.interpolate(s).coords[0]); e = np.array(line.interpolate(s + .5).coords[0]) - q; e /= np.linalg.norm(e); n = np.array([e[1], -e[0]]); p = q - n * (dist + g.uniform(-.3, .3))
                    if free.contains(Point(p).buffer(1.6)): seats.append([*F(*p), round(math.atan2(n[1], n[0]) - a + g.uniform(-.04, .04), 3), int(s // (on + gap))])
                s += step
        out[i] = dict(seats=seats, shore=[F(*p) for p in P]); keep = [(q[0], q[1]) for q in seats]
        back = (LineString(o['_track']).buffer(9).difference(LineString(o['_track']).buffer(3.6)) if '_track' in o else sand.difference(line.buffer(30)).union(houses.buffer(9).difference(houses.buffer(2)).intersection(sand.buffer(40)))).difference(houses.buffer(2)).difference(streets).difference(line.buffer(22)).difference(sea.buffer(4)).difference(taken); pal = scatter(back, int(L / b['palms'] * 1.5), 7, g); out[i]['plants'] = [[0 if g.random() < .8 else 1, *F(*p), 0, round(g.uniform(.8, 1.15), 2), round(g.uniform(0, 6.28), 2)] for p in pal]
        if b['kites']: out[i]['kites'] = [[*F(*(line.interpolate(L * (.12 + .76 * k / (b['kites'] - 1))).coords[0] + np.array(N[int(len(N) * (.12 + .76 * k / b['kites']))]) * g.uniform(45, 170))), round(g.uniform(0, 6.28), 2), k % 6] for k in range(b['kites'])]
    water = shapely.union_all([q for q in W if q is not sea]); Rm = roads(shapely.union_all([shapely.box(*Polygon(q).buffer(60).bounds) for i in GREEN for k, q in plan[i].items() if len(q) > 3])); street = shapely.union_all([q.buffer(w + 1.2) for q, w, c in Rm]); T = shapely.STRtree(B)
    for i, (names, n, far, gap) in GREEN.items():
        if not n: continue
        r = by[i]; g = np.random.default_rng(n); a = math.radians(r['rot']); u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); F = lambda x, y: (round((x - r['x']) * u[0] + (y - r['y']) * u[1], 2), round((x - r['x']) * v[0] + (y - r['y']) * v[1], 2)); own = [shapely.make_valid(Polygon(plan[i][k])) for k in names]
        if i == 'wild_wadi': o = plan[i]; zone = Polygon(o['_park']).buffer(-3).difference(shapely.union_all([Polygon(o[k]).buffer(3.5) for k in o if k != '_park'])).difference(Point(-11107, -11681).buffer(19)); zone = zone.difference(LineString([(-11150, -11630), (-11128, -11642), (-11124, -11664), (-11146, -11676), (-11166, -11690), (-11176, -11712), (-11160, -11722), (-11140, -11706), (-11124, -11692), (-11110, -11662), (-11108, -11636), (-11124, -11612)]).buffer(6)).difference(Point(-11140, -11700).buffer(9))
        else: S = shapely.union_all(own); zone = S.buffer(far).difference(S.buffer(1.8 if i != 'mall_emirates' else 4)); zone = zone.difference(water.buffer(1.0)).difference(shapely.union_all([B[k] for k in T.query(zone)]).buffer(1.8))
        zone = zone.difference(street); pal = scatter(zone, n, gap, g); out[i] = dict(plants=[[(0 if g.random() < .75 else 1) if k % 5 else 6, *F(*p), 0, round(g.uniform(.75, 1.2), 2), round(g.uniform(0, 6.28), 2)] for k, p in enumerate(pal)])
    # abras: pieces of the canals without a bridge over them
    canal = min((q for q in W if q.contains(Point(-11600, -12250)) or q.distance(Point(-11600, -12250)) < 60), key=lambda q: (q.area < 20000, q.area)); br = shapely.union_all([g.buffer(5) for q, g in layer('infrastructure') if q['class'] == 'bridge'] + [q.buffer(3) for q, w, c in Rm]); r = by['souk_madinat']; a = math.radians(r['rot']); u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); boats = []
    for e in (7, 4.5):
        for q in shapely.get_parts(canal.buffer(-e)):
            if q.area < 60 or q.distance(Point(-11530, -12350)) > 330: continue
            for l in shapely.get_parts(shapely.line_merge(q.exterior.difference(br))):
                if l.length > 75 and all(l.distance(LineString(m)) > 5 for m in boats): boats.append(shapely.simplify(shapely.LineString([l.interpolate(s).coords[0] for s in np.arange(0, l.length, 4)]), .15).coords)
    out['souk_madinat']['boats'] = [[[round((x - r['x']) * u[0] + (y - r['y']) * u[1], 1), round((x - r['x']) * v[0] + (y - r['y']) * v[1], 1)] for x, y in b] for b in sorted(boats, key=lambda q: -len(q))[:7]]
    out['souk_madinat']['plants'] = [p for p in out['souk_madinat']['plants'] if not (p[1] < -60 and abs(p[2] + 1.8) < 9)] # the door of the Theatre of Digital Art stays in view
    return out
