"""Puts the car parks of data/carparks.json into the search: name in three languages, position at the entrance.

  python 18_carparks.py            run after 12_sights.py, changes public/world/places.json.gz. Running it twice changes nothing.
"""
import gzip, json, math
from config import ROOT, WORLD

SRC = "carparks"; f = WORLD / "places.json.gz"; D = json.loads(gzip.decompress(f.read_bytes())); P = [p for p in D["places"] if p[6] != SRC]
for c in json.loads((ROOT / "data" / "carparks.json").read_text(encoding="utf8"))["carparks"]:
    old = [p for p in P if p[0] == c["rename"]]; assert len(old) == 1, f"{c['rename']}: {len(old)} entries"
    d = min(range(len(D["districts"])), key=lambda i: math.hypot(D["districts"][i][2] - c["x"], D["districts"][i][3] - c["y"]))
    old[0][2:4] = [c["x"], c["y"]]; P.append([c["name"], c["ar"], c["x"], c["y"], "parking", 9, SRC, d, c["hi"]])
D["places"] = sorted(P, key=lambda p: -p[5]); f.write_bytes(gzip.compress(json.dumps(D, separators=(",", ":"), ensure_ascii=False).encode(), 9, mtime=0)); print(len(P), "places")
