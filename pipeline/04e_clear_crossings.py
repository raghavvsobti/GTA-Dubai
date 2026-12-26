"""Give room to crossings where one road passes too low over another.

Step 04 raises every deck on its own and lets the height run out along the roads. Where two pairs of roads
cross each other within a few metres, one raise takes the room of the next, and the ramps are too short.
This step looks at such places as a whole: all heights within REACH metres move together, by as little as
possible, until every crossing has its room. No road gets steeper than LIMIT, roads side by side stay level,
and no other crossing gets lower than it was. Run after 04d."""
import collections, heapq, pickle, sys
import numpy as np, shapely
from scipy.optimize import linprog
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree
from config import BUILD
from grade import LIMIT

LOW, WANT, FULL, REACH = 5.0, 5.5, 6.6, 700.0   # repair below LOW, aim for WANT, better FULL
EASY = .085
LEVEL = .25     # largest step between two roads side by side
CF_ELEV, LINK, RACEWAY = 16, 2, 512

def place(P, x, y):
    """Index and weight of the point of a road next to (x, y)."""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; d = shapely.LineString(P).project(shapely.Point(x, y))
    i = min(max(int(np.searchsorted(s, d)) - 1, 0), len(P) - 2); t = 0. if s[i + 1] <= s[i] else (d - s[i]) / (s[i + 1] - s[i]); return i, min(max(t, 0.), 1.)
height = lambda e, x, y: (lambda i, t: float(e["o"][i] * (1 - t) + e["o"][i + 1] * t))(*place(e["P"], x, y))
half = lambda e: e["lw"] * sum(e["l"]) / 2

def crossings(E, ids):
    """(upper, lower, x, y) of all roads of `ids` that cross with a different level and share no node."""
    ids = np.array(sorted(ids)); L = np.array([shapely.LineString(E[i]["P"]) for i in ids], object); a, b = shapely.STRtree(L).query(L, predicate="crosses"); out = []
    for p, q in zip(a, b):
        u, l = E[ids[p]], E[ids[q]]
        if u["lev"] <= l["lev"] or {u["a"], u["b"]} & {l["a"], l["b"]}: continue
        out += [(u["id"], l["id"], c.x, c.y) for c in shapely.get_parts(shapely.intersection(L[p], L[q])) if c.geom_type == "Point"]
    return out

def reach(E, inc, seeds, far):
    """Points (edge, index) within `far` metres of the seeds along the roads."""
    best = {}; h = [(0., s) for s in seeds]
    while h:
        d, v = heapq.heappop(h)
        if v in best or d > far: continue
        best[v] = d; i, k = v; P = E[i]["P"]
        for j in (k - 1, k + 1):
            if 0 <= j < len(P): heapq.heappush(h, (d + float(np.hypot(*(P[j] - P[k]))), (i, j)))
        for n, end in ((E[i]["a"], 0), (E[i]["b"], len(P) - 1)):
            if k == end:
                for q in inc[n]:
                    if E[q]["a"] == n: heapq.heappush(h, (d, (q, 0)))
                    if E[q]["b"] == n: heapq.heappush(h, (d, (q, len(E[q]["P"]) - 1)))
    return best

def solve(E, inc, bad, far=REACH):
    """New heights {edge: array} around the crossings `bad`, or None."""
    free = reach(E, inc, [(i, place(E[i]["P"], x, y)[0]) for u, l, x, y in bad for i in (u, l)], far); ids = {i for i, _ in free}
    num, z0, xy, own = {}, [], [], []
    def var(i, k):
        if (i, k) not in num: num[i, k] = len(z0); z0.append(float(E[i]["o"][k])); xy.append(E[i]["P"][k]); own.append(i)
        return num[i, k]
    for i in sorted(ids):
        for k in range(len(E[i]["P"])): var(i, k)
    n = len(z0); z = np.array(z0); XY = np.array(xy); own = np.array(own); lock = np.array([v not in free for v in num])
    rows, rhs, cost, lo, hi = [], [], [], [], []; m = n
    def extra(c, top=None): # a helper variable >= 0
        nonlocal m
        cost.append(c); lo.append(0.); hi.append(top); m += 1; return m - 1
    def le(t, b): rows.append(t); rhs.append(b)
    # The points of one node have one height, or keep the small gap they have.
    ends = collections.defaultdict(list)
    for i in ids: ends[E[i]["a"]].append(var(i, 0)); ends[E[i]["b"]].append(var(i, len(E[i]["P"]) - 1))
    for v in ends.values():
        for q in v[1:]: g = abs(z[q] - z[v[0]]); g = 0 if g < .02 else g; le([(q, 1), (v[0], -1)], g); le([(q, -1), (v[0], 1)], g)
    # Grade: EASY is free, more costs, LIMIT is the end. A kink costs too.
    for i in ids:
        P = E[i]["P"]; d = np.maximum(np.hypot(*np.diff(P, axis=0).T), .01)
        for k in range(len(d)):
            a, b = var(i, k), var(i, k + 1); now = abs(z[b] - z[a]) / d[k]; g = max(LIMIT - .002, now); s = extra(4., max(g - EASY, 0) * d[k])
            le([(b, 1), (a, -1), (s, -1)], EASY * d[k]); le([(a, 1), (b, -1), (s, -1)], EASY * d[k])
            if k: c, w = var(i, k - 1), extra(6.); f, h = 1 / d[k], 1 / d[k - 1]; le([(b, f), (a, -f - h), (c, h), (w, -1)], 0); le([(b, -f), (a, f + h), (c, -h), (w, -1)], 0)
    # Roads side by side stay level. Roads above each other keep their room.
    with_next = lambda i: {i, *inc[E[i]["a"]], *inc[E[i]["b"]]}; apart = collections.defaultdict(list)   # at a low crossing two roads are close in height by mistake
    for u, l, x, y in bad:
        for i in with_next(u):
            for j in with_next(l): apart[i, j].append((x, y)); apart[j, i].append((x, y))
    T = cKDTree(XY); lines = {i: shapely.LineString(E[i]["P"]) for i in ids}
    for i, j in {(int(own[a]), int(own[b])) for a, b in T.query_pairs(16.) if own[a] != own[b]} | {(int(own[b]), int(own[a])) for a, b in T.query_pairs(16.) if own[a] != own[b]}:
        w = half(E[i]) + half(E[j]) + .6; spots = [] if {E[i]["a"], E[i]["b"]} & {E[j]["a"], E[j]["b"]} else apart.get((i, j), [])
        for k, d in enumerate(shapely.distance(lines[j], shapely.points(E[i]["P"]))):
            if d > w or any(np.hypot(E[i]["P"][k][0] - x, E[i]["P"][k][1] - y) < 60 for x, y in spots): continue
            q, t = place(E[j]["P"], *E[i]["P"][k]); a, b, c = var(i, k), var(j, q), var(j, q + 1); g = z[a] - z[b] * (1 - t) - z[c] * t
            if abs(g) < 1: g = max(abs(g), LEVEL); le([(a, 1), (b, t - 1), (c, -t)], g); le([(a, -1), (b, 1 - t), (c, t)], g)
    cr = crossings(E, ids)
    for u, l, x, y in cr:
        (i, s), (j, t) = place(E[u]["P"], x, y), place(E[l]["P"], x, y); up = [(var(u, i), 1 - s), (var(u, i + 1), s)]; dn = [(var(l, j), 1 - t), (var(l, j + 1), t)]
        now = height(E[u], x, y) - height(E[l], x, y); neg = [(v, -w) for v, w in up] + dn
        if now >= LOW: le(neg, -min(now, 7.6 if E[l]["c"] < 2 and not E[l]["f"] & LINK else FULL)); continue
        a, b = extra(3000.), extra(40.); le(neg + [(a, -1)], -WANT); le(neg + [(b, -1)], -FULL)
    dev = [extra(.05) for _ in range(n)]
    for k in range(n): le([(k, 1), (dev[k], -1)], z[k]); le([(k, -1), (dev[k], -1)], -z[k])
    r = np.repeat(np.arange(len(rows)), [len(t) for t in rows]); c = np.array([v for t in rows for v, _ in t]); w = np.array([q for t in rows for _, q in t])
    bounds = [(z[k], z[k]) if lock[k] else (min(z[k], 0.) - 3, 40.) for k in range(n)] + list(zip(lo, hi))
    # A road at ground level does not sink. A tunnel sinks where it helps.
    for (i, k), v in num.items():
        if not lock[v] and E[i]["lev"] >= 0: bounds[v] = (min(z[v], 0.), 40.)
    R = linprog(np.r_[np.zeros(n), cost], coo_matrix((w, (r, c)), shape=(len(rows), m)).tocsr(), np.array(rhs) + 1e-7, bounds=bounds, method="highs")
    if R.status: print("no solution", R.message); return None
    return {i: R.x[[var(i, k) for k in range(len(E[i]["P"]))]] for i in ids}

def repair(E):
    """Repairs all low crossings. Returns the edges with a new height and what is left: [(upper, lower, x, y, before, after)]."""
    inc = collections.defaultdict(list)
    for e in E: inc[e["a"]].append(e["id"]); inc[e["b"]].append(e["id"])
    room = lambda c: height(E[c[0]], c[2], c[3]) - height(E[c[1]], c[2], c[3])
    low = [c for c in crossings(E, [e["id"] for e in E if not e["f"] & RACEWAY]) if room(c) < LOW]; todo, done, changed = list(low), [], set()
    while todo:
        g = [todo.pop()]; k = 0   # crossings close to each other are one place
        while k < len(g):
            for c in [c for c in todo if np.hypot(c[2] - g[k][2], c[3] - g[k][3]) < REACH]: g.append(c); todo.remove(c)
            k += 1
        before = [room(c) for c in g]; new = solve(E, inc, g)
        if new:
            for i, o in new.items():
                if np.abs(o - E[i]["o"]).max() > .02: E[i]["o"] = o; E[i]["cf"] |= CF_ELEV; changed.add(i)
        done += [(*c, round(b, 2), round(room(c), 2)) for c, b in zip(g, before)]
    return changed, done

def main():
    net = pickle.load(open(BUILD / "net.pkl", "rb")); changed, done = repair(net["E"])
    for r in done: print("crossing", r)
    print("roads with a new height", len(changed), "| crossings under", LOW, "m before", len(done), "after", sum(r[5] < LOW for r in done))
    if "--dry" not in sys.argv: pickle.dump(net, open(BUILD / "net.pkl", "wb"))
if __name__ == "__main__": main()
