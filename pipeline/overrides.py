"""Reviewed manual corrections from data/overrides. They name a source way, a landmark or a position, never an
edge number, so they survive every import. A correction whose target is gone goes into stale_overrides.json."""
import json, math, re
import numpy as np, pyproj, shapely
from config import BUILD, PROJ, ROOT

CF_LANES, CF_SPEED, CF_WIDTH, CF_TURN = 1, 2, 4, 8
ONEWAY, LINK = 1, 2
AHEAD = 800.0  # a direction sign stands at most this far before its fork
_proj = pyproj.Transformer.from_crs(4326, PROJ, always_xy=True)
def xy(near): return _proj.transform(*near)
def base(src): return src.split("@")[0]
def norm(name): return " ".join((name or "").casefold().split())

def load(*ops):
    out = []
    for p in sorted((ROOT / "data" / "overrides").glob("*.json")): out += json.loads(p.read_text())
    return [o for o in out if not ops or o["op"] in ops]

def record_stale(step, rows):
    """rows: (correction, why). Each build step replaces its own rows."""
    f = BUILD / "stale_overrides.json"; old = json.loads(f.read_text()) if f.exists() else []
    keep = [r for r in old if isinstance(r, dict) and r["step"] != step]
    f.write_text(json.dumps(keep + [dict(id=o["id"], op=o["op"], step=step, why=why) for o, why in rows], ensure_ascii=False, indent=1))
    for o, why in rows: print("STALE CORRECTION", o["id"], o["op"], why)

def match_edges(E, src, near, every=False):
    ids = [e["id"] for e in E if base(e["src"]) == base(src)]
    if every or not ids or not near: return ids
    p = shapely.Point(xy(near))
    return [min(ids, key=lambda i: shapely.LineString(E[i]["P"]).distance(p))]

def match_road(E, names, r):
    """(pieces of a named road, those of them that the rule may change). A piece belongs to the road when its middle lies
    in the box. Ramps and streets below secondary class never do: frontage roads often carry the name of the main road.
    An estimate always changes. A mapped limit stays unless its way was last edited before `before`, and with `was`
    only that old limit changes."""
    west, south, east, north = r["box"]; hit = []
    for e in E:
        if e["n"] < 0 or e["c"] > 3 or e["f"] & LINK or norm(names[e["n"]][0]) != norm(r["name"]) or r.get("ref", names[e["n"]][2]) != names[e["n"]][2]: continue
        m = shapely.LineString(e["P"]).interpolate(.5, normalized=True); lon, lat = _proj.transform(m.x, m.y, direction="INVERSE")
        if west <= lon <= east and south <= lat <= north: hit.append(e)
    old = lambda e: "before" in r and bool(e.get("date")) and e["date"][:10] < r["before"] and r.get("was", e["s"]) == e["s"]
    return hit, [e["id"] for e in hit if e["cf"] & CF_SPEED or old(e)]

def apply_edges(E, rows, names=()):
    stale = []; n = 0
    for o in sorted(rows, key=lambda o: "road" not in o):  # a correction of one way beats the rule for its road
        if "road" in o:
            hit, ids = match_road(E, names, o["road"])
            if not hit: stale.append((o, f"no road {o['road']['name']} in this box")); continue
        else:
            ids = match_edges(E, o["src"], o.get("near"), o.get("all"))
            if not ids: stale.append((o, f"way {o['src']} is not in the network")); continue
        for i in ids:
            e = E[i]; n += 1
            if o["op"] == "edge.close": e["closed"] = True; continue
            v = o["set"]
            if "turn_lanes" in v: e["tl"] = v["turn_lanes"] or None; e["cf"] &= ~CF_TURN
            if "turn_lanes_back" in v: e["tb"] = v["turn_lanes_back"] or None; e["cf"] &= ~CF_TURN
            if "lanes" in v:
                e["l"] = tuple(v["lanes"]); e["cf"] &= ~CF_LANES
                for k, m in (("tl", e["l"][0]), ("tb", e["l"][1])):  # old arrows for another number of lanes
                    if e[k] and len(e[k].split("|")) != m: e[k] = None
            if "speed" in v: e["s"] = v["speed"]; e["cf"] &= ~CF_SPEED
            if "exit" in v: e["jref"] = v["exit"]
            if "lane_width" in v: e["lw"] = v["lane_width"]; e["cf"] &= ~CF_WIDTH
    return n, stale

def mark_estimates(E, rows):
    """`estimate`: nobody has read the source itself. The number stays, the game calls it an estimate. Run it after the
    neighbours have been filled, or a neighbour would overwrite the number."""
    for o in rows:
        if o.get("estimate") and "lanes" in o["set"]:
            for i in match_edges(E, o["src"], o.get("near"), o.get("all")): E[i]["cf"] |= CF_LANES

def add_bans(E, rows):
    out, stale = [], []
    for o in rows:
        a = match_edges(E, o["src"], o.get("near")); b = match_edges(E, o["to_src"], o.get("to_near") or o.get("near"))
        if not a or not b: stale.append((o, f"way {o['src'] if not a else o['to_src']} is not in the network")); continue
        s = {E[a[0]]["a"], E[a[0]]["b"]} & {E[b[0]]["a"], E[b[0]]["b"]}
        if s: out.append((a[0], s.pop(), b[0]))
        else: stale.append((o, "the two roads no longer meet"))
    return out, stale

def road_at(E, lines, o):
    """The road and travel direction a sign belongs to: (edge, metres from a, direction), or None.
    sign.heading is the side the sign faces. Drivers who read it travel the other way."""
    p = shapely.Point(xy(o["near"])); h = o["sign"].get("heading")
    want = None if h is None else math.radians(90 - h - 180)
    ids = match_edges(E, o["src"], None) if o.get("src") else [e["id"] for e in E if e["c"] < 9]
    if not ids: return None
    d = shapely.distance(lines[ids], p)
    for i, q in sorted(zip(ids, d), key=lambda t: t[1]):
        if q > (100 if o.get("src") else 30): break
        l = lines[i]; s = float(l.project(p)); a, b = l.interpolate(max(0, s - 4)), l.interpolate(min(l.length, s + 4)); g = math.atan2(b.y - a.y, b.x - a.x)
        if want is None: return (i, s, 1) if E[i]["f"] & ONEWAY else None  # a two-way road needs the heading
        for dirn in (1,) if E[i]["f"] & ONEWAY else (1, -1):
            t = g if dirn == 1 else g + math.pi
            if abs((t - want + math.pi) % (2 * math.pi) - math.pi) < math.radians(60): return i, s, dirn
    return None

def apply_signs(E, inc, bans, signs, stops, rows):
    """Direction boards go into `signs`, stop and give-way points into `stops`. The map format has no other place for
    the rest, so they come back as posts: (x, y, travel heading, kind, text, edge)."""
    lines = np.array([shapely.LineString(e["P"]) for e in E], object) if rows else None
    signs, stops, posts, stale, ban = list(signs), list(stops), [], [], set(bans)
    def leave(n, but): return [i for i in inc[n] if i != but and (E[i]["a"] == n or not E[i]["f"] & ONEWAY)]
    def ahead(i, s, dirn):
        """(edge, node at its end) along the road, up to AHEAD metres."""
        L = lines[i].length; d = L - s if dirn == 1 else s; seen = {i}
        while True:
            n = E[i]["b"] if dirn == 1 else E[i]["a"]; yield i, n
            if d > AHEAD: return
            nx = leave(n, i)
            if len(nx) > 1: nx = [j for j in nx if base(E[j]["src"]) == base(E[i]["src"])] or [j for j in nx if E[j]["n"] >= 0 and E[j]["n"] == E[i]["n"] and not (E[j]["f"] ^ E[i]["f"]) & LINK]
            if len(nx) != 1 or nx[0] in seen: return
            i = nx[0]; seen.add(i); dirn = 1 if E[i]["a"] == n else -1; d += lines[i].length
    for o in rows:
        s = o["sign"]; kind = s["kind"]; place = s["action"] == "place"; at = road_at(E, lines, o); p = xy(o["near"])
        if not at: stale.append((o, "no road at this place in this direction")); continue
        i, m, dirn = at; to = base(o["to_src"]) if o.get("to_src") else None
        if kind == "direction":
            text = [x.strip() for x in s.get("value", "").split(";") if x.strip()]
            if place:
                hit = next(((q, n, j) for q, n in ahead(*at) for j in leave(n, q) if base(E[j]["src"]) == to and (q, n, j) not in ban), None)
                if not hit: stale.append((o, f"way {to} does not leave this road within {AHEAD:.0f} m")); continue
                q, n, j = hit; signs = [r for r in signs if tuple(r[:3]) != (q, j, n)]
                signs.append((q, j, n, [(x, "route_ref" if re.fullmatch(r"[A-Z]{1,2} ?\d{1,3}( \(.+\))?", x) else "destination") for x in text]))
            else:
                way = {q for q, _ in ahead(*at)}
                gone = [r for r in signs if r[0] in way and (not to or base(E[r[1]]["src"]) == to) and set(text) <= {x for x, _ in r[3]}]
                if not gone: stale.append((o, "no such direction sign ahead")); continue
                first = gone[0][0] if len({r[0] for r in gone}) == 1 else next(q for q, _ in ahead(*at) if any(r[0] == q for r in gone))
                signs = [r for r in signs if not (r in gone and r[0] == first)]
        elif kind in ("stop", "give_way"):
            if place: stops = [r for r in stops if (r[0], r[2]) != (i, kind)] + [(i, m, kind, "forward" if dirn == 1 else "backward")]
            else:
                near = [r for r in stops if r[2] == kind and r[0] == i and abs(r[1] - m) < 40]
                if not near: stale.append((o, f"no {kind} sign at this place")); continue
                stops = [r for r in stops if r not in near]
        elif place:
            l = lines[i]; a, b = l.interpolate(max(0, m - 4)), l.interpolate(min(l.length, m + 4)); h = math.atan2(b.y - a.y, b.x - a.x) + (0 if dirn == 1 else math.pi)
            posts.append((float(p[0]), float(p[1]), math.atan2(math.sin(h), math.cos(h)), kind, s.get("value", ""), i))
        else:
            near = [r for r in posts if r[3] == kind and math.hypot(r[0] - p[0], r[1] - p[1]) < 40]
            if not near: stale.append((o, f"no {kind} sign at this place")); continue
            posts = [r for r in posts if r not in near]
    return signs, stops, posts, stale

def models():
    """Every row with a 3D model: data/landmarks.json and the "landmarks" of each data/sights/<group>.json."""
    rows = json.loads((ROOT / "data" / "landmarks.json").read_text(encoding="utf8"))["landmarks"]
    for f in sorted((ROOT / "data" / "sights").glob("*.json")):
        if f.stem != "list": rows += [dict(m, group=f.stem) for m in json.loads(f.read_text(encoding="utf8")).get("landmarks", [])]
    return rows

def landmarks(models, rows):
    """models: rows of data/landmarks.json, each with a 3D model in the game. Returns the models to use, new landmarks
    without a model, and removals that no landmark matches: those may still name a searchable place."""
    models = [dict(m) for m in models]; added, gone = [], []
    for o in rows:
        s = o["landmark"]; x, y = (round(v, 1) for v in xy(o["near"])); names = {norm(s["name"]), norm(s.get("name_ar"))} - {""}
        hit = next(((l, m) for l in (models, added) for m in l if {m["id"], norm(m["name"]), norm(m["ar"])} & names), None)
        if s["action"] == "remove":
            if hit: hit[0].remove(hit[1])
            gone.append(dict(o=o, names=names | ({norm(hit[1]["name"]), norm(hit[1]["ar"])} - {""} if hit else set()), x=x, y=y, landmark=bool(hit))); continue
        gone = [g for g in gone if not g["names"] & names]
        m = hit[1] if hit else dict(id=o["id"], name=s["name"], ar=s.get("name_ar", ""))
        m.update(x=x, y=y, by=o["id"])
        if s.get("name_ar"): m["ar"] = s["name_ar"]
        for k in ("rot", "size", "height"):
            if s.get(k) is not None: m[k] = s[k]
        if not hit: added.append(m)
    return models, added, gone

def footprint(m):
    """A plain block for a landmark that has no building in the source and no model."""
    l, w = m["size"]; a = math.radians(m.get("rot", 0)); c, s = math.cos(a), math.sin(a)
    return shapely.Polygon([(m["x"] + u * l / 2 * c - v * w / 2 * s, m["y"] + u * l / 2 * s + v * w / 2 * c) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
