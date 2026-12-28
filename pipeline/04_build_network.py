"""Turn Overture segments plus raw OSM tags into the drivable road network.

Output: BUILD/net.pkl with edges, nodes, signals, signs and restrictions.
Every inferred value sets a bit in `cf`, so the game never shows a guess as
verified data."""
import collections, heapq, json, math, pickle, time
import numpy as np, pyarrow.parquet as pq, shapely
import overrides
from config import RAW, BUILD
from geo import Terrain, load_boundary, to_local
from grade import LIMIT, ease

T0 = time.time()
def log(*a): print(f"[{time.time()-T0:5.1f}s]", *a, flush=True)

CLASSES = ["motorway", "trunk", "primary", "secondary", "tertiary", "residential",
           "living_street", "unclassified", "service", "track"]
CI = {c: i for i, c in enumerate(CLASSES)}
# Defaults apply only when no tag exists. Each use is flagged as inferred.
DEF_LANES_ONEWAY = [4, 3, 3, 2, 2, 1, 1, 1, 1, 1]
DEF_LANES_LINK = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
LANE_W = [3.65, 3.65, 3.6, 3.5, 3.4, 3.2, 2.9, 3.3, 3.0, 3.0]
# Limits: the most common mapped value of the class in Dubai where one value is clearly ahead.
DEF_SPEED = [100, 100, 80, 60, 60, 40, 25, 40, 25, 40]
DEF_SPEED_LINK = [60, 60, 60, 40, 40, 40, 25, 40, 25, 40]
# Edge flags
ONEWAY, LINK, BRIDGE, TUNNEL, ROUNDABOUT, PRIVATE, TOLL, UNPAVED, COVERED = (1 << i for i in range(9))
# Confidence bits: set means inferred
CF_LANES, CF_SPEED, CF_WIDTH, CF_TURN, CF_ELEV = 1, 2, 4, 8, 16
CLEAR = 6.6
CLEAR_MAIN = 7.7  # over a motorway or trunk road: 5.5 m free under a girder of about 2 m
CHUNK = 350.0

def num(v):
    try: return float(str(v).split(";")[0].split()[0])
    except Exception: return None

def parts_of(r, osm):
    """Overture joins several OSM ways into one segment and says where each one starts and ends.
    Every piece keeps the tags of its own way: [from, to, way id, date, tags]."""
    own = [s for s in r["sources"] if s["dataset"] == "OpenStreetMap" and (s["record_id"] or "").startswith("w") and not s.get("property")]
    out = []
    for s in own:
        a, b = s.get("between") or (0.0, 1.0); date, tags = osm.get(int(s["record_id"][1:].split("@")[0]), (None, {}))
        out.append((a, b, s["record_id"], date or s["update_time"], tags))
    if not out:
        s = r["sources"][0]; out = [(0.0, 1.0, s["dataset"] + ":" + str(s["record_id"]), s["update_time"], {})]
    return sorted(out, key=lambda q: q[0])

def part_at(parts, t):
    return next((p for p in parts if p[0] <= t <= p[1]), None) or min(parts, key=lambda p: min(abs(p[0] - t), abs(p[1] - t)))

def closed_at(r, part, t):
    """Flags that keep cars off a piece. Overture files construction=minor under construction, but in OpenStreetMap the
    tag means small works on a road that stays open. A road that is shut is highway=construction."""
    fl = flags_at(r["road_flags"], t) & {"is_under_construction", "is_abandoned", "is_indoor"}; tags = part[4]
    if tags.get("construction") == "minor" and tags.get("highway", "construction") not in ("construction", "proposed"): fl -= {"is_under_construction"}
    return fl

def access_at(rules, t, tags):
    """(one-way direction, private, closed to cars) at one point of a segment. The most specific OSM key wins."""
    car = next((tags[k] for k in ("motorcar", "motor_vehicle", "vehicle", "access") if tags.get(k)), None) if tags else None
    ow = 0; private = car in ("private", "permit", "customers", "destination", "delivery"); banned = car == "no" or tags.get("highway") in ("construction", "proposed")
    for a in rules or []:
        b = a.get("between")
        if b and not b[0] <= t <= b[1]: continue
        w = a["when"] or {}; mode = w.get("mode"); hd = w.get("heading")
        if mode and not {"motor_vehicle", "car", "vehicle"} & set(mode): continue
        if a["access_type"] == "denied" and hd and not w.get("during") and not w.get("vehicle") and not w.get("using") and not w.get("recognized"): ow = 1 if hd == "backward" else -1
        elif not tags and (w.get("using") or w.get("recognized") or a["access_type"] == "denied" and not w.get("during") and not w.get("vehicle")): private = private or not mode; banned = banned or bool(mode)
    if not ow and tags.get("oneway") in ("yes", "1", "true"): ow = 1  # the planet file is newer than Overture
    return ow, private, banned

def limit_at(rules, tags, t, ow):
    """(mapped limit for a car or None, does the map contradict itself). The planet file comes first: it is newer.
    Truck limits (maxspeed:hgv) never count."""
    v = [q for q in (num(tags.get(k)) for k in (("maxspeed:backward",) if ow == -1 else ("maxspeed:forward",) if ow == 1 else ()) + ("maxspeed",)) if q and 5 <= q <= 160]
    if v: return v[0], len(set(v)) > 1
    best = None
    for x in rules or []:
        b = x.get("between"); w = x.get("when") or {}
        if b and not b[0] <= t <= b[1] or not x.get("max_speed") or w.get("vehicle") or w.get("during"): continue
        if w.get("mode") and not {"motor_vehicle", "car", "vehicle"} & set(w["mode"]): continue
        if w.get("heading") and w["heading"] != ("backward" if ow == -1 else "forward"): continue
        v = x["max_speed"]["value"] * (1.609 if x["max_speed"]["unit"] == "mph" else 1)
        if 5 <= v <= 160 and (best is None or w.get("heading")): best = v
    return best, False

def lanes_of(tags, ow, cls, link):
    """((forward, back), confidence bits, arrows forward, arrows back). Contradictory tags count as an estimate."""
    n = num(tags.get("lanes")); lf = num(tags.get("lanes:forward")); lb = num(tags.get("lanes:backward")); cf = 0
    if ow:
        tf = (tags.get("turn:lanes:backward") if ow == -1 else tags.get("turn:lanes:forward")) or tags.get("turn:lanes"); tb = None
        k = len(tf.split("|")) if tf else 0; one = lf if ow == 1 else lb
        if n and n >= 1: L = (int(n), 0)
        elif one: L = (int(one), 0)
        elif k: L = (k, 0)  # one entry per lane, so the arrows give the count
        else: L = ((DEF_LANES_LINK if link else DEF_LANES_ONEWAY)[cls], 0); cf |= CF_LANES
    else:
        tf, tb = tags.get("turn:lanes:forward"), tags.get("turn:lanes:backward")
        if lf and lb: L = (int(lf), int(lb))
        elif n and n >= 2 and (lf or lb) and n > (lf or lb): L = (int(lf), int(n - lf)) if lf else (int(n - lb), int(lb))
        elif n and n >= 2:
            L = (int(math.ceil(n / 2)), int(n // 2))
            if n % 2: cf |= CF_LANES  # the total is mapped, the split is not
        elif n == 1: L = (1, 1)
        else: L = (1, 1); cf |= CF_LANES
    L = (max(1, min(12, L[0])), min(12, L[1]))
    if tf and len(tf.split("|")) != L[0] or tb and len(tb.split("|")) != L[1]: cf |= CF_LANES | CF_TURN; tf = tb = None
    return L, cf, tf, tb

def names_from(tags):
    pr = tags.get("name", "").strip(); arabic = any("\u0600" <= c <= "\u06ff" for c in pr)
    return tags.get("name:en", "").strip() or ("" if arabic else pr), tags.get("name:ar", "").strip() or (pr if arabic else ""), tags.get("ref") or ""

def names_from_overture(n):
    cm = dict((n or {}).get("common") or []); pr = (n or {}).get("primary") or ""
    return names_from({"name": pr, "name:en": cm.get("en") or "", "name:ar": cm.get("ar") or ""})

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
        parts = parts_of(r, osm); why = None
        for p in parts:
            m = (p[0] + p[1]) / 2
            q = "construction_or_indoor" if closed_at(r, p, m) else "motor_ban" if access_at(r["access_restrictions"], m, p[4])[2] else None
            if not q: why = None; break
            why = q
        if why: skipped[why] += 1; continue
        segs.append(dict(r=r, g=g, parts=parts))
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
    def name_idx(k):
        if not any(k): return -1
        if k not in names: names[k] = len(name_list); name_list.append(k)
        return names[k]

    E = []; seg_edges = {}
    for si, s in enumerate(segs):
        r, P, cs, parts = s["r"], s["P"], s["cs"], s["parts"]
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
        for d in (q[0] * total for q in parts[1:]):
            if min(abs(d - k) for k in cuts) > 1.0: cuts[d] = f"s{si}:{d:.1f}"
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
        def values(part, mid):
            """Everything that the tags of one OSM way decide."""
            _, _, src, date, tags = part; ow, private, banned = access_at(r["access_restrictions"], mid, tags); hw = tags.get("highway", "")
            link = hw.endswith("_link") if hw else r["subclass"] == "link" or "is_link" in flags_at(r["road_flags"], mid)
            round_ = tags.get("junction") in ("roundabout", "circular"); ow = ow or (1 if round_ else 0); L, cf, tf, tb = lanes_of(tags, ow, cls, link)
            lw = LANE_W[cls]; wt = num(tags.get("width")); n_l = sum(L)
            if wt and 2.4 <= wt / n_l <= 5: lw = wt / n_l
            else:
                cf |= CF_WIDTH
                if not ow and num(tags.get("lanes")) == 1: lw = 2.1
            surf = rule_at(r["road_surface"], mid) or tags.get("surface")
            unp = surf in ("unpaved", "gravel", "dirt", "sand", "ground", "compacted") or (cls == 9 and surf != "paved" and surf != "asphalt")
            f = (ONEWAY if ow else 0) | (LINK if link else 0) | (ROUNDABOUT if round_ else 0) | (PRIVATE if private else 0) | (UNPAVED if unp else 0) | (TOLL if tags.get("toll") == "yes" else 0)
            return dict(ow=ow, banned=banned, L=L, cf=cf, tf=tf, tb=tb, lw=lw, f=f, link=link, nm=name_idx(names_from(tags) if tags else names_from_overture(r["names"])), src=src, date=date, tags=tags)
        el = []
        for k0, k1 in zip(ks, ks[1:]):
            i0 = int(np.argmin(np.abs(scum - k0))); i1 = int(np.argmin(np.abs(scum - k1)))
            if i1 <= i0: continue
            pts = S[i0:i1 + 1]; mid = (k0 + k1) / 2 / total; ff = flags_at(r["road_flags"], mid); v = values(part_at(parts, mid), mid)
            if v["banned"] or closed_at(r, part_at(parts, mid), mid): skipped["pieces"] += 1; continue
            na, nb = node(cuts[k0], pts[0]), node(cuts[k1], pts[-1])
            pts = pts.copy(); pts[0] = node_xy[na]; pts[-1] = node_xy[nb]
            lev = rule_at(r["level_rules"], mid) or 0; ow, f, cf = v["ow"], v["f"], v["cf"]
            sp, clash = limit_at(r["speed_limits"], v["tags"], mid, ow)
            if clash: cf |= CF_SPEED
            if not sp: sp = DEF_SPEED_LINK[cls] if v["link"] else 40 if cls == 4 and not ow else DEF_SPEED[cls]; cf |= CF_SPEED
            if "is_bridge" in ff: f |= BRIDGE; lev = max(lev, 1)
            if "is_tunnel" in ff: f |= TUNNEL; lev = min(lev, -1)
            if "is_covered" in ff: f |= COVERED
            A, B = na, nb
            if ow == -1: pts = pts[::-1]; A, B = nb, na
            e = dict(id=len(E), a=A, b=B, c=cls, f=f, l=v["L"], lw=v["lw"], s=int(round(sp)), n=v["nm"], P=pts, tl=v["tf"], tb=v["tb"], cf=cf,
                     lev=int(lev), seg=si, src=v["src"], date=v["date"], rev=ow == -1,
                     sign=(sign_labels(v["tags"], ":forward"), [] if ow else sign_labels(v["tags"], ":backward"), sign_labels(v["tags"]) if ow else []), jref=v["tags"].get("junction:ref", ""))
            el.append(e["id"]); E.append(e)
        seg_edges[r["id"]] = el
    log("edges", len(E), "nodes", len(node_xy), "names", len(name_list))
    node_xy = np.array(node_xy)

    fill_names(E, name_list)
    dead = drop_dead_arrows(E)
    n, stale = overrides.apply_edges(E, overrides.load("edge.set", "edge.close"), name_list); log("corrections applied to", n, "edges")
    fill_from_neighbours(E, dead)
    overrides.mark_estimates(E, overrides.load("edge.set"))
    over = solve_elevation(E, node_xy, ter, dubai)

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
    extra, bad = overrides.add_bans(E, overrides.load("ban.add")); bans += extra; stale += bad
    log("turn bans", len(bans), "multi-step bans not modelled", multi)

    signs = destination_signs(E, inc, bans)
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
    n0 = len(exits)
    for fe, te, n, lab in signs:  # the ramp can carry the exit number when the junction node does not
        if E[te]["jref"] and not exits.get(n, ("",))[0]: exits[n] = (E[te]["jref"], exits.get(n, ("", ""))[1])
    controllers = build_signals(E, node_xy, inc, feats["traffic_signals"], tree, lines, kd)
    log("exits", len(exits), "from ramps", len(exits) - n0, "controllers", len(controllers), "approaches", sum(len(c["ap"]) for c in controllers))
    stops = []
    for kind in ("stop", "give_way"):
        for x, y, t, nm in feats[kind]:
            p = shapely.Point(x, y); j = int(tree.nearest(p))
            if lines[j].distance(p) < 3: stops.append((j, float(lines[j].project(p)), kind, t.get("direction", "")))
    signs, stops, posts, bad = overrides.apply_signs(E, inc, bans, signs, stops, overrides.load("sign"))
    overrides.record_stale("network", stale + bad)
    crossings = []
    for x, y, t, nm in feats["crossing"]:
        p = shapely.Point(x, y); j = int(tree.nearest(p))
        if lines[j].distance(p) < 1.5 and E[j]["c"] < 9:
            crossings.append((j, float(lines[j].project(p)), t.get("crossing", ""), t.get("crossing:markings", "") or t.get("crossing_ref", "")))
    pts = {k: [(x, y) for x, y, *_ in feats[k]] for k in ("street_lamp", "bus_stop")}
    pickle.dump(dict(E=E, node_xy=node_xy, over=over, names=name_list, bans=bans, signs=signs, exits=exits, controllers=controllers,
                     stops=stops, posts=posts, crossings=crossings, pts=pts, classes=CLASSES), open(BUILD / "net.pkl", "wb"))
    stat = collections.Counter()
    for e in E:
        L = np.hypot(*np.diff(e["P"], axis=0).T).sum() / 1000
        stat["km"] += L
        if not e["cf"] & CF_LANES: stat["km_lanes_tagged"] += L
        if not e["cf"] & CF_SPEED: stat["km_speed_tagged"] += L
        if e["tl"] or e["tb"]: stat["km_turn_lanes"] += L
    log("done", {k: round(v) for k, v in stat.items()}, "crossings", len(crossings), "stops", len(stops))

def sign_labels(tags, way=""):
    """What the sign says, in the order of the tag. Names first, then road numbers."""
    get = lambda k: [x.strip() for x in tags.get(k + way, "").split(";") if x.strip()]
    lab = [(x, "destination") for x in get("destination:lang:en") or get("destination")] + [(x, "street") for x in get("destination:street")] + [(x, "route_ref") for x in get("destination:ref")]
    seen = set(); return [q for q in lab if not (q[0] in seen or seen.add(q[0]))]

def destination_signs(E, inc, bans):
    """OSM puts the sign text on the way behind the junction. So a sign belongs to each road that leads
    to a fork where one branch starts such a way. Rows: from edge, to edge, node, labels."""
    ban = set(bans); rows = {}
    ends = lambda e: ((e["a"], e["b"]),) if e["f"] & ONEWAY else ((e["a"], e["b"]), (e["b"], e["a"]))
    leave = lambda n: [i for i in inc[n] if any(q[0] == n for q in ends(E[i]))]
    enter = lambda n: [i for i in inc[n] if any(q[1] == n for q in ends(E[i]))]
    text = lambda e, n: (e["sign"][0] if n == e["a"] else e["sign"][1]) or e["sign"][2]
    size = lambda e: float(np.hypot(*np.diff(e["P"], axis=0).T).sum())
    for e in E:
        for n, far in ends(e):
            lab = text(e, n)
            if not lab or any(E[i]["src"] == e["src"] for i in inc[n] if i != e["id"]): continue  # the text counts from the start of the way
            t, back = e, 0.0
            while back < 200:  # the tagged way can start a little behind the fork
                into = [i for i in enter(n) if i != t["id"]]
                if len(into) != 1 or [j for j in leave(n) if j not in (into[0], t["id"])]: break
                q = E[into[0]]; m = q["a"] if q["b"] == n else q["b"]
                if text(q, m): break
                t = q; n = m; back += size(q)
            for i in enter(n):
                if i == t["id"] or (i, n, t["id"]) in ban or not [j for j in leave(n) if j not in (i, t["id"]) and (i, n, j) not in ban]: continue
                if back == 0 or (i, t["id"], n) not in rows: rows[(i, t["id"], n)] = lab
    return [(*k, v) for k, v in rows.items()]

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

def fill_names(E, names):
    """Many pieces of a road carry only the Arabic name. The same Arabic name elsewhere gives the English
    spelling, and the other way round. Pieces with the same road number decide first. No clear answer: no name."""
    for have, want in ((1, 0), (0, 1)):
        by = collections.defaultdict(collections.Counter); use = collections.Counter(e["n"] for e in E if e["n"] >= 0)
        for i, k in enumerate(names):
            if k[0] and k[1]: by[(k[have], k[2])][k[want]] += use[i]; by[k[have]][k[want]] += use[i]
        n = 0
        for i, k in enumerate(names):
            if k[want] or not k[have]: continue
            c = by.get((k[have], k[2])) if k[2] else None
            c = c or by.get(k[have])
            if not c: continue
            v, m = c.most_common(1)[0]
            if m < .8 * sum(c.values()): continue
            q = list(k); q[want] = v; names[i] = tuple(q); n += 1
        log("names filled from the other language", n)
    first = {}; same = [first.setdefault(k, i) for i, k in enumerate(names)]  # two spellings of one road are now one name
    for e in E:
        if e["n"] >= 0: e["n"] = same[e["n"]]

def fill_from_neighbours(E, dead, reach=1500.0):
    """A missing lane count or limit comes from the nearest mapped piece of the same road, not from the road class.
    The value stays an estimate. Test on mapped roads: 80 % right instead of 43 % for lanes, 98 % instead of 52 %
    for limits, where both sides agree."""
    out, inn = collections.defaultdict(list), collections.defaultdict(list)
    for e in E: out[e["a"]].append(e["id"]); inn[e["b"]].append(e["id"])
    L = [float(np.hypot(*np.diff(e["P"], axis=0).T).sum()) for e in E]
    def heading(P, end):
        Q = P[::-1] if end else P; d = Q[min(len(Q) - 1, 3)] - Q[0]; d = -d if end else d; return math.atan2(d[1], d[0])
    off = lambda a, b: abs((a - b + math.pi) % (2 * math.pi) - math.pi)
    def nearest(i, fwd, bit):
        j, d, seen = i, 0.0, {i}
        while d <= reach:
            e = E[j]; h = heading(e["P"], fwd)
            c = [k for k in (out if fwd else inn)[e["b"] if fwd else e["a"]] if k not in seen and E[k]["n"] == e["n"] and E[k]["c"] == e["c"] and (E[k]["f"] ^ e["f"]) & (ONEWAY | LINK) == 0]
            if not c: return None
            j = min(c, key=lambda k: off(heading(E[k]["P"], not fwd), h))
            if off(heading(E[j]["P"], not fwd), h) > .7: return None
            if not E[j]["cf"] & bit: return d, j
            seen.add(j); d += L[j]
        return None
    n = collections.Counter(); new = []
    for e in E:
        if not e["f"] & ONEWAY or e["f"] & ROUNDABOUT or e["c"] > 7: continue
        for bit, key in ((CF_LANES, "l"), (CF_SPEED, "s")):
            if not e["cf"] & bit or key == "l" and e["cf"] & CF_TURN and e["id"] not in dead: continue
            q = [v for v in (nearest(e["id"], False, bit), nearest(e["id"], True, bit)) if v]
            # Two pieces that both touch this one count as equally near. Then the lower value wins.
            if q: new.append((e, key, min((max(d, 50), E[j][key]) for d, j in q)[1])); n[key] += L[e["id"]] / 1000
    for e, key, v in new: e[key] = v
    log("estimates from the same road, km", {k: round(v) for k, v in n.items()})

def drop_dead_arrows(E, reach=300.0):
    """Arrows for a left or right lane, but the road simply goes on with fewer mapped lanes, no road leaves before or
    after, and none comes for 300 m. The arrows cannot be right, so the game must not paint them. The count came with them,
    so fill_from_neighbours estimates it again. The next piece can have the same fault, so this repeats until nothing changes."""
    out = collections.defaultdict(list)
    for e in E:
        out[e["a"]].append((e["id"], e["b"], e["l"][0]))
        if not e["f"] & ONEWAY: out[e["b"]].append((e["id"], e["a"], e["l"][1]))
    km = lambda e: float(np.hypot(*np.diff(e["P"], axis=0).T).sum()); dead = {}; ahead = lambda t: sum("through" in x or x in ("", "none") for x in t)
    todo = E
    while todo:
        new = {}
        for e in todo:
            t = (e["tl"] or "").split("|")
            if not any(q in ("left", "right", "slight_left", "slight_right", "sharp_left", "sharp_right") for x in t for q in x.split(";")) or len(out[e["a"]]) != 1: continue
            on = ahead(t); nx = [q for q in out[e["b"]] if q[0] != e["id"]]
            if len(nx) != 1: continue
            i = nx[0][0]; go = dead.get(i, nx[0][2])
            if E[i]["cf"] & CF_LANES and i not in dead or go > on or go >= e["l"][0]: continue
            d = 0.0
            while len(nx) == 1 and d < reach: i, far, _ = nx[0]; d += km(E[i]); nx = [q for q in out[far] if q[0] != i]
            if d >= reach: new[e["id"]] = on
        dead.update(new); todo = [e for e in E if e["tl"] and e["id"] not in dead] if new else []
    for i in dead: E[i]["tl"] = None; E[i]["cf"] |= CF_LANES | CF_TURN
    log("roads with arrows that lead nowhere", len(dead), round(sum(km(E[i]) for i in dead)), "m"); return dead

def solve_elevation(E, node_xy, ter, dubai):
    """Vertical profiles. OSM gives layer order, not height, so heights are
    estimated: decks clear the road below by CLEAR metres, a motorway or trunk road by CLEAR_MAIN, and approach ramps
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
                need = min(max(lo, 0) + (CLEAR_MAIN if E[l]["c"] < 2 and not E[l]["f"] & LINK else CLEAR), 30)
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
    before = s; s = ease(s, G); log("heights eased to a grade of", LIMIT, "at", int((np.abs(s - before) > .02).sum()), "points")
    bad = 0
    for u, l, x, y in X:
        if s[at(u, x, y, 1)[0]] - s[at(l, x, y, 1)[0]] < 4.5: bad += 1
    log("crossings under 4.5 m clearance", bad, "of", len(X))
    for e, ids in zip(E, vid):
        e["o"] = s[ids]
        if np.abs(e["o"]).max() > .05 or e["lev"]: e["cf"] |= CF_ELEV
    # Where a road passes over another one: (upper, lower, x, y). The next step must not take that height away.
    return X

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
