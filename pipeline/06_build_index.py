"""Global files: routing graph, names, searchable places, districts, manifest."""
import collections, datetime, gzip, json, math, pickle, re, struct
import numpy as np, pyarrow.parquet as pq, shapely
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import overrides
from config import RAW, BUILD, ROOT, TILE, OVERTURE_RELEASE, PLANET_FILE, ORIGIN_LON, ORIGIN_LAT, PROJ, in_box
from geo import load_region, to_local

from config import WORLD
OUT = WORLD
def names_of(n):
    cm = dict((n or {}).get("common") or []); pr = (n or {}).get("primary") or ""
    arabic = any("\u0600" <= c <= "\u06ff" for c in pr)
    return cm.get("en") or ("" if arabic else pr), cm.get("ar") or (pr if arabic else "")
def dump(name, obj):
    b = gzip.compress(json.dumps(obj, separators=(",", ":"), ensure_ascii=False).encode(), 9, mtime=0); (OUT / name).write_bytes(b); print(name, len(b) // 1024, "KB")

def correct_places(pl, marks, gone):
    """A corrected landmark replaces every other entry of that name. A removed one leaves the search list."""
    names = lambda v: {overrides.norm(v[0]), overrides.norm(v[1])} - {""}
    for m in marks:
        if not m.get("by"): continue
        for k in [k for k, v in pl.items() if names(v) & names((m["name"], m["ar"]))]: del pl[k]
        pl[(m["name"].lower(), 0, 0)] = [m["name"], m["ar"], round(m["x"]), round(m["y"]), "landmark", 10, "correction"]
    stale = []
    for g in gone:
        hit = [k for k, v in pl.items() if names(v) & g["names"] and (g["landmark"] or math.hypot(v[2] - g["x"], v[3] - g["y"]) < 300)]
        for k in hit: del pl[k]
        if not hit and not g["landmark"]: stale.append((g["o"], "no landmark or place with this name near this point"))
    overrides.record_stale("index", stale)

def main():
    net = pickle.load(open(BUILD / "net.pkl", "rb")); E = net["E"]; nxy = net["node_xy"]; etile = pickle.load(open(BUILD / "etile.pkl", "rb"))
    region = load_region(); shapely.prepare(region)
    m = len(E); n = len(nxy)
    a = np.array([e["a"] for e in E], "<u4"); b = np.array([e["b"] for e in E], "<u4"); f = np.array([e["f"] for e in E], "<u2")
    two = (f & 1) == 0
    # A road past the edge of the map has no tile, so no route may use it.
    made = {(s[0], s[1]) for s in pickle.load(open(BUILD / "tile_stats.pkl", "rb"))}; lost = {t for t in etile if in_box(*t)} - made
    if lost: raise SystemExit(f"{len(lost)} tiles with roads are missing, for example {min(lost)}. Run 05_build_tiles.py --resume first.")
    open_ = np.array([not e.get("closed") and t in made for e, t in zip(E, etile)]); print("roads past the edge of the map", sum(t not in made for t in etile))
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
    # Landmarks. The game loads a 3D model for each row of "landmarks". Corrections can add ones without a model.
    raw = (ROOT / "data" / "landmarks.json").read_bytes(); fixes = overrides.load("landmark"); lm, added, gone = overrides.landmarks(json.loads(raw)["landmarks"], fixes)
    (OUT / "landmarks.json").write_bytes(json.dumps({**json.loads(raw), "landmarks": lm, "added": added}, ensure_ascii=False, indent=1).encode() if fixes else raw)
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
    for l in lm: pl[(l["name"].lower(), 0, 0)] = [l["name"], l["ar"], round(l["x"]), round(l["y"]), "landmark", 10, "osm_building"]
    # Stations and car parks from OpenStreetMap infrastructure.
    it = pq.read_table(RAW / "infrastructure.parquet", columns=["names", "class", "geometry"], filters=[("class", "in", ["subway_station", "bus_station", "parking", "ferry_terminal"])])
    g = to_local(shapely.from_wkb(it["geometry"].to_numpy(zero_copy_only=False)))
    for x, p in zip(it.drop(["geometry"]).to_pylist(), g):
        if not x["names"] or not region.contains(p.centroid): continue
        en, ar = names_of(x["names"]); q = p.centroid; metro = x["class"] == "subway_station"
        if en or ar: pl[((en or ar).lower(), int(q.x // 300), int(q.y // 300))] = [(en or ar) + (" Metro Station" if metro and en and "station" not in en.lower() else ""), ar, round(q.x), round(q.y), "metro_station" if metro else x["class"], 9 if metro else 4, "osm_infrastructure"]
    # User-submitted points often carry a famous name in the wrong place. Checked destinations win.
    dest = json.loads((ROOT / "data" / "destinations.json").read_text())["destinations"]; lm_xy = [(l["name"].lower(), l["x"], l["y"]) for l in lm]; dropped = 0
    norm = lambda s: re.sub(r"[^a-z0-9\u0600-\u06ff ]+", " ", re.sub(r"\b(dubai|uae|u a e|united arab emirates|the|mall|دبي)\b", " ", s.lower())).split()
    for k, v in list(pl.items()):
        n = v[0].lower()
        if v[6] == "osm_building" and v[4] == "landmark": continue
        far = lambda x, y, r: math.hypot(v[2] - x, v[3] - y) > r
        bad = any(re.search(q["match"], n) and (far(q["x"], q["y"], q["clear"]) or v[6] == "overture_places") for q in dest) and v[6] != "osm_building"
        bad = bad or (v[6] == "overture_places" and any(a in n for a, x, y in lm_xy if far(x, y, 900)))
        if bad: del pl[k]; dropped += 1
    # The same name kilometres apart: keep an OpenStreetMap position when there is one, else drop all but the first.
    same = collections.defaultdict(list)
    for k, v in pl.items(): same[" ".join(norm(v[0]))].append(k)
    for ks in same.values():
        osm = [k for k in ks if pl[k][6] != "overture_places"]; meta = [k for k in ks if pl[k][6] == "overture_places"]
        for k in (meta if osm else meta[1:]):
            r = pl[(osm or meta)[0]]
            if math.hypot(pl[k][2] - r[2], pl[k][3] - r[3]) > 700: del pl[k]; dropped += 1
    for q in dest: pl[(q["name"].lower(), 1, 1)] = [q["name"], q["ar"], q["x"], q["y"], q["kind"], 10, "checked"]
    correct_places(pl, lm + added, gone)
    print("places dropped as misplaced", dropped)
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
    gates = []; nm = [" / ".join(x) for x in net["names"]]
    for q in json.loads((ROOT / "data" / "salik_gates.json").read_text())["gates"]:
        x, y = q["x"], q["y"]; c = [e for e in E if e["c"] <= 3 and (q.get("tunnel") or not e["f"] & 2) and (not q.get("tunnel") or e["f"] & 8) and e["n"] >= 0 and re.search(q["match"], nm[e["n"]]) and np.hypot(*(e["P"] - (x, y)).T).min() < 1500]
        if not c: print("gate not matched", q["name"]); continue
        ln = {e["id"]: shapely.LineString(e["P"]) for e in c}; e0 = min(c, key=lambda e: ln[e["id"]].distance(shapely.Point(x, y))); l0 = ln[e0["id"]]; s = l0.project(shapely.Point(x, y)); p = l0.interpolate(s); a = l0.interpolate(max(0, s - 3)); b = l0.interpolate(min(l0.length, s + 3)); h = math.atan2(b.y - a.y, b.x - a.x)
        cut = shapely.LineString([(p.x - math.sin(h) * 60, p.y + math.cos(h) * 60), (p.x + math.sin(h) * 60, p.y - math.cos(h) * 60)])
        # Both carriageways pay, including one with no name in the source.
        hit = []
        for e in E:
            if e["c"] > 2 or e["f"] & 2 or bool(e["f"] & 8) != bool(e0["f"] & 8) or np.hypot(*(e["P"] - (p.x, p.y)).T).min() > 900: continue
            l = shapely.LineString(e["P"]); z = l.intersection(cut)
            if z.is_empty: continue
            t = l.project(z.centroid); u, w = l.interpolate(max(0, t - 2)), l.interpolate(min(l.length, t + 2))
            if abs(math.cos(math.atan2(w.y - u.y, w.x - u.x) - h)) > .85: hit.append(e["id"])
        gates.append(dict(name=q["name"], x=round(p.x, 1), y=round(p.y, 1), h=round(h, 3), edges=[int(i) for i in hit], moved=round(p.distance(shapely.Point(x, y))), approximate=True)); print("gate", q["name"], hit, gates[-1]["moved"], "m")
    man = dict(salik=gates, map_version=f"{datetime.date.today():%Y.%m.%d}", schema=1, tile=TILE, origin=[ORIGIN_LON, ORIGIN_LAT], proj=PROJ, imported=str(datetime.date.today()),
               sources=[dict(name="Overture Maps", version=OVERTURE_RELEASE, licence="ODbL-1.0 (transportation, buildings, base, divisions), CDLA-Permissive-2.0 (places)"), dict(name="OpenStreetMap planet", version=PLANET_FILE, licence="ODbL-1.0"), dict(name="AWS Terrain Tiles", version="z12", licence="see docs/MAP_LICENSING.md")],
               attribution="© OpenStreetMap contributors, Overture Maps Foundation. Contains modified Copernicus Sentinel data 2026", validation="automated", coverage={k: round(v) for k, v in tot.items()}, tiles=sorted(f"{s[0]}_{s[1]}" for s in st), bytes=sum(s[3] for s in st),
               **({"stale_overrides": stale} if (stale := json.loads((BUILD / "stale_overrides.json").read_text())) else {}), known=["Bridge and tunnel heights are estimated from layer order.", "Lane counts without an OSM tag are estimated from road class.", "Signal timing is simulated.", "Building heights without a tag are estimated from neighbours."])
    (OUT / "manifest.json").write_text(json.dumps(man, ensure_ascii=False)); print({k: round(v) for k, v in tot.items()})

if __name__ == "__main__":
    main()
