"""Adds the race tracks from 02b to the road network. They are drawn and can be driven, but they are no public roads.

Every edge carries the flag RACEWAY, plus PRIVATE and CLOSED. CLOSED keeps it out of the routing graph, PRIVATE keeps
traffic and people away. Raceways get their own nodes, so nothing joins them to a street. Edges go behind all roads,
so no road gets a new number. A width without a tag is an estimate and carries the confidence bit for it."""
import importlib, json, pickle
import numpy as np
from config import BUILD, RAW, ROOT
from geo import to_local
import shapely
net04 = importlib.import_module("04_build_network")

ONEWAY, BRIDGE, PRIVATE, RACEWAY, CLOSED = 1, 4, 32, 512, 1 << 15
SERVICE, STEP = 8, 350.0
WIDTH, PIT = 12.0, 8.0          # estimates for a circuit and a pit lane without a width tag

def strip(net):
    """Removes the raceways of an earlier run."""
    n = next((i for i, e in enumerate(net["E"]) if e["f"] & RACEWAY), len(net["E"])); del net["E"][n:]
    net["node_xy"] = net["node_xy"][:net.get("road_nodes", len(net["node_xy"]))]; net["road_nodes"] = len(net["node_xy"])
    return net

def add(net, ways):
    """One edge per piece between two junctions of the track, at most 350 m long. Returns the circuits for the manifest."""
    E, xy, names = net["E"], [tuple(p) for p in net["node_xy"]], net["names"]; at, use, rows = {}, {}, []
    for w in ways:
        for n in w["nodes"][:-1] if w["nodes"][0] == w["nodes"][-1] else w["nodes"]: use[n] = use.get(n, 0) + 1
    def node(k, p):
        if k not in at: at[k] = len(xy); xy.append(tuple(p))
        return at[k]
    for w in ways:
        t, N = w["tags"], w["nodes"]; P = shapely.get_coordinates(to_local(shapely.LineString(w["P"]))); ring = N[0] == N[-1]
        nm = net04.names_from(t); pit = "pit" in nm[0].lower() or t.get("service") == "pit_lane" or t.get("raceway") == "pit_lane"
        if any(nm) and nm not in names: names.append(nm)
        wide = net04.num(t.get("width")); back = t.get("oneway") == "-1"; way = back or t.get("oneway") in ("yes", "1", "true")
        S, src = net04.smooth(P, P[-2] if ring else None, P[1] if ring else None); s = np.r_[0, np.cumsum(np.hypot(*np.diff(S, axis=0).T))]
        cuts = {0: N[0], len(S) - 1: N[-1]}
        for i, n in enumerate(N[1:-1], 1):
            if use[n] > 1: cuts[int(np.argmin(np.abs(src - i)))] = n
        k = sorted(cuts)
        for a, b in zip(k, k[1:]):
            m = int((s[b] - s[a]) // STEP) + 1
            for j in range(1, m):
                c = int(np.argmin(np.abs(s - s[a] - (s[b] - s[a]) * j / m)))
                if c not in cuts and a < c < b: cuts[c] = (w["id"], c)
        k = sorted(cuts); ids = []
        for a, b in zip(k, k[1:]):
            Q = S[a:b + 1].copy(); A, B = node(cuts[a], Q[0]), node(cuts[b], Q[-1])
            if back: Q = Q[::-1]; A, B = B, A
            f = RACEWAY | PRIVATE | CLOSED | (ONEWAY if way else 0)
            E.append(dict(id=len(E), a=A, b=B, c=SERVICE, f=f, l=(1, 0) if way else (1, 1), lw=(wide or (PIT if pit else WIDTH)) / (1 if way else 2), s=140, n=names.index(nm) if any(nm) else -1, P=Q, o=np.zeros(len(Q)), tl=None, tb=None,
                          cf=1 | 2 | (0 if wide else 4), lev=0, seg=-1, src=f"w{w['id']}@{w['ver']}", date=w["date"], rev=back, sign=([], [], []), jref="", closed=True)); ids.append(len(E) - 1)
        rows.append(dict(osm=w["id"], name=nm[0], ar=nm[1], pit=pit, oneway=way, width=wide or (PIT if pit else WIDTH), width_estimated=not wide, ring=ring, length=round(float(s[-1])), edges=ids[::-1] if back else ids))
    net["node_xy"] = np.array(xy); net["raceways"] = rows
    return rows

def main():
    keep = json.loads((ROOT / "data" / "raceways.json").read_text(encoding="utf8"))["keep"]
    ways = {w["id"]: w for w in json.loads((RAW / "raceways.json").read_text(encoding="utf8"))}; lost = [i for i in keep if i not in ways]
    if lost: raise SystemExit(f"raceways without a way in the planet file: {lost}")
    net = strip(pickle.load(open(BUILD / "net.pkl", "rb"))); n = len(net["E"])
    for r in add(net, [ways[i] for i in keep]): print(r)
    pickle.dump(net, open(BUILD / "net.pkl", "wb")); print(len(net["E"]) - n, "raceway edges behind", n, "roads")

if __name__ == "__main__": main()
