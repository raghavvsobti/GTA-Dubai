"""Turn Overture segments plus raw OSM tags into the drivable road network.

Output: BUILD/net.pkl with edges, nodes, signals, signs and restrictions.
Every inferred value sets a bit in `cf`, so the game never shows a guess as
verified data."""
import collections, heapq, json, math, pickle, time
import numpy as np, pyarrow.parquet as pq, pyproj, shapely
from config import RAW, BUILD, PROJ
from geo import Terrain, load_boundary, to_local

T0 = time.time()
def log(*a): print(f"[{time.time()-T0:5.1f}s]", *a, flush=True)

CLASSES = ["motorway", "trunk", "primary", "secondary", "tertiary", "residential",
           "living_street", "unclassified", "service", "track"]
CI = {c: i for i, c in enumerate(CLASSES)}
# Defaults apply only when no tag exists. Each use is flagged as inferred.
DEF_LANES_ONEWAY = [4, 3, 3, 2, 2, 1, 1, 1, 1, 1]
DEF_LANES_LINK = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
LANE_W = [3.65, 3.65, 3.6, 3.5, 3.4, 3.2, 2.9, 3.3, 3.0, 3.0]
DEF_SPEED = [100, 80, 80, 60, 60, 40, 25, 40, 25, 40]
# Edge flags
ONEWAY, LINK, BRIDGE, TUNNEL, ROUNDABOUT, PRIVATE, TOLL, UNPAVED, COVERED = (1 << i for i in range(9))
# Confidence bits: set means inferred
CF_LANES, CF_SPEED, CF_WIDTH, CF_TURN, CF_ELEV = 1, 2, 4, 8, 16
CLEAR = 6.6
CHUNK = 350.0

def num(v):
    try: return float(str(v).split(";")[0].split()[0])
    except Exception: return None

def rule_at(rules, t, key="value"):
    for r in rules or []:
        b = r.get("between")
        if not b or b[0] <= t <= b[1]:
            return r[key]
    return None

def flags_at(rules, t):
    out = set()
    for r in rules or []:
        b = r.get("between")
        if not b or b[0] <= t <= b[1]:
            out.update(r["values"])
    return out

def smooth(P, a, b):
    """Centripetal Catmull-Rom through all vertices. Sharp corners stay sharp."""
    n = len(P)
    if n < 2: return P, np.zeros(n)
    Q = np.vstack([a if a is not None else 2 * P[0] - P[1], P, b if b is not None else 2 * P[-1] - P[-2]])
    d = np.diff(Q, axis=0); L = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)
    ang = np.arctan2(d[:, 1], d[:, 0])
    turn = np.abs((np.diff(ang) + np.pi) % (2 * np.pi) - np.pi)  # at P[i]
    out, src = [P[0]], [0.0]
    for i in range(n - 1):
        l = L[i + 1]; t0, t1 = turn[i], turn[i + 1]
        t0 = 0 if t0 > 1.0 else t0; t1 = 0 if t1 > 1.0 else t1
        k = min(12, int(math.ceil(max(t0, t1) / 0.06))) if max(t0, t1) > 0.03 and l > 4 else 1
        k = min(k, max(1, int(l / 2.5)))
        if k > 1:
            p0, p1, p2, p3 = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
            m1 = (p2 - p0) / (L[i] ** .5 + l ** .5) * l ** .5 if t0 else p2 - p1
            m2 = (p3 - p1) / (l ** .5 + L[i + 2] ** .5) * l ** .5 if t1 else p2 - p1
            m1 = m1 / max(np.hypot(*m1), 1e-6) * l; m2 = m2 / max(np.hypot(*m2), 1e-6) * l
            for j in range(1, k):
                t = j / k; t2, t3 = t * t, t * t * t
                out.append((2*t3-3*t2+1)*p1 + (t3-2*t2+t)*m1 + (-2*t3+3*t2)*p2 + (t3-t2)*m2)
                src.append(i + t)
        out.append(P[i + 1]); src.append(i + 1.0)
    return np.array(out), np.array(src)

def main():
    dubai = load_boundary()
    ter = Terrain()
    osm = {}
    with open(RAW / "osm_ways.jsonl") as f:
        for line in f:
            w = json.loads(line); osm[w[0]] = (w[2], w[3])
    log("osm ways", len(osm))
    cols = ["id", "subtype", "class", "subclass", "names", "connectors", "road_surface", "road_flags", "level_rules",
            "access_restrictions", "speed_limits", "prohibited_transitions", "width_rules", "destinations", "routes", "sources", "geometry"]
    tb = pq.read_table(RAW / "segment.parquet", columns=cols, filters=[("subtype", "=", "road"), ("class", "in", CLASSES)])
    geoms = to_local(shapely.from_wkb(tb["geometry"].to_numpy(zero_copy_only=False)))
    region = shapely.union(dubai.buffer(400), corridor(tb, geoms)); shapely.prepare(region)
    (BUILD / "region.wkb").write_bytes(shapely.to_wkb(region))
    keep = np.nonzero(shapely.intersects(region, geoms))[0]
    rows = tb.take(keep).to_pylist(); geoms = geoms[keep]
    log("segments in emirate", len(rows))

    segs = []; skipped = collections.Counter()
    for r, g in zip(rows, geoms):
        fl = set()
        for x in r["road_flags"] or []: fl.update(x["values"])
        if fl & {"is_under_construction", "is_abandoned", "is_indoor"}:
            skipped["construction_or_indoor"] += 1; continue
        ow = 0; private = False; banned = False
        for a in r["access_restrictions"] or []:
            w = a["when"] or {}; mode = w.get("mode"); hd = w.get("heading")
            motor = not mode or {"motor_vehicle", "car", "vehicle"} & set(mode)
            if a["access_type"] == "denied" and motor and not w.get("during") and not w.get("vehicle") and not w.get("using") and not w.get("recognized"):
                if hd == "backward": ow = 1
                elif hd == "forward": ow = -1
                elif mode: banned = True
                else: private = True
            if w.get("using") or w.get("recognized"): private = True
        if banned: skipped["motor_ban"] += 1; continue
        src = [s for s in r["sources"] if s["dataset"] == "OpenStreetMap" and (s["record_id"] or "").startswith("w")]
        date, tags = osm.get(int(src[0]["record_id"][1:].split("@")[0]), (None, {})) if src else (None, {})
        if tags.get("access") in ("no",) or tags.get("motor_vehicle") == "no": skipped["motor_ban"] += 1; continue
        segs.append(dict(r=r, g=g, ow=ow, private=private or tags.get("access") == "private", tags=tags, date=date or r["sources"][0]["update_time"],
                         src=src[0]["record_id"] if src else r["sources"][0]["dataset"] + ":" + str(r["sources"][0]["record_id"])))
    log("kept", len(segs), dict(skipped))

    # Phantom neighbours give smooth tangents across segment ends.
    use = collections.Counter(); ends = collections.defaultdict(list)
    for si, s in enumerate(segs):
        s["P"] = shapely.get_coordinates(s["g"])
        for c in s["r"]["connectors"]: use[c["connector_id"]] += 1
        cs = sorted(s["r"]["connectors"], key=lambda c: c["at"])
        s["cs"] = cs
        if cs:
            ends[cs[0]["connector_id"]].append((si, s["P"][0], s["P"][1]))
            ends[cs[-1]["connector_id"]].append((si, s["P"][-1], s["P"][-2]))
    def phantom(cid, si, p, q):
        best, bd = None, math.cos(0.7)
        d = (q - p) / max(np.hypot(*(q - p)), 1e-6)
        for sj, p2, q2 in ends.get(cid, ()):
            if sj == si: continue
            e = q2 - p2; l = np.hypot(*e)
            if l < .5: continue
            c = -(d @ e) / l
            if c > bd: best, bd = p2 + e / l * min(l, 40), c
        return best

    node_id = {}; node_xy = []
    def node(key, xy):
        if key not in node_id: node_id[key] = len(node_xy); node_xy.append(xy)
        return node_id[key]
    names = {}; name_list = []
    def name_idx(n, ref):
        if not n and not ref: return -1
        cm = dict((n or {}).get("common") or [])
        pr = (n or {}).get("primary") or ""
        ar = cm.get("ar") or (pr if any("\u0600" <= c <= "\u06ff" for c in pr) else "")
        en = cm.get("en") or ("" if pr == ar and ar else pr)
        k = (en, ar, ref or "")
        if k not in names: names[k] = len(name_list); name_list.append(k)
        return names[k]

    E = []; seg_edges = {}
    for si, s in enumerate(segs):
        r, P, tags, cs = s["r"], s["P"], s["tags"], s["cs"]
        if len(P) < 2: continue
        cum = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; total = cum[-1]
        if total < .3: continue
        a = phantom(cs[0]["connector_id"], si, P[0], P[1]) if cs else None
        b = phantom(cs[-1]["connector_id"], si, P[-1], P[-2]) if cs else None
        # Insert split points as vertices, then smooth, so splits stay exact.
        cuts = {}
        for c in cs:
            if use[c["connector_id"]] > 1 or c["at"] in (0, 1): cuts[c["at"] * total] = c["connector_id"]
        cuts.setdefault(0.0, cs[0]["connector_id"] if cs and cs[0]["at"] == 0 else f"s{si}a")
        cuts.setdefault(total, cs[-1]["connector_id"] if cs and cs[-1]["at"] == 1 else f"s{si}b")
        for rules in (r["road_flags"], r["level_rules"], r["speed_limits"]):
            for x in rules or []:
                for t in x.get("between") or []:
                    d = t * total
                    if min(abs(d - k) for k in cuts) > 1.0: cuts[d] = f"s{si}:{d:.1f}"
        ks = sorted(cuts)
        for k0, k1 in list(zip(ks, ks[1:])):
            m = int((k1 - k0) // CHUNK)
            for j in range(1, m + 1): cuts[k0 + (k1 - k0) * j / (m + 1)] = f"s{si}:{k0:.0f}:{j}"
        ks = sorted(cuts)
        extra = [k for k in ks if np.abs(cum - k).min() > .05]
        if extra:
            pos = np.sort(np.r_[cum, extra])
            P = np.c_[np.interp(pos, cum, P[:, 0]), np.interp(pos, cum, P[:, 1])]; cum = pos
        S, src_i = smooth(P, a, b)
        scum = np.interp(src_i, np.arange(len(cum)), cum)
        cls = CI[r["class"]]
        lanes_t = num(tags.get("lanes")); lf = num(tags.get("lanes:forward")); lb = num(tags.get("lanes:backward"))
        link = r["subclass"] == "link" or any("is_link" in x["values"] for x in r["road_flags"] or [])
        round_ = tags.get("junction") in ("roundabout", "circular")
        ow = s["ow"] or (1 if round_ else 0)
        cf = 0
        if ow:
            if lanes_t: L = (max(1, min(8, int(lanes_t))), 0)
            else: L = ((DEF_LANES_LINK if link else DEF_LANES_ONEWAY)[cls], 0); cf |= CF_LANES
        else:
            if lf and lb: L = (int(lf), int(lb))
            elif lanes_t and lanes_t >= 2: L = (int(math.ceil(lanes_t / 2)), int(lanes_t // 2))
            elif lanes_t == 1: L = (1, 1)
            else: L = (1, 1); cf |= CF_LANES
        lw = LANE_W[cls]; wt = num(tags.get("width"))
        n_l = L[0] + L[1]
        single = lanes_t == 1 and not ow
        if wt and 2.4 <= wt / n_l <= 5: lw = wt / n_l
        elif single: lw = 2.1; cf |= CF_WIDTH
        else: cf |= CF_WIDTH
        surf = rule_at(r["road_surface"], .5) or tags.get("surface")
        unp = surf in ("unpaved", "gravel", "dirt", "sand", "ground", "compacted") or (cls == 9 and surf != "paved" and surf != "asphalt")
        tlf = tags.get("turn:lanes") if ow else tags.get("turn:lanes:forward"); tlb = tags.get("turn:lanes:backward")
        ref = tags.get("ref") or ""
        nm = name_idx(r["names"], ref)
        el = []
        for k0, k1 in zip(ks, ks[1:]):
            i0 = int(np.argmin(np.abs(scum - k0))); i1 = int(np.argmin(np.abs(scum - k1)))
            if i1 <= i0: continue
            pts = S[i0:i1 + 1]; mid = (k0 + k1) / 2 / total
            na, nb = node(cuts[k0], pts[0]), node(cuts[k1], pts[-1])
            pts = pts.copy(); pts[0] = node_xy[na]; pts[-1] = node_xy[nb]
            ff = flags_at(r["road_flags"], mid)
            lev = rule_at(r["level_rules"], mid) or 0
            sp = None
            for x in r["speed_limits"] or []:
                bt = x.get("between"); w = x.get("when") or {}
                if (not bt or bt[0] <= mid <= bt[1]) and x.get("max_speed") and not w.get("vehicle"):
                    sp = x["max_speed"]["value"] * (1.609 if x["max_speed"]["unit"] == "mph" else 1)
            c2 = cf
            if not sp: sp = num(tags.get("maxspeed"))
            if not sp or not 5 <= sp <= 160:
                sp = DEF_SPEED[cls] - (20 if link and cls < 4 else 0); c2 |= CF_SPEED
            f = (ONEWAY if ow else 0) | (LINK if link else 0) | (ROUNDABOUT if round_ else 0) | (PRIVATE if s["private"] else 0) | (UNPAVED if unp else 0)
            br = "is_bridge" in ff; tu = "is_tunnel" in ff
            if br: f |= BRIDGE; lev = max(lev, 1)
            if tu: f |= TUNNEL; lev = min(lev, -1)
            if "is_covered" in ff: f |= COVERED
            if tags.get("toll") == "yes": f |= TOLL
            A, B, LL, t1, t2 = na, nb, L, tlf, tlb
            if ow == -1: pts = pts[::-1]; A, B = nb, na; t1 = tags.get("turn:lanes") or tlb; t2 = None
            e = dict(id=len(E), a=A, b=B, c=cls, f=f, l=LL, lw=lw, s=int(round(sp)), n=nm, P=pts, tl=t1, tb=t2, cf=c2,
                     lev=int(lev), seg=si, src=s["src"], date=s["date"], rev=ow == -1)
            el.append(e["id"]); E.append(e)
        seg_edges[r["id"]] = el
    log("edges", len(E), "nodes", len(node_xy), "names", len(name_list))
    node_xy = np.array(node_xy)

    apply_overrides(E)
    solve_elevation(E, node_xy, ter, dubai)

    inc = collections.defaultdict(list)
    for e in E: inc[e["a"]].append(e["id"]); inc[e["b"]].append(e["id"])

    # Turn restrictions
    conn_node = node_id; bans = []; multi = 0
    for s in segs:
        for t in s["r"]["prohibited_transitions"] or []:
            w = t.get("when") or {}
            if w.get("mode") and not {"motor_vehicle", "car"} & set(w["mode"]): continue
            if len(t["sequence"]) != 1: multi += 1; continue
            q = t["sequence"][0]; n = conn_node.get(q["connector_id"])
            if n is None or q["segment_id"] not in seg_edges: continue
            # Overture headings refer to the original segment direction.
            fwd = w.get("heading") != "backward"
            def pick(edges, entering, forward):
                for i in edges:
                    e = E[i]; o_a, o_b = (e["b"], e["a"]) if e["rev"] else (e["a"], e["b"])
                    if (o_b if forward else o_a) == n and entering: return i
                    if (o_a if forward else o_b) == n and not entering: return i
            fe = pick(seg_edges.get(s["r"]["id"], []), True, fwd)
            te = pick(seg_edges[q["segment_id"]], False, t["final_heading"] != "backward")
            if fe is not None and te is not None: bans.append((fe, n, te))
    bans += override_bans(E)
    log("turn bans", len(bans), "multi-step bans not modelled", multi)

    # Destination signs
    signs = []
    for s in segs:
        for d in s["r"]["destinations"] or []:
            n = conn_node.get(d["from_connector_id"]) if d["from_connector_id"] in conn_node else conn_node.get(d["to_connector_id"])
            te = None; tn = conn_node.get(d["to_connector_id"])
            for i in seg_edges.get(d["to_segment_id"], []):
                if tn in (E[i]["a"], E[i]["b"]): te = i
            fe = None
            for i in seg_edges.get(s["r"]["id"], []):
                if n in (E[i]["a"], E[i]["b"]): fe = i
            if te is None or fe is None: continue
            signs.append((fe, te, tn, [(x["value"], x["type"]) for x in d["labels"] or []]))
    log("signs", len(signs))

    # Signals, exits, crossings, give-way and stop points
    inf = pq.read_table(RAW / "infrastructure.parquet", columns=["class", "geometry", "names", "source_tags"],
                        filters=[("class", "in", ["traffic_signals", "motorway_junction", "stop", "give_way", "crossing", "street_lamp", "bus_stop", "toll_booth"])])
    ig = to_local(shapely.from_wkb(inf["geometry"].to_numpy(zero_copy_only=False)))
    ic = inf["class"].to_pylist(); it = inf["source_tags"].to_pylist(); inn = inf["names"].to_pylist()
    ok = shapely.contains(region, ig) & (shapely.get_type_id(ig) == 0)
    lines = shapely.linestrings(np.vstack([e["P"] for e in E]), indices=np.repeat(np.arange(len(E)), [len(e["P"]) for e in E]))
    tree = shapely.STRtree(lines)
    feats = collections.defaultdict(list)
    for i in np.nonzero(ok)[0]:
        feats[ic[i]].append((shapely.get_x(ig[i]), shapely.get_y(ig[i]), dict(it[i] or []), inn[i]))
    log({k: len(v) for k, v in feats.items()})
    exits = {}
    from scipy.spatial import cKDTree
    kd = cKDTree(node_xy)
    for x, y, t, nm in feats["motorway_junction"]:
        d, i = kd.query((x, y))
        if d < 3 and (t.get("ref") or nm): exits[int(i)] = (t.get("ref") or "", (nm or {}).get("primary") or "")
    controllers = build_signals(E, node_xy, inc, feats["traffic_signals"], tree, lines, kd)
    log("exits", len(exits), "controllers", len(controllers), "approaches", sum(len(c["ap"]) for c in controllers))
    stops = []
    for kind in ("stop", "give_way"):
        for x, y, t, nm in feats[kind]:
            p = shapely.Point(x, y); j = int(tree.nearest(p))
            if lines[j].distance(p) < 3: stops.append((j, float(lines[j].project(p)), kind, t.get("direction", "")))
    crossings = []
    for x, y, t, nm in feats["crossing"]:
        p = shapely.Point(x, y); j = int(tree.nearest(p))
        if lines[j].distance(p) < 1.5 and E[j]["c"] < 9:
            crossings.append((j, float(lines[j].project(p)), t.get("crossing", ""), t.get("crossing:markings", "") or t.get("crossing_ref", "")))
    pts = {k: [(x, y) for x, y, *_ in feats[k]] for k in ("street_lamp", "bus_stop")}
    pickle.dump(dict(E=E, node_xy=node_xy, names=name_list, bans=bans, signs=signs, exits=exits, controllers=controllers,
                     stops=stops, crossings=crossings, pts=pts, classes=CLASSES), open(BUILD / "net.pkl", "wb"))
    stat = collections.Counter()
    for e in E:
        L = np.hypot(*np.diff(e["P"], axis=0).T).sum() / 1000
        stat["km"] += L
        if not e["cf"] & CF_LANES: stat["km_lanes_tagged"] += L
        if not e["cf"] & CF_SPEED: stat["km_speed_tagged"] += L
        if e["tl"] or e["tb"]: stat["km_turn_lanes"] += L
    log("done", {k: round(v) for k, v in stat.items()}, "crossings", len(crossings), "stops", len(stops))

def corridor(tb, geoms):
    """Hatta is an exclave. Real drivers cross other emirates to reach it, so the
    main road there is imported too. Oman is excluded: it needs a border crossing."""
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import dijkstra
    d = pq.read_table(RAW / "division_area.parquet", filters=[("country", "=", "OM")])
    oman = shapely.union_all(shapely.make_valid(to_local(shapely.from_wkb(d["geometry"].to_numpy(zero_copy_only=False)))))
    cls = tb["class"].to_pylist(); con = tb["connectors"].to_pylist(); acc = tb["access_restrictions"].to_pylist()
    out = shapely.intersects(oman, geoms); ids = {}; R, C, V, S = [], [], [], []
    for i, c in enumerate(cls):
        if CI[c] > 4 or out[i] or not con[i]: continue
        ow = any(a["access_type"] == "denied" and (a["when"] or {}).get("heading") == "backward" and not (a["when"] or {}).get("mode") for a in acc[i] or [])
        k = [ids.setdefault(q["connector_id"], len(ids)) for q in sorted(con[i], key=lambda q: q["at"])]; at = sorted(q["at"] for q in con[i]); L = geoms[i].length
        for a, b, s0, s1 in zip(k, k[1:], at, at[1:]):
            w = max((s1 - s0) * L, .1) * (1 + CI[c] * .15); R.append(a); C.append(b); V.append(w); S.append(i)
            if not ow: R.append(b); C.append(a); V.append(w); S.append(i)
    n = len(ids); G = csr_matrix((V, (R, C)), shape=(n, n)); pos = np.zeros((n, 2))
    seg_of = {}
    for a, b, s in zip(R, C, S): seg_of[(a, b)] = s
    for a, b, s in zip(R, C, S): p = shapely.get_coordinates(geoms[s]); pos[a] = p[0] if np.hypot(*p[0]) else p[-1]
    near = lambda x, y: int(np.argmin(np.hypot(pos[:, 0] - x, pos[:, 1] - y)))
    parts = []
    for a, b in ((near(5000, -9000), near(82700, -49500)), (near(82700, -49500), near(5000, -9000))):
        dist, prev = dijkstra(G, indices=a, return_predecessors=True); q = b
        if not np.isfinite(dist[b]): log("no corridor path"); continue
        while q != a: p = prev[q]; parts.append(geoms[seg_of[(p, q)]]); q = p
    log("corridor segments", len(parts)); return shapely.union_all(shapely.buffer(np.array(parts, object), 350)) if parts else shapely.Polygon()

def load_overrides():
    from config import ROOT
    out = []
    for p in sorted((ROOT / "data" / "overrides").glob("*.json")): out += json.loads(p.read_text())
    return out

def match_edges(E, src, near, every):
    ids = [e["id"] for e in E if e["src"].split("@")[0] == src.split("@")[0]]
    if every or not ids or not near: return ids
    x, y = pyproj.Transformer.from_crs(4326, PROJ, always_xy=True).transform(*near); p = shapely.Point(x, y)
    return [min(ids, key=lambda i: shapely.LineString(E[i]["P"]).distance(p))]

def apply_overrides(E):
    """Reviewed manual corrections, keyed by source way id, survive every import."""
    stale = []; n = 0
    for o in load_overrides():
        if not o["op"].startswith("edge."): continue
        ids = match_edges(E, o["src"], o.get("near"), o.get("all"))
        if not ids: stale.append(o["id"]); continue
        for i in ids:
            e = E[i]; n += 1
            if o["op"] == "edge.close": e["closed"] = True; continue
            v = o["set"]
            if "lanes" in v: e["l"] = tuple(v["lanes"]); e["cf"] &= ~CF_LANES
            if "speed" in v: e["s"] = v["speed"]; e["cf"] &= ~CF_SPEED
            if "lane_width" in v: e["lw"] = v["lane_width"]; e["cf"] &= ~CF_WIDTH
            if "turn_lanes" in v: e["tl"] = v["turn_lanes"]
            if "turn_lanes_back" in v: e["tb"] = v["turn_lanes_back"]
    (BUILD / "stale_overrides.json").write_text(json.dumps(stale))
    log("overrides applied to", n, "edges; stale", len(stale))

def override_bans(E):
    out = []
    for o in load_overrides():
        if o["op"] != "ban.add": continue
        a = match_edges(E, o["src"], o.get("near"), False); b = match_edges(E, o["to_src"], o.get("to_near") or o.get("near"), False)
        if a and b:
            s = {E[a[0]]["a"], E[a[0]]["b"]} & {E[b[0]]["a"], E[b[0]]["b"]}
            if s: out.append((a[0], s.pop(), b[0]))
    return out

def solve_elevation(E, node_xy, ter, dubai):
    """Vertical profiles. OSM gives layer order, not height, so heights are
    estimated: decks clear the road below by CLEAR metres and approach ramps
    follow a maximum grade. All results carry the CF_ELEV bit."""
    lines = np.array([shapely.LineString(e["P"]) for e in E], dtype=object)
    lev = np.array([e["lev"] for e in E])
    special = np.nonzero(lev != 0)[0]
    tree = shapely.STRtree(lines)
    qi, ti = tree.query(lines[special], predicate="crosses")
    pairs = set()
    for a, b in zip(special[qi], ti):
        a, b = int(a), int(b)
        ea, eb = E[a], E[b]
        if lev[a] == lev[b] or {ea["a"], ea["b"]} & {eb["a"], eb["b"]}: continue
        pairs.add((a, b) if lev[a] > lev[b] else (b, a))  # (upper, lower)
    log("grade-separated crossings", len(pairs))
    # Densify around grade separations so ramps bend smoothly.
    near = np.unique(tree.query(shapely.buffer(lines[sorted({i for p in pairs for i in p} | set(special.tolist()))], 260, quad_segs=2), predicate="intersects")[1])
    for i in near:
        P = E[i]["P"]; out = [P[0]]
        for p, q in zip(P, P[1:]):
            k = max(1, int(math.ceil(np.hypot(*(q - p)) / 10)))
            for j in range(1, k + 1): out.append(p + (q - p) * j / k)
        E[i]["P"] = np.array(out)
    # Vertex graph. Shared nodes come first.
    N = len(node_xy); start = []; adj_i, adj_j, adj_d = [], [], []; cur = N; xy = [node_xy]
    vid = []
    for e in E:
        m = len(e["P"]) - 2
        ids = np.r_[e["a"], np.arange(cur, cur + m), e["b"]]; vid.append(ids); cur += m
        if m: xy.append(e["P"][1:-1])
        d = np.hypot(*np.diff(e["P"], axis=0).T)
        adj_i.append(ids[:-1]); adj_j.append(ids[1:]); adj_d.append(d)
    V = cur; XY = np.vstack(xy)
    ai = np.concatenate(adj_i); aj = np.concatenate(adj_j); ad = np.maximum(np.concatenate(adj_d), .01)
    from scipy.sparse import csr_matrix
    G = csr_matrix((np.r_[ad, ad], (np.r_[ai, aj], np.r_[aj, ai])), shape=(V, V))
    off = np.zeros(V)
    hw = [e["lw"] * sum(e["l"]) / 2 + (2.5 if e["c"] < 2 else .6) for e in E]
    X = []
    for u, l in pairs:
        ip = shapely.intersection(lines[u], lines[l])
        for p in shapely.get_parts(ip):
            if p.geom_type == "Point": X.append((u, l, p.x, p.y))
    # Bridges over water or nothing mapped still need a visible rise.
    has = {u for u, *_ in X}
    def at(e, x, y, r):
        d = np.hypot(E[e]["P"][:, 0] - x, E[e]["P"][:, 1] - y); m = d <= max(r, d.min() + .01)
        return vid[e][m]
    def spread(seeds, sign, grade=.055):
        """Max-cone propagation: value drops with distance along the road."""
        h = [(-v, i) for i, v in seeds.items()]; heapq.heapify(h); best = dict(seeds)
        while h:
            v, i = heapq.heappop(h); v = -v
            if v < best.get(i, 0) - 1e-9: continue
            for k in range(G.indptr[i], G.indptr[i + 1]):
                j = G.indices[k]; nv = v - grade * G.data[k]
                if nv > .02 and nv > best.get(j, 0) + 1e-6: best[j] = nv; heapq.heappush(h, (-nv, j))
        return best
    # Below grade first. A lower road with negative level sinks under anything at level >= 0.
    seeds = {}
    for u, l, x, y in X:
        if lev[l] < 0 and lev[u] >= 0 or lev[l] < 0 and lev[u] < 0:
            need = CLEAR * (1 if lev[u] >= 0 else -lev[l])
            for v in at(l, x, y, hw[u] + 2): seeds[v] = max(seeds.get(v, 0), need)
    for i in np.nonzero(lev < 0)[0]:  # long tunnels stay below grade
        e = E[i]
        if e["f"] & TUNNEL:
            for v in vid[i]: seeds.setdefault(v, 5.2)
    neg = spread(seeds, -1)
    # Roads that carry level >= 0 traffic over the tunnel must stay at grade.
    pin = set()
    for u, l, x, y in X:
        if lev[l] < 0 <= lev[u]:
            pin.update(at(u, x, y, hw[l] + 2).tolist())
    for v, d in neg.items():
        if v not in pin: off[v] = -d
    up = np.zeros(V)
    for it in range(4):
        changed = 0
        for k in range(1, max(2, lev.max() + 1)):
            seeds = {}
            for u, l, x, y in X:
                if lev[u] != k or lev[l] < 0: continue
                lo = max((off[v] + up[v] for v in at(l, x, y, hw[u])), default=0)
                need = min(max(lo, 0) + CLEAR, 30)
                for v in at(u, x, y, hw[l] + 2):
                    if off[v] + up[v] < need - .05: seeds[v] = max(seeds.get(v, 0), need); changed += 1
            if it == 0 and k == 1:
                for i in np.nonzero(lev > 0)[0]:
                    L = lines[i].length
                    if i not in has and L > 40 and E[i]["c"] < 8:
                        m = vid[i][len(vid[i]) // 2]; seeds[m] = max(seeds.get(m, 0), min(7.0, 1.5 + L * .02))
            for v, d in spread(seeds, 1).items(): up[v] = max(up[v], d)
        log(f"  elevation pass {it}: raised {changed}")
        if not changed: break
    tot = np.where(up > 0, np.maximum(up, off + up), off)
    hard = np.zeros(V, bool)
    for u, l, x, y in X:
        for v in at(u, x, y, hw[l]): hard[v] = True
        for v in at(l, x, y, hw[u]): hard[v] = True
    W = csr_matrix((1 / np.r_[ad, ad], (np.r_[ai, aj], np.r_[aj, ai])), shape=(V, V)); deg = np.asarray(W.sum(1)).ravel()
    act = np.abs(tot) > .01; act = act | (np.asarray(abs(W).dot(act.astype(float))).ravel() > 0)
    s = tot.copy()
    for _ in range(30):
        n = (W.dot(s) / np.maximum(deg, 1e-9)) * .5 + s * .5
        s = np.where(act & ~hard, n, s)
    s[np.abs(s) < .03] = 0
    bad = 0
    for u, l, x, y in X:
        if s[at(u, x, y, 1)[0]] - s[at(l, x, y, 1)[0]] < 4.5: bad += 1
    log("crossings under 4.5 m clearance", bad, "of", len(X))
    for e, ids in zip(E, vid):
        e["o"] = s[ids]
        if np.abs(e["o"]).max() > .05 or e["lev"]: e["cf"] |= CF_ELEV

def build_signals(E, nxy, inc, pts, tree, lines, kd):
    """Cluster signal nodes into junction controllers with one phase per approach
    heading. Real Dubai timings are not public, so timing is simulated."""
    if not pts: return []
    from scipy.sparse.csgraph import connected_components
    from scipy.spatial import cKDTree
    P = np.array([(x, y) for x, y, *_ in pts])
    pr = cKDTree(P).sparse_distance_matrix(cKDTree(P), 48)
    nc, lab = connected_components(pr + pr.T)
    # Zero-distance self entries are dropped by sparse matrices; labels still cover all points.
    out = []
    for c in range(nc):
        idx = np.nonzero(lab == c)[0]; C = P[idx].mean(0); R = max(14, np.hypot(*(P[idx] - C).T).max() + 4)
        ap = {}
        for i in idx:
            d, n = kd.query(P[i])
            t = pts[i][2]
            if d < 2 and len(inc[n]) >= 3:
                for ei in inc[n]:
                    e = E[ei]
                    for dirn, frm, to in ((1, e["a"], e["b"]), (-1, e["b"], e["a"])):
                        if to != n or (dirn == -1 and e["f"] & ONEWAY) or e["c"] > 8: continue
                        if np.hypot(*(nxy[frm] - C)) > R * .9 or len(idx) == 1:
                            ap[(ei, dirn)] = float(lines[ei].length)
            else:
                p = shapely.Point(P[i]); ei = int(tree.nearest(p))
                if lines[ei].distance(p) > 3: continue
                e = E[ei]; st = float(lines[ei].project(p)); L = lines[ei].length
                dirs = [1] if e["f"] & ONEWAY else ([-1] if t.get("traffic_signals:direction") == "backward" else [1] if t.get("traffic_signals:direction") == "forward" else [1, -1])
                for dirn in dirs:
                    s = st if dirn == 1 else L - st
                    q = lines[ei].interpolate(max(0, s - 25) if dirn == 1 else min(L, st + 25))
                    if len(idx) == 1 or np.hypot(q.x - C[0], q.y - C[1]) >= np.hypot(P[i][0] - C[0], P[i][1] - C[1]) - 2:
                        # A signal on the first metre belongs to the previous edge end.
                        if s < 1.0:
                            fn = e["a"] if dirn == 1 else e["b"]
                            for pj in inc[fn]:
                                pe = E[pj]
                                if pj == ei: continue
                                if pe["b"] == fn: ap[(pj, 1)] = float(lines[pj].length)
                                elif pe["a"] == fn and not pe["f"] & ONEWAY: ap[(pj, -1)] = float(lines[pj].length)
                        else: ap[(ei, dirn)] = s
        if not ap: continue
        L = []
        for (ei, dirn), s in ap.items():
            ln = lines[ei]; t = s if dirn == 1 else ln.length - s
            p = ln.interpolate(t); q = ln.interpolate(max(0, t - 12) if dirn == 1 else min(ln.length, t + 12))
            L.append([ei, dirn, s, math.atan2(p.y - q.y, p.x - q.x)])
        # Group headings within 40 degrees into one phase.
        ph = []
        for a in sorted(L, key=lambda a: a[3]):
            for k, h in enumerate(ph):
                if abs((a[3] - h + math.pi) % (2 * math.pi) - math.pi) < .7: a[3] = k; break
            else: ph.append(a[3]); a[3] = len(ph) - 1
        out.append(dict(x=float(C[0]), y=float(C[1]), r=float(R), n=len(ph), ap=L))
    return out

if __name__ == "__main__":
    main()
