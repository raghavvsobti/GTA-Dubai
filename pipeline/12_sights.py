"""The 99 places: merges data/sights/<group>.json, checks each row, finds the point on a public road where a drive to the
place ends, and writes public/world/sights.json. Each place also goes into the search index with its three names.
Run after 06_build_index.py. It reads only the map in public/world and data/, no cache.

  12_sights.py            write what is there and print what is missing
  12_sights.py --strict   the same, exit code 1 while a place is missing or a check fails
  12_sights.py --check    write nothing"""
import collections, datetime, gzip, json, math, re, sys
import numpy as np
import overrides
from config import ROOT, WORLD
from update import graph, read

DATA = ROOT / "data" / "sights"
LINK, BRIDGE, TUNNEL, ROUNDABOUT, PRIVATE, UNPAVED, MAIN, CLOSED = 2, 4, 8, 16, 32, 128, 1 << 14, 1 << 15
STATUS, SRC = ("open", "closed", "moved", "unverified"), "sights"
ARABIC, HINDI = re.compile("[\u0600-\u06ff]"), re.compile("[\u0900-\u097f]")
norm = lambda s: " ".join(re.sub(r"[^a-z0-9\u0600-\u06ff\u0900-\u097f]+", " ", re.sub(r"['’]", "", (s or "").casefold())).split())
MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(); MON = r"(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*"

def dates(text):
    """(day we checked the state, date of the source). The first needs the word read or checked before a full date. The second is the latest date in the text up to today: a day, a month or a year."""
    mon = lambda m: f"{MONTHS.index(m.lower()) + 1:02}"; t = re.sub(rf"\b(\d\d?) {MON} (20\d\d)", lambda m: f"{m[3]}-{mon(m[2])}-{int(m[1]):02}", text or ""); t = re.sub(r"/(20\d\d)/(\d\d)/(\d\d)/", r" \1-\2-\3 ", t); now = datetime.date.today().isoformat()
    seen = re.findall(r"\b(?:read|checked)\b[^.;:]{0,25}?(20\d\d-\d\d-\d\d)", t, re.I); t = re.sub(r"https?://\S+", " ", t); t = re.sub(rf"\b{MON} (20\d\d)", lambda m: f"{m[2]}-{mon(m[1])}", t)
    return max((d for d in seen if d <= now), default=""), max((d for d in re.findall(r"(?<![\d-])20\d\d(?:-\d\d(?:-\d\d)?)?(?![\d-])", t) if d <= now), default="")

class Roads:
    """Every road the game may end a drive on: public, open to cars, above ground, and in the part of the network that connects both ways."""
    def __init__(self, world):
        _, A = graph(world); f, c = A["flags"].astype(int), A["cls"]; d = np.cumsum(A["gd"].reshape(-1, 2).astype(int), axis=0); d = np.r_[[[0, 0]], d]; go = A["go"].astype(int)
        ok = ((f & MAIN) > 0) & ((f & (PRIVATE | CLOSED | TUNNEL)) == 0) & (c <= 8); n = np.diff(go); e = np.repeat(np.arange(len(c)), n); i = np.arange(len(d) - 1)
        base = np.c_[A["nx"][A["a"]], A["ny"][A["a"]]][e] - d[go[:-1]][e]; self.p, self.q = (base + d[i]) / 10, (base + d[i + 1]) / 10; keep = ok[e]; self.p, self.q, self.e = self.p[keep], self.q[keep], e[keep]
        run = np.cumsum(np.hypot(*(self.q - self.p).T)); first = np.r_[True, self.e[1:] != self.e[:-1]]; at = run - np.hypot(*(self.q - self.p).T); self.s = at - np.maximum.accumulate(np.where(first, at, 0)); self.L = A["len"][self.e] / 100
        f, c = f[self.e], c[self.e]; fast = c <= 1
        # Nobody ends a drive in the lane of a highway, on a bridge or inside a roundabout when a street is near.
        self.cost = np.where(fast & ((f & LINK) == 0), 600, 0) + np.where(fast & ((f & LINK) > 0), 300, 0) + np.where(f & BRIDGE, 150, 0) + np.where(f & ROUNDABOUT, 60, 0) + np.where(f & UNPAVED, 80, 0) + np.where((c == 2) | (c == 3), 30, 0)
    def arrive(self, x, y):
        """(x, y, metres from the place). At least 12 m from a junction, 1.5 m off the centre line on the side of the place."""
        o = np.array([x, y], float); v = self.q - self.p; l = np.maximum(np.hypot(*v.T), 1e-6); t = np.clip(((o - self.p) * v).sum(1) / l ** 2, 0, 1); d = np.hypot(*(self.p + v * t[:, None] - o).T); i = int(np.argmin(d + self.cost)); e = self.e[i]
        want = self.s[i] + t[i] * l[i]; m = min(12, self.L[i] / 2); want = min(max(want, m), self.L[i] - m); k = np.flatnonzero(self.e == e); k = k[np.searchsorted(self.s[k], want, side="right") - 1]; u = v[k] / l[k]; p = self.p[k] + u * (want - self.s[k]); side = np.array([-u[1], u[0]]); p = p + side * (1.5 if side @ (o - p) > 0 else -1.5)
        return round(float(p[0]), 1), round(float(p[1]), 1), round(math.dist(p, o))

def merge():
    """(list of the player, rows by number, problems)"""
    lst = json.loads((DATA / "list.json").read_text(encoding="utf8")); names = {p["n"]: p["name"] for p in lst["places"]}; rows, bad = {}, []
    for f in sorted(DATA.glob("*.json")):
        if f.name == "list.json": continue
        for r in json.loads(f.read_text(encoding="utf8")).get("sights", []):
            n = r.get("n"); who = f"{n} {r.get('name')} ({f.stem})"
            if n not in names: bad.append(f"{who}: the number is not in the list"); continue
            if n in rows: bad.append(f"{who}: also in {rows[n]['group']}"); continue
            rows[n] = dict(r, group=f.stem)
    return lst, rows, bad

def check(lst, rows, marks, tiles):
    bad = []; ids = collections.Counter(r.get("id") for r in rows.values())
    for p in lst["places"]:
        r = rows.get(p["n"])
        if not r: continue
        def need(ok, why): ok or bad.append(f"{p['n']} {p['name']} ({r['group']}): {why}")
        need(norm(r.get("name")) == norm(p["name"]), f"the name in the group file is \"{r.get('name')}\""); need(r.get("id") and ids[r["id"]] == 1, "the id is missing or used twice")
        need(ARABIC.search(r.get("ar") or ""), "no Arabic name"); need(HINDI.search(r.get("hi") or ""), "no Hindi name"); need(r.get("kind"), "no kind"); need((r.get("src") or "").strip(), "no source for the position")
        need(r.get("status") in STATUS, f"the state \"{r.get('status')}\" is not one of {', '.join(STATUS)}"); need((r.get("status_src") or "").strip(), "no source for the state"); need(r.get("model") is None or r["model"] in marks, f"no model row with the id {r.get('model')}")
        ok = all(isinstance(r.get(k), (int, float)) for k in "xy"); need(ok and f"{math.floor(r['x'] / 1000)}_{math.floor(r['y'] / 1000)}" in tiles, "the position is outside the map of the emirate")
    return bad

def index(D, S):
    """Search rows: a famous name belongs to the checked place. Other entries of the same name go, wherever a user put them."""
    P = [p for p in D["places"] if p[6] != SRC]; mine = [{norm(s["name"]), norm(s["ar"])} - {""} for s in S]; drop = 0
    def ours(p):
        k = {norm(p[0]), norm(p[1])} - {""}; return any(k & m and (p[6] == "overture_places" or math.dist((p[2], p[3]), (s["x"], s["y"])) < 1500) for s, m in zip(S, mine)) and p[6] != "correction"
    keep = [p for p in P if not ours(p)]; drop = len(P) - len(keep); xy = np.array([[d[2], d[3]] for d in D["districts"]], float)
    add = [[s["name"], s["ar"], round(s["ax"]), round(s["ay"]), s["kind"], 10, SRC, int(np.argmin(np.hypot(*(xy - [s["x"], s["y"]]).T))), s["hi"]] for s in S]
    D["places"] = sorted(add + keep, key=lambda p: -p[5]); return drop

def main():
    lst, rows, bad = merge(); marks = {m["id"]: m for m in overrides.landmarks(overrides.models(), overrides.load("landmark"))[0]}; tiles = set(json.loads((WORLD / "manifest.json").read_text())["tiles"]); bad += check(lst, rows, marks, tiles)
    D = read(WORLD / "places.json.gz"); xy = np.array([[d[2], d[3]] for d in D["districts"]], float); roads = Roads(WORLD); S = []
    known = {d[0] for d in D["districts"]}; bad += [f"{p['n']} {p['name']}: the map has no district {p['district']}" for p in lst["places"] if p.get("district") and p["district"] not in known]
    # Names of the buildings some places are inside of.
    house = {norm(m["name"]): (m["name"], m["ar"], m.get("hi")) for m in marks.values()} | {norm(r["name"]): (r["name"], r.get("ar"), r.get("hi")) for r in rows.values()} | {norm(k): (k, *v) for k, v in lst.get("buildings", {}).items()}
    for p in lst["places"]:
        r = rows.get(p["n"])
        if not r or not all(isinstance(r.get(k), (int, float)) for k in "xy"): continue
        m = marks.get(r.get("model")) or {}; x, y = m.get("x", r["x"]), m.get("y", r["y"]); size = m.get("size") or [60, 60]; ax, ay, walk = roads.arrive(r["x"], r["y"]); inside = r.get("inside"); h = inside and house.get(norm(inside))
        if inside and not (h and h[1] and h[2]): bad.append(f"{p['n']} {p['name']} ({r['group']}): the building \"{inside}\" needs an Arabic and a Hindi name under \"buildings\" in list.json")
        if walk > 1500: print(f"note: {p['name']} is {walk} m from the end of the drive")
        look = lst.get("look", {}).get(str(p["n"])); s = dict(n=p["n"], id=r["id"], group=r["group"], name=p["name"], ar=r.get("ar") or "", hi=r.get("hi") or "", x=round(x, 1), y=round(y, 1), ax=ax, ay=ay, walk=walk, h=round(m.get("height") or 14), r=round(math.hypot(*size) / 2), kind=r.get("kind") or "landmark", tags=p["tags"],
                 model=r.get("model"), district=p.get("district") or D["districts"][int(np.argmin(np.hypot(*(xy - [r["x"], r["y"]]).T)))][0], status=r.get("status") or "unverified", checked=dates(r.get("status_src"))[0], dated=dates(r.get("status_src"))[1], status_src=r.get("status_src") or "", src=r.get("src") or "", look=[r.get("look") or "", *(look or [])])
        if inside: s["inside"] = list(h or (inside, "", ""))
        S.append(s)
    gone = [p for p in lst["places"] if p["n"] not in rows]
    if "--check" not in sys.argv:
        drop = index(D, S); (WORLD / "places.json.gz").write_bytes(gzip.compress(json.dumps(D, separators=(",", ":"), ensure_ascii=False).encode(), 9, mtime=0))
        (WORLD / "sights.json").write_text(json.dumps(dict(total=len(lst["places"]), missing=[p["n"] for p in gone], places=S), ensure_ascii=False, separators=(",", ":")), encoding="utf8"); print(f"{len(S)} of {len(lst['places'])} places written, {drop} other search entries of the same names removed")
    for b in bad: print("CHECK", b)
    if gone: print(f"MISSING {len(gone)} places:", ", ".join(f"{p['n']} {p['name']}" for p in gone))
    if "--strict" in sys.argv and (bad or gone): raise SystemExit(1)

if __name__ == "__main__": main()
