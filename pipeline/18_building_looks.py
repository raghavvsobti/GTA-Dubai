"""Facade colours and materials that the map knows: data/building_looks.json.

Input: building.parquet from Overture, no downloads. Few buildings carry these tags (about 280 in the whole region), the rest keep the paint the game picks.
Height, floors, use and names come with the tiles, see 05_build_tiles.py.
  python 18_building_looks.py     writes [x, y, colour as 4 bit red, green, blue or -1, material 0 none, 1 glass, 2 concrete or plaster, 3 stone, 4 metal], metres
"""
import json
import pyarrow.compute as pc, pyarrow.parquet as pq, shapely
from config import RAW, ROOT
from geo import to_local

MATERIAL = {'glass': 1, 'concrete': 2, 'plaster': 2, 'stone': 3, 'metal': 4}
REGION = shapely.box(-66000, -70000, 93000, 15000)

if __name__ == '__main__':
    t = pq.read_table(RAW / 'building.parquet', columns=['facade_color', 'facade_material', 'geometry'])
    t = t.filter(pc.or_(pc.is_valid(t['facade_color']), pc.is_valid(t['facade_material'])))
    out = []
    for r, g in zip(t.to_pylist(), to_local(shapely.from_wkb(t['geometry'].to_pylist()))):
        p = g.representative_point()
        if not REGION.contains(p): continue
        c = r['facade_color']; v = int(c[1:], 16) if c and len(c) == 7 else -1
        rgb = -1 if v < 0 else round((v >> 16) / 17) * 256 + round((v >> 8 & 255) / 17) * 16 + round((v & 255) / 17)
        out.append([round(p.x, 1), round(p.y, 1), rgb, MATERIAL.get(r['facade_material'], 0)])
    out.sort()
    (ROOT / 'data' / 'building_looks.json').write_text('[\n' + ',\n'.join(json.dumps(r, separators=(',', ':')) for r in out) + '\n]\n')
    print(len(out))
