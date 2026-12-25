"""Metro, tram and monorail as continuous tracks with heights, stations, viaduct, piers and footbridges: public/world/rail.json.gz.

Input: rail segments, stations and footbridges of Overture (from OpenStreetMap), the terrain and the road network of step 04. No downloads.
The course and the names are mapped data. The heights, the piers and the ramps are estimated: decks clear the roads below, gradients stay under 4 %.
  python 13_rail.py            writes public/world/rail.json.gz and data/sights/metro.json
"""
import collections, gzip, json, math, pickle, sys
import numpy as np, pyarrow.parquet as pq, shapely, shapely.affinity
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
from config import RAW, BUILD, ROOT, WORLD, OVERTURE_RELEASE
from geo import Terrain, to_local

STEP = 10.0
# Rail top above the ground, underside of the deck below the rail top, room over a road, platform over the rail.
LIFT, DEPTH, ROOM, STATION_LIFT = 8.6, 2.3, 5.6, 10.6
# Underside of a station hall below the rail top.
HALL = 5.0
# Tracks are chains of OpenStreetMap ways, '-' runs a way backwards. `to` cuts the chain behind that station.
CHAIN = {
    "red_s": ["w206379020"], "red_n": ["-w350264452", "w206379003"],
    "ja_s": ["w1263171123"], "ja_n": ["w87192145", "-w1263171124"],
    "expo_s": ["-@14888"], "expo_n": ["-@14875"],
    "green_a": ["w172959501", "-w284562872", "w1378083682"], "green_b": ["-w700729035", "w700729036"],
    "tram": ["w548105731", "w548105688", "w548105686", "w548105681", "w548105676"],
    "mono_a": ["w1317841477", "-w48116523", "-w47660187", "-w548015252"], "mono_b": ["w548015253", "w32596319", "-w1317841478"],
}
RUNS = [("red", "red_x_s", ["red_s", "expo_s"]), ("red", "red_x_n", ["expo_n", "red_n"]), ("red", "red_j_s", ["red_s", "ja_s"]), ("red", "red_j_n", ["ja_n", "red_n"]),
        ("green", "green_a", ["green_a"]), ("green", "green_b", ["green_b"]), ("tram", "tram", ["tram"]), ("mono", "mono_a", ["mono_a"]), ("mono", "mono_b", ["mono_b"])]
LINES = {"red": (1, "Red Line", "الخط الأحمر"), "green": (1, "Green Line", "الخط الأخضر"), "tram": (3, "Dubai Tram", "ترام دبي"), "mono": (2, "Palm Monorail", "مونوريل النخلة")}

T = Terrain()
def ground(x, y):
    u, v = (np.asarray(x) - T.x0) / T.s, (np.asarray(y) - T.y0) / T.s; i, j = np.clip(u.astype(int), 0, T.h.shape[1] - 2), np.clip(v.astype(int), 0, T.h.shape[0] - 2); a, b = u - i, v - j; h = T.h
    return np.maximum(h[j, i] * (1 - a) * (1 - b) + h[j, i + 1] * a * (1 - b) + h[j + 1, i] * (1 - a) * b + h[j + 1, i + 1] * a * b, .6)

def smooth(c):
    """A curve through the mapped points (centripetal Catmull-Rom), then a light blur, so a train does not turn in kinks."""
    c = c[np.r_[True, np.hypot(*np.diff(c, axis=0).T) > .5]]; p = np.r_[[2 * c[0] - c[1]], c, [2 * c[-1] - c[-2]]]; out = []
    for i in range(1, len(p) - 2):
        a, b, d, e = p[i - 1:i + 3]; t0 = 0; t1 = t0 + math.sqrt(np.hypot(*(b - a))); t2 = t1 + math.sqrt(np.hypot(*(d - b))); t3 = t2 + math.sqrt(np.hypot(*(e - d))); t = np.linspace(t1, t2, max(2, int(np.hypot(*(d - b)) / 4)), endpoint=False)[:, None]
        A1 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b; A2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * d; A3 = (t3 - t) / (t3 - t2) * d + (t - t2) / (t3 - t2) * e
        B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2; B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; out.append((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2)
    return resample(np.r_[np.concatenate(out), [c[-1]]], 5.0, 3.0)
def resample(q, step, blur=0):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))]; n = max(2, int(round(s[-1] / step)) + 1); u = np.linspace(0, s[-1], n); r = np.c_[tuple(np.interp(u, s, q[:, k]) for k in range(q.shape[1]))]
    if blur: r[1:-1] = gaussian_filter1d(r, blur, axis=0, mode="nearest")[1:-1]; w = np.minimum(1, np.minimum(np.arange(n), np.arange(n)[::-1]) / 12)[:, None]; r = r * w + np.c_[np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1])] * (1 - w) if q.shape[1] == 2 else r
    return r
def station_of(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]

# ---------------------------------------------------------------- map data
rows = pq.read_table(RAW / "segment.parquet", filters=[("subtype", "=", "rail")]).to_pylist(); ways = {}; by_len = {}
for r in rows:
    if r["class"] not in ("subway", "tram", "monorail"): continue
    c = shapely.get_coordinates(to_local(shapely.from_wkb(r["geometry"]))); fl = [(f["values"], f["between"] or [0, 1]) for f in r["rail_flags"] or []]
    w = dict(c=c, tun=[b for v, b in fl if "is_tunnel" in v], bri=[b for v, b in fl if "is_bridge" in v and "is_tunnel" not in v], k=r["class"]); ways[r["sources"][0]["record_id"].split("@")[0]] = w; by_len[f"@{int(shapely.LineString(c).length)}"] = w
def chain(names):
    pts, tun, bri, at = [], [], [], 0.0
    for q in names:
        back = q[0] == "-"; w = ways.get(q.lstrip("-")) or by_len.get(q.lstrip("-"))
        if not w: raise SystemExit(f"rail way {q} is not in this release: look up the new id")
        c = w["c"][::-1] if back else w["c"]; L = shapely.LineString(c).length
        if pts and np.hypot(*(pts[-1][-1] - c[0])) > 12: raise SystemExit(f"rail way {q} does not follow the one before it: gap {np.hypot(*(pts[-1][-1] - c[0])):.0f} m")
        for src, dst in ((w["tun"], tun), (w["bri"], bri)): dst += [(at + (1 - b if back else a) * L, at + (1 - a if back else b) * L) for a, b in src]
        pts.append(c); at += L
    raw = np.concatenate(pts); p = smooth(raw); f = station_of(p)[-1] / at; return dict(p=p, tun=[(a * f, b * f) for a, b in tun], bri=[(a * f, b * f) for a, b in bri])

inf = pq.read_table(RAW / "infrastructure.parquet", columns=["names", "geometry", "class", "source_tags"], filters=[("class", "in", ["subway_station", "railway_station", "platform"])]).to_pylist(); stops = []; trams = {}
for r in inf:
    n = r["names"] or {}; cm = dict(n.get("common") or []); pr = n.get("primary") or ""; ar = cm.get("ar") or (pr if any("\u0600" <= q <= "\u06ff" for q in pr) else ""); en = cm.get("en") or (pr if pr and pr != ar else ""); g = to_local(shapely.from_wkb(r["geometry"])).centroid; tag = dict(r["source_tags"] or [])
    if r["class"] == "platform":
        if tag.get("tram") == "yes" and (ar or en): trams.setdefault(ar or en, []).append((en, ar, g.x, g.y))
    elif en or ar: stops.append((en, ar, g.x, g.y, tag.get("ref") or ""))
for l in trams.values(): stops.append((next((q[0] for q in l if q[0]), ""), l[0][1], float(np.mean([q[2] for q in l])), float(np.mean([q[3] for q in l])), "T"))
TRAM_EN = {"نخلة الجميرة": "Palm Jumeirah", "مدينة دبي للإعلام": "Media City", "الميناء السياحي": "Mina Seyahi", "أبراج المارينا": "Marina Towers", "دبي مارينا": "Dubai Marina", "دبي مارينا مول": "Dubai Marina Mall", "أبراج بحيرات جميرا": "Jumeirah Lakes Towers", "قرية المعرفة": "Knowledge Village", "الصفوح": "Al Sufouh"}

# ---------------------------------------------------------------- roads below
net = pickle.load(open(BUILD / "net.pkl", "rb")); E = [e for e in net["E"] if e["c"] <= 8 and not e["f"] & (8 | 1 << 15)]; lines = np.array([shapely.LineString(e["P"]) for e in E], object); half = np.array([sum(e["l"]) * e["lw"] / 2 + (1.6 if e["c"] < 2 else .4) for e in E]); tree = shapely.STRtree(lines)
def road_top(i, x, y): e = E[i]; s = lines[i].project(shapely.Point(x, y)); return float(ground(x, y) + np.interp(s, np.r_[0, np.cumsum(np.hypot(*np.diff(e["P"], axis=0).T))], e["o"]))
def roads_at(x, y, r): p = shapely.Point(x, y); return [i for i in tree.query(p.buffer(r + 16)) if lines[i].distance(p) < r + half[i]]

def envelope(lb, s, g, sign=1):
    """Lowest profile over lb with gradients up to g."""
    z = lb.copy() * sign
    for i in range(1, len(z)): z[i] = max(z[i], z[i - 1] - g * (s[i] - s[i - 1]))
    for i in range(len(z) - 2, -1, -1): z[i] = max(z[i], z[i + 1] - g * (s[i + 1] - s[i]))
    return z * sign

def heights(tr, kind, at):
    """Rail height along a track. `at`: distances of the stations on it."""
    p = tr["p"]; s = station_of(p); g = ground(p[:, 0], p[:, 1]); n = len(s); up = np.ones(n, bool)
    for a, b in tr["tun"]: up &= ~((s >= a) & (s <= b))
    gs = gaussian_filter1d(g, 8); w = 4.6 if kind != 2 else 3
    if kind == 3:
        # The tram runs in the street. On a bridge it takes the deck of the road beside it.
        z = g.copy(); on = np.zeros(n, bool)
        for a, b in tr["bri"]: on |= (s >= a - 5) & (s <= b + 5)
        for i in np.flatnonzero(on):
            top = [road_top(j, *p[i]) for j in roads_at(*p[i], 7)]; z[i] = max([z[i]] + [t for t in top if t < g[i] + 14])
        return np.maximum(gaussian_filter1d(np.where(on, envelope(z, s, .05), z), 3), g), up, g
    lb = gs + (LIFT if kind == 1 else 7.5); bad = 0
    for i in np.flatnonzero(up):
        for j in roads_at(*p[i], w): lb[i] = max(lb[i], road_top(j, *p[i]) + ROOM + (DEPTH if kind == 1 else 1.7))
    for a in at:
        m = np.abs(s - a) < (65 if kind == 1 else 30)
        if kind == 1 and up[np.abs(s - a).argmin()]: # the hall spans 30 m, roads pass below it
            for i in np.flatnonzero(m)[::2]: lb[i] = max([lb[i]] + [t + ROOM + HALL for t in (road_top(j, *p[i]) for j in roads_at(*p[i], 14)) if t < gs[i] + 7])
        if up[np.abs(s - a).argmin()]: lb[m] = max(lb[m].max(), gs[m].max() + (STATION_LIFT if kind == 1 else 8.5))
    z = lb.copy(); cut = np.flatnonzero(np.diff(up.astype(int)))
    for i in cut: lb = np.where(up, np.minimum(lb, gs[i] - 4.6 + .037 * np.abs(s - s[i])), lb)
    parts = np.split(np.arange(n), cut + 1)
    for q in parts:
        if up[q[0]]:
            e = envelope(lb[q], s[q], .034); f = e.copy()
            for _ in range(6): f = np.maximum(gaussian_filter1d(f, 7, mode="nearest"), e)
            z[q] = gaussian_filter1d(f, 5, mode="nearest")
        else:
            ub = gs[q] - 14.0; ub = np.maximum(ub, max(gs[q].min() - 26, -26))
            for i in cut:
                if q[0] - 1 <= i <= q[-1] + 1: ub = np.maximum(ub, gs[i] - 4.6 - .037 * np.abs(s[q] - s[i]))
            z[q] = gaussian_filter1d(envelope(ub, s[q], .034, -1), 5, mode="nearest")
    z = gaussian_filter1d(z, 3); soft = gaussian_filter1d(z, 11)
    for i in cut: w = np.clip(1.6 - np.abs(s - s[i]) / 150, 0, 1); z = z * (1 - w) + soft * w
    return z, up, g

tracks = {k: chain(v) for k, v in CHAIN.items()}
KIND = {k: 3 if k == "tram" else 2 if k[:4] == "mono" else 1 for k in tracks}; FAMILY = {k: "red" if k.split("_")[0] in ("red", "ja", "expo") else "tram" if k == "tram" else k.split("_")[0] for k in tracks}
# which line serves a station: the nearest track of that kind within 60 m
stations = []
for en, ar, x, y, ref in stops:
    d = {}
    for k, t in tracks.items():
        if (KIND[k] == 3) != (ref == "T"): continue
        q = np.hypot(*(t["p"] - [x, y]).T).min(); f = FAMILY[k]; d[f] = min(d.get(f, 1e9), q)
    fam = [f for f, q in d.items() if q < 60]
    if not fam or not en and ref != "T": continue
    en = TRAM_EN.get(ar, en) if ref == "T" else en
    old = next((q for q in stations if (q["name"].replace(" ", "").lower() == en.replace(" ", "").lower()) and math.hypot(q["x"] - x, q["y"] - y) < 150 and (q["ref"] == "T") == (ref == "T")), None)
    if old: old["lines"] = sorted({*old["lines"], *fam}); continue
    stations.append(dict(name=en, ar=ar, x=x, y=y, ref=ref, lines=sorted(fam)))

# Every hall is the same model, so both tracks take its spacing there: 5 m between side platforms, 11.6 m around the island platform of the monorail. They return to the mapped course over 140 m.
PAIRS = [("red_s", "red_n"), ("ja_s", "ja_n"), ("expo_s", "expo_n"), ("green_a", "green_b"), ("mono_a", "mono_b")]
def beside(T0, U0):
    c = T0["p"]; d, near = cKDTree(U0["p"]).query(c); u = np.gradient(c, axis=0); u /= np.hypot(*u.T)[:, None]; nn = np.c_[-u[:, 1], u[:, 0]]; side = gaussian_filter1d(np.sum((U0["p"][near] - c) * nn, 1), 12); return d, np.sum((U0["p"][near] - c) * nn, 1), nn * np.where(side < 0, -1.0, 1.0)[:, None], np.where(side < 0, -1.0, 1.0)
# Two mapped tracks come as close as 0.6 m in places. A train is 2.78 m wide: at least 4.2 m between the middles.
for a, b in PAIRS:
    A, B = tracks[a], tracks[b]; new = []
    for T0, U0 in ((A, B), (B, A)): d, off, n1, sd = beside(T0, U0); new.append(T0["p"] - gaussian_filter1d(n1 * np.where(d < 30, np.clip(4.2 - off * sd, 0, 5) / 2, 0)[:, None], 6, axis=0))
    A["p"], B["p"] = new
for a, b in PAIRS:
    A, B = tracks[a], tracks[b]; new = [A["p"].copy(), B["p"].copy()]
    for q in stations:
        if FAMILY[a] not in q["lines"] or q["ref"] == "T": continue
        o = np.array([q["x"], q["y"]]); da, db = np.hypot(*(A["p"] - o).T), np.hypot(*(B["p"] - o).T); i, j = int(da.argmin()), int(db.argmin())
        if max(da[i], db[j]) > 60 or min(da[i], db[j]) > 40: continue
        for k, (T0, U0, m, n) in enumerate(((A, B, i, j), (B, A, j, i))):
            s0 = station_of(T0["p"]); at = s0[m]
            if any(u <= at <= v for u, v in T0["tun"]): continue
            c = T0["p"]; d, near = cKDTree(U0["p"]).query(c); u = np.gradient(c, axis=0); u /= np.hypot(*u.T)[:, None]; nn = np.c_[-u[:, 1], u[:, 0]]; side = np.sign(np.sum((U0["p"][near] - c) * nn, 1)); side = np.sign(np.sum(side[max(0, m - 8):m + 9])) or 1.0
            gap = 5.0 if KIND[a] == 1 else 11.6; w = np.clip((62 + 140 - np.abs(s0 - at)) / 140, 0, 1); w = w * w * (3 - 2 * w); new[k] += gaussian_filter1d((nn * side * ((d - gap) / 2)[:, None]) * (w * (d < 40))[:, None], 5, axis=0)
    A["p"], B["p"] = (np.c_[tuple(np.r_[c[:1, k], gaussian_filter1d(c[:, k], 2)[1:-1], c[-1:, k]] for k in (0, 1))] for c in new)

# The two directions of the tram are mapped 2.6 m apart, a tram is 2.65 m wide: 3.6 m between the tracks.
c = tracks["tram"]["p"]; u = np.gradient(c, axis=0); u /= np.hypot(*u.T)[:, None]; nn = np.c_[-u[:, 1], u[:, 0]]; mv = np.zeros_like(c)
for i in range(len(c)):
    v = c - c[i]; d = np.hypot(*v.T); d[max(0, i - 60):i + 61] = 99; j = int(d.argmin())
    if d[j] < 3.6 and u[i] @ u[j] < -.8: mv[i] = -nn[i] * np.sign(v[j] @ nn[i]) * (3.6 - d[j]) / 2
tracks["tram"]["p"] = c + gaussian_filter1d(mv, 6, axis=0)

def add_heights(master, slave):
    t = tracks[master]; s = station_of(t["p"]); at = [s[np.hypot(*(t["p"] - [q["x"], q["y"]]).T).argmin()] for q in stations if FAMILY[master] in q["lines"] and np.hypot(*(t["p"] - [q["x"], q["y"]]).T).min() < 60 and (q["ref"] == "T") == (KIND[master] == 3)]
    t["z"], t["up"], t["g"] = heights(t, KIND[master], at)
    if slave: u = tracks[slave]; d, i = cKDTree(t["p"]).query(u["p"]); u["z"] = gaussian_filter1d(t["z"][i], 2, mode="nearest"); u["up"] = t["up"][i]; u["g"] = ground(u["p"][:, 0], u["p"][:, 1]); t["d"], t["i"] = cKDTree(u["p"]).query(t["p"])
def tie(a, b, end):
    """The branch takes the height of the main line where it leaves it and blends into its own over 600 m."""
    A, B = tracks[a], tracks[b]; s = station_of(B["p"]); s = s if end == 0 else s[-1] - s; z0 = A["z"][-1 if a.endswith("_s") else 0]; B["z"] = B["z"] + (z0 - B["z"][0 if end == 0 else -1]) * np.clip(1 - s / 600, 0, 1) ** 2 * (3 - 2 * np.clip(1 - s / 600, 0, 1))
add_heights("red_s", "red_n"); add_heights("ja_s", "ja_n"); add_heights("expo_s", "expo_n"); add_heights("green_a", "green_b"); add_heights("tram", None); add_heights("mono_a", "mono_b")
for b in ("ja", "expo"): tie("red_s", b + "_s", 0); tie("red_n", b + "_n", 1)

# ---------------------------------------------------------------- viaduct: one deck under both tracks, piers beside the roads
FOOT = {1: 1.15, 2: .8}; fails = []
def free(x, y, r): return not any(E[i]["c"] <= 8 and road_top(i, x, y) < 90 for i in roads_at(x, y, r))
def deck(master, slave, skip=()):
    t, u = tracks[master], tracks[slave]; P = t["p"]; Q = u["p"][t["i"]]; near = t["d"] < 9; C = np.where(near[:, None], (P + Q) / 2, P); W = np.where(near, t["d"], 0); out = []
    ok = t["up"].copy()
    for a, b in skip: ok &= ~((station_of(P) > a) & (station_of(P) < b))
    for q in np.split(np.arange(len(P)), np.flatnonzero(np.diff(ok.astype(int)) | (np.diff(near.astype(int)) != 0)) + 1):
        if len(q) < 3 or not ok[q[0]]: continue
        out.append(dict(k=KIND[master], c=np.c_[C[q], t["z"][q]], w=gaussian_filter1d(W[q], 3, mode="nearest"), g=t["g"][q], one=not near[q[0]]))
        if not near[q[0]]: # the other track has its own deck there
            i0, i1 = sorted((t["i"][q[0]], t["i"][q[-1]])); r = np.arange(i0, i1 + 1)
            if len(r) > 2: out.append(dict(k=KIND[master], c=np.c_[u["p"][r], u["z"][r]], w=np.zeros(len(r)), g=u["g"][r], one=True))
    return out
decks = deck("red_s", "red_n") + deck("ja_s", "ja_n") + deck("expo_s", "expo_n") + deck("green_a", "green_b") + deck("mono_a", "mono_b")
halls = [(q["x"], q["y"]) for q in stations if q["ref"] != "T" and "mono" not in q["lines"]]
piers = []
for D in decks:
    c = resample(np.c_[D["c"], D["g"], D["w"]], 1.0); s = np.arange(len(c)); last = -16; span, lo, hi = (31, 19, 58) if D["k"] == 1 else (28, 16, 48)
    H = np.arctan2(*np.gradient(c[:, :2], axis=0).T[::-1]); bad = np.array([D["k"] and False] * len(c))
    while last + lo < len(c):
        best = None
        for d in range(lo, hi):
            i = last + d
            if i >= len(c) - 1: break
            h = c[i, 2] - c[i, 3]
            if h < 3.2: best = ("wall", i); break
            hall = D["k"] == 1 and any(math.hypot(c[i, 0] - x, c[i, 1] - y) < 55 for x, y in halls)
            for o in (0, 1.4, -1.4, 2.8, -2.8, 4.2, -4.2):
                cost = abs(d - span) + abs(o) * 5 + (0 if free(c[i, 0] - math.sin(H[i]) * o, c[i, 1] + math.cos(H[i]) * o, FOOT[D["k"]] + (.5 if d < span + 12 else .2)) else 400)
                if best is None or cost < best[0]: best = (cost, i, h, hall, o)
                if cost < 400: break
        if best is None: break
        if best[0] == "wall": last = best[1]; continue
        cost, i, h, hall, o = best; last = i
        x, y, z, g = c[i, :4]; kind = 4 if hall else 1 if D["k"] == 1 else 2
        if cost >= 400: # no free ground in reach: two columns beside the road carry a cross beam
            n = np.array([-math.sin(H[i]), math.cos(H[i])]); pair = []
            for sg in (1, -1):
                r = next((r for r in np.arange(3, 26, .5) if free(*(c[i, :2] + n * sg * r), FOOT[D["k"]] + .5)), None); pair.append(r)
            if None in pair: fails.append((round(x), round(y))); continue
            piers.append([x, y, z, H[i], 3, *pair, float(min(ground(*(c[i, :2] + n * pair[0])), ground(*(c[i, :2] - n * pair[1]))))]); continue
        piers.append([x, y, z, H[i], kind, c[i, 4], o, g])

# ---------------------------------------------------------------- stations on the tracks
HI = {"Atlantis Aquaventure": "अटलांटिस एक्वावेंचर", "The Pointe": "द पॉइंट", "Palm Jumeirah Mall": "पाम जुमेराह मॉल", "Al-Ittihad Park": "अल इत्तिहाद पार्क", "Palm Gateway": "पाम गेटवे", "Al Fardan Exchange": "अल फ़रदान एक्सचेंज", "Sobha Realty": "शोभा रियल्टी", "DMCC": "डीएमसीसी", "National Paints": "नेशनल पेंट्स", "Ibn Battuta": "इब्न बतूता", "The Gardens": "द गार्डन्स", "Discovery Gardens": "डिस्कवरी गार्डन्स", "Al Furjan": "अल फ़ुरजान", "Energy": "एनर्जी", "Dubai Investment Park": "दुबई इन्वेस्टमेंट पार्क", "Danube": "दानुबे", "Life Pharmacy": "लाइफ़ फ़ार्मेसी", "Expo City Dubai": "एक्सपो सिटी दुबई", "Jumeirah Golf Estates": "जुमेराह गोल्फ़ एस्टेट्स", "Dubai Internet City": "दुबई इंटरनेट सिटी", "InsuranceMarket": "इंश्योरेंस मार्केट", "Mall of the Emirates": "मॉल ऑफ़ द एमिरेट्स", "Equiti": "इक्विटी", "Garmin": "गार्मिन", "Financial Centre": "फ़ाइनेंशियल सेंटर", "Burj Khalifa / Dubai Mall": "बुर्ज ख़लीफ़ा / दुबई मॉल", "Business Bay": "बिज़नेस बे", "Emirates Towers": "एमिरेट्स टावर्स", "World Trade Centre": "वर्ल्ड ट्रेड सेंटर", "max": "मैक्स", "ADCB": "एडीसीबी", "Bur Juman": "बुर जुमान", "Sharaf DG": "शराफ़ डीजी", "Gold Souq": "गोल्ड सूक़", "Al Ras": "अल रास", "Al Ghubaiba": "अल ग़ुबैबा", "Union": "यूनियन", "Baniyas Square": "बनीयास स्क्वायर", "Salah Al Din": "सलाह अल दीन", "Abu Baker Al Siddique": "अबू बक्र अल सिद्दीक़", "Al Rigga": "अल रिग्गा", "Dubai Airport Free Zone": "दुबई एयरपोर्ट फ़्री ज़ोन", "Abu Hail": "अबू हेल", "Al Nahda": "अल नहदा", "Stadium": "स्टेडियम", "Al Qiyadah": "अल क़ियादा", "Al Qusais": "अल क़ुसैस", "e&": "ई एंड", "Deira City Centre": "देरा सिटी सेंटर", "Al Garhoud": "अल गरहूद", "Oud Metha": "ऊद मेथा", "Airport Terminal 1": "एयरपोर्ट टर्मिनल 1", "Airport Terminal 3": "एयरपोर्ट टर्मिनल 3", "Emirates": "एमिरेट्स", "Dubai Healthcare City": "दुबई हेल्थकेयर सिटी", "Al Jadaf": "अल जदाफ़", "Creek": "क्रीक", "Centrepoint": "सेंटरपॉइंट", "Palm Jumeirah": "पाम जुमेराह", "Media City": "मीडिया सिटी", "Mina Seyahi": "मीना सियाही", "Marina Towers": "मरीना टावर्स", "Dubai Marina": "दुबई मरीना", "Jumeirah Beach Residence 1": "जुमेराह बीच रेज़िडेंस 1", "Jumeirah Beach Residence 2": "जुमेराह बीच रेज़िडेंस 2", "Dubai Marina Mall": "दुबई मरीना मॉल", "Jumeirah Lakes Towers": "जुमेराह लेक्स टावर्स", "Knowledge Village": "नॉलेज विलेज", "Al Sufouh": "अल सुफ़ूह"}
RAIL = {"metro_shell": 10.6, "metro_entrance": 0, "tram_stop": 0, "tram_stop_one": 0, "mono_station": 8.5}
SIZE = {"metro_shell": ([112, 30], 20.5, 0), "metro_entrance": ([22, 9], 6.4, 0), "tram_stop": ([46, 15], 4.35, 0), "tram_stop_one": ([46, 11], 4.35, 0), "mono_station": ([66, 24], 17.5, 0)}; land = []
for q in stations:
    f = next(l for l in ("red", "green", "tram", "mono") if l in q["lines"]); cand = [k for k in tracks if FAMILY[k] == f]; k = min(cand, key=lambda k: np.hypot(*(tracks[k]["p"] - [q["x"], q["y"]]).T).min()); t = tracks[k]; i = int(np.hypot(*(t["p"] - [q["x"], q["y"]]).T).argmin()); i = min(max(i, 3), len(t["p"]) - 4)
    a = t["p"][i]; h = math.atan2(*(t["p"][i + 3] - t["p"][i - 3])[::-1]); o = next((m for m in tracks if m != k and FAMILY[m] == f and m.split("_")[0] == k.split("_")[0]), None); c = a.copy()
    if o: d, j = cKDTree(tracks[o]["p"]).query(a); c = (a + tracks[o]["p"][j]) / 2 if d < 22 else a; q["gap"] = float(d)
    q.update(x=float(c[0]), y=float(c[1]), h=h if -math.pi / 2 < h <= math.pi / 2 else h - math.copysign(math.pi, h), z=float(t["z"][i]), g=float(t["g"][i]), up=bool(t["up"][i]) and t["z"][i] - t["g"][i] > 4, id="metro_" + "".join(ch if ch.isalnum() else "_" for ch in q["name"].lower()).strip("_") + ("_t" if q["ref"] == "T" else ""))
runs = []
for line, name, parts in RUNS:
    p = np.concatenate([np.c_[tracks[k]["p"], tracks[k]["z"], tracks[k]["up"]][(1 if n else 0):] for n, k in enumerate(parts)]); s = station_of(p); at = []
    for j, q in enumerate(stations):
        if line in q["lines"] and (q["ref"] == "T") == (line == "tram"):
            d = np.hypot(*(p[:, :2] - [q["x"], q["y"]]).T)
            for i in ([d.argmin()] if line != "tram" else [i for i in range(len(d)) if d[i] < 16 and d[i] == d[max(0, i - 40):i + 41].min()]):
                if d[i] < (24 if line == "tram" else 75): at.append((float(s[i]), j))
    at = [q for n, q in enumerate(sorted(at)) if n == 0 or q[0] - sorted(at)[n - 1][0] > 60]; a, b = max(0, at[0][0] - (80 if line in ("red", "green") else 45)), min(s[-1], at[-1][0] + (80 if line in ("red", "green") else 45)); m = (s >= a) & (s <= b)
    q = p[m]; s0 = s[m][0]; l = shapely.LineString(q[:, :3]); keep = set()
    # keep the points that matter: 4 cm in plan and height
    def cut(i, j, stack=None):
        st = [(i, j)]
        while st:
            i, j = st.pop()
            if j - i < 2: continue
            u = np.linspace(0, 1, j - i + 1)[:, None]; dv = np.abs(q[i:j + 1, :3] - (q[i, :3] * (1 - u) + q[j, :3] * u)).max(1); k = int(dv.argmax())
            if dv[k] > .04 or j - i > 40: k = k if 0 < k < j - i else (j - i) // 2; keep.add(i + k); st += [(i, i + k), (i + k, j)]
    keep |= {0, len(q) - 1}; cut(0, len(q) - 1); k = sorted(keep); runs.append(dict(id=name, line=line, pts=q[k], stops=[(round(a - s0, 1), j) for a, j in at]))

# Trains run in the direction in which OpenStreetMap draws the track: the metro keeps left, which the view from a train on Sheikh Zayed Road confirms.

# ---------------------------------------------------------------- footbridges at the stations
seg = pq.read_table(RAW / "segment.parquet", columns=["class", "geometry", "road_flags"], filters=[("class", "in", ["footway", "steps", "pedestrian"])]).to_pylist(); SP = cKDTree([[q["x"], q["y"]] for q in stations]); foot = []
for r in seg:
    if r["class"] == "steps" or "is_bridge" not in {x for a in r["road_flags"] or [] for x in a["values"]}: continue
    c = shapely.get_coordinates(to_local(shapely.from_wkb(r["geometry"]))); l = shapely.LineString(c); d, j = SP.query(c)
    if l.length < 24 or l.length > 1100 or d.min() > 300: continue
    over = [i for i in tree.query(l.buffer(2)) if E[i]["c"] <= 5 and lines[i].distance(l) < 1]
    if not over and d.min() > 90: continue
    foot.append(dict(c=resample(c, 6.0), over=over, st=int(j[d.argmin()]) if d.min() < 75 else -1))
grp = list(range(len(foot)))
for i in range(len(foot)):
    for j in range(i):
        if min(np.hypot(*(foot[i]["c"][a] - foot[j]["c"]).T).min() for a in (0, -1)) < 5 or min(np.hypot(*(foot[j]["c"][a] - foot[i]["c"]).T).min() for a in (0, -1)) < 5: grp = [grp[j] if g == grp[i] else g for g in grp]
for g in set(grp):
    m = [foot[i] for i in range(len(foot)) if grp[i] == g]; need = max([float(ground(*f["c"].T).max()) + 5.4 for f in m] + [road_top(i, *shapely.intersection(lines[i], shapely.LineString(f["c"]).buffer(2)).centroid.coords[0]) + ROOM + .5 for f in m for i in f["over"] if road_top(i, *f["c"][len(f["c"]) // 2]) < 60])
    # the walkway enters the hall below the platforms, never through the tracks
    for f in m: f["z"] = need
for f in foot:
    n = []
    for a in (0, -1):
        x, y = f["c"][a]; joined = any(g is not f and np.hypot(*(g["c"] - [x, y]).T).min() < 6 for g in foot) or any(q["up"] and math.hypot(q["x"] - x, q["y"] - y) < 30 for q in stations); n.append(0 if joined or not free(x, y, 2.2) else 1)
    f["ends"] = n
    r = resample(f["c"], 1.0); last = 0; f["legs"] = []
    while last + 14 < len(r) - 4:
        k = next((last + d for d in (24, 22, 26, 20, 28, 18, 30, 16, 33, 36, 40, 45, 50) if last + d < len(r) - 4 and free(*r[last + d], 1.0)), None)
        if k is None: break
        f["legs"].append([*r[k], float(ground(*r[k]))]); last = k

# ---------------------------------------------------------------- write
R = lambda v, d=2: round(float(v), d)
bt = pq.read_table(RAW / "building.parquet", columns=["geometry", "height", "num_floors"]); bg = to_local(shapely.from_wkb(bt["geometry"].to_numpy(zero_copy_only=False))); btree = shapely.STRtree(bg)
rect = lambda x, y, h, l, w: shapely.affinity.translate(shapely.affinity.rotate(shapely.box(-l / 2, -w / 2, l / 2, w / 2), h, origin=(0, 0), use_radians=True), x, y)
ring = lambda g: [[R(a, 1), R(b, 1)] for a, b in shapely.get_coordinates(g)[:-1]]
def row(q, id, model, x, y, h, base, clear): l, w = SIZE[model][0]; land.append(dict(id=id, name=q["name"] + (" Tram Station" if model.startswith("tram_stop") else " Monorail Station" if model == "mono_station" else " Metro Station"), ar="محطة " + q["ar"] if q["ar"] else "", hi=HI.get(q["name"], ""), x=R(x, 1), y=R(y, 1), rot=R(math.degrees(h) % 360, 1), size=[l, w], height=SIZE[model][1], clear=0, **({"clear_poly": clear} if clear else {}), base=R(base), model=model))
lost = []
for q in stations:
    x, y, h = q["x"], q["y"], q["h"]
    if q["ref"] == "T":
        t = tracks["tram"]["p"]; d = np.hypot(*(t - [x, y]).T); at = [i for i in range(3, len(d) - 3) if d[i] < 22 and d[i] == d[max(0, i - 12):i + 13].min()]; q["one"] = True
        if len(at) == 2 and np.hypot(*(t[at[0]] - t[at[1]])) < 6: q["x"], q["y"] = x, y = [float(v) for v in (t[at[0]] + t[at[1]]) / 2]; row(q, q["id"], "tram_stop", x, y, h, q["z"], [ring(rect(x, y, h, 50, 16))]); continue
        for n, i in enumerate(at): # one track: the platform stands on the side with more room
            u, v = (float(k) for k in t[i]); k = math.atan2(*(t[i + 3] - t[i - 3])[::-1]); room = lambda k: min([lines[j].distance(rect(u - math.sin(k) * 3.4, v + math.cos(k) * 3.4, k, 44, 4)) - half[j] for j in roads_at(u, v, 40)] or [9]); k = max((k, k + math.pi), key=room)
            row(q, q["id"] + ("" if n == 0 else "_b"), "tram_stop_one", u, v, k, q["z"], [ring(rect(u, v, k, 50, 12))]); print("  tram stop", q["name"], "room beside the platform", round(room(k), 1))
        continue
    if "mono" in q["lines"]: row(q, q["id"], "mono_station", x, y, h, q["z"] - RAIL["mono_station"], [ring(rect(x, y, h, 70, 27))]); continue
    if q["up"]: row(q, q["id"], "metro_shell", x, y, h, q["z"] - RAIL["metro_shell"], [ring(rect(x, y, h, 116, 34))]); continue
    # An underground station shows its entrances: free ground beside a road, one on each side if there is room.
    got = []
    for r in range(14, 150, 4):
        for a in np.arange(0, 2 * math.pi, 5 / r):
            u, v = x + r * math.cos(a), y + r * math.sin(a); c = [i for i in roads_at(u, v, 11) if E[i]["c"] < 8]
            if len(got) > 1 or not c or any(math.hypot(u - g[0], v - g[1]) < 45 for g in got): continue
            i = min(c, key=lambda i: lines[i].distance(shapely.Point(u, v))); s = lines[i].project(shapely.Point(u, v)); A, B = lines[i].interpolate(max(0, s - 4)), lines[i].interpolate(s + 4); k = math.atan2(B.y - A.y, B.x - A.x); f = rect(u, v, k, 23, 10)
            if all(lines[j].distance(f) > half[j] + 1.5 for j in tree.query(f.buffer(20))) and not any(bg[j].distance(f) < 1.5 for j in btree.query(f.buffer(3))): got.append((u, v, k))
    if not got: lost.append(q["name"])
    for n, (u, v, k) in enumerate(got): row(q, q["id"] + ("" if n == 0 else "_b"), "metro_entrance", u, v, k, ground(u, v), None)
hits = []
for D in decks:
    c = D["c"]; body = shapely.LineString(c[:, :2]).buffer(3.4 if D["one"] else 5.6, cap_style="flat")
    for j in btree.query(body):
        if bg[j].intersection(body).area < 6: continue
        p = bg[j].representative_point(); i = np.hypot(*(c[:, :2] - [p.x, p.y]).T).argmin(); top = float(ground(p.x, p.y)) + float(bt["height"][j].as_py() or 3.4 * (bt["num_floors"][j].as_py() or 1))
        if any(shapely.Polygon(l["clear_poly"][0]).contains(p) for l in land if l.get("clear_poly")): continue
        if top > c[i, 2] - (DEPTH if D["k"] == 1 else 1.6): hits.append((R(p.x, 0), R(p.y, 0), R(top - c[i, 2], 1), R(bg[j].area, 0)))
print("buildings that reach into the viaduct:", hits); print("no free ground for an entrance:", lost)
(ROOT / "data" / "sights" / "metro.json").write_text(json.dumps(dict(note="Stations of the metro, the tram and the monorail. Written by pipeline/13_rail.py: names and places from OpenStreetMap, heights estimated, four shared models.", landmarks=[], sights=[]), ensure_ascii=False, indent=1).replace('"landmarks": []', '"landmarks": [\n' + ",\n".join("  " + json.dumps(l, ensure_ascii=False) for l in land) + "\n ]") + "\n", encoding="utf8")
def delta(a, q): b = np.round(np.asarray(a) * q).astype(int); return np.r_[b[:1], np.diff(b, axis=0)].ravel().tolist()
thin = lambda D: (lambda n: np.unique(np.r_[0, np.arange(0, n, 2), n - 1]))(len(D["c"]))
out = dict(note=f"Tracks, stations and footbridges: OpenStreetMap contributors (ODbL) by Overture {OVERTURE_RELEASE}. Heights, piers and ramps are estimated. Trains are simulated.", scale=20,
    lines={k: dict(kind=v[0], name=v[1], ar=v[2]) for k, v in LINES.items()},
    stations=[dict(id=q["id"], name=q["name"], ar=q["ar"], ref=q["ref"], lines=q["lines"], x=R(q["x"]), y=R(q["y"]), z=R(q["z"]), g=R(q["g"]), h=R(q["h"], 4), up=bool(q["up"]), gap=R(q.get("gap", 0))) for q in stations],
    runs=[dict(id=r["id"], line=r["line"], pts=delta(r["pts"][:, :3], 20), stops=r["stops"], under=[i for i in range(len(r["pts"])) if i and (r["pts"][i, 3] > .5) != (r["pts"][i - 1, 3] > .5)], up0=bool(r["pts"][0, 3] > .5)) for r in runs],
    decks=[dict(k=D["k"], c=delta(np.c_[D["c"], D["g"]][thin(D)], 20), w=[R(v, 1) for v in D["w"][thin(D)]]) for D in decks],
    piers=[[R(p[0], 1), R(p[1], 1), R(p[2]), R(p[3], 3), p[4], R(p[5], 1), R(p[6], 1), R(p[7])] for p in piers],
    foot=[dict(c=delta(f["c"], 20), z=R(f["z"]), ends=f["ends"], g=[R(ground(*f["c"][0])), R(ground(*f["c"][-1]))], legs=[[R(v, 1) for v in l] for l in f["legs"]]) for f in foot])
b = gzip.compress(json.dumps(out, separators=(",", ":"), ensure_ascii=False).encode(), 9, mtime=0); (WORLD / "rail.json.gz").write_bytes(b)
print("rail.json.gz", len(b) // 1024, "KB,", len(stations), "stations,", len(runs), "runs,", len(decks), "decks,", len(piers), "piers,", sum(p[4] == 3 for p in piers), "cross beams,", len(foot), "footbridges; no pier possible at", fails)
for r in runs:
    z = r["pts"][:, 2]; s = station_of(r["pts"]); k = np.argsort(-np.abs(np.diff(z) / np.maximum(np.diff(s), .1)))[:4]; print([(R(s[i], 0), R(z[i], 1), R(z[i + 1], 1), R(s[i + 1] - s[i], 1), r["pts"][i, :2].round().tolist()) for i in k])
    print(f"  {r['id']:9} {s[-1] / 1000:6.2f} km {len(r['pts']):5} points {len(r['stops']):3} stops  steepest {np.abs(np.diff(z) / np.maximum(np.diff(s), .1)).max() * 100:.1f} %")
