"""Line up ramps with lanes.

Source maps draw every road as one centre line, so a ramp starts in the middle of
the highway. Real ramps leave from, and join, the outer lane. This step moves the
first metres of each branch sideways until its own line has moved far enough.
Lane counts decide the distance. Topology, ids and the far end stay the same."""
import pickle, math, collections, sys
import numpy as np, shapely
from config import BUILD
from grade import RAMP, fit
ONEWAY, LINK, TUNNEL, ROUND = 1, 2, 8, 16; REACH = 170.0

def main():
    net = pickle.load(open(BUILD / "net.pkl", "rb")); E = net["E"]; nxy = net["node_xy"]
    if net.get("aligned"):
        for i, (p, o) in net["aligned"].items(): E[i]["P"], E[i]["o"] = p, o
        nxy[:] = net["nxy0"]
    keep = {}; net["nxy0"] = nxy.copy()
    out, inn, deg = collections.defaultdict(list), collections.defaultdict(list), collections.Counter()
    for e in E:
        if e["c"] > 8: continue
        deg[e["a"]] += 1; deg[e["b"]] += 1; out[e["a"]].append(e["id"]); inn[e["b"]].append(e["id"])
        if not e["f"] & ONEWAY: out[e["b"]].append(~e["id"]); inn[e["a"]].append(~e["id"])
    # An arc is an edge id, or ~id when it runs against the digitised direction.
    pts = lambda a: E[a]["P"] if a >= 0 else E[~a]["P"][::-1]
    ed = lambda a: E[a if a >= 0 else ~a]
    def hd(P, end=False):
        Q = P[::-1] if end else P; c = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]; k = min(len(Q) - 1, int(np.searchsorted(c, 18))); d = Q[k] - Q[0]; d = -d if end else d
        return math.atan2(d[1], d[0])
    wrap = lambda a: (a + math.pi) % (2 * math.pi) - math.pi
    def chain(a, fwd, reach, through):
        """Follow a road from its split. through=True follows the straightest road past junctions."""
        c = [a]; L = np.hypot(*np.diff(pts(a), axis=0).T).sum()
        while L < reach and len(c) < 40:
            e = ed(c[-1]); n = (e["b"] if c[-1] >= 0 else e["a"]) if fwd else (e["a"] if c[-1] >= 0 else e["b"]); nx = [q for q in (out if fwd else inn)[n] if ed(q)["id"] != e["id"] and ed(q)["id"] not in {ed(z)["id"] for z in c}]
            if not nx or (not through and deg[n] != 2): break
            h = hd(pts(c[-1]), fwd); g = min(nx, key=lambda q: abs(wrap(hd(pts(q), not fwd) - h)) + (.5 if (ed(q)["f"] ^ e["f"]) & LINK else 0))
            if abs(wrap(hd(pts(g), not fwd) - h)) > .9: break
            c.append(g); L += np.hypot(*np.diff(pts(g), axis=0).T).sum()
        return c, L
    lanes = lambda e: max(1, sum(e["l"])); moves = []; levels = []; stat = collections.Counter()
    def split(n, trunk, br, fwd):
        t = ed(trunk); ht = hd(pts(trunk), fwd)
        br = [q for q in br if ed(q)["id"] != t["id"] and ed(q)["f"] & ONEWAY and not ed(q)["f"] & ROUND and ed(q)["c"] < 8 and abs(wrap(hd(pts(q), not fwd) - ht)) < .8]
        if len(br) != 2: return
        # Left to right as the driver sees them.
        a, b = br; s = side(a, b, fwd)
        if s is None: return
        L, R = (a, b) if s else (b, a); T = [(lanes(t) - lanes(ed(q))) / 2 * t["lw"] for q in (L, R)]; lk = [bool(ed(q)["f"] & LINK) or ed(q)["c"] > t["c"] + 1 for q in (L, R)]
        if not t["f"] & ONEWAY: T[0] = 0
        if lk[0] != lk[1]: T[0 if lk[1] else 1] = 0
        elif not t["f"] & ONEWAY: return
        T = [max(0., v) for v in T]
        for i, q in enumerate((L, R)):
            if lk[0] != lk[1] and not lk[i]: continue
            c, ln = chain(q, fwd, 420, False); o, _ = chain((R, L)[i], fwd, 650, True); levels.append((c, fwd, ln, o))
        if sum(T) < .5: return
        for i, q in enumerate((L, R)):
            if T[i] < .3: continue
            c, ln = chain(q, fwd, REACH, False); o, _ = chain((R, L)[i], fwd, REACH * 1.6, True); moves.append((c, fwd, min(REACH, ln * .6), T, i, o)); stat["left" if i == 0 else "right"] += 1
    def side(a, b, fwd):
        """True when a lies left of b, judged where the two have separated."""
        A, B = pts(a), pts(b)
        if not fwd: A, B = A[::-1], B[::-1]
        la, lb = shapely.LineString(A), shapely.LineString(B); m = min(la.length, lb.length, 60)
        if m < 3: return None
        for d in (m, m * .5):
            p, q = la.interpolate(d), lb.interpolate(d); d0 = (B[0] + 0); u = np.array([(p.x + q.x) / 2, (p.y + q.y) / 2]) - d0; v = np.array([p.x - q.x, p.y - q.y])
            if np.hypot(*v) < .3: continue
            cr = u[0] * v[1] - u[1] * v[0]  # a relative to b, seen walking away from the node
            return cr > 0 if fwd else cr < 0
        return None
    for n in range(len(nxy)):
        if deg[n] < 3 or deg[n] > 5: continue
        O, I = out[n], inn[n]
        for t in I:
            if ed(t)["c"] < 8: split(n, t, O, True)
        for t in O:
            if ed(t)["c"] < 8: split(n, t, I, False)
    print("branches to align", dict(stat), flush=True)
    done = 0; mx = []
    P0 = {}
    for c, fwd, Lm, T, i, o in moves:
        if Lm < 12: stat["short"] += 1; continue
        seq = [pts(q) if fwd else pts(q)[::-1] for q in o]; ref = shapely.LineString(np.vstack([P0.get(ed(q)["id"], None) if False else s for q, s in zip(o, seq)])); s0 = 0.
        for q in c:
            e = ed(q); id_ = e["id"]
            if id_ not in keep: keep[id_] = (e["P"].copy(), e["o"].copy())
            P, h = e["P"], e["o"]; flip = (q < 0) == fwd  # walk away from the split
            if flip: P, h = P[::-1], h[::-1]
            cum = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
            if s0 >= Lm: break
            stop = min(cum[-1], Lm - s0); extra = np.linspace(0, stop, max(2, int(stop / 6) + 1)); s = np.unique(np.round(np.r_[cum, extra], 3)); s = s[np.r_[True, np.diff(s) > .4]]; s[-1] = cum[-1]
            Q = np.c_[np.interp(s, cum, P[:, 0]), np.interp(s, cum, P[:, 1])]; H = np.interp(s, cum, h); d = np.gradient(Q, axis=0) if len(Q) > 1 else np.array([[1, 0]]); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]
            u = np.clip((s + s0) / Lm, 0, 1); w = np.where(u < .45, 1, .5 + .5 * np.cos((u - .45) / .55 * math.pi)); sep = ref.distance(shapely.points(Q)); x = sum(T) * w - sep; off = .5 * (x + np.sqrt(x * x + .5)) * T[i] / sum(T) * w
            off[(s + s0) >= Lm] = 0; r = (1 if i == 1 else -1) * (1 if fwd else -1); Q = Q + np.c_[d[:, 1], -d[:, 0]] * (off * r)[:, None]; mx.append(off.max())
            if flip: Q, H = Q[::-1], H[::-1]
            e["P"], e["o"] = Q, H; s0 += cum[-1]; done += 1
            if s0 < Lm and q != c[-1]: far = (e["b"] if q >= 0 else e["a"]) if fwd else (e["a"] if q >= 0 else e["b"]); nxy[far] = Q[-1] if not flip else Q[0]
    # A ramp stays level with the road beside it until the two are clear of each other.
    half = lambda e: e["lw"] * lanes(e) / 2 + (1.6 if e["c"] < 2 and not e["f"] & LINK else .6); flat_n = steep = 0
    over = collections.defaultdict(list)
    for u, l, x, y in net.get("over", ()): over[u].append((x, y, half(E[l]) + 6, 0)); over[l].append((x, y, half(E[u]) + 6, 1))
    def held(c, X):
        """Which points of a chain lie on a crossing as the upper road, and which as the lower road or in a tunnel."""
        m = [np.zeros(len(X), bool), np.concatenate([np.full(len(pts(q)), bool(ed(q)["f"] & TUNNEL and ed(q)["lev"] < 0)) for q in c])]
        for q in c:
            for x, y, r, k in over.get(ed(q)["id"], ()): d = np.hypot(X[:, 0] - x, X[:, 1] - y); m[k] |= d <= max(r, d.min() + .01)
        return m
    for c, fwd, ln, o in levels:
        rp = np.vstack([pts(q) if fwd else pts(q)[::-1] for q in o]); ro = np.concatenate([(ed(q)["o"] if q >= 0 else ed(q)["o"][::-1])[:: 1 if fwd else -1] for q in o]); ref = shapely.LineString(rp); rc = np.r_[0, np.cumsum(np.hypot(*np.diff(rp, axis=0).T))]
        S, X, O, W, s0 = [], [], [], [], 0.
        for q in c:
            e = ed(q); P, h = e["P"], e["o"]
            if (q < 0) == fwd: P, h = P[::-1], h[::-1]
            cum = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; S.append(cum + s0); X.append(P); O.append(h); W.append(np.full(len(P), half(e))); s0 += cum[-1]
        S, X, O, W = np.concatenate(S), np.vstack(X), np.concatenate(O), np.concatenate(W); pt = shapely.points(X); sep = ref.distance(pt); at = ref.project(pt); mo = np.interp(at, rc, ro); hm = half(ed(o[0])); lap = (sep < W + hm) & (at < rc[-1] - 1)
        if not lap[0]: continue
        k = len(lap) - 1 if lap.all() else int(np.argmin(lap)) - 1
        if np.abs(O[:k + 1] - mo[:k + 1]).max() < .25: continue
        if k >= len(S) - 2: steep += 1; continue
        want = np.where(np.arange(len(S)) <= k, mo, np.clip(O, mo[k] - RAMP * np.maximum(S - S[k], 0), mo[k] + RAMP * np.maximum(S - S[k], 0)))
        # Three places keep their height: both ends, a tunnel that would rise, and a crossing that would lose its clear height.
        up, low = held(c, X); hold = (low & (want > O + .3)) | (up & (want < O - .3)); hold[[0, -1]] = True; N = fit(S, want, hold, O)
        if N is None: steep += 1; continue
        j = 0; flat_n += 1
        for q in c:
            e = ed(q)
            if e["id"] not in keep: keep[e["id"]] = (e["P"].copy(), e["o"].copy())
            m = len(e["P"]); v = N[j:j + m].copy(); j += m; e["o"] = v[::-1] if (q < 0) == fwd else v
    print("ramps levelled", flat_n, "too short to level", steep)
    # Shared degree-2 ends must meet exactly.
    gap = [float(np.hypot(*(E[i]["P"][0] - E[j]["P"][-1]))) for n in range(len(nxy)) if deg[n] == 2 for i in out[n] if i >= 0 and i in keep for j in inn[n] if j >= 0 and j in keep and i != j]
    net["aligned"] = keep; pickle.dump(net, open(BUILD / "net.pkl", "wb"))
    print("edges moved", done, "short", stat["short"], "largest shift", round(max(mx), 1), "mean", round(float(np.mean(mx)), 1), "largest gap", round(max(gap or [0]), 2), "over 0.5 m:", sum(g > .5 for g in gap), "of", len(gap))
if __name__ == "__main__": main()
