"""Manual corrections on a small made-up network and on the live landmark list. Run: python tests/test_overrides.py"""
import copy, importlib, json, sys, tempfile
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(ROOT / "pipeline"))
import overrides as ov
index, net = importlib.import_module("06_build_index"), importlib.import_module("04_build_network")
ll = lambda x, y: list(ov._proj.transform(x, y, direction="INVERSE")); T = Path(tempfile.mkdtemp()); ov.BUILD = T

# Main road runs east through nodes 0, 1, 2, 3. A ramp leaves at node 2. Node 4 to 1 is a two-way side road from the south.
def edge(i, a, b, src, P, one=True, lanes=(2, 0), tl=None, link=False): return dict(id=i, a=a, b=b, src=src, P=np.array(P, float), f=(1 if one else 0) | (2 if link else 0), c=2, n=-1 if link else 0, l=lanes, tl=tl, tb=None, cf=1 | 2 | 4, s=60, lw=3.6)
def world():
    E = [edge(0, 0, 1, "w10@3", [(0, 0), (200, 0)]), edge(1, 1, 2, "w10@3", [(200, 0), (400, 0)]), edge(2, 2, 3, "w11@1", [(400, 0), (900, 0)]), edge(3, 2, 5, "w12@9", [(400, 0), (500, -80)], link=True), edge(4, 4, 1, "w13@2", [(200, -200), (200, 0)], one=False, lanes=(1, 1))]
    inc = {n: [e["id"] for e in E if n in (e["a"], e["b"])] for n in range(6)}; return E, inc
fix = lambda op, **k: dict(id=k.pop("id", op), op=op, author="t", date="2026-12-25", reason="test", evidence="test", **k)

# Roads: values change, lose the estimate mark, and arrows for another lane count go away. The way version does not matter.
E, inc = world(); E[2]["tl"] = "left|through"
n, stale = ov.apply_edges(E, [fix("edge.set", src="w11@77", near=ll(500, 0), set=dict(lanes=[3, 0], speed=80)), fix("edge.set", id="old", src="w999@1", near=ll(0, 0), set=dict(speed=50)), fix("edge.close", src="w12@9", near=ll(450, -40))])
assert n == 2 and E[2]["l"] == (3, 0) and E[2]["s"] == 80 and not E[2]["cf"] & 3 and E[2]["tl"] is None and E[3]["closed"] and [o["id"] for o, _ in stale] == ["old"]
E, _ = world(); E[3]["jref"] = ""; ov.apply_edges(E, [fix("edge.set", src="w12", near=ll(400, 0), set=dict(exit="54A"))]); assert E[3]["jref"] == "54A"
# A rule for a named road: estimates change, mapped limits only when their way is older than the date and still has the old value.
names = [("Main Road", "", "D1"), ("Side Road", "", "")]; near = ll(-10, -300) + ll(950, 300); rule = lambda **k: [fix("edge.set", road=dict(name="main road", ref="D1", box=near) | k, set=dict(speed=90))]
def rated():
    E, _ = world()
    for i, (n, c, cf, d) in enumerate(((0, 2, 2, "2026-12-01"), (0, 2, 0, "2024-05-01T00:00:00Z"), (0, 2, 0, "2026-12-01"), (0, 2, 2, "2024-05-01"), (1, 2, 2, "2024-05-01"))): E[i].update(n=n, c=c, cf=cf, date=d)
    return E  # piece 3 is a ramp
for road, want in ((dict(), [90, 60, 60, 60, 60]), (dict(before="2026-11-01"), [90, 90, 60, 60, 60]), (dict(before="2026-11-01", was=80), [90, 60, 60, 60, 60]), (dict(box=ll(450, -300) + ll(950, 300)), [60] * 5)):
    E = rated(); _, stale = ov.apply_edges(E, rule(**road), names); assert [e["s"] for e in E] == want and not stale, (road, [e["s"] for e in E])
E = rated(); ov.apply_edges(E, rule(), names); assert not E[0]["cf"] & 2
E = rated(); E[0]["c"] = 4; ov.apply_edges(E, rule(), names); assert E[0]["s"] == 60
E = rated(); ov.apply_edges(E, [fix("edge.set", id="one", src="w10", near=ll(100, 0), set=dict(speed=50))] + rule(), names); assert E[0]["s"] == 50
for road in (dict(name="Gone Road"), dict(ref="D2"), dict(box=ll(2000, 0) + ll(3000, 100))): assert len(ov.apply_edges(rated(), rule(**road), names)[1]) == 1
bans, stale = ov.add_bans(E, [fix("ban.add", src="w10", near=ll(390, 0), to_src="w12"), fix("ban.add", id="apart", src="w13", near=ll(200, -100), to_src="w12"), fix("ban.add", id="gone", src="w10", near=ll(0, 0), to_src="w77")])
assert bans == [(1, 2, 3)] and [o["id"] for o, _ in stale] == ["apart", "gone"]

# A direction sign 350 m before the fork faces west, so eastbound drivers read it. It goes to the road that ends at the fork.
E, inc = world(); board = lambda **k: fix("sign", src="w10@3", near=ll(50, 6), to_src="w12@1", sign=dict(action="place", kind="direction", heading=270, value="Al Karama; E11; D71 (East)") | k)
old = [(1, 3, 2, [("Wrong name", "destination")]), (0, 1, 1, [("Other", "destination")])]; row = (1, 3, 2, [("Al Karama", "destination"), ("E11", "route_ref"), ("D71 (East)", "route_ref")])
S, st, posts, stale = ov.apply_signs(E, inc, [], old, [], [board()]); assert S == [old[1], row] and not (st or posts or stale)
S, _, _, stale = ov.apply_signs(E, inc, [], S, [], [board(action="remove", value="")]); assert S == [old[1]] and not stale
for bad, ban in ((board(action="remove"), []), (board(heading=90), []), ({**board(), "to_src": "w50"}, []), (board(), [(1, 2, 3)])): S, _, _, stale = ov.apply_signs(E, inc, ban, old[1:], [], [bad]); assert S == old[1:] and len(stale) == 1, bad
# Stop signs and the other kinds. On a two-way road the heading picks the direction. Without a heading nobody can know it.
stop = lambda **k: fix("sign", near=ll(203, -8), sign=dict(action="place", kind="stop", heading=180) | k)
_, st, _, stale = ov.apply_signs(E, inc, [], [], [], [stop()]); assert [(i, round(s), k, d) for i, s, k, d in st] == [(4, 192, "stop", "forward")] and not stale
_, st2, _, _ = ov.apply_signs(E, inc, [], [], [], [stop(heading=0)]); assert st2[0][3] == "backward"
_, st3, _, stale = ov.apply_signs(E, inc, [], [], st, [stop(action="remove")]); assert st3 == [] and not stale
none = stop(); del none["sign"]["heading"]
for bad in (stop(action="remove"), none, {**stop(), "near": ll(200, 900)}): _, st, _, stale = ov.apply_signs(E, inc, [], [], [], [bad]); assert st == [] and len(stale) == 1
limit = fix("sign", near=ll(700, -9), sign=dict(action="place", kind="speed_limit", heading=270, value="80")); _, _, posts, stale = ov.apply_signs(E, inc, [], [], [], [limit])
assert [(round(p[0]), round(p[1]), round(p[2], 2), *p[3:]) for p in posts] == [(700, -9, 0, "speed_limit", "80", 2)] and not stale and E[2]["s"] == 60
assert ov.apply_signs(E, inc, [], [], [], [limit, {**limit, "sign": dict(action="remove", kind="speed_limit", heading=270)}])[2] == []

# Landmarks: move one with a model, add one without, remove both kinds.
M = json.loads((ROOT / "data" / "landmarks.json").read_text())["landmarks"]; keep = copy.deepcopy(M); mark = lambda name, x, y, act="place", **k: fix("landmark", id=name, near=ll(x, y), landmark=dict(action=act, name=name, **k))
m, a, g = ov.landmarks(M, []); assert m == M and not a and not g
m, a, g = ov.landmarks(M, [mark("dubai frame", 50, -1000, rot=10), mark("Clock Tower", 100, 200, name_ar="برج الساعة", size=[20, 10], rot=90, height=24), mark("Cayan Tower", -15619, -17510, "remove"), mark("Fake Place", 10, 10, "remove")])
f = next(q for q in m if q["id"] == "dubai_frame"); assert (f["x"], f["y"], f["rot"], f["height"]) == (50, -1000, 10, 150) and len(m) == len(M) - 1 and M == keep and [q["name"] for q in a] == ["Clock Tower"]
p = ov.footprint(a[0]); assert [round(v) for v in p.bounds] == [95, 190, 105, 210] and round(p.area) == 200
row = lambda name, x, y, k="hotel": [name, "", x, y, k, 5, "overture_places"]; P = {1: row("Dubai Frame", 900, 900), 2: row("cayan tower", 0, 0), 3: row("Fake Place", 60, 60), 4: row("Fake Place", 5000, 0), 5: row("Hotel", 1, 1)}
index.correct_places(P, m + a, g); names = [(v[0], v[2], v[3]) for v in P.values()]; assert names == [("Fake Place", 5000, 0), ("Hotel", 1, 1), ("Dubai Frame", 50, -1000), ("Clock Tower", 100, 200)], names
index.correct_places(P, [], ov.landmarks(M, [mark("Nowhere", 0, 0, "remove")])[2])
ov.record_stale("network", [(fix("sign", id="s1"), "gone")]); ov.record_stale("network", [(fix("sign", id="s2"), "gone")])
assert [(r["id"], r["step"]) for r in json.loads((T / "stale_overrides.json").read_text())] == [("Nowhere", "index"), ("s2", "network")]

# Arrows that lead nowhere: the right lane ends on a plain road. With a fork behind it they stay.
def line(tl, fork):
    E = [edge(0, 0, 1, "w1", [(0, 0), (100, 0)], lanes=(3, 0), tl=tl), edge(1, 1, 2, "w2", [(100, 0), (900, 0)])]; E[0]["cf"] = E[1]["cf"] = 4
    if fork: E.append(edge(2, 1, 3, "w3", [(100, 0), (150, -50)], link=True))
    net.drop_dead_arrows(E); return E[0]
e = line("through|through|right", False); assert e["tl"] is None and e["l"] == (3, 0) and e["cf"] & 9 == 9
assert line("through|through|right", True)["tl"] and line("through|through|through", False)["tl"]
# A chain: the piece behind has the same fault. Both lose their arrows and take the lane count of the mapped road ahead.
tl = "left|left|through|through|through|right"; E = [edge(0, 0, 1, "w1", [(0, 0), (60, 0)], lanes=(6, 0), tl=tl), edge(1, 1, 2, "w2", [(60, 0), (100, 0)], lanes=(6, 0), tl=tl), edge(2, 2, 3, "w3", [(100, 0), (900, 0)], lanes=(3, 0))]
for q in E: q["cf"] = 4
dead = net.drop_dead_arrows(E); assert sorted(dead) == [0, 1], dead
net.fill_from_neighbours(E, dead); assert [q["l"][0] for q in E] == [3, 3, 3] and [q["cf"] & 1 for q in E] == [1, 1, 0] and not E[0]["tl"]
# Minimum speeds come from tags only. A number that is not plain stays out.
rows = [json.dumps([i, 1, "", t, [], 0]) for i, t in ((10, {"minspeed": "60"}), (11, {"maxspeed": "100"}), (12, {"minspeed": "60 mph"}))]
assert index.min_speeds([dict(id=5, src="w10@3"), dict(id=6, src="w11@1"), dict(id=7, src="w12@1"), dict(id=8, src="x")], rows) == {"60": [5]}
print("manual corrections: PASS")

# A number from a source nobody has read stays an estimate, others do not.
E = [edge(0, 0, 1, "w1", [(0, 0), (100, 0)]), edge(1, 1, 2, "w2", [(100, 0), (900, 0)])]; rows = [dict(id="a", op="edge.set", src="w1", set=dict(lanes=[2, 0]), estimate=True), dict(id="b", op="edge.set", src="w2", set=dict(lanes=[2, 0]))]
ov.apply_edges(E, rows); assert not (E[0]["cf"] | E[1]["cf"]) & 1; ov.mark_estimates(E, rows); assert E[0]["cf"] & 1 and not E[1]["cf"] & 1 and E[0]["l"] == (2, 0)
