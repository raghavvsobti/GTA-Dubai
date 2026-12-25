"""Writes data/sights/nature.json and src/render/models/sights/nature_plants.json from the sizes that sights_nature.py measured.
  python sights_nature_rows.py <out folder>/sizes.json"""
import json, os, sys
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); S = json.load(open(sys.argv[1])); PL = json.load(open(os.path.join(ROOT, 'pipeline/blender/sights_nature_plans.json'), encoding='utf8'))
OV = 'OpenStreetMap shapes through Overture Maps, release 2026-12-16'; READ = ' Read 2026-12-25.'
# number, id, name of the player, Arabic, Hindi, where people arrive, kind, model, status, source of the status, position, what you see
P = [
 (62, 'miracle_garden_place', 'Dubai Miracle Garden', 'حديقة المعجزة دبي', 'दुबई मिरेकल गार्डन', -5705.6, -20411.5, 'garden', 'miracle_garden', 'open', 'https://whatson.ae/2026/09/dubai-miracle-garden-set-to-open-in-october-2026/ and https://gulfnews.com/uae/dubai-miracle-garden-season-15-opening-date-announced-heres-when-the-attraction-will-reopen-1.500682598: season October to May, this one from 8 October 2026 to 31 May 2027. Closed in summer.', OV + ', park outline, gate, beds and the aircraft', 'A garden of flower beds, flower arches and hearts, with a full size aircraft and a castle covered in flowers. It is open from October to May.'),
 (63, 'butterfly_garden_place', 'Dubai Butterfly Garden', 'حديقة الفراشات بدبي', 'दुबई बटरफ़्लाई गार्डन', -5457.0, -20350.0, 'garden', 'butterfly_garden', 'open', 'https://experiences.visitdubai.com/productDetail/103504 sells tickets for every day. One property guide says the garden closes in summer, so the months are not certain.', OV + ', building outlines and gate', 'Round domes full of butterflies, with large wings over the entrance.'),
 (65, 'qudra_lakes_place', 'Al Qudra Lakes', 'بحيرات القدرة', 'अल कुदरा झीलें', 7217.0, -45178.0, 'nature', 'qudra_lakes', 'open', 'https://www.visitdubai.com/en/stories/al-qudra-lakes describes the lakes as a free public place. No notice of a closure was found.', OV + ', outlines of the lakes', 'Man made lakes in the desert with islands, reeds, swans and flamingos.'),
 (66, 'love_lake_place', 'Love Lake', 'بحيرة الحب', 'लव लेक', 10876.0, -45313.0, 'nature', 'love_lake', 'open', 'https://www.bayut.com/mybayut/love-lake-dubai/ lists free entry at all hours. No notice of a closure was found.', OV + ', outline of the lake and the car park', 'Two linked hearts of water in the desert. The shape shows best from the air.'),
 (89, 'desert_reserve_place', 'Dubai Desert Conservation Reserve', 'محمية دبي الصحراوية', 'दुबई मरुस्थल संरक्षण अभयारण्य', 32780.0, -45863.0, 'nature', 'desert_reserve', 'open', 'https://www.emirates.com/media-centre/new-visitor-centre-opens-at-dubai-desert-conservation-reserve/: visits go through approved tour companies. Private cars do not drive inside in reality.', OV + ', outline of the reserve, its fence and the gate on the road', 'Dunes and ghaf trees behind a long fence. Arabian oryx and gazelles live here.'),
 (90, 'desert_camp_place', 'Desert safari camp', 'مخيم سفاري الصحراء', 'डेज़र्ट सफ़ारी कैंप', 33299.0, -7883.0, 'nature', 'desert_camp', 'unverified', 'The map has a real camp here with walls, gates and tents, tagged Royal Adventure Camp. No page was found that says it is open now.', OV + ', camp outline, gates and tent outlines near Lahbab', 'Dark woven tents on the sand, carpets and low tables, a fire, camels and cars for the dunes.'),
 (94, 'hatta_dam_place', 'Hatta Dam', 'سد حتا', 'हट्टा बांध', 82450.0, -50760.0, 'nature', 'hatta_dam', 'open', 'https://gulfnews.com/living-in-uae/ask-us/hatta-winter-travel-guide-things-to-do-places-to-visit-1.500783275: boats run on the lake this winter.', OV + ', outline of the dam, lake and docks; place of the mosaic from Sentinel-2 imagery', 'A dam wall 37 m high between dark mountains, with a large mosaic, a green lake and kayaks.'),
 (95, 'hatta_heritage_place', 'Hatta Heritage Village', 'قرية حتا التراثية', 'हट्टा धरोहर गांव', 82692.0, -49436.0, 'museum', 'hatta_heritage', 'open', 'https://gulfnews.com/uae/dubais-hatta-winter-2026-new-year-fireworks-240-light-and-drone-shows-and-doors-of-homes-from-1888-1.500778294: evenings at the village from 21 December 2026 to 1 January 2027.', OV + ', wall, houses, tower and parking', 'Houses of mud, stone and palm leaves below two round watch towers.'),
 (96, 'hatta_sign_place', 'Hatta Sign', 'لافتة حتا', 'हट्टा साइन', 85774.0, -48576.5, 'viewpoint', 'hatta_sign', 'open', 'https://www.dubaiholding.com/en/media-hub: letters of 19.28 m, finished in 2023. People reach them on foot.', OV + ', place point and the straight footpath along the letters', 'White letters 19.28 m high on a mountain above the town. A path for hikers leads up to them.')]
land = []
for i, d in S.items():
    n = d['size']; w, l = (sum(q[k] for q in n[:2]) / 2 for k in (0, 1)); h = sum(max(q[3] for q in n) + min(q[3] for q in n) for _ in (0,)) / 2; r = dict(d['row']); g = r.pop('height_note', None); c = r.pop('clear', 0); b = r.pop('base', None)
    r |= dict(size=[round(w, 1), round(l, 1)], height=round(h, 2), clear=c)
    poly = lambda k, j: PL[k]['building'][j][3]
    if i == 'miracle_plane': r['clear_poly'] = [poly('garden', 25)]
    if i == 'miracle_castle': r['clear_poly'] = [poly('garden', 3)]
    if i == 'miracle_garden': r['clear_poly'] = [poly('garden', j) for j in (0, 1, 2, 4, 5, 7, 8, 9, 10, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37)]
    if i == 'butterfly_garden': r['clear_poly'] = [poly('butterfly', j) for j in (0, 1, 2, 3, 6, 7, 8)]
    if i == 'desert_camp': r['clear_poly'] = [next(q[3] for q in PL['camp']['land_use'])]
    if i == 'hatta_heritage': r['clear_poly'] = [next(q[3] for q in PL['village']['infrastructure'] if q[0] == 'wall' and q[1])]
    if b is not None: r['base'] = b
    if g: r['height_note'] = g
    land.append(r)
keys = ('n', 'id', 'name', 'ar', 'hi', 'x', 'y', 'kind', 'model', 'status', 'status_src', 'src', 'look'); sights = []
for p in P: d = dict(zip(keys, p)); d['status_src'] += READ if not d['status_src'].endswith(READ) else ''; d['id'] = d['id'].removesuffix('_place'); d['inside'] = None; sights.append({k: d[k] for k in ('n', 'id', 'name', 'ar', 'hi', 'x', 'y', 'kind', 'model', 'inside', 'status', 'status_src', 'src', 'look')})
note = 'Gardens, lakes, desert and Hatta. Positions and outlines: Overture 2026 with OpenStreetMap shapes. Planting, arches, animals, tents and the pattern of the mosaic are our own drawing.'
J = lambda v: json.dumps(v, ensure_ascii=False)
open(os.path.join(ROOT, 'data/sights/nature.json'), 'w', encoding='utf8').write('{\n  "note": ' + J(note) + ',\n  "landmarks": [\n    ' + ',\n    '.join(J(r) for r in land) + '\n  ],\n  "sights": [\n    ' + ',\n    '.join(J(r) for r in sights) + '\n  ]\n}\n')
json.dump({i: dict(plants=d['plants'], **d['extra']) for i, d in S.items() if d['plants'] or d['extra']}, open(os.path.join(ROOT, 'src/render/models/sights/nature_plants.json'), 'w'), separators=(',', ':'))
