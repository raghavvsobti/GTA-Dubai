"""Keep room for the median of Sheikh Zayed Road.

A corrected lane count widens a carriageway on both sides of its centre line, so the
paved edges of the two directions can meet. This step moves both carriageways apart,
half of the missing width each, until ROOM metres lie between them, over smooth
transitions. Ramps beside them move along. Room and transitions are estimates: rails,
fence and lamps of the pictures 1695811929 and 1834524361 need about that much."""
import json, pickle, collections
import numpy as np, shapely
from scipy.ndimage import maximum_filter1d, gaussian_filter1d
from config import BUILD, ROOT
LINK, TUNNEL = 2, 8; ROOM, SHOULDER, STEP = 1.5, 2.2, 5.0

def main():
    net = pickle.load(open(BUILD / "net.pkl", "rb")); E, nxy, names = net["E"], net["node_xy"], net["names"]
    if net.get("medians"):
        for i, P in net["medians"][0].items(): E[i]["P"] = P
        nxy[:] = net["medians"][1]
    axis = shapely.LineString(json.loads((ROOT / "data" / "roadside" / "szr.json").read_text())["axis"]); shapely.prepare(axis); A = np.asarray(axis.coords); T = np.diff(A, axis=0); C = np.r_[0, np.cumsum(np.hypot(*T.T))]; T /= np.hypot(*T.T)[:, None]
    def frame(P):
        s = shapely.line_locate_point(axis, shapely.points(P)); i = np.clip(np.searchsorted(C, s, "right") - 1, 0, len(T) - 1); t = T[i]; q = np.asarray([p.coords[0] for p in shapely.line_interpolate_point(axis, s)]); d = P - q; return s, t[:, 0] * d[:, 1] - t[:, 1] * d[:, 0], t
    main_ = collections.defaultdict(list)
    for e in E:
        if e["c"] or e["f"] & LINK or not e["f"] & 1: continue
        P = np.asarray(e["P"], float)[:, :2]
        if not shapely.dwithin(axis, shapely.Point(P[len(P) // 2]), 70): continue
        s, l, t = frame(P); h = (P[-1] - P[0]) @ t[0]
        if s.max() <= 0 or s.min() >= C[-1] or abs(h) < .8 * np.hypot(*(P[-1] - P[0])): continue
        main_["S" if h > 0 else "N"].append((e, s, l))
    grid = np.arange(0, C[-1], STEP); inner = {}
    for d, sg in (("S", 1), ("N", -1)):
        v = np.full(len(grid), np.nan)
        for e, s, l in main_[d]:
            if e["f"] & TUNNEL: continue
            o = np.argsort(s); m = (grid >= s.min()) & (grid <= s.max()); x = np.interp(grid[m], s[o], l[o]) + sg * (e["l"][0] * e["lw"] / 2 + SHOULDER); v[m] = np.where(np.isnan(v[m]), x, np.fmax(v[m], x) if sg > 0 else np.fmin(v[m], x))
        inner[d] = v
    k0 = json.loads((ROOT / "data" / "roadside" / "szr.json").read_text())["start"]; gap = inner["N"] - inner["S"]; need = np.where(np.isnan(gap) | (grid < (.2 - k0) * 1000), 0, np.clip(ROOM - gap, 0, 6)) / 2; D = gaussian_filter1d(maximum_filter1d(need, 41), 8)
    def shift(P, sg):
        """Away from the median, full on the carriageway, fading out from 30 to 80 m beside it."""
        s, l, t = frame(P); w = np.clip((80 - np.abs(l)) / 50, 0, 1) * np.interp(s, grid, D) * ((s > 0) & (s < C[-1])); return P + np.stack([t[:, 1], -t[:, 0]], 1) * (sg * w)[:, None]
    at = collections.defaultdict(list)
    for e in E:
        if e["c"] < 9: at[e["a"]].append(e); at[e["b"]].append(e)
    side = {e["id"]: sg for d, sg in (("S", 1), ("N", -1)) for e, _, _ in main_[d]}; todo = list(side)
    while todo:  # ramps that hang on a carriageway go along
        e = E[todo.pop()]
        for n in (e["a"], e["b"]):
            for q in at[n]:
                if q["id"] in side or not (q["f"] & LINK or q["c"] == 0) or not shapely.dwithin(axis, shapely.Point(np.asarray(nxy[n])[:2]), 80): continue
                side[q["id"]] = side[e["id"]]; todo.append(q["id"])
    old, was, node = {}, nxy.copy(), {}
    for i, sg in side.items():
        for n in (E[i]["a"], E[i]["b"]):
            p = np.asarray(was[n], float)[None, :2]; q = shift(p, sg)[0] - p[0]
            if np.hypot(*q) > .01 and n not in node: node[n] = q
    for e in {q["id"]: q for n in node for q in at[n]}.values():
        P = np.asarray(e["P"], float); Q = P.copy(); c = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]; L = c[-1] or 1; R = max(min(L, 80.), 1e-6)
        if e["id"] in side: Q[:, :2] = shift(P[:, :2], side[e["id"]])
        for n, u in ((e["a"], c), (e["b"], L - c)):  # ends meet their nodes
            k = 0 if n == e["a"] and u is c else -1; Q[:, :2] += np.clip(1 - u / R, 0, 1)[:, None] * (np.asarray(nxy[n], float)[:2] * 0 + P[k, :2] + node.get(n, np.zeros(2)) - Q[k, :2])
        if np.abs(Q - P).max() > .005: old[e["id"]] = e["P"]; e["P"] = Q.astype(e["P"].dtype)
    for e in side:  # long pieces without a moved end
        if e not in old and D.max() > 0:
            P = np.asarray(E[e]["P"], float); Q = P.copy(); Q[:, :2] = shift(P[:, :2], side[e])
            if np.abs(Q - P).max() > .005: old[e] = E[e]["P"]; E[e]["P"] = Q.astype(E[e]["P"].dtype)
    for n, q in node.items(): nxy[n][:2] = was[n][:2] + q
    net["medians"] = (old, was); pickle.dump(net, open(BUILD / "net.pkl", "wb"), protocol=5)
    k = k0; on = D > .1; print("edges moved", len(old), "nodes", len(node), "largest", round(float(D.max()), 2), "m; median under", ROOM, "m before on", round(float((gap < ROOM).sum() * STEP / 1000), 2), "km")
    print("km", [(round(float(k + grid[a] / 1000), 2), round(float(k + grid[b - 1] / 1000), 2)) for a, b in zip(*(np.flatnonzero(np.diff(np.r_[0, on, 0]) == v) for v in (1, -1)))])
main()
