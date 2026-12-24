"""Global files: routing graph, names, searchable places, districts, manifest."""
import collections, datetime, gzip, json, math, pickle, struct
import numpy as np, pyarrow.parquet as pq, shapely
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from config import RAW, BUILD, ROOT, TILE, OVERTURE_RELEASE, PLANET_FILE, ORIGIN_LON, ORIGIN_LAT, PROJ
from geo import load_region, to_local

OUT = ROOT / "public" / "world"
def names_of(n):
    cm = dict((n or {}).get("common") or []); pr = (n or {}).get("primary") or ""
    arabic = any("\u0600" <= c <= "\u06ff" for c in pr)
    return cm.get("en") or ("" if arabic else pr), cm.get("ar") or (pr if arabic else "")
def dump(name, obj):
    b = gzip.compress(json.dumps(obj, separators=(",", ":"), ensure_ascii=False).encode(), 9, mtime=0); (OUT / name).write_bytes(b); print(name, len(b) // 1024, "KB")

def main():
    net = pickle.load(open(BUILD / "net.pkl", "rb")); E = net["E"]; nxy = net["node_xy"]; etile = pickle.load(open(BUILD / "etile.pkl", "rb"))
    region = load_region(); shapely.prepare(region)
    m = len(E); n = len(nxy)
    a = np.array([e["a"] for e in E], "<u4"); b = np.array([e["b"] for e in E], "<u4"); f = np.array([e["f"] for e in E], "<u2")
    two = (f & 1) == 0
    open_ = np.array([not e.get("closed") for e in E])
    r = np.r_[a[open_], b[two & open_]]; c = np.r_[b[open_], a[two & open_]]
    k, lab = connected_components(csr_matrix((np.ones(len(r)), (r, c)), shape=(n, n)), connection="strong")
    main_c = np.bincount(lab).argmax(); inmain = (lab[a] == main_c) & (lab[b] == main_c)
    L = np.array([np.hypot(*np.diff(e["P"], axis=0).T).sum() for e in E])
    print("strong component share by length", round(L[inmain].sum() / L.sum(), 4), "components", k)
    f2 = f.astype("<u2") | (inmain.astype("<u2") << 14) | ((~open_).astype("<u2") << 15)
    go, gd = [0], []
    for e in E:
        s = shapely.get_coordinates(shapely.LineString(e["P"]).simplify(2.0)); q = np.round(s * 10).astype(int); d = np.diff(q, axis=0)
        while np.abs(d).max(initial=0) > 32000: raise SystemExit("delta overflow")
        gd.append(d.astype("<i2").ravel()); go.append(go[-1] + len(d))
    tl = {"": 0}; tls = [""]
    def ti(s):
        s = s or ""
        if s not in tl: tl[s] = len(tls); tls.append(s)
        return tl[s]
    T1 = [ti(e["tl"]) for e in E]; T2 = [ti(e["tb"]) for e in E]
    sig = np.zeros(n, "<u1")
    for ct in net["controllers"]:
        for ap in ct["ap"]: e = E[ap[0]]; sig[e["b"] if ap[1] == 1 else e["a"]] = 1
    arrays = dict(nx=np.round(nxy[:, 0] * 10).astype("<i4"), ny=np.round(nxy[:, 1] * 10).astype("<i4"), sig=sig, a=a, b=b, len=np.round(L * 100).astype("<u4"), flags=f2,
                  cls=np.array([e["c"] for e in E], "<u1"), lf=np.array([e["l"][0] for e in E], "<u1"), lb=np.array([e["l"][1] for e in E], "<u1"), speed=np.array([e["s"] for e in E], "<u1"),
                  cf=np.array([e["cf"] for e in E], "<u1"), name=np.array([e["n"] for e in E], "<i4"), tx=np.array([t[0] for t in etile], "<i2"), ty=np.array([t[1] for t in etile], "<i2"),
                  tl=np.array(T1, "<u2"), tb=np.array(T2, "<u2"), go=np.array(go, "<u4"), gd=np.concatenate(gd), bans=np.array(net["bans"], "<u4").ravel())
    head, off, body = {}, 0, []
    for k_, v in arrays.items():
        x = v.tobytes(); x += b"\0" * (-len(x) % 8); head[k_] = [v.dtype.str[1:], off, len(v)]; off += len(x); body.append(x)
    h = json.dumps(dict(v=1, n=n, m=m, arrays=head, turnLanes=tls, exits={str(k): v for k, v in net["exits"].items()},
                        signs=[[a_, b_, n_, [x for x, _ in l]] for a_, b_, n_, l in net["signs"]]), ensure_ascii=False, separators=(",", ":")).encode()
    h += b" " * (-(len(h) + 4) % 8)
    z = gzip.compress(struct.pack("<I", len(h)) + h + b"".join(body), 9, mtime=0); (OUT / "graph.bin.gz").write_bytes(z); print("graph", len(z) // 1024, "KB", n, "nodes", m, "edges")
    dump("names.json.gz", net["names"])

    # Districts
    t = pq.read_table(RAW / "division.parquet"); g = to_local(shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False)))
    ds = []
    for x, p in zip(t.drop(["geometry"]).to_pylist(), g):
        if x["subtype"] in ("neighborhood", "macrohood", "microhood", "locality", "localadmin", "borough") and region.contains(p):
            en, ar = names_of(x["names"])
            if en or ar: ds.append([en or ar, ar, round(p.x), round(p.y), x["subtype"]])
    kd = cKDTree([(d[2], d[3]) for d in ds]); print("districts", len(ds))
    # Places
    CAT = {"airport": 9, "shopping_mall": 9, "shopping_center": 8, "hospital": 7, "hotel": 5, "metro_station": 8, "train_station": 8, "beach": 7, "park": 6, "museum": 8, "mosque": 5, "landmark_and_historical_building": 8, "monument": 7,
           "college_university": 6, "school": 4, "gas_station": 5, "supermarket": 3, "stadium_arena": 7, "amusement_park": 7, "marina": 6, "zoo": 7, "aquarium": 7, "theatre": 5, "police_station": 5, "government_office": 4, "parking": 3, "resort": 5, "golf_course": 5, "embassy": 4, "convention_center": 6}
    t = pq.read_table(RAW / "place.parquet", columns=["names", "basic_category", "taxonomy", "confidence", "operating_status", "geometry"])
    g = to_local(shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False))); ok = shapely.contains(region, g)
    pl = {}; cats = collections.Counter()
    for x, p, o in zip(t.drop(["geometry"]).to_pylist(), g, ok):
        if not o: continue
        cs = [x["basic_category"]] + list(((x["taxonomy"] or {}).get("hierarchy")) or []); cats[x["basic_category"]] += 1
        s = max((CAT.get(c_, 0) for c_ in cs), default=0)
        if s < 3 or (x["confidence"] or 0) < (.75 if s < 8 else .6): continue
        en, ar = names_of(x["names"])
        if not (en or ar): continue
        key = ((en or ar).lower(), int(p.x // 300), int(p.y // 300)); c_ = next(c_ for c_ in cs if CAT.get(c_, 0) == s)
        if key not in pl: pl[key] = [en or ar, ar, round(p.x), round(p.y), c_, s, "overture_places"]
    print(cats.most_common(12))
    # OpenStreetMap names on buildings and stations are better located than place points.
    bt = pq.read_table(RAW / "building.parquet", columns=["names", "class", "geometry"], filters=[("class", "in", ["hotel", "mosque", "hospital", "train_station", "retail", "school", "university", "commercial", "office", "civic", "apartments", "public"])])
    g = to_local(shapely.from_wkb(bt["geometry"].to_numpy(zero_copy_only=False)))
    for x, p in zip(bt.drop(["geometry"]).to_pylist(), g):
        if not x["names"] or not region.contains(p): continue
        en, ar = names_of(x["names"]); q = p.centroid; s = 9 if x["class"] in ("train_station",) or p.area > 40000 else 6
        pl[((en or ar).lower(), int(q.x // 300), int(q.y // 300))] = [en or ar, ar, round(q.x), round(q.y), x["class"], s, "osm_building"]
    lm = json.loads((ROOT / "data" / "landmarks.json").read_text())["landmarks"]
    for l in lm: pl[(l["name"].lower(), 0, 0)] = [l["name"], l["ar"], round(l["x"]), round(l["y"]), "landmark", 10, "osm_building"]
    P = sorted(pl.values(), key=lambda p: -p[5])
    for p in P: p.append(int(kd.query((p[2], p[3]))[1]))
    print("places", len(P)); dump("places.json.gz", dict(districts=ds, places=P))

    # Coverage per district, with an explicit verification state
    st = pickle.load(open(BUILD / "tile_stats.pkl", "rb")); cov = collections.defaultdict(collections.Counter)
    mid = np.array([e["P"][len(e["P"]) // 2] for e in E]); di = kd.query(mid)[1]
    for i, e in enumerate(E):
        c = cov[int(di[i])]; km = L[i] / 1000; c["km"] += km
        if e["c"] <= 6: c["km_main"] += km
        if e["c"] <= 6 and not e["cf"] & 1: c["km_lanes"] += km
        if e["c"] <= 6 and not e["cf"] & 2: c["km_speed"] += km
        if inmain[i]: c["km_connected"] += km
    dump("coverage.json.gz", [dict(d=ds[i][0], ar=ds[i][1], x=ds[i][2], y=ds[i][3], status="unverified", **{k: round(v, 1) for k, v in c.items()}) for i, c in sorted(cov.items())])
    tot = collections.Counter()
    for c in cov.values(): tot.update(c)
    from pyproj import Transformer
    tr = Transformer.from_crs(4326, PROJ, always_xy=True); gates = []
    nm = [(" ".join(x)).lower() for x in net["names"]]
    for q in json.loads((ROOT / "data" / "salik_gates.json").read_text())["gates"]:
        x, y = tr.transform(q["lon"], q["lat"]); c = [e for e in E if e["c"] <= 3 and not e["f"] & 2 and e["n"] >= 0 and any(r.lower() in nm[e["n"]] for r in q["road"]) and np.hypot(*(e["P"] - (x, y)).T).min() < 900]
        if not c: print("gate not matched", q["name"]); continue
        ln = {e["id"]: shapely.LineString(e["P"]) for e in c}; e0 = min(c, key=lambda e: ln[e["id"]].distance(shapely.Point(x, y))); l0 = ln[e0["id"]]; s = l0.project(shapely.Point(x, y)); p = l0.interpolate(s); a = l0.interpolate(max(0, s - 3)); b = l0.interpolate(min(l0.length, s + 3)); h = math.atan2(b.y - a.y, b.x - a.x)
        cut = shapely.LineString([(p.x - math.sin(h) * 60, p.y + math.cos(h) * 60), (p.x + math.sin(h) * 60, p.y - math.cos(h) * 60)])
        hit = [i for i, l in ln.items() if l.intersects(cut)]; gates.append(dict(name=q["name"], x=round(p.x, 1), y=round(p.y, 1), h=round(h, 3), edges=[int(i) for i in hit], moved=round(p.distance(shapely.Point(x, y))), approximate=True)); print("gate", q["name"], hit, gates[-1]["moved"], "m")
    man = dict(salik=gates, map_version=f"{datetime.date.today():%Y.%m.%d}", schema=1, tile=TILE, origin=[ORIGIN_LON, ORIGIN_LAT], proj=PROJ, imported=str(datetime.date.today()),
               sources=[dict(name="Overture Maps", version=OVERTURE_RELEASE, licence="ODbL-1.0 (transportation, buildings, base, divisions), CDLA-Permissive-2.0 (places)"), dict(name="OpenStreetMap planet", version=PLANET_FILE, licence="ODbL-1.0"), dict(name="AWS Terrain Tiles", version="z12", licence="see docs/MAP_LICENSING.md")],
               attribution="© OpenStreetMap contributors, Overture Maps Foundation", validation="automated", coverage={k: round(v) for k, v in tot.items()}, tiles=sorted(f"{s[0]}_{s[1]}" for s in st), bytes=sum(s[3] for s in st),
               known=["Bridge and tunnel heights are estimated from layer order.", "Lane counts without an OSM tag are estimated from road class.", "Signal timing is simulated.", "Building heights without a tag are estimated from neighbours."])
    (OUT / "manifest.json").write_text(json.dumps(man, ensure_ascii=False)); print({k: round(v) for k, v in tot.items()})

if __name__ == "__main__":
    main()
