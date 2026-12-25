"""Plans for the coast group: outlines of the map, cut out of the caches, and the rows of data/sights/coast.json.

  python pipeline/blender/sights_coast_plan.py      writes pipeline/blender/sights_coast_plan.json and data/sights/coast.json

Every outline is an OpenStreetMap or Overture shape in local metres (x east, y north). sights_coast.py models on top of them.
"""
import json, math, os, sys
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import numpy as np, pyarrow.parquet as pq, shapely
from config import RAW, ROOT
from geo import to_local
from sights_coast_rows import ROWS, SIGHTS, NOTE
import sights_coast_scatter

BOXES = [(-10700, -14700, -9400, -13400), (-12200, -12900, -10800, -11200), (-18900, -22800, -17600, -21500), (-6600, -16500, -5500, -15300), (-7950, -11650, -7250, -11000), (-6950, -9550, -6600, -9200), (-5200, -2700, -3700, -1100), (-11100, -11200, -10200, -10200), (-9900, -9950, -8500, -8000)]
AREA = shapely.union_all([shapely.box(*b) for b in BOXES])
def read(f):
    t = pq.read_table(RAW / f'{f}.parquet'); g = to_local(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False))); ix = shapely.STRtree(g).query(AREA, predicate='intersects'); return [(t.slice(i, 1).to_pylist()[0], g[i]) for i in ix.tolist()]
S = {}
def at(f, x, y, tol=0):
    """The smallest shape of a layer that holds the point."""
    if f not in S: S[f] = [(r, g) for r, g in read(f) if g.geom_type in ('Polygon', 'MultiPolygon')]
    p = shapely.Point(x, y); c = [g for r, g in S[f] if g.distance(p) <= tol]
    if not c: raise SystemExit(f'nothing in {f} at {x}, {y}')
    g = min(c, key=lambda g: (g.distance(p) > 0, g.area)); return max(shapely.get_parts(g), key=lambda q: q.area)
ring = lambda g, t=.4: [[round(x, 1), round(y, 1)] for x, y in list(shapely.orient_polygons(shapely.simplify(g, t)).exterior.coords)[:-1]]

def main():
    plan, rows = {}, []
    for r in ROWS:
        r = dict(r); o = {}
        for name, (f, x, y) in r.pop('plan', {}).items(): o[name] = ring(at(f, x, y, 3))
        for name, line, w in r.pop('cut', []): # a lane that crosses a corner of the outline stays free
            g = shapely.make_valid(shapely.Polygon(o[name])).difference(shapely.LineString(line).buffer(w, cap_style='square')); o['_whole_' + name] = o[name]; o[name] = ring(max(shapely.get_parts(g), key=lambda q: q.area))
        if 'clip' in r: # a slice of a long building across its axis: rot stays, position and size follow from the slice
            name, s0, s1 = r.pop('clip'); a = math.radians(r['rot']); u = (math.cos(a), math.sin(a)); f = lambda x, y: (x * u[0] + y * u[1], -x * u[1] + y * u[0]); lo, hi = (f(*q)[0] if q else v for q, v in ((s0, -1e6), (s1, 1e6)))
            g = shapely.make_valid(shapely.Polygon([f(*q) for q in o[name]])).intersection(shapely.box(lo, -1e6, hi, 1e6)); g = max(shapely.get_parts(g), key=lambda q: q.area); x0, y0, x1, y1 = g.bounds; b = lambda x, y: (x * u[0] - y * u[1], x * u[1] + y * u[0])
            o[name] = [[round(v, 1) for v in b(*q)] for q in list(shapely.orient_polygons(g).exterior.coords)[:-1]]; c = b((x0 + x1) / 2, (y0 + y1) / 2); r |= dict(x=round(c[0], 1), y=round(c[1], 1), size=[round(x1 - x0, 1), round(y1 - y0, 1)])
        keep = r.pop('keep', []); extra = r.pop('gone', []); gone = [o[k] for k in o if k not in keep and k[0] != '_' and '_whole_' + k not in o] + [o[k] for k in o if k.startswith('_whole_')] + [ring(at('building', x, y, 3)) for x, y in extra]
        plan[r['id']] = o; r['clear'] = 0
        if gone: r['clear_poly'] = [ring(shapely.buffer(shapely.Polygon(q), .5, join_style='mitre'), 1.0) for q in gone]
        for q in gone: # a U-shaped building has its centre outside its own outline
            g = shapely.make_valid(shapely.Polygon(q)); c = g.centroid
            if not g.contains(c): r['clear'] = 3; r.setdefault('clear_at', []).append([round(c.x, 1), round(c.y, 1)])
        if 'x' not in r:
            g = shapely.union_all([shapely.make_valid(shapely.Polygon(q)) for q in o.values()]); q = shapely.minimum_rotated_rectangle(g); c = q.centroid; e = sorted(((math.dist(a, b), math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))) for a, b in list(zip(q.exterior.coords, q.exterior.coords[1:]))[:2]), reverse=True)
            r |= dict(x=round(c.x, 1), y=round(c.y, 1), rot=round((e[0][1] + 90) % 180 - 90, 1), size=[round(e[0][0], 1), round(e[1][0], 1)])
        rows.append({k: r[k] for k in ('id', 'name', 'ar', 'hi', 'x', 'y', 'rot', 'size', 'height', 'clear', 'clear_poly', 'clear_at', 'height_note', 'base') if k in r})
    layers = {}; more = sights_coast_scatter.run(plan, rows, lambda f: layers.setdefault(f, read(f)))
    (ROOT / 'src/render/models/sights/coast.json').write_text(json.dumps(more, separators=(',', ':')) + '\n')
    (ROOT / 'pipeline/blender/sights_coast_plan.json').write_text(json.dumps(plan, separators=(',', ':')) + '\n')
    line = lambda l: ',\n'.join('    ' + json.dumps(q, ensure_ascii=False) for q in l)
    (ROOT / 'data/sights/coast.json').write_text('{\n  "note": ' + json.dumps(NOTE, ensure_ascii=False) + ',\n  "landmarks": [\n' + line(rows) + '\n  ],\n  "sights": [\n' + line(SIGHTS) + '\n  ]\n}\n', encoding='utf8')
    print({k: {a: len(b) for a, b in v.items()} for k, v in more.items()}); print(len(rows), 'models', len(SIGHTS), 'places', {k: {a: len(b) for a, b in v.items()} for k, v in plan.items()})

if __name__ == '__main__': main()
