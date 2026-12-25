"""Lift bridges over navigable water to their real clearance.

Step 04 estimates heights from the order of the layers, so every deck stands about
6.6 m high. data/bridges.json holds the clearance of bridges where a source names it.
The deck gets that height over the water, and the ramps follow with an even grade.
Run after 04b. It keeps the old heights, so a second run starts from the same state."""
import heapq, json, math, pickle, sys
from collections import defaultdict
import numpy as np, pyarrow.parquet as pq, shapely
from config import BUILD, RAW, ROOT
from geo import Terrain, to_local
BRIDGE, TUNNEL, CF_ELEV, DECK, GRADE = 4, 8, 16, 1.4, .045

def main():
    net = pickle.load(open(BUILD / "net.pkl", "rb")); E, names = net["E"], net["names"]; ter = Terrain()
    for i, o in net.get("lifted", {}).items(): E[i]["o"] = o
    rows = json.loads((ROOT / "data" / "bridges.json").read_text()); name = lambda e: names[e["n"]][0] if e["n"] >= 0 else ""
    def ground(P):
        X = np.clip((P[:, 0] - ter.x0) / ter.s, 0, ter.h.shape[1] - 1.001); Y = np.clip((P[:, 1] - ter.y0) / ter.s, 0, ter.h.shape[0] - 1.001); i, j = X.astype(int), Y.astype(int); u, v = X - i, Y - j; h = ter.h
        return (h[j, i] * (1 - u) + h[j, i + 1] * u) * (1 - v) + (h[j + 1, i] * (1 - u) + h[j + 1, i + 1] * u) * v
    t = pq.read_table(RAW / "water.parquet", columns=["geometry"]); g = to_local(shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False))); g = g[shapely.get_dimensions(g) == 2]; tree = shapely.STRtree(g)
    inc = defaultdict(list)
    for e in E: inc[e["a"]].append(e["id"]); inc[e["b"]].append(e["id"])
    seeds, stat = {}, {}
    for r in rows:
        n = 0
        for e in E:
            if not e["f"] & BRIDGE or e["lev"] <= 0 or e["c"] > 8: continue
            P = e["P"]; c = P.mean(0); b = r.get("box")
            if b and not (b[0] <= c[0] <= b[2] and b[1] <= c[1] <= b[3]) or r.get("road") and not name(e).startswith(r["road"]): continue
            k = tree.query(shapely.LineString(P), predicate="intersects")
            if r["id"].startswith("canal") and not b and not (-7500 < c[0] < -4800 and -6800 < c[1] < -4500): continue
            W = shapely.make_valid(shapely.union_all(shapely.make_valid(g[k]))) if len(k) else None
            if W is None: continue
            pts = shapely.points(P); on = shapely.intersects(W, pts)
            # The middle of the crossing counts. A pool or a wet edge beside the ramp does not.
            if shapely.length(shapely.intersection(W, shapely.LineString(P))) < 25: continue
            for m in np.nonzero(on)[0]: v = (e["id"], int(m)); seeds[v] = max(seeds.get(v, 0), .6 + r["clear"] + DECK); n += 1
        stat[r["id"]] = n
    # Heights spread along the roads as a cone: every metre of road takes GRADE metres off.
    G = {i: ground(E[i]["P"]) for i in {i for i, _ in seeds}}; best = dict(seeds); h = [(-z, v) for v, z in seeds.items()]; heapq.heapify(h)
    def same(v):
        e = E[v[0]]; end = e["a"] if v[1] == 0 else e["b"] if v[1] == len(e["P"]) - 1 else None
        if end is None: return
        for i in inc[end]:
            if i != v[0]: q = E[i]; yield (i, 0) if q["a"] == end else (i, len(q["P"]) - 1)
    while h:
        z, v = heapq.heappop(h); z = -z; i, k = v
        if z < best[v] - 1e-9: continue
        if i not in G: G[i] = ground(E[i]["P"])
        if z <= G[i][k] + E[i]["o"][k] + .02 and v not in seeds: del best[v]; continue
        P = E[i]["P"]; nx = [(q, z) for q in same(v)] + [((i, j), z - GRADE * math.hypot(*(P[j] - P[k]))) for j in (k - 1, k + 1) if 0 <= j < len(P)]
        for q, w in nx:
            if E[q[0]]["f"] & TUNNEL: continue
            if w > best.get(q, -1e9) + 1e-6: best[q] = w; heapq.heappush(h, (-w, q))
    lifted, top = {}, 0
    for (i, k), z in best.items():
        e = E[i]; o = max(e["o"][k], z - G[i][k])
        if o > e["o"][k] + .02:
            if i not in lifted: lifted[i] = e["o"].copy(); e["o"] = e["o"].copy()
            e["o"][k] = o; e["cf"] |= CF_ELEV; top = max(top, o)
    net["lifted"] = lifted
    # Vertices that share a node share a height, or a step shows in the road.
    gap = 0
    for i in lifted:
        for k in (0, len(E[i]["P"]) - 1):
            for q in same((i, k)): gap = max(gap, abs(E[q[0]]["o"][q[1]] - E[i]["o"][k]))
    steep = max((np.abs(np.diff(E[i]["o"] + ground(E[i]["P"])) / np.maximum(np.hypot(*np.diff(E[i]["P"], axis=0).T), 1)).max(), i) for i in lifted)
    tiles = sorted({(int(x // 1000), int(y // 1000)) for i in lifted for x, y in E[i]["P"]})
    print("seeds", stat, "| roads lifted", len(lifted), "| highest", round(float(top), 1), "| largest step", round(float(gap), 2), "| steepest", [round(float(steep[0]) * 100, 1), steep[1]], "| tiles", len(tiles)); print(";".join(f"{a},{b}" for a, b in tiles))
    # A lifted road must not touch a road above it.
    ids = list(lifted); L = np.array([shapely.LineString(e["P"]) for e in E], object); T = shapely.STRtree(L); bad = []
    a, b = T.query(L[ids], predicate="crosses")
    for x, y in zip(a, b):
        p, q = E[ids[x]], E[y]
        if {p["a"], p["b"]} & {q["a"], q["b"]}: continue
        for c in shapely.get_parts(shapely.intersection(L[p["id"]], L[q["id"]])):
            if c.geom_type != "Point": continue
            zz = [np.interp(shapely.line_locate_point(L[s["id"]], c), np.r_[0, np.cumsum(np.hypot(*np.diff(s["P"], axis=0).T))], s["o"]) for s in (p, q)]
            if abs(zz[0] - zz[1]) < 4.5: bad.append((p["id"], q["id"], round(float(zz[0]), 1), round(float(zz[1]), 1), p["lev"], q["lev"]))
    print("crossings under 4.5 m", len(bad), bad[:20])
    if "--dry" not in sys.argv: pickle.dump(net, open(BUILD / "net.pkl", "wb"))
if __name__ == "__main__": main()
