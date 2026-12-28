"""Puts the car parks of data/carparks.json into the search: name in three languages, position at the entrance.

  python 18_carparks.py            run after 12_sights.py, changes public/world/places.json.gz. Running it twice changes nothing.
A car park inside a house ("inside" = its outline) also takes the paving of the mapped aisles out of its tiles.
"""
import gzip, json, math
import numpy as np
from shapely.affinity import translate
from shapely.geometry import Polygon
from config import ROOT, WORLD

SRC = "carparks"; f = WORLD / "places.json.gz"; D = json.loads(gzip.decompress(f.read_bytes())); P = [p for p in D["places"] if p[6] != SRC]
for c in json.loads((ROOT / "data" / "carparks.json").read_text(encoding="utf8"))["carparks"]:
    old = [p for p in P if p[0] == c["rename"]]; assert len(old) == 1, f"{c['rename']}: {len(old)} entries"
    d = min(range(len(D["districts"])), key=lambda i: math.hypot(D["districts"][i][2] - c["x"], D["districts"][i][3] - c["y"]))
    old[0][2:4] = [c["x"], c["y"]]; P.append([c["name"], c["ar"], c["x"], c["y"], "parking", 9, SRC, d, c["hi"]])
D["places"] = sorted(P, key=lambda p: -p[5]); f.write_bytes(gzip.compress(json.dumps(D, separators=(",", ":"), ensure_ascii=False).encode(), 9, mtime=0)); print(len(P), "places")

def ring(a, q): return np.cumsum(np.array(a, float).reshape(-1, 2), axis=0) / q
def enc(c, q): b = np.round(np.asarray(c)[:-1] * q).astype(int); return np.r_[b[:1], np.diff(b, axis=0)].ravel().tolist()
for c in json.loads((ROOT / "data" / "carparks.json").read_text(encoding="utf8"))["carparks"]:
    if "inside" not in c: continue
    G = Polygon(c["inside"]); x0, y0, x1, y1 = G.bounds
    for i in range(math.floor(x0 / 1000), math.floor(x1 / 1000) + 1):
        for j in range(math.floor(y0 / 1000), math.floor(y1 / 1000) + 1):
            f = WORLD / "t" / f"{i}_{j}.json.gz"; T = json.loads(gzip.decompress(f.read_bytes())); hole = translate(G, -i * 1000, -j * 1000); n = 0
            for k, q in (("sw", 10), ("jf", 20), ("md", 10)):
                out = []
                for s in T[k]:
                    p = Polygon(ring(s[0], q), [ring(r, q) for r in s[1:]])
                    if not p.buffer(0).intersection(hole).area > .5: out.append(s); continue
                    n += 1; r = p.buffer(0).difference(hole)
                    out += [[enc(a.coords, q) for a in (o.exterior, *o.interiors)] for o in getattr(r, "geoms", [r]) if o.area > .5]
                T[k] = out
            if n: assert not f.is_symlink(); f.write_bytes(gzip.compress(json.dumps(T, separators=(",", ":"), ensure_ascii=False).encode(), 9, mtime=0)); print(f.name, n, "paved shapes cut")
