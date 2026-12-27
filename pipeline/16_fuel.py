"""Canopies of petrol stations along the main roads: data/roadside/fuel.json.

Input: places of the kind gas_station and buildings of the class roof, both from Overture. No downloads.
A canopy counts when a station lies within 45 m of it, or when the roof itself carries the name of one, and when a motorway, trunk or primary road is nearer than 150 m and the game has a tile there.
The place, the size and the direction are mapped data. Names and brands stay out of the file, the game shows an invented one. Pumps and the sign are laid out by src/core/fuel.ts.
  python 16_fuel.py            writes [x, y, direction, length, width, x and y of the nearest point on the main road], metres
"""
import json, math, re
import pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq, shapely
from config import RAW, ROOT, WORLD
from geo import to_local

REACH, AREA, ROAD, SURE = 45, (180, 1500), 150, .75
REGION = shapely.box(-66000, -70000, 93000, 15000)
BRAND = re.compile('enoc|eppco|adnoc|emarat|اينوك|إينوك|أدنوك|ادنوك|إيبكو', re.I)


def local(rows): return to_local(shapely.from_wkb(rows))


def main():
    p = pq.read_table(RAW / 'place.parquet', columns=['geometry', 'basic_category', 'confidence']); p = p.filter(pc.and_(pc.equal(p['basic_category'], 'gas_station'), pc.greater_equal(p['confidence'], SURE)))
    b = pq.read_table(RAW / 'building.parquet', columns=['geometry', 'class', 'names']); b = b.filter(pc.equal(b['class'], 'roof')); roof = local(b['geometry'].to_pylist()); tree = shapely.STRtree(roof); area = shapely.area(roof)
    s = pq.read_table(RAW / 'segment.parquet', columns=['geometry', 'class']); s = s.filter(pc.is_in(s['class'], value_set=pa.array(['motorway', 'trunk', 'primary']))); road = local(s['geometry'].to_pylist()); near = shapely.STRtree(road)
    hit = {int(j) for q in local(p['geometry'].to_pylist()) for j in tree.query(q.buffer(REACH)) if roof[j].distance(q) < REACH} | {j for j, n in enumerate(b['names'].to_pylist()) if n and BRAND.search(str(n))}
    out = []
    for j in sorted(hit):
        if not AREA[0] < area[j] < AREA[1] or not REGION.contains(roof[j]): continue
        r = roof[j].minimum_rotated_rectangle; c = list(r.exterior.coords); a, w = math.dist(c[0], c[1]), math.dist(c[1], c[2]); m = r.centroid; l = road[near.nearest(m)]
        if l.distance(m) > ROAD or min(a, w) < 7 or not (WORLD / f't/{math.floor(m.x / 1000)}_{math.floor(m.y / 1000)}.json.gz').exists(): continue
        d = (c[1][0] - c[0][0], c[1][1] - c[0][1]) if a >= w else (c[2][0] - c[1][0], c[2][1] - c[1][1]); q = l.interpolate(l.project(m)); out.append([round(v, 1) for v in (m.x, m.y)] + [round(math.atan2(d[1], d[0]) % math.pi, 3)] + [round(v, 1) for v in (max(a, w), min(a, w), q.x, q.y)])
    out.sort(); (ROOT / 'data/roadside').mkdir(exist_ok=True); (ROOT / 'data/roadside/fuel.json').write_text('[\n' + ',\n'.join(json.dumps(r) for r in out) + '\n]\n'); print(len(out), 'canopies')


main()
