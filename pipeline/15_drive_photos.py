"""Dashcam drives of Dubai from KartaView, CC BY-SA 4.0. A reference for lanes, barriers and signs. Pictures stay in the cache, never in the repo.

  python 15_drive_photos.py list <roads.json> 600   ask along the roads, write data/reference/drives.csv
  python 15_drive_photos.py fetch <ids> 600         fetch pictures by photo id into the cache

roads.json: {"road": [[lon, lat], ...]} with a point every 250 m. One request at a time, with pauses. It continues where it stopped.
"""
import csv, json, sys, time, urllib.error, urllib.parse, urllib.request
from config import CACHE, ROOT

DIR = CACHE / "drives"; IMG = DIR / "img"; OUT = ROOT / "data" / "reference" / "drives.csv"; STATE = DIR / "state.json"
IMG.mkdir(parents=True, exist_ok=True)
API = "https://api.kartaview.org/2.0/photo/"; UA = {"User-Agent": "ReferencePhotoCatalogue/1.0 (offline research script) python-urllib/3"}
last = [0.0]

def get(url, pause=1.0):
    for k in range(6):
        w = last[0] + pause - time.time()
        if w > 0: time.sleep(w)
        last[0] = time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504): raise
            time.sleep(min(120, max(float(e.headers.get("Retry-After") or 0) + 1, 5 * (k + 1))))
    raise OSError("no answer after 6 tries")

def load(): return json.loads(STATE.read_text()) if STATE.exists() else dict(done=[], photos={})

def collect(roads, limit):
    st = load(); done = set(st["done"]); t0 = time.time()
    # Every fourth point first, so a short run already covers the whole road.
    todo = [(r, k, p) for o in (0, 2, 1, 3) for r, pts in roads.items() for k, p in enumerate(pts) if k % 4 == o and f"{r}:{k}" not in done]
    for r, k, (lon, lat) in todo:
        if time.time() - t0 > limit: break
        q = json.loads(get(API + "?" + urllib.parse.urlencode(dict(lat=round(lat, 6), lng=round(lon, 6), radius=140, itemsPerPage=60, join="sequence"))))
        for p in (q.get("result") or {}).get("data") or []:
            if p.get("visibility") == "public" and p.get("status") == "active":
                st["photos"][p["id"]] = dict(road=r, k=k, seq=p["sequenceId"], idx=int(p["sequenceIndex"]), date=p["shotDate"] or p["dateAdded"], lat=float(p["lat"]), lon=float(p["lng"]), heading=float(p["heading"] or 0), w=int(p["width"] or 0), user=(p.get("sequence") or {}).get("userId", ""), url=p["imageProcUrl"])
        done.add(f"{r}:{k}"); st["done"] = sorted(done)
        if len(done) % 10 == 0: STATE.write_text(json.dumps(st))
    STATE.write_text(json.dumps(st))
    with open(OUT, "w", newline="") as f:
        w = csv.writer(f); w.writerow("id,sequence,index,contributor,licence,source_url,taken,lat,lon,heading".split(","))
        for i, p in sorted(st["photos"].items(), key=lambda q: (int(q[1]["seq"]), q[1]["idx"])): w.writerow([i, p["seq"], p["idx"], p["user"], "CC BY-SA 4.0", f"https://kartaview.org/details/{p['seq']}/{p['idx']}", p["date"][:10], p["lat"], p["lon"], p["heading"]])
    print(len(st["photos"]), "pictures,", len({p["seq"] for p in st["photos"].values()}), "drives,", len(done), "points asked,", len(todo) - sum(f"{r}:{k}" in done for r, k, _ in todo), "left")

def fetch(ids, limit):
    st = load(); t0 = time.time(); n = 0
    for i in ids:
        f = IMG / f"{i}.jpg"
        if f.exists() or i not in st["photos"]: continue
        if time.time() - t0 > limit: break
        try: f.write_bytes(get(st["photos"][i]["url"], .7)); n += 1
        except urllib.error.HTTPError as e: print(i, e.code)
    print(n, "fetched")

if __name__ == "__main__":
    if sys.argv[1] == "list": collect(json.load(open(sys.argv[2])), float(sys.argv[3]))
    else: fetch(sys.argv[2].split(","), float(sys.argv[3]))
