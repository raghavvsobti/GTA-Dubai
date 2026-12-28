"""Cut the emirate into 1 km tiles of compact, gzipped JSON.

A tile holds everything the client needs near the car: lanes, kerbs, ground
cover, buildings, signs, signals and street objects. Meshes are generated on
the device, so tiles stay small and quality can scale per device."""
import collections, gc, gzip, hashlib, json, math, os, pickle, shutil, sys, time
from multiprocessing import get_context
import numpy as np, pyarrow.parquet as pq, shapely
from scipy.spatial import cKDTree
import overrides
from config import RAW, BUILD, ROOT, TILE, in_box
from geo import Terrain, enc_heights, load_region, to_local

T0 = time.time()
def log(*a): print(f"[{time.time()-T0:5.1f}s]", *a, flush=True)
from config import WORLD
OUT = WORLD
ONEWAY, LINK, BRIDGE, TUNNEL, ROUNDABOUT, PRIVATE, TOLL, UNPAVED, COVERED, RACEWAY = (1 << i for i in range(10))
# Ground kinds. Client palette uses the same order.
G = dict(water=0, green=1, sand=2, paved=3, residential=4, industrial=5, airport=6, pitch=7, farm=8, construction=9, rock=10, parking=11, scrub=12, golf=13)
LU = {"grass": "green", "garden": "green", "park": "green", "village_green": "green", "flowerbed": "green", "meadow": "green", "plant_nursery": "farm",
      "orchard": "farm", "farmland": "farm", "farmyard": "farm", "residential": "residential", "pitch": "pitch", "track": "pitch", "playground": "pitch",
      "construction": "construction", "brownfield": "construction", "greenfield": "sand", "industrial": "industrial", "works": "industrial", "commercial": "paved",
      "retail": "paved", "pedestrian": "paved", "plaza": "paved", "school": "paved", "university": "paved", "hospital": "paved", "golf_course": "golf", "fairway": "golf",
      "green": "golf", "tee": "golf", "rough": "golf", "bunker": "sand", "cemetery": "sand", "theme_park": "paved", "zoo": "green", "stadium": "paved"}
LD = {"forest": "scrub", "wood": "scrub", "scrub": "scrub", "sand": "sand", "beach": "sand", "grassland": "green", "grass": "green", "rock": "rock", "scree": "rock", "shingle": "rock", "wetland": "scrub", "shrubbery": "green"}
# Building kinds
K = dict(generic=0, villa=1, office=2, industrial=3, retail=4, mosque=5, hotel=6, public=7, parking=8, landmark=9, construction=10, roof=11, station=12)

def geoms(t): return to_local(shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False)))
def polys(g): return [p for p in shapely.get_parts(shapely.make_valid(g)) if p.geom_type in ("Polygon", "MultiPolygon")]
def flat(g):
    for p in shapely.get_parts(g):
        if p.geom_type == "Polygon": yield p
        elif p.geom_type in ("MultiPolygon", "GeometryCollection"): yield from flat(p)

def enc_ring(c, ox, oy, q):
    c = np.round((c[:-1] - (ox, oy)) * q).astype(int)
    if len(c) > 1:
        k = np.r_[True, np.any(np.diff(c, axis=0) != 0, axis=1)]; c = c[k]
    if len(c) < 3: return None
    d = np.vstack([c[:1], np.diff(c, axis=0)])
    return d.ravel().tolist()

def enc_poly(p, ox, oy, q=10):
    """[outer, hole, hole...] as delta-coded integer rings (1/q metre)."""
    r = [enc_ring(shapely.get_coordinates(p.exterior), ox, oy, q)]
    if r[0] is None: return None
    for h in p.interiors:
        e = enc_ring(shapely.get_coordinates(h), ox, oy, q)
        if e: r.append(e)
    return r

def prep_buildings(region, net, landmarks):
    t = pq.read_table(RAW / "building.parquet", columns=["id", "names", "sources", "height", "min_height", "num_floors", "class", "subtype", "is_underground", "has_parts", "geometry"])
    g = geoms(t); c = shapely.centroid(g); ok = shapely.contains(region, c); ix = np.nonzero(ok)[0]
    r = t.drop(["geometry"]).take(ix).to_pylist(); g = g[ix]
    g = np.where(shapely.is_valid(g), g, shapely.buffer(g, 0))
    log("buildings", len(r))
    xy = np.c_[shapely.get_x(shapely.centroid(g)), shapely.get_y(shapely.centroid(g))]
    area = shapely.area(g)
    known = np.array([(x["height"] or (x["num_floors"] or 0) * 3.6 + (1.5 if x["num_floors"] else 0)) for x in r], float)
    known[known > 850] = 0
    kn = np.nonzero(known > 0)[0]; kd = cKDTree(xy[kn])
    d, j = kd.query(xy, k=8, distance_upper_bound=300)
    all_kd = cKDTree(xy); density = np.array([len(q) for q in all_kd.query_ball_point(xy, 100, workers=-1)])
    kind_of = {"house": 1, "detached": 1, "semidetached_house": 1, "terrace": 1, "bungalow": 1, "villa": 1, "industrial": 3, "warehouse": 3, "hangar": 3, "retail": 4, "supermarket": 4,
               "mosque": 5, "hotel": 6, "office": 2, "commercial": 2, "school": 7, "university": 7, "hospital": 7, "civic": 7, "government": 7, "public": 7, "kindergarten": 7,
               "parking": 8, "garage": 8, "garages": 8, "carport": 11, "roof": 11, "construction": 10, "train_station": 12, "apartments": 0}
    lu = pq.read_table(RAW / "land_use.parquet", columns=["class", "geometry"], filters=[("class", "in", ["industrial", "residential", "commercial", "retail"])])
    lug = geoms(lu); luc = lu["class"].to_pylist(); lt = shapely.STRtree(lug)
    lk = np.full(len(r), "", object)
    a, b = lt.query(shapely.points(xy), predicate="within")
    for i, k in zip(a, b): lk[i] = luc[k]
    # Source buildings give way inside circles of radius `clear` (0 keeps all) and inside the outlines of `clear_poly`.
    lms = [(m["id"], shapely.union_all([shapely.Point(p).buffer(m.get("clear", 30)) for p in [(m["x"], m["y"]), *m.get("clear_at", [])]] + [shapely.make_valid(shapely.Polygon(q)) for q in m.get("clear_poly", [])])) for m in landmarks]
    q, m = shapely.STRtree(shapely.points(xy)).query([z for _, z in lms], predicate="contains"); in_lm = {}
    for a, b in sorted(zip(q.tolist(), m.tolist())): in_lm[b] = lms[a][0]
    out = []; gone = {b for m in landmarks for b in m.get("no_building", [])}  # ids of machine-made outlines that are no buildings, with the reason in the row
    for i, x in enumerate(r):
        if x["is_underground"] or area[i] < 12 or x["id"] in gone: continue
        k = kind_of.get(x["class"]); inferred = False
        if k is None: k = {"religious": 5, "education": 7, "medical": 7, "civic": 7, "industrial": 3, "commercial": 2, "outbuilding": 8}.get(x["subtype"])
        h = known[i]
        if not h:
            inferred = True; A = area[i]
            m = j[i][j[i] < len(kn)]
            sim = [known[kn[q]] for q in m if .35 < area[kn[q]] / A < 2.8]
            if k in (1,): h = 8.2
            elif k == 11: h = 4.0
            elif k == 5: h = 9.5
            elif k == 3 or lk[i] == "industrial": h = 8 + min(6, A / 1500); k = 3 if k is None else k
            elif A < 45: h = 3.2
            elif sim and len(sim) >= 2: h = float(np.clip(np.median(sim), 4, 110))  # above 45 m the game takes a low house, see src/core/guessed.ts
            elif k in (4, 7, 8): h = 9 if k != 8 else 6
            elif A < 520: h = 8.2
            elif A < 1600: h = 17
            else: h = 14
            h *= 1 + ((int(x["id"][:6], 16) % 17) - 8) / 100
        if k is None: k = 1 if h < 11 and area[i] < 620 else 0 if h < 90 else 2
        nm = x["names"]
        lm = in_lm.get(i, "")
        ds = x["sources"][0]["dataset"]
        out.append((g[i], h, x["min_height"] or 0, k, inferred, ds != "OpenStreetMap", x["id"], bool(x["has_parts"]), lm, (nm or {}).get("primary") if h > 60 else None))
    pt = pq.read_table(RAW / "building_part.parquet", columns=["building_id", "height", "min_height", "num_floors", "min_floor", "roof_shape", "roof_height", "is_underground", "geometry"])
    pg = geoms(pt); parts = collections.defaultdict(list)
    for x, q in zip(pt.drop(["geometry"]).to_pylist(), pg):
        if x["is_underground"]: continue
        h = x["height"] or (x["num_floors"] or 0) * 3.6
        if h: parts[x["building_id"]].append((shapely.buffer(q, 0), h, x["min_height"] or (x["min_floor"] or 0) * 3.6, x["roof_shape"], x["roof_height"] or 0))
    own = {x[6]: x for x in out if x[7] and not x[8]}; n = 0
    for bid, l in parts.items():
        if bid in own and (body := missing_body(own[bid][0], own[bid][1], l)): l += body; n += 1
    log("buildings whose parts left out the lower body", n)
    return out, parts

def missing_body(g, h, parts):
    """Some mappers draw only the crown of a tower as parts. The body below is then missing and the crown floats. Returns the
    pieces that fill the gap: the outline up to the lowest part when nearly nothing stands on the ground, or the
    column below a tall part that nothing carries. A bridge between two towers is thin, so it stays in the air."""
    low = shapely.union_all([q for q, _, m, *_ in parts if m < 4]); high = [x for x in parts if x[2] >= 4]
    if not high: return []
    if low.is_empty or low.area < .25 * g.area:
        return [(q, min(h, min(x[2] for x in high)) if min(h, min(x[2] for x in high)) > 3 else h, 0, None, 0) for q in polys(shapely.difference(g, low)) if q.area > 25]
    out = []
    for q, ph, m, *_ in high:
        gap = shapely.difference(q, shapely.union_all([x[0] for x in parts if x[2] < m]))
        if ph - m > 30 and gap.area > .8 * q.area and gap.area > 100: out += [(z, m, 0, None, 0) for z in polys(gap) if z.area > 25]
    return out

def add_landmarks(B, added):
    """New landmarks from corrections. A building that already stands there gets the checked height and name.
    Without one, a plain block shows the checked size. No size or height given: the map gets only the name."""
    for m in added:
        if not m.get("height"): continue
        p = shapely.Point(m["x"], m["y"]); i = next((i for i, b in enumerate(B) if b[0].contains(p)), None)
        if i is not None: b = B[i]; B[i] = (b[0], m["height"], b[2], b[3], False, False, b[6], False, b[8], m["name"])
        elif m.get("size"):
            g = overrides.footprint(m); h = m["height"]
            B.append((g, h, 0, 1 if h < 11 and g.area < 620 else 0 if h < 90 else 2, False, False, hashlib.md5(m["id"].encode()).hexdigest(), False, "", m["name"]))

def prepare(shared):
    """Runs once in the parent. Workers inherit the data through fork, so memory is shared."""
    global S
    S = shared
    S["etree"] = shapely.STRtree(S["elines"]); S["gtree"] = shapely.STRtree(S["ground_g"]); S["wtree"] = shapely.STRtree(S["water_g"])
    S["ter"] = Terrain(); shapely.prepare(S["region"])
    for k in ("etree", "gtree", "wtree"): S[k].query(shapely.box(0, 0, 1, 1))

def ribbon(line, hw): return shapely.buffer(line, hw, cap_style="flat", join_style="mitre", mitre_limit=1.5)

def tile(t):
    tx, ty = t; ox, oy = tx * TILE, ty * TILE
    box = shapely.box(ox, oy, ox + TILE, oy + TILE); big = shapely.box(ox - 40, oy - 40, ox + TILE + 40, oy + TILE + 40)
    E, S_ = S["E"], S
    H = S["ter"].grid(tx, ty); n = H.shape[0] - 1; cs = TILE / n
    out = dict(v=1, t=[tx, ty], h=enc_heights(S["ter"].grid(tx, ty, HM)), hn=n + 1, hm=HM)
    near = S["etree"].query(big, predicate="intersects")
    gr, urban, major, trench, any_r = [], [], [], [], []
    for i in near:
        e = E[i]; hw = S["hw"][i]; ln = S["elines"][i]
        o = e["o"]
        if e["c"] == 9: continue
        if np.abs(o).max() < .3: runs = [(ln, 0)]
        else:
            P = e["P"]; sgn = np.where(o > .3, 1, np.where(o < -.3, -1, 0)); runs = []; a = 0
            for k in range(1, len(P)):
                m = sgn[k - 1] if sgn[k - 1] == sgn[k] else 0
                if k == len(P) - 1 or (sgn[k] if sgn[k] == sgn[k + 1] else 0) != m:
                    runs.append((shapely.LineString(P[a:k + 1]), int(m))); a = k
        for l, m in runs:
            r = ribbon(l, hw)
            if r.is_empty: continue
            if m == 0:
                gr.append(r); any_r.append(r)
                if 1 < e["c"] <= 8 and not e["f"] & (UNPAVED | RACEWAY): urban.append(shapely.buffer(l, hw + (2.6 if e["c"] != 8 else 1.3), cap_style="round", quad_segs=2))
                if e["c"] <= 4: major.append(r)
            elif m < 0 and not e["f"] & (TUNNEL | COVERED): trench.append(ribbon(l, hw + .4)); any_r.append(r)
    U = shapely.union_all(gr, grid_size=.02) if gr else shapely.Polygon()
    # Corner fillets at junctions
    fil = []
    for nd in S["jn"].get(t, ()):
        rs = [ribbon(shapely.LineString(clip_line(E[i]["P"], S["nxy"][nd], 40)), S["hw"][i]) for i in S["inc"][nd] if E[i]["c"] < 9 and np.abs(E[i]["o"]).max() < 1.5]
        rs = [r for r in rs if not r.is_empty]
        if len(rs) < 2: continue
        disc = shapely.Point(S["nxy"][nd]).buffer(34, quad_segs=3)
        u = shapely.union_all(rs).intersection(disc); mx = min(E[i]["c"] for i in S["inc"][nd])
        rad = 7 if mx <= 4 else 4.5
        fil.append(shapely.difference(shapely.buffer(shapely.buffer(u, rad, quad_segs=4), -rad, quad_segs=4), shapely.buffer(u, .01)))
    F = shapely.union_all(fil, grid_size=.02) if fil else shapely.Polygon()
    F = shapely.difference(F, U) if not F.is_empty else F
    A = shapely.union_all([U, F])
    tr = shapely.union_all(trench) if trench else shapely.Polygon()
    wg = [S["water_g"][i] for i in S["wtree"].query(big, predicate="intersects")]
    W = shapely.union_all(wg).intersection(big) if wg else shapely.Polygon()
    SW = shapely.union_all(urban, grid_size=.02) if urban else shapely.Polygon()
    MD = shapely.Polygon()
    if major:
        M = shapely.union_all(major, grid_size=.02)
        MD = shapely.difference(shapely.buffer(shapely.buffer(M, 6.5, quad_segs=2), -6.6, quad_segs=2), shapely.union_all([A, tr]))
        MD = shapely.buffer(shapely.buffer(MD, -.45), .45, quad_segs=1)
    SW = shapely.difference(SW, shapely.union_all([A, MD, tr]))
    if not W.is_empty: SW = shapely.difference(SW, W); MD = shapely.difference(MD, W)
    SW = shapely.buffer(shapely.buffer(SW, -.35), .35, quad_segs=1)
    def dump(g, q=10, mn=1.0, tol=.08):
        o = []
        for p in flat(shapely.simplify(shapely.intersection(g, box), tol)):
            if p.area >= mn:
                e = enc_poly(p, ox, oy, q)
                if e: o.append(e)
        return o
    out["jf"] = dump(F, 20, .3, .04); out["sw"] = dump(SW); out["md"] = dump(MD, mn=2)
    # Ground cover, largest first so detail lands on top
    gc = [(S["ground_a"][i], S["ground_k"][i], S["ground_g"][i]) for i in S["gtree"].query(box, predicate="intersects")]
    gl = []
    for _, k, g in sorted(gc, key=lambda x: -x[0]):
        for e in dump(g, 5, 25, .8): gl.append([k, *e])
    out["g"] = gl
    # Terrain cuts: water and open underpass ramps
    cut = shapely.union_all([x for x in (W, tr) if not x.is_empty], grid_size=.02) if not (W.is_empty and tr.is_empty) else shapely.Polygon()
    if not cut.is_empty and cut.intersects(box):
        shapely.prepare(cut); X, Y = np.meshgrid(ox + np.arange(n) * cs, oy + np.arange(n) * cs)
        cells = shapely.box(X.ravel(), Y.ravel(), X.ravel() + cs, Y.ravel() + cs)
        hit = np.nonzero(shapely.intersects(cut, cells))[0]; full = shapely.contains(cut, cells[hit]); part = hit[~full]
        out["sk"] = np.diff(np.r_[0, hit]).tolist()
        tp = []
        for i, g in zip(part, shapely.difference(cells[part], shapely.simplify(cut, .15))):
            for p in flat(g):
                if p.area > .2:
                    e = enc_poly(p, ox, oy, 20)
                    if e: tp.append(e)
        out["tp"] = tp
        ws = []
        for i in S["wtree"].query(box, predicate="intersects"):
            for e in dump(S["water_g"][i], 10, 4, .15): ws.append([int(round(S["water_z"][i] * 10)), *e])
        out["w"] = ws
    # Edges
    el = []
    for i in S["by_tile"].get(t, ()):
        e = E[i]; p = np.round((e["P"] - (ox, oy)) * 50).astype(int)
        k = np.r_[True, np.any(np.diff(p, axis=0) != 0, axis=1)]
        if k.sum() < 2: k[:] = True
        p = p[k]; o = np.round(e["o"][k] * 50).astype(int)
        el.append([e["id"], e["a"], e["b"], e["c"], e["f"], e["l"][0], e["l"][1], int(round(e["lw"] * 100)), e["s"], e["n"], e["cf"], e["lev"],
                   np.vstack([p[:1], np.diff(p, axis=0)]).ravel().tolist(), np.r_[o[:1], np.diff(o)].tolist() if o.any() else 0,
                   e["tl"] or 0, e["tb"] or 0, S["trim"][i][0], S["trim"][i][1], e["src"], (e["date"] or "")[:10]])
    out["e"] = el
    # Buildings
    bl, bp = [], []
    road_all = shapely.union_all(any_r) if any_r else shapely.Polygon()
    for i in S["b_tile"].get(t, ()):
        g, h, mh, k, inf, ml, bid, parts, lm, nm = S["B"][i]
        if not lm and k != 11 and not road_all.is_empty and shapely.intersects(road_all, g):
            ov = shapely.intersection(road_all, g).area / g.area
            if ov > .3 and (ml or inf): S_drop[0] += 1; continue
            if ov > .002:
                g = shapely.buffer(shapely.difference(g, shapely.buffer(road_all, .5)), 0)
                pp = list(flat(g))
                if not pp: continue
                g = max(pp, key=lambda q: q.area)
                if g.area < 12: continue
        fl = (1 if inf else 0) | (2 if ml else 0) | (4 if parts and S["parts"].get(bid) and not lm else 0)
        for p in flat(shapely.simplify(g, .25)):
            e = enc_poly(p, ox, oy, 10)
            if e: bl.append([int(round(h * 10)), int(round(mh * 10)), K["landmark"] if lm else k, fl, int(bid[:6], 16) % 65536, *e])
        if fl & 4:
            for q, ph, pm, rs, rh in S["parts"][bid]:
                for p in flat(shapely.simplify(q, .15)):
                    e = enc_poly(p, ox, oy, 10)
                    if e: bp.append([int(round(ph * 10)), int(round(pm * 10)), k, {"pyramidal": 1, "dome": 2, "cone": 1, "onion": 2}.get(rs, 0), int(round(rh * 10)), *e])
    out["b"] = bl; out["bp"] = bp
    # Point objects: [x dm, y dm, heading centi-rad]
    pin = lambda g: shapely.is_empty(g) or None
    pts = collections.defaultdict(list)
    blocked = shapely.union_all([A, tr, W]); shapely.prepare(blocked)
    lampk = S["lamp_kd"]
    for i in S["by_tile"].get(t, ()):
        e = E[i]
        if e["c"] > 7 or e["f"] & (TUNNEL | UNPAVED | COVERED) or (e["c"] == 7 and e["cf"] & 1): continue
        P = e["P"]; seg = np.hypot(*np.diff(P, axis=0).T); cum = np.r_[0, np.cumsum(seg)]; L = cum[-1]
        gap = 38 if e["c"] <= 4 else 42; hw = S["hw"][i]
        for s in np.arange((e["id"] * 7 % 20) + 6, L - 4, gap):
            k = min(int(np.searchsorted(cum, s, side="right")) - 1, len(seg) - 1)
            if seg[k] < .01: continue
            d = (P[k + 1] - P[k]) / seg[k]; q = P[k] + d * (s - cum[k]); r = np.array([d[1], -d[0]])
            off = np.interp(s, cum, e["o"])
            if off < -.3: continue
            p = q + r * (hw + 1.0)
            if off < .3 and shapely.contains_xy(blocked, *p): continue
            if e["c"] <= 4 and lampk is not None and lampk.query(p)[0] < 25: continue
            pts["l"].append([p[0], p[1], math.atan2(-r[1], -r[0]), off, 1 if e["c"] <= 3 else 0])
            if e["c"] in (2, 3, 4) and off < .1 and e["l"][1] == 0:
                m = q - r * (hw + 2.2) + d * 9
                if shapely.contains_xy(MD, *m): pts["p"].append([m[0], m[1], (e["id"] * 37 % 628) / 100, 0, 0])
    for x, y in S["lamps"].get(t, ()):
        pts["l"].append([x, y, 0, 0, 2])
    for x, y in S["trees"].get(t, ()):
        if not shapely.contains_xy(road_all, x, y): pts["p"].append([x, y, (x * 7 + y * 13) % 6.28, 0, 1])
    for x, y in S["bus"].get(t, ()): pts["b"].append([x, y, near_heading(S, x, y), 0, 0])
    out["p"] = {k: [[int(round((a - ox) * 10)), int(round((b - oy) * 10)), int(round(c * 100)), int(round(d * 10)), f] for a, b, c, d, f in v] for k, v in pts.items()}
    out["sg"] = [[c["id"], round(c["x"] - ox, 1), round(c["y"] - oy, 1), round(c["r"], 1), c["n"], [[a[0], a[1], round(a[2], 1), a[3]] for a in c["ap"]]] for c in S["ctl"].get(t, ())]
    out["ds"] = S["signs"].get(t, []); out["st"] = S["stops"].get(t, []); out["cx"] = S["cross"].get(t, [])
    if t in S["posts"]: out["sx"] = [[int(round((x - ox) * 10)), int(round((y - oy) * 10)), int(round(h * 100)), k, v, i] for x, y, h, k, v, i in S["posts"][t]]
    out["rl"] = [[k, enc_line(l, ox, oy)] for k, l in S["rail"].get(t, ())]
    raw = json.dumps(out, separators=(",", ":"), ensure_ascii=False).encode()
    d = OUT / "t"; f = d / f"{tx}_{ty}.json.gz"
    z = gzip.compress(raw, 9, mtime=0); tmp = f.with_suffix(".tmp"); tmp.write_bytes(z); tmp.replace(f)
    return tx, ty, len(raw), f.stat().st_size, len(el), len(bl), S_drop[0]

S_drop = [0]
HM = 8  # height margin, cells
def near_heading(S, x, y):
    i = S["etree"].nearest(shapely.Point(x, y)); l = S["elines"][i]; p = l.interpolate(l.project(shapely.Point(x, y)))
    return math.atan2(p.y - y, p.x - x)
def enc_line(c, ox, oy):
    c = np.round((c - (ox, oy)) * 10).astype(int); return np.vstack([c[:1], np.diff(c, axis=0)]).ravel().tolist()
def clip_line(P, n, d):
    if np.hypot(*(P[0] - n)) > np.hypot(*(P[-1] - n)): P = P[::-1]
    c = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; k = int(np.searchsorted(c, d)) + 1
    return P[:max(2, k)]

def main():
    net = pickle.load(open(BUILD / "net.pkl", "rb")); E = net["E"]; nxy = net["node_xy"]
    region = load_region(); shapely.prepare(region)
    models = overrides.models()
    landmarks, added, _ = overrides.landmarks(models, overrides.load("landmark"))
    hw = np.array([e["lw"] * sum(e["l"]) / 2 + (2.2 if e["c"] < 2 and not e["f"] & LINK else 1.0 if e["c"] < 2 or e["f"] & LINK else .35 if e["c"] < 8 else 0.1) for e in E])
    for e, h in zip(E, hw): e["hw"] = h
    elines = np.array([shapely.LineString(e["P"]) for e in E], object)
    tof = lambda x, y: (int(math.floor(x / TILE)), int(math.floor(y / TILE)))
    by_tile = collections.defaultdict(list); etile = []
    for e, l in zip(E, elines):
        p = l.interpolate(.5, normalized=True); t = tof(p.x, p.y); etile.append(t); by_tile[t].append(e["id"])
    inc = collections.defaultdict(list)
    for e in E: inc[e["a"]].append(e["id"]); inc[e["b"]].append(e["id"])
    jn = collections.defaultdict(list); trim = [[0, 0] for _ in E]
    sig_nodes = set()
    for c in net["controllers"]:
        for a in c["ap"]:
            e = E[a[0]]; n = e["b"] if a[1] == 1 else e["a"]; sig_nodes.add(n)
    for n, ed in inc.items():
        if len(ed) < 3: continue
        t = tof(*nxy[n]); jn[t].append(n)
        for i in ed:
            e = E[i]; P = e["P"] if e["a"] == n else e["P"][::-1]
            d = P[min(2, len(P) - 1)] - P[0]; d = d / max(np.hypot(*d), 1e-6); need = 0
            for j in ed:
                if j == i: continue
                f = E[j]; Q = f["P"] if f["a"] == n else f["P"][::-1]; q = Q[min(2, len(Q) - 1)] - Q[0]; q = q / max(np.hypot(*q), 1e-6)
                s = abs(d[0] * q[1] - d[1] * q[0]); co = d @ q
                if s < .42: continue
                if f["c"] <= e["c"] + (0 if e["c"] < 6 else 1) and f["c"] < 9 and not (f["f"] & LINK and not e["f"] & LINK): need = max(need, f["hw"] / s + 2.0)
            trim[i][0 if e["a"] == n else 1] = int(round(min(need, 40) * 10))
    log("junctions", sum(map(len, jn.values())))
    B, parts = prep_buildings(region, net, landmarks); add_landmarks(B, added)
    b_tile = collections.defaultdict(list); sky = []
    for g, h, mh, k, inf, ml, bid, pr, lm, nm in B:
        if h < 55 or mh > 5 or lm: continue
        c = shapely.get_coordinates(shapely.oriented_envelope(g))
        if len(c) < 4: continue
        a, b = c[1] - c[0], c[2] - c[1]; m = c[:4].mean(0)
        sky.append([round(m[0]), round(m[1]), round(float(np.hypot(*a))), round(float(np.hypot(*b))), round(math.atan2(a[1], a[0]) * 100), round(h), int(bid[:6], 16) % 65536])
    OUT.mkdir(parents=True, exist_ok=True); (OUT / "skyline.json.gz").write_bytes(gzip.compress(json.dumps(sky, separators=(",", ":")).encode(), 9, mtime=0)); log("skyline", len(sky))
    for i, b in enumerate(B): c = b[0].centroid; b_tile[tof(c.x, c.y)].append(i)
    gg, gk = [], []
    def add(layer, mp, extra=()):
        t = pq.read_table(RAW / f"{layer}.parquet", columns=["class", "geometry"]); g = geoms(t)
        for q, c in zip(g, t["class"].to_pylist()):
            if c in mp and shapely.get_dimensions(q) == 2 and region.intersects(q): gg.append(shapely.make_valid(q)); gk.append(G[mp[c]])
    add("land_use", LU); add("land", LD); add("infrastructure", {"parking": "parking", "apron": "airport"})
    r = pq.read_table(RAW / "infrastructure.parquet", columns=["class", "geometry"], filters=[("class", "in", ["runway", "taxiway"])]); g = geoms(r)
    for q, c in zip(g, r["class"].to_pylist()):
        if region.intersects(q): gg.append(shapely.buffer(q, 30 if c == "runway" else 12) if shapely.get_dimensions(q) == 1 else q); gk.append(G["airport"])
    ter = Terrain()
    w = pq.read_table(RAW / "water.parquet", columns=["class", "subtype", "geometry"]); g = geoms(w); wg, wz = [], []
    for q, c, s in zip(g, w["class"].to_pylist(), w["subtype"].to_pylist()):
        if shapely.get_dimensions(q) != 2 or not region.buffer(3000).intersects(q): continue
        q = shapely.make_valid(q)
        if s == "ocean" or q.area > 250:
            p = shapely.get_coordinates(q)[::max(1, shapely.get_num_coordinates(q) // 60)]
            hs = [ter.h[int(np.clip((y - ter.y0) / ter.s, 0, ter.h.shape[0] - 1)), int(np.clip((x - ter.x0) / ter.s, 0, ter.h.shape[1] - 1))] for x, y in p]
            z = .6 if s == "ocean" or np.median(hs) < 4 else float(min(hs)) - 1.0
            # Large sea polygons are split so tile queries stay fast.
            for part in split(q): wg.append(part); wz.append(z)
    trees = pq.read_table(RAW / "land.parquet", columns=["class", "geometry"], filters=[("class", "=", "tree")]); tg = geoms(trees); tg = tg[shapely.get_type_id(tg) == 0]
    def bucket(xy):
        d = collections.defaultdict(list)
        for x, y in xy: d[tof(x, y)].append((x, y))
        return d
    rt = pq.read_table(RAW / "segment.parquet", columns=["class", "geometry", "rail_flags"], filters=[("subtype", "=", "rail")]); rg = geoms(rt); rail = collections.defaultdict(list)
    for q, c, f in zip(rg, rt["class"].to_pylist(), rt["rail_flags"].to_pylist()):
        fl = {v for x in f or [] for v in x["values"]}
        if not region.intersects(q) or fl & {"is_tunnel", "is_under_construction", "is_disused", "is_abandoned"}: continue
        k = {"subway": 1, "monorail": 2, "tram": 3}.get(c, 4)
        cc = shapely.get_coordinates(shapely.segmentize(q, 60))
        for a in range(0, len(cc) - 1, 8):
            pc = cc[a:a + 9]; m = pc[len(pc) // 2]; rail[tof(*m)].append((k, pc))
    ctl = collections.defaultdict(list)
    for i, c in enumerate(net["controllers"]): c["id"] = i; ctl[tof(c["x"], c["y"])].append(c)
    signs = collections.defaultdict(list)
    for fe, te, n, lab in net["signs"]: signs[etile[fe]].append([fe, te, n, [v for v, _ in lab], [k for _, k in lab], net["exits"].get(n, ("", ""))[0]])
    stops = collections.defaultdict(list); cross = collections.defaultdict(list)
    for j, s, k, d in net["stops"]: stops[etile[j]].append([j, round(s, 1), k, d])
    for j, s, k, m in net["crossings"]: cross[etile[j]].append([j, round(s, 1), k, m])
    posts = collections.defaultdict(list)
    for q in net["posts"]: posts[tof(q[0], q[1])].append(q)
    lamps = net["pts"]["street_lamp"]
    shared = dict(E=E, nxy=nxy, hw=hw, elines=elines, by_tile=dict(by_tile), inc=dict(inc), jn=dict(jn), trim=trim, B=B, parts=dict(parts), b_tile=dict(b_tile), ground_g=np.array(gg, object), ground_k=gk,
                  ground_a=[x.area for x in gg], water_g=np.array(wg, object), water_z=wz, trees=bucket([(p.x, p.y) for p in tg]), lamps=bucket(lamps), lamp_kd=cKDTree(lamps) if lamps else None,
                  bus=bucket(net["pts"]["bus_stop"]), rail=dict(rail), ctl=dict(ctl), signs=dict(signs), stops=dict(stops), cross=dict(cross), posts=dict(posts), region=region)
    pickle.dump(etile, open(BUILD / "etile.pkl", "wb"))
    x0, y0, x1, y1 = region.bounds
    T = [(x, y) for x in range(int(x0 // TILE), int(x1 // TILE) + 1) for y in range(int(y0 // TILE), int(y1 // TILE) + 1)]
    # A road can end in a tile just outside the emirate. That tile gets a file too, up to the edge of the map.
    T = [t for t in T if region.intersects(shapely.box(t[0] * TILE, t[1] * TILE, (t[0] + 1) * TILE, (t[1] + 1) * TILE))]; T += sorted(t for t in by_tile.keys() - set(T) if in_box(*t))
    win = [v for v in sys.argv[1:] if "," in v and "--only" not in sys.argv]; resume = "--resume" in sys.argv
    # A landmark can move away from its source position, so a window build always includes the tiles of all models.
    if win: a = [int(v) for v in win[0].split(",")]; home = {tof(m["x"], m["y"]) for m in models}; T = [t for t in T if a[0] <= t[0] <= a[2] and a[1] <= t[1] <= a[3] or t in home]
    # New or moved models change only the tiles near the areas they clear. 250 m covers buildings that reach into such an area.
    elif "--sights" in sys.argv:
        near = shapely.union_all([shapely.Point(p).buffer(m.get("clear", 30) + 250) for m in models for p in [(m["x"], m["y"]), *m.get("clear_at", [])]] + [shapely.make_valid(shapely.Polygon(q)).buffer(250) for m in models for q in m.get("clear_poly", [])]); shapely.prepare(near)
        T = [t for t in T if near.intersects(shapely.box(t[0] * TILE, t[1] * TILE, (t[0] + 1) * TILE, (t[1] + 1) * TILE))]
    # Single squares: --only "3,-2;4,-1".
    elif "--only" in sys.argv: want = {tuple(map(int, v.split(","))) for v in sys.argv[sys.argv.index("--only") + 1].split(";")}; T = [t for t in T if t in want]
    elif not resume and "--keep" not in sys.argv: shutil.rmtree(OUT / "t", ignore_errors=True)
    (OUT / "t").mkdir(parents=True, exist_ok=True)
    T.sort(key=lambda t: -len(by_tile.get(t, ())) - len(b_tile.get(t, ())))
    st = []
    if resume:
        done = [t for t in T if (OUT / "t" / f"{t[0]}_{t[1]}.json.gz").exists()]
        st = [(*t, 0, (OUT / "t" / f"{t[0]}_{t[1]}.json.gz").stat().st_size, len(by_tile.get(t, ())), len(b_tile.get(t, ())), 0) for t in done]
        T = [t for t in T if t not in set(done)]
    log("tiles", len(T)); prepare(shared); gc.collect(); gc.freeze()
    with get_context("fork").Pool(int(os.environ.get("DD_JOBS", 4))) as p:
        for i, r in enumerate(p.imap_unordered(tile, T, chunksize=2)):
            st.append(r)
            if i % 500 == 0: log(i, r)
    # A partial build keeps the figures of the tiles it did not touch: the index counts the whole map.
    if (win or "--sights" in sys.argv or "--only" in sys.argv) and (BUILD / "tile_stats.pkl").exists():
        new = {r[:2] for r in st}; st += [r for r in pickle.load(open(BUILD / "tile_stats.pkl", "rb")) if tuple(r[:2]) not in new]
    pickle.dump(st, open(BUILD / "tile_stats.pkl", "wb"))
    log("written", len(st), "tiles", round(sum(r[3] for r in st) / 1e6, 1), "MB; largest", max(r[3] for r in st) // 1024, "KB")

def split(q):
    x0, y0, x1, y1 = q.bounds
    if max(x1 - x0, y1 - y0) < 6000: return list(flat(q))
    o = []
    for x in range(int(x0 // 5000), int(x1 // 5000) + 1):
        for y in range(int(y0 // 5000), int(y1 // 5000) + 1):
            o += list(flat(shapely.clip_by_rect(q, x * 5000, y * 5000, x * 5000 + 5000, y * 5000 + 5000)))
    return o

if __name__ == "__main__":
    main()
