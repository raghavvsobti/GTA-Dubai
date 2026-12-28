"""Named towers get the shape and the colours they have in photos (Google Landmarks v2, see data/reference/photos.csv).
Reads the Overture buildings of the cache, writes data/towers.json: rows [x, y, style, height] in metres of the map, the height only where the one of the map is wrong. The styles are in src/core/towers.ts."""
import json, os, re
import pyarrow.parquet as pq, shapely
from geo import to_local
CACHE = os.environ.get('DD_CACHE', os.path.expanduser('~/gta-cache'))
STYLES = [(r'^The Tower$', 'tower'), (r'^AHS Tower$', 'yaqoub'), (r'^The Tower Plaza Hotel', 'plaza'), (r'^فندق جيفورا$', 'gevora'), (r'^The A-Tower$', 'attar'), (r'^Chelsea Tower$', 'chelsea', 250),
  (r'^Shangri La$', 'shangrila'), (r'^Dusit Thani', 'dusit'), (r'^Al Kharbash', 'kharbash'), (r'^Blue Tower \(HHHR', 'hhhr'), (r'^Millennium Tower$', 'millennium'), (r'^21st Century Tower$', 'century'), (r'^Rolex Tower$', 'rolex'), (r'^Fairmont Dubai', 'fairmont'),
  (r'World Trade Centre Residence', 'teal'), (r'^برج الماس$', 'almas'), (r'^23 Marina$', 'marina23'), (r'^Elite Residence$', 'elite'), (r'^Ocean Heights$', 'ocean'), (r'^DAMAC Heights$', 'damac'), (r'^Emirates Crown$', 'crown'),
  (r'^(Sadaf|Rimal|Bahar|Amwaj|Murjan|Shams) \d', 'jbr'), (r'^(Burj Residences|East South Ridge|South Ridge|Stand Point|Boulevard Central|Claren|29 Boulevard|8 Boulevard|BLVD Heights)', 'oldtown'), (r'^Executive Tower [A-M]', 'executive'), (r'^Boulevard Plaza', 'plazablue')]
t = pq.read_table(f'{CACHE}/raw/building.parquet', columns=['names', 'height', 'num_floors', 'geometry']).to_pylist()
# Sheikh Zayed Road from the Trade Centre to the Dubai Mall junction, only inside this box: names are used again elsewhere. Looks from photos of 2005 to 2023.
ROAD = (-5000, -7200, -1000, -1400); SZR = [(r'^API World Tower$', 'bluegrid'), (r'^Ascott Park Place$', 'greygrid'), (r'^Saeed Tower 1$', 'creamflats'), (r'^Grosvenor House Commercial', 'bluehat'), (r'^Latifa Tower$', 'blackribs'), (r'^City Tower 2$', 'navy'), (r'^City Tower 1$', 'tealbands', 95), (r'^Al Wasl Tower$', 'bluebands'), (r'^Millenium Executive', 'tealgold'),
  (r'^Al Safa Tower$', 'stone'), (r'^Zabeel Tower$', 'whiteflats'), (r'^Al Moosa Tower$', 'creamflats'), (r'^Al Moosa Tower 2$', 'sandflats'), (r'^Sahara Tower$', 'whiteflats'), (r'^Tower-[AB] Rostamani$', 'greyglass'), (r'^Saeed Tower - II$', 'tealsand'), (r'^Four Points by Sheraton$', 'tealhat'), (r'^dxb Tower$', 'darkhat'), (r'^Skyline Residence Tower$', 'goldblue'), (r'^Rotana Towers$', 'brownflats'),
  (r'^Sheikh Marwan Tower$', 'greyglass'), (r'^Al Hawai Tower$', 'tealbands'), (r'^Emirates Grand Hotel', 'redblue'), (r'^Number One Tower', 'greengold'), (r'^Dr\. Khalifa Tower$', 'brickflats'), (r'^Sheikh Ahmed Tower$', 'crownflats'), (r'^Aspin Tower$', 'whiteslab'), (r'^Al Meraikhi Tower$', 'sandflats'), (r'^(ريزيدنس ان|Carlton Downtown Hotel)$', 'twinblue'),
  (r'^Capricorn Tower$', 'capricorn'), (r'^The Maze Tower$', 'maze'), (r'^Al Ghadeer Tower$', 'goldflats'), (r'^Al Attar Business Tower$', 'bluesand'), (r'^Jumera Tower$', 'stone'), (r'^Sky Tower$', 'greyglass'), (r'^Al Attar Tower$', 'greenposts'), (r'^Ghaya Residence$', 'stone'), (r'^Oasis Tower$', 'brownflats'), (r'^Sama Tower$', 'tealglass'), (r'^(Sheraton Grand Hotel|Duja Tower)$', 'blueglass'), (r'^The H Dubai Business Tower$', 'greyglass'), (r'^Volta$', 'plainglass', 228),
  (r'^Manazel Al Safa Tower$', 'greycrown'), (r'^(Falcon Tower|MBK Tower)$', 'greyglass'), (r'^Escape Tower$', 'brownflats'), (r'^Tiara United Tower [12]$', 'bluegrey'), (r'^Single Business Tower$', 'darkbands'), (r'^Al Kawakeb Building [A-E]$', 'kawakeb'), (r'^Mazaya Shopping Centre$', 'mall', 22), (r'^Toyota Building$', 'creamflats'), (r'^White Swan$', 'plainwhite')]
# Al Barsha to the Marina and JLT, inside this box. Looks from drive photos of 2022 and 2023.
FAR = (-17000, -20000, -11000, -14500); SZR2 = [(r'^Sidra Tower$', 'whitedark'), (r'^Abyaar Tower$', 'whitegreen'), (r'^Arenco$', 'sailtip'), (r'^(Mesk|Murjan|Al Mass|Fairooz|Al Yass|Anbar) Tower$', 'domes'), (r'^Al Habtoor Tower$', 'creamfins'), (r'^Marina Diamond [1-5]$', 'blueframe'), (r'^(Marina Diamond 6|La Riviera Tower|Dolce Vita|Marina View Tower 1)$', 'whitegreen'), (r'^Radisson BLU Residence$', 'whiteflats'),
  (r'^Horizon Tower$', 'drumblue'), (r'^Fortune Tower$', 'drumblue'), (r'^Marina Residence$', 'bluedomes'), (r'^The Cascades$', 'whitedark'), (r'^Al Majara 1$', 'brownflats'), (r'^Al Majara 2$', 'tealsand'), (r'^West Avenue Tower$', 'whiteflats'), (r'^Silverene Tower [AB]$', 'bluedark'), (r'^Crowne Plaza Dubai Marina', 'blackglass'), (r'^Stella Di Mare', 'tealbands'), (r'^Stella Maris$', 'whitebands'), (r'^The Waves 1$', 'greyglass'), (r'^Al Zarooni Building A$', 'greyflats'),
  (r'^Armada Tower [123]$', 'twinblue'), (r'^Saba Tower [123]$', 'twinblue'), (r'^Reef Tower$', 'bluedark'), (r'^Hilton Residences JLT$', 'bluetan'), (r'^Al Shera Tower$', 'tealhat'), (r'^Goldcrest Executive Tower$', 'brownflats'), (r'^Indigo Tower$', 'silverfins')]
# towers without a name, low houses with a height from the photo (estimated), and towers that the map draws as a part of a low block: a point inside of the part
rows = [[-13209, -16050, 'tanblue', 264, 58, 62], [-12764, -15952, 'tanflats'], [-12898, -15730, 'brickflats'], [-12236, -15839, 'atana'], [-12267, -15796, 'atana'], [-12066, -15061, 'twinblue'], [-12088, -15032, 'twinblue'], [-13517, -16341, 'bluesand'], [-15017, -17459, 'blueblock'], [-15314, -17969, 'gatecream'], [-15380, -18023, 'creamflats'], [-15770, -18399, 'whiteflats'], [-16154, -18766, 'piers', 165],
  [-3850, -5934, 'stripes'], [-4227, -6334, 'tealbands'], [-4570, -6776, 'brownstone'], [-3935, -5651, 'arcade', 18], [-4014, -5745, 'arcade', 18], [-4053, -5792, 'mall', 18], [-4134, -5884, 'arcade', 16], [-1802, -2427, 'whiteflats'], [-1969, -2670, 'whitebands'], [-2000, -2724, 'whitebands'], [-2027, -2785, 'blueframe'], [-1655, -2095, 'conrad'], [-1771, -2359, 'whitebands'], [-1787, -2383, 'sail'], [-3180, -4609, 'twisted'], [-3120, -4945, 'slab'], [-3157, -5007, 'greyglass'], [-3201, -5071, 'horns']]
for x in t:
    n = (x['names'] or {}).get('primary') or ''
    own = False
    for q, B in [(q, B) for L, B in ((SZR, ROAD), (SZR2, FAR)) for q in L if re.search(q[0], n)]:
        c = to_local(shapely.from_wkb([x['geometry']]))[0].representative_point()
        if B[0] < c.x < B[2] and B[1] < c.y < B[3]: rows.append([round(c.x, 1), round(c.y, 1), *q[1:]]); print(n, rows[-1], x['height']); own = True; break
    if own: continue
    if not n or 'Fairmont' not in n and (x['height'] or (x['num_floors'] or 0) * 3.6) < 60: continue
    for p, *s in STYLES:
        if re.search(p, n):
            c = to_local(shapely.from_wkb([x['geometry']]))[0].representative_point(); rows.append([round(c.x, 1), round(c.y, 1), *s]); print(n, rows[-1], x['height']); break
rows.sort(key=lambda r: r[:2]); json.dump(rows, open(os.path.join(os.path.dirname(__file__), '..', 'data', 'towers.json'), 'w'), separators=(',', ':'), ensure_ascii=False); print(len(rows))

# Towers that the map draws only as parts of a low block are not in the far skyline of 05_build_tiles.py. Their boxes in add: [x, y, length, width, angle in hundredths, height, seed].
import collections, gzip, math
import numpy as np
HERE = os.path.join(os.path.dirname(__file__), '..'); sky = json.loads(gzip.open(f'{HERE}/public/world/skyline.json.gz').read()); lm = json.load(open(f'{HERE}/data/landmarks.json')); lm = lm if isinstance(lm, list) else lm['landmarks']
own = {i for i in pq.read_table(f'{CACHE}/raw/building.parquet', columns=['id'])['id'].to_pylist()}; out = []
for p in sorted(pq.read_table(f'{CACHE}/raw/building_part.parquet', columns=['building_id', 'height', 'min_height', 'num_floors', 'min_floor', 'geometry']).to_pylist(), key=lambda p: -(p['height'] or (p['num_floors'] or 0) * 3.6)):
    h = p['height'] or (p['num_floors'] or 0) * 3.6
    if h < 70 or (p['min_height'] or (p['min_floor'] or 0) * 3.6) > 4 or p['building_id'] not in own: continue
    g = to_local(shapely.from_wkb([p['geometry']]))[0]
    if g.area < 250: continue
    c = g.centroid
    if not os.path.exists(f'{HERE}/public/world/t/{math.floor(c.x / 1000)}_{math.floor(c.y / 1000)}.json.gz'): continue
    near = lambda l, d: any(math.hypot(x - c.x, y - c.y) < d for x, y in l)
    if near([(m['x'], m['y']) for m in lm], 45) or near([(r[0], r[1]) for r in sky if r[5] > .7 * h], 40) or near([(r[0], r[1]) for r in out], 24): continue
    q = np.array(shapely.minimum_rotated_rectangle(g).exterior.coords); a, b = q[1] - q[0], q[2] - q[1]
    out.append([round(c.x), round(c.y), round(float(np.hypot(*a))), round(float(np.hypot(*b))), round(math.atan2(a[1], a[0]) * 100), round(h), int(p['building_id'][:6], 16) % 65536])
# Boxes of houses whose height was only a guess (src/core/guessed.ts says why) go away.
flat = {(int(x['id'][:6], 16) % 65536) for x in pq.read_table(f'{CACHE}/raw/building.parquet', columns=['id', 'height', 'num_floors']).to_pylist() if not x['height'] and not x['num_floors']}
tall = [(c.x, c.y) for c in shapely.centroid(to_local(shapely.from_wkb([x['geometry'] for x in t if x['height'] or x['num_floors']])))]; from scipy.spatial import cKDTree; tall = cKDTree(tall)
drop = [[r[0], r[1]] for r in sky if r[5] > 45 and r[6] in flat and tall.query((r[0], r[1]))[0] > 3]
out.sort(); json.dump(dict(add=out, drop=drop), open(f'{HERE}/data/skyline_fix.json', 'w'), separators=(',', ':')); print('towers in parts for the far skyline', len(out), 'guesses dropped', len(drop), 'of', len(sky))
