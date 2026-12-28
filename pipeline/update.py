"""Map releases: find new source data, build beside the live map, compare, check, publish, roll back.

  update.py check                      newest Overture release and OSM planet against the ones in use
  update.py build [--overture R] [--planet P]   full build into a staging folder; the live map stays untouched
  update.py diff [OLD] [NEW]           roads added, removed and changed, per district (default: live against staged)
  update.py validate [WORLD]           hard checks; exit code 1 when one fails
  update.py publish                    validate, archive the live map, then swap in the staged one
  update.py rollback VERSION           put an archived version back
  update.py list                       archived versions
  update.py report                     write docs/MAP_VALIDATION.md from the live map
"""
import collections, csv, datetime, gzip, hashlib, json, os, re, shutil, struct, subprocess, sys, urllib.parse, urllib.request
from pathlib import Path
import numpy as np
from config import CACHE, ROOT, OVERTURE_RELEASE, PLANET_FILE

LIVE, STAGE, OLD = ROOT / "public" / "world", CACHE / "staging" / "world", CACHE / "releases"
read = lambda p: json.loads(gzip.decompress(Path(p).read_bytes()))

def s3_list(bucket, prefix, region="us-west-2"):
    u = f"https://{bucket}.s3.{region}.amazonaws.com/?" + urllib.parse.urlencode({"list-type": 2, "prefix": prefix, "delimiter": "/"})
    x = urllib.request.urlopen(u, timeout=40).read().decode(); return re.findall(r"<CommonPrefixes><Prefix>([^<]+)", x) + re.findall(r"<Key>([^<]+)", x)
def check():
    o = sorted(re.findall(r"release/(\d{4}-\d\d-\d\d\.\d+)/", " ".join(s3_list("overturemaps-us-west-2", "release/"))))
    y = datetime.date.today().year; p = sorted(set(re.findall(r"(planet-\d{6})\.osm\.pbf", " ".join(k for q in (y - 1, y) for k in s3_list("osm-planet-us-west-2", f"planet/pbf/{q}/")))))
    print("Overture in use", OVERTURE_RELEASE, "newest", o[-1] if o else "none listed"); print("OSM planet in use", PLANET_FILE, "newest", p[-1] if p else "none listed")
    new = bool(o and o[-1] > OVERTURE_RELEASE) or bool(p and p[-1] > PLANET_FILE); print("update available" if new else "map is current"); return new

def graph(world):
    b = gzip.decompress((world / "graph.bin.gz").read_bytes()); n = struct.unpack("<I", b[:4])[0]; h = json.loads(b[4:4 + n]); s = 4 + n
    return h, {k: np.frombuffer(b, "<" + t, c, s + o) for k, (t, o, c) in h["arrays"].items()}
def fingerprint(world):
    """Roads as geometry cells, so a new numbering of the same road does not count as a change."""
    h, A = graph(world); names = read(world / "names.json.gz"); D = read(world / "places.json.gz")["districts"]; dxy = np.array([[d[2], d[3]] for d in D], float); out = {}
    ax, ay, bx, by = (A[q][A[e]] for e, q in (("a", "nx"), ("a", "ny"), ("b", "nx"), ("b", "ny"))); mx, my = (ax / 1. + bx) / 20, (ay / 1. + by) / 20
    from scipy.spatial import cKDTree
    near = cKDTree(dxy).query(np.c_[mx, my])[1]
    for e in range(h["m"]):
        k = (int(ax[e]) // 20, int(ay[e]) // 20, int(bx[e]) // 20, int(by[e]) // 20, int(A["len"][e]) // 400); nm = names[A["name"][e]][0] if A["name"][e] >= 0 else ""
        out[k] = ((int(A["cls"][e]), int(A["lf"][e]), int(A["lb"][e]), int(A["speed"][e]), int(A["flags"][e]) & 1, nm), int(near[e]), int(A["len"][e]) / 1e5)
    return out, [d[0] for d in D]
def diff(a=None, b=None):
    a, b = Path(a or LIVE), Path(b or STAGE); (F, DA), (G, DB) = fingerprint(a), fingerprint(b); per = collections.defaultdict(lambda: [0., 0., 0.]); kinds = collections.Counter()
    for k in F.keys() - G.keys(): per[DA[F[k][1]]][1] += F[k][2]
    for k in G.keys() - F.keys(): per[DB[G[k][1]]][0] += G[k][2]
    for k in F.keys() & G.keys():
        if F[k][0] != G[k][0]:
            per[DB[G[k][1]]][2] += G[k][2]
            for i, q in enumerate(("class", "lanes forward", "lanes back", "speed limit", "one-way", "name")): kinds[q] += F[k][0][i] != G[k][0][i]
    ta, tb = ({p.name: hashlib.sha1(p.read_bytes()).hexdigest() for p in (w / "t").glob("*.gz")} for w in (a, b)); tiles = [k for k in tb if ta.get(k) != tb[k]]
    r = dict(added_km=round(sum(v[0] for v in per.values()), 1), removed_km=round(sum(v[1] for v in per.values()), 1), changed_km=round(sum(v[2] for v in per.values()), 1), changes=dict(kinds), tiles_changed=len(tiles), tiles_gone=len(ta.keys() - tb.keys()),
             districts={k: [round(x, 2) for x in v] for k, v in sorted(per.items(), key=lambda q: -sum(q[1]))[:60] if sum(v) > .05})
    print(json.dumps(r, indent=1, ensure_ascii=False)); return r

def steep(world, limit=None):
    """How many roads change their height faster than the limit, and the steepest grade. Heights over the ground, from the tiles."""
    from grade import LIMIT
    limit = limit or LIMIT; seen, n, top = set(), 0, 0.
    for f in sorted((world / "t").glob("*.json.gz")):
        for e in read(f)["e"]:
            if e[0] in seen or not e[13]: continue
            seen.add(e[0]); P = np.cumsum(np.array(e[12]).reshape(-1, 2), 0) / 50; o = np.cumsum(e[13]) / 50
            # Tiles store steps of 2 cm, so two rounded heights may differ by that much more.
            g = float((np.maximum(np.abs(np.diff(o)) - .021, 0) / np.maximum(np.hypot(*np.diff(P, axis=0).T), .5)).max(initial=0)); n += g > limit; top = max(top, g)
    return n, top

def low(world, room=4.5):
    """Places where a road passes less than `room` metres over another one: [(upper, lower, metres)]."""
    import shapely
    E = {}
    for f in sorted((world / "t").glob("*.json.gz")):
        org = [int(v) * 1000 for v in f.name[:-8].split("_")]
        for e in read(f)["e"]:
            if e[0] not in E: P = np.cumsum(np.array(e[12]).reshape(-1, 2), 0) / 50 + org; E[e[0]] = (e[1], e[2], e[11], P, np.cumsum(e[13]) / 50 if e[13] else np.zeros(len(P)))
    ids = list(E); L = np.array([shapely.LineString(E[i][3]) for i in ids], object); up = np.nonzero([E[i][2] or E[i][4].any() for i in ids])[0]; out = []
    at = lambda q, c: float(np.interp(shapely.line_locate_point(L[q], c), np.r_[0, np.cumsum(np.hypot(*np.diff(E[ids[q]][3], axis=0).T))], E[ids[q]][4]))
    a, b = shapely.STRtree(L).query(L[up], predicate="crosses"); a = up[a]
    for q, t in {(int(x), int(y)) for x, y in zip(np.r_[a, b], np.r_[b, a])}:
        u, l = E[ids[q]], E[ids[t]]
        if u[2] <= l[2] or {u[0], u[1]} & {l[0], l[1]}: continue
        for c in shapely.get_parts(shapely.intersection(L[q], L[t])):
            if c.geom_type == "Point" and (g := at(q, c) - at(t, c)) < room: out.append((ids[q], ids[t], round(g, 2)))
    return out

def validate(world=None, base=None):
    w = Path(world or LIVE); m = json.loads((w / "manifest.json").read_text()); h, A = graph(w); bad = []
    def need(ok, what): print("ok  " if ok else "FAIL", what); ok or bad.append(what)
    have = {p.name[:-8] for p in (w / "t").glob("*.json.gz")}; cov = m["coverage"]
    need(have == set(m["tiles"]), f"tile files match the manifest ({len(have)} files, {len(m['tiles'])} listed)")
    need(all((w / f).exists() for f in ("graph.bin.gz", "names.json.gz", "places.json.gz", "coverage.json.gz", "far.json.gz", "far.webp", "skyline.json.gz")), "global files exist")
    need(max(A["a"].max(), A["b"].max()) < h["n"] and A["go"][-1] * 2 == len(A["gd"]), "graph arrays agree"); share = cov["km_connected"] / cov["km"]
    need(share > .95, f"connected network holds {share:.1%} of road length"); need(cov["km"] > 20000, f"{cov['km']} km of road"); L = m["salik"]; need(len(L) >= 10 and all(g["edges"] for g in L), f"{len(L)} Salik gates sit on roads")
    mx = np.abs(A["gd"].astype(int)).max(); need(mx < 32000, "geometry steps fit"); lanes = A["lf"].astype(int) + A["lb"]; need(lanes.min() >= 1 and lanes.max() <= 16, f"lane counts between {lanes.min()} and {lanes.max()}"); need(((A["speed"] >= 5) & (A["speed"] <= 160)).all(), "speed limits between 5 and 160 km/h")
    seen = np.zeros(h["m"], bool); wrong = 0
    for i, t in enumerate(sorted(have)):
        if i % 8 and "--all" not in sys.argv: continue
        try:
            for e in read(w / "t" / f"{t}.json.gz")["e"]: seen[e[0]] = True; wrong += e[1] != A["a"][e[0]] or e[2] != A["b"][e[0]]
        except Exception as x: wrong += 1; print(t, x)
    need(wrong == 0, f"tiles and graph agree on {int(seen.sum())} sampled roads")
    from grade import LIMIT
    n, top = steep(w); need(n == 0, f"no road changes its height faster than a ramp of {LIMIT:.0%} ({n} do, steepest {top:.1%})")
    tight = low(w); need(not tight, f"every road has 4.5 m of room under the road above it ({len(tight)} do not)" + "".join(f" {q}" for q in tight[:5]))
    if base and (Path(base) / "manifest.json").exists():
        o = json.loads((Path(base) / "manifest.json").read_text())["coverage"]
        for k in ("km", "km_main", "km_connected"): need(cov[k] > o[k] * .98, f"{k}: {o[k]} to {cov[k]} (a drop over 2 % stops a release)")
    print("PASS" if not bad else f"{len(bad)} checks failed"); return not bad

version = lambda w: json.loads((w / "manifest.json").read_text())["map_version"]
def archive(w):
    d = OLD / version(w); shutil.rmtree(d, ignore_errors=True); d.parent.mkdir(parents=True, exist_ok=True); shutil.copytree(w, d); print("archived", d); return d
def swap(src):
    """The new folder is complete before the live one moves, so a crash leaves one whole map."""
    n, o = LIVE.with_name("world.new"), LIVE.with_name("world.old"); shutil.rmtree(n, ignore_errors=True); shutil.rmtree(o, ignore_errors=True); shutil.copytree(src, n)
    for x in ("sat", "city"):  # imagery is not part of a road release
        if (LIVE / x).exists() and not (n / x).exists(): shutil.copytree(LIVE / x, n / x)
    LIVE.rename(o); n.rename(LIVE); shutil.rmtree(o); print("live map is now", version(LIVE))
def publish():
    if not validate(STAGE, LIVE): raise SystemExit("not published")
    if version(STAGE) == version(LIVE): m = json.loads((STAGE / "manifest.json").read_text()); m["map_version"] += "b"; (STAGE / "manifest.json").write_text(json.dumps(m, ensure_ascii=False))
    archive(LIVE); swap(STAGE)
def rollback(v):
    d = OLD / v
    if not d.exists(): raise SystemExit(f"no archived version {v}")
    if version(LIVE) != v: archive(LIVE)
    swap(d)
def build(args):
    get = lambda f, d: args[args.index(f) + 1] if f in args else d; o, p = get("--overture", OVERTURE_RELEASE), get("--planet", PLANET_FILE); c = CACHE / f"src-{o}-{p}" if (o, p) != (OVERTURE_RELEASE, PLANET_FILE) else CACHE
    c.mkdir(exist_ok=True); shutil.rmtree(STAGE, ignore_errors=True); STAGE.mkdir(parents=True)
    subprocess.run(["bash", str(Path(__file__).with_name("build_all.sh")), "1" if c != CACHE else "4"], check=True, env={**os.environ, "PY": sys.executable, "DD_CACHE": str(c), "DD_WORLD": str(STAGE), "DD_OVERTURE": o, "DD_PLANET": p})

def derived():
    """Corrections that rest on our own conclusion, not on a clear count or an official page."""
    out = {}
    for p in sorted((ROOT / "data" / "overrides").glob("*.json")):
        for o in json.loads(p.read_text(encoding="utf8")):
            if o.get("confidence"): out.setdefault((o["reason"], o["confidence"], o.get("note", ""), o["evidence"]), []).append(o)
    if not out: return []
    return ["", "### Corrections with medium confidence", ""] + [f"- **{', '.join(dict.fromkeys(o['src'].split('@')[0] for o in q))}, set to {json.dumps(q[0]['set'])}, confidence {c}.** {r} {n} Evidence: {e}" for (r, c, n, e), q in out.items()]

def survey():
    """Lane counts read from dashcam pictures against the map, per road, and the ones nobody has settled."""
    f = ROOT / "data" / "reference" / "lane_survey.csv"
    if not f.exists(): return []
    q = list(csv.DictReader(open(f, encoding="utf8"))); roads = list(dict.fromkeys(r["road"] for r in q)); n = lambda r, k: sum(x["road"] == r and x["result"] == k for x in q)
    return ["", "## Lane counts against dashcam pictures", "", f"The AI agent that builds this map counted the lanes by eye in {len(q)} pictures from KartaView (CC BY-SA 4.0). No person has checked the counts. Every picture is older than the map file. Where the map was edited after the picture, the map stays and the difference goes into the open list. `data/overrides/survey.json` holds the corrections with their pictures and official pages.", "",
            "| Road | Pictures compared | Agree | Corrected | Open |", "|---|--:|--:|--:|--:|"] + [f"| {r} | {sum(x['road'] == r for x in q)} | {n(r, 'agree')} | {n(r, 'corrected')} | {n(r, 'open')} |" for r in roads] + [
            *derived(), "", "### Open differences", "", "| Road | Picture | Taken | Lanes seen | Lanes in the map | Way | Way edited |", "|---|---|---|--:|--:|---|---|"] + [f"| {x['road']} | [{x['picture']}]({x['source_url']}) | {x['taken']} | {x['lanes_seen']} | {x['lanes_in_map']} | {x['way']} | {x['map_edited']} |" for x in q if x["result"] == "open"]

def report():
    m = json.loads((LIVE / "manifest.json").read_text()); c = read(LIVE / "coverage.json.gz"); v = m["coverage"]; pct = lambda a, b: f"{100 * a / b:.0f} %" if b else "none"; ok = validate(LIVE); rows = sorted(c, key=lambda r: -r["km"]); big = [r for r in rows if r["km"] >= 5]
    T = ["# Map validation", "", "`pipeline/update.py report` writes this file. Do not edit it by hand.", "", f"Map version {m['map_version']}. Automated checks: {'passed' if ok else 'FAILED'}. Sources: " + ", ".join(f"{s['name']} {s['version']}" for s in m["sources"]) + ".", "",
         "**No district has had a check on the ground.** Automated checks prove the data is consistent. They do not prove a road looks this way today. The status `unverified` stays until a person reviews a district in the admin tool.", "", "## Whole emirate", "", "| Measure | Value |", "|---|---|",
         f"| Road length | {v['km']:,} km |", f"| Connected both ways | {v['km_connected']:,} km ({pct(v['km_connected'], v['km'])}) |", f"| Main roads | {v['km_main']:,} km |", f"| Main roads with a lane count in OpenStreetMap | {v['km_lanes']:,} km ({pct(v['km_lanes'], v['km_main'])}). The rest is estimated and the game marks it |", f"| Main roads with a speed limit from OpenStreetMap or an official page | {v['km_speed']:,} km ({pct(v['km_speed'], v['km_main'])}). The rest is estimated and the game marks it |", f"| Tiles | {len(m['tiles']):,} of 1 km |", f"| Districts with roads | {len(c)} |", "",
         "## Known limits", ""] + [f"- {k}" + (" Five crossings over the canal and the creek follow a published clearance, see `data/bridges.json`." if k.startswith("Bridge and tunnel") else "") for k in m["known"]] + (["", "## Corrections that found no target", "", "| Correction | Kind | Why |", "|---|---|---|"] + [f"| {q['id']} | {q['op']} | {q['why']} |" for q in m["stale_overrides"]] if m.get("stale_overrides") else []) + survey() + ["", f"## Districts with 5 km of road or more ({len(big)})", "", "Lanes and limits show the share of the main roads.", "", "| District | Road km | Main km | Lanes mapped | Limits mapped | Connected | Status |", "|---|--:|--:|--:|--:|--:|---|"] + [f"| {r['d']} | {r['km']:.0f} | {r.get('km_main', 0):.0f} | {pct(r.get('km_lanes', 0), r.get('km_main', 0))} | {pct(r.get('km_speed', 0), r.get('km_main', 0))} | {pct(r.get('km_connected', 0), r['km'])} | {r['status']} |" for r in big]
    (ROOT / "docs" / "MAP_VALIDATION.md").write_text("\n".join(T) + "\n"); print("docs/MAP_VALIDATION.md", len(big), "districts")

if __name__ == "__main__":
    a = sys.argv[1:] or ["help"]; c, r = a[0], [x for x in a[1:] if x != "--all"]
    if c == "check": check()
    elif c == "build": build(r)
    elif c == "diff": diff(*r[:2])
    elif c == "validate": sys.exit(0 if validate(*r[:1]) else 1)
    elif c == "publish": publish()
    elif c == "rollback" and r: rollback(r[0])
    elif c == "list": print(*(sorted(p.name for p in OLD.iterdir()) if OLD.exists() else ["none"]), sep="\n")
    elif c == "report": report()
    else: print(__doc__)
