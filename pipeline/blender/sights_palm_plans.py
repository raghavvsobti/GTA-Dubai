"""Rows and outlines for sights_palm.py from the map cache (OpenStreetMap through Overture).

  python pipeline/blender/sights_palm_plans.py

Writes the `landmarks` of data/sights/palm.json (its `sights` stay as they are) and pipeline/blender/sights_palm.json with outlines in the
frame of each row: metres, x along `rot`, y to its left. A row turns with the long side of its main outline unless `rot` is given.
"""
import json, math, os, re, sys
import numpy as np, pyarrow.parquet as pq, shapely
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
from geo import RAW, to_local
AOI = shapely.box(-22500, -21000, -7000, 3000)
def layer(n):
    t = pq.read_table(RAW / f'{n}.parquet', columns=['id', 'geometry', 'height', 'min_height', 'class', 'num_floors'] if n == 'building' else ['id', 'geometry', 'height', 'min_height', 'building_id'] if n == 'building_part' else ['id', 'geometry', 'class']); g = to_local(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False))); ok = np.nonzero(shapely.intersects(g, AOI))[0]
    r = t.drop(['geometry']).take(ok).to_pylist(); return [(a, g[i]) for a, i in zip(r, ok)]
L = {n: layer(n) for n in ('building', 'building_part', 'land', 'land_use', 'water', 'infrastructure', 'segment')}
def pick(n, k):
    """A shape by the first letters of its id, or the smallest one around a point."""
    if isinstance(k, str): return next(g for r, g in L[n] if r['id'].startswith(k))
    p = shapely.Point(k); return min((g for r, g in L[n] if g.geom_type == 'Polygon' and g.contains(p)), key=lambda g: g.area)
def inside(n, box, cls=None):
    """Shapes with their centre in a box, in an outline [(x, y), ...] or in another shape ('layer', id)."""
    B = shapely.buffer(pick(*box), 1) if isinstance(box[0], str) else shapely.box(*box) if len(box) == 4 and not isinstance(box[0], tuple) else shapely.Polygon(box); return [(r, g) for r, g in L[n] if B.contains(g.centroid) and (cls is None or r['class'] in cls)]
WIDE = dict(motorway=6, trunk=6, primary=6, secondary=5.5, tertiary=5, residential=4.4, unclassified=4.4, living_street=4, service=3.4); ROADS = [(g, WIDE[r['class']]) for r, g in L['segment'] if r['class'] in WIDE]; TREE = shapely.STRtree([g for g, _ in ROADS])
def free(g):
    """The outline without the streets that cross it, if most of it stays."""
    if g.geom_type != 'Polygon': return g
    k = [shapely.buffer(ROADS[i][0], ROADS[i][1], cap_style='flat') for i in TREE.query(g, predicate='dwithin', distance=6)]; h = max(shapely.get_parts(shapely.difference(g, shapely.union_all(k))), key=lambda p: p.area) if k else g; h = shapely.Polygon(h.exterior); return shapely.simplify(h, .4) if h.area > .5 * g.area and h.area < g.area - 1 else g
def villas(name):
    """Houses within 75 m of the street of one frond, each with the direction away from the street."""
    S = ALL[name]; o = []
    for r, g in L['building']:
        if g.geom_type == 'Polygon' and 60 < g.area < 1400 and (r['num_floors'] or 0) < 6 and (d := S.distance(g.centroid)) < 75 and all(d <= T.distance(g.centroid) for k, T in ALL.items() if k != name): g = free(g); p = shapely.shortest_line(S, g.centroid).coords; o.append((g, math.degrees(math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]))))
    return o
T_ = pq.read_table(RAW / 'segment.parquet', columns=['geometry', 'names']); STREETS = [(ge.as_py(), m.group(1)) for ge, nm in zip(T_['geometry'], T_['names']) if nm.as_py() and (m := re.search(r'Frond ([A-P]) Street', str(nm.as_py())))]
ALL = {k: shapely.union_all(to_local(shapely.from_wkb([g for g, q in STREETS if q == k]))) for k in sorted({k for _, k in STREETS})}

# id, English, Arabic, Hindi, height, main shape, what else goes into the plan {key: (layer, id or point or box)}, more row fields
from sights_palm_rows import ROWS
def main():
    F = os.path.join(HERE, '../../data/sights/palm.json'); old = json.load(open(F)) if os.path.exists(F) else {}; rows, plans = [], {}
    for r in ROWS:
        if 'frond' in r: r['v'] = villas(r['frond'])
        m = [ALL[r['frond']]] if 'frond' in r else [p for p in shapely.get_parts(pick('land', '814c583f')) if shapely.Polygon(r['world']).contains(p.centroid)] if 'world' in r else [pick(*k) for k in r['main']]; bw = [pick('infrastructure', i) for i in r.get('bw', [])]; h = r.get('hull'); u = (shapely.box(*h) if len(h) == 4 and not isinstance(h[0], tuple) else shapely.Polygon(h)) if h else shapely.union_all(m + bw); q = (u if u.area else shapely.buffer(u, 2, cap_style='flat')).minimum_rotated_rectangle; c = list(q.exterior.coords); e = max(((c[i], c[i + 1]) for i in range(2)), key=lambda e: math.dist(*e)); a = math.degrees(math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]))
        a = r['rot'] if 'rot' in r else 0 if h and not isinstance(h[0], tuple) else (a + 90) % 180 - 90 + r.get('turn', 0); x, y = r.get('at') or (round(q.centroid.x, 1), round(q.centroid.y, 1)); t = math.radians(a); C, S = math.cos(t), math.sin(t)
        def loc(P): P = np.asarray(P)[:, :2] - (x, y); return np.round(np.c_[P[:, 0] * C + P[:, 1] * S, P[:, 1] * C - P[:, 0] * S], 2).tolist()
        def ring(g, tol=.05): g = shapely.simplify(g, tol); return loc(shapely.orient_polygons(g).exterior.coords[:-1]) if g.geom_type == 'Polygon' else loc(g.coords) if g.geom_type == 'LineString' else [ring(p, tol) for p in g.geoms]
        P = {}
        for k, (n, w, *z) in r.get('plan', {}).items():
            if isinstance(w, tuple) and (len(w) == 4 or isinstance(w[0], (tuple, str))): P[k] = [dict(p=ring(free(g) if r.get('free') else g, r.get('tol', .2)), h=b.get('height'), m=b.get('min_height'), c=b.get('class'), f=b.get('num_floors'), id=b['id'][:8]) for b, g in inside(n, w, *z)]
            elif isinstance(w, list): P[k] = [ring(pick(n, i), r.get('tol', .2)) for i in w]
            else: P[k] = ring(pick(n, w))
        if 'frond' in r:  # centre, length, width, turn, side of the sea, area: the smallest rectangle shrunk to the area of the outline
            P['v'] = []
            for g, d in r['v']: e = list((q := g.minimum_rotated_rectangle).exterior.coords); k = math.sqrt(g.area / q.area); l, w = math.dist(e[0], e[1]), math.dist(e[1], e[2]); P['v'].append([*loc([(q.centroid.x, q.centroid.y)])[0], round(l * k, 1), round(w * k, 1), round(math.degrees(math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0])) - a, 1), round(d - a, 1), round(g.area)])
        P['main'] = [ring(free(g) if r.get('free') else g, r.get('tol', .05)) for g in m if 'frond' not in r]; P['bw'] = [ring(g, 4) for g in bw]; P['main'] = [q for p in P['main'] for q in (p if isinstance(p[0][0], list) else [p])]; plans[r['id']] = P; W = np.concatenate([np.asarray(p) for p in P['main'] + P['bw']] or [np.asarray(P['v'])[:, :2] if 'v' in P else np.asarray(ring(u))]); clear = [g for g, _ in r['v']] if 'frond' in r else [] if 'world' in r else [pick(*k) for k in r.get('clear', [('building', i) for i in r['clear_ids']] if 'clear_ids' in r else r['main'])] + [g for _, g in (inside('building', r['clear_in']) if 'clear_in' in r else [])]
        o = dict(id=r['id'], name=r['name'], ar=r['ar'], hi=r['hi'], x=x, y=y, rot=round(a, 2), size=r.get('size') or [round(float(v), 1) for v in np.ptp(W, 0)], height=r['height'], clear=0)
        if clear: o['clear_poly'] = [[[round(float(p[0]), 1), round(float(p[1]), 1)] for p in shapely.simplify(shapely.buffer(g, .6, join_style='mitre'), .6).exterior.coords[:-1]] for g in clear]
        for k in ('height_note', 'base', 'note', 'model'):
            if k in r: o[k] = r[k]
        rows.append(o); print(o['id'], x, y, o['rot'], o['size'], o['height'], 'clears', len(clear), {k: len(v) for k, v in P.items()})
    [p.pop('bw') for p in plans.values() if not p['bw']]; json.dump(plans, open(os.path.join(HERE, 'sights_palm.json'), 'w'), separators=(',', ':'))
    J = lambda v: json.dumps(v, ensure_ascii=False)
    with open(F, 'w') as f: f.write('{\n "note": ' + J(old.get('note') or 'Palm Jumeirah, Dubai Marina, JBR and Bluewaters. The landmarks rows are written by pipeline/blender/sights_palm_plans.py from the map, models by sights_palm.py.') + ',\n "landmarks": [\n  ' + ',\n  '.join(map(J, rows)) + '\n ],\n "sights": [\n  ' + ',\n  '.join(map(J, old.get('sights', []))) + '\n ]\n}\n')
main()
