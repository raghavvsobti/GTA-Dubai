"""Named towers get the shape and the colours they have in photos (Google Landmarks v2, see data/reference/photos.csv).
Reads the Overture buildings of the cache, writes data/towers.json: rows [x, y, style] in metres of the map. The styles are in src/core/towers.ts."""
import json, os, re
import pyarrow.parquet as pq, shapely
from geo import to_local
CACHE = os.environ.get('DD_CACHE', os.path.expanduser('~/gta-cache'))
STYLES = [(r'^The Tower$', 'tower'), (r'^AHS Tower$', 'yaqoub'), (r'^The Tower Plaza Hotel', 'plaza'), (r'^فندق جيفورا$', 'gevora'), (r'^The A-Tower$', 'attar'), (r'^Chelsea Tower$', 'chelsea'),
  (r'^Shangri La$', 'shangrila'), (r'^Dusit Thani', 'dusit'), (r'^Al Kharbash', 'kharbash'), (r'^Blue Tower \(HHHR', 'hhhr'), (r'^Millennium Tower$', 'millennium'), (r'^21st Century Tower$', 'century'), (r'^Rolex Tower$', 'rolex'), (r'^Fairmont Dubai', 'fairmont'),
  (r'World Trade Centre Residence', 'teal'), (r'^برج الماس$', 'almas'), (r'^23 Marina$', 'marina23'), (r'^Elite Residence$', 'elite'), (r'^Ocean Heights$', 'ocean'), (r'^DAMAC Heights$', 'damac'), (r'^Emirates Crown$', 'crown'),
  (r'^(Sadaf|Rimal|Bahar|Amwaj|Murjan|Shams) \d', 'jbr'), (r'^(Burj Residences|East South Ridge|South Ridge|Stand Point|Boulevard Central|Claren|29 Boulevard|8 Boulevard|BLVD Heights)', 'oldtown'), (r'^Executive Tower [A-M]', 'executive'), (r'^Boulevard Plaza', 'plazablue')]
t = pq.read_table(f'{CACHE}/raw/building.parquet', columns=['names', 'height', 'num_floors', 'geometry']).to_pylist()
rows = []
for x in t:
    n = (x['names'] or {}).get('primary') or ''
    if not n or (x['height'] or (x['num_floors'] or 0) * 3.6) < 60: continue
    for p, s in STYLES:
        if re.search(p, n):
            c = to_local(shapely.from_wkb([x['geometry']]))[0].representative_point(); rows.append([round(c.x, 1), round(c.y, 1), s]); print(n, rows[-1], x['height']); break
rows.sort(); json.dump(rows, open(os.path.join(os.path.dirname(__file__), '..', 'data', 'towers.json'), 'w'), separators=(',', ':')); print(len(rows))
