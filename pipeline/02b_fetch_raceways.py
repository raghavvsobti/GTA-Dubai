"""Race tracks from the OSM planet file. Overture leaves out highway=raceway, so step 02 never sees them.

  python 02b_fetch_raceways.py scan     read the way section once, keep every raceway: raw/raceways_all.jsonl
  python 02b_fetch_raceways.py locate   look up the nodes, keep the ways in the search box: raw/raceways.json

The way section holds no coordinates. Nodes are sorted by id, so a bisection finds the block of a node.
Looking up the raceways of the whole world is too much. `locate` asks for a way when its nodes were
numbered close to nodes of a road in the emirate, or when its tags name the emirate."""
import json, sys, threading, time
from array import array
from bisect import bisect_left
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
import numpy as np, osmium
from config import BBOX, RAW
from pbf_index import block_at, block_data, fields, rng, varint

ALL, OUT = RAW / "raceways_all.jsonl", RAW / "raceways.json"
SHARDS, WORKERS, CHUNK, NEAR = 128, 3, 16_000_000, 2_000

def work(a):
    lo, hi, head = a; tmp = RAW / f"race_{lo}.osm.pbf"
    def get(o):
        for i in range(6):
            try: return rng(o, min(o + CHUNK, hi) - 1)
            except Exception: time.sleep(2 ** i)
        raise RuntimeError(f"range {o} failed")
    with open(tmp, "wb") as f:
        f.write(rng(0, head - 1))
        for o in range(lo, hi, CHUNK): f.write(get(o))
    out = [(w.id, w.version, w.timestamp.strftime("%Y-%m-%d"), {t.k: t.v for t in w.tags}, [n.ref for n in w.nodes])
           for w in osmium.FileProcessor(str(tmp), osmium.osm.WAY).with_filter(osmium.filter.TagFilter(("highway", "raceway")))]
    tmp.unlink(); return lo, out

def scan():
    idx = json.loads((RAW / "planet_index.json").read_text()); a, b = idx["way_start"], idx["rel_start"]; state = RAW / "raceways_state.json"
    done = json.loads(state.read_text()) if state.exists() else []
    cuts = [a] + [block_at(a + (b - a) * i // SHARDS)[0] for i in range(1, SHARDS)] + [b]
    jobs = [(cuts[i], cuts[i + 1], idx["header_end"]) for i in range(SHARDS) if cuts[i] not in done]; t = time.time()
    with Pool(WORKERS) as p, open(ALL, "a") as f:
        for lo, out in p.imap_unordered(work, jobs):
            for w in out: f.write(json.dumps(w, ensure_ascii=False) + "\n")
            f.flush(); done.append(lo); state.write_text(json.dumps(done)); print(f"{len(done)}/{SHARDS} {len(out)} raceways {time.time()-t:.0f}s", flush=True)

def deltas(b):
    """Packed signed numbers, each one the step from the number before."""
    q = np.frombuffer(b, np.uint8); end = np.flatnonzero(q < 128); first = np.r_[0, end[:-1] + 1]; n = end - first + 1
    pos = np.arange(len(q)) - np.repeat(first, n); v = np.add.reduceat((q & 127).astype(np.uint64) << (7 * pos).astype(np.uint64), first)
    return np.cumsum((v >> np.uint64(1)).astype(np.int64) ^ -(v & np.uint64(1)).astype(np.int64))

def nodes_in(raw):
    """Id, longitude and latitude of every node of a block."""
    got, head = [], {}
    for f, v in fields(raw):
        if f != 2: head[f] = v; continue
        for g, d in fields(v):
            if g == 2:
                q = dict(fields(d)); got.append([deltas(q[k]) for k in (1, 9, 8)])
    ids, lon, lat = (np.concatenate(k) for k in zip(*got)); s = head.get(17, 100) * 1e-9
    return ids, np.c_[head.get(20, 0) * 1e-9 + lon * s, head.get(19, 0) * 1e-9 + lat * s]

class Nodes:
    """Coordinates of single nodes. Every block read narrows the next search."""
    def __init__(self):
        idx = json.loads((RAW / "planet_index.json").read_text()); self.f = RAW / "raceway_nodes.json"; self.new = 0; self.lock = threading.Lock()
        d = json.loads(self.f.read_text()) if self.f.exists() else {}
        self.xy = {int(k): v for k, v in d.get("xy", {}).items()}
        self.at = sorted(map(tuple, d.get("at", [(0, 0, idx["header_end"], idx["header_end"]), (1 << 62, 1 << 62, idx["way_start"], idx["way_start"])])))
    def save(self): self.f.write_text(json.dumps(dict(xy=self.xy, at=self.at)))
    def find(self, want):
        self.need, self.read = want, set()
        with ThreadPoolExecutor(WORKERS) as p: list(p.map(self.one, want))
        self.save()
    def one(self, n):
        """Blocks are (first id, last id, start, end)."""
        for step in range(60):
            with self.lock:
                if n in self.xy: return
                i = bisect_left(self.at, (n + 1,)) - 1; lo, hi = self.at[i], self.at[i + 1]
                inside = n <= lo[1]
                if inside and lo[2] in self.read or lo[3] >= hi[2] and not inside: self.xy[n] = None; return     # not in the file
            r = (n - lo[1]) / max(1, min(hi[0], 14_600_000_000) - lo[1]) if step % 3 < 2 else .5
            a, b, raw = block_data(lo[2] if inside else max(lo[3], lo[3] + int((hi[2] - lo[3]) * min(.98, max(0, r))) - 1_500_000))
            if a >= hi[2]: a, b, raw = block_data(lo[3])
            ids, xy = nodes_in(raw)
            with self.lock:
                self.read.add(a); row = (int(ids[0]), int(ids[-1]), a, b); self.new += 1
                if row not in self.at: self.at.insert(bisect_left(self.at, row), row)
                for m in np.flatnonzero(np.isin(ids, self.need)): self.xy[int(ids[m])] = xy[m].round(7).tolist()
                if self.new % 25 == 0: self.save(); print(self.new, "blocks,", len(self.xy), "nodes", flush=True)

def locate():
    near = set()
    for l in open(RAW / "osm_ways.jsonl"): near.update(json.loads(l)[4])
    near = array("q", sorted(near)); ways = {}
    for l in open(ALL):
        w = json.loads(l); ways[w[0]] = w
    def gap(n):
        i = bisect_left(near, n); return min(abs(n - near[j]) for j in (i - 1, i) if 0 <= j < len(near))
    ask = [w for w in sorted(ways.values(), key=lambda w: min(map(gap, w[4]))) if min(map(gap, w[4])) <= NEAR or any(k in json.dumps(w[3]).lower() for k in ("dubai", "uae", "emirates"))]
    N = Nodes(); print(len(ways), "raceways,", len(ask), "to look up", flush=True); N.find([w[4][0] for w in ask])
    here = [w for w in ask if N.xy[w[4][0]] and BBOX[0] <= N.xy[w[4][0]][0] <= BBOX[2] and BBOX[1] <= N.xy[w[4][0]][1] <= BBOX[3]]
    N.find(sorted({n for w in here for n in w[4]}))
    out = [dict(id=w[0], ver=w[1], date=w[2], tags=w[3], nodes=w[4], P=[N.xy[n] for n in w[4]]) for w in sorted(here)]
    OUT.write_text(json.dumps(out, ensure_ascii=False)); print(N.new, "blocks read")
    for w in out: print(w["id"], w["date"], [round(v, 4) for v in w["P"][0]], len(w["nodes"]), w["tags"])

def main():
    if sys.argv[1:] == ["scan"]: scan()
    else: locate()
if __name__ == "__main__": main()
