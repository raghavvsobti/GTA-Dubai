"""Pull raw OSM tags for every way that Overture reports in the search box.

Overture drops lane counts, turn lanes, roundabout and toll tags. They are the
only open source of lane data for Dubai, so we read them from the planet file.
Only the way section is streamed; nothing but matched ways touches the disk."""
import json, time
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
import osmium, pyarrow.parquet as pq
from config import RAW, PLANET_FILE
from pbf_index import rng, block_at

SHARDS, WORKERS, CHUNK = 64, 5, 16_000_000

def wanted():
    ids = set()
    for layer in ("segment",):
        p = RAW / f"{layer}.parquet"
        for src in pq.read_table(p, columns=["sources"])["sources"].to_pylist():
            for s in src or []:
                r = s.get("record_id") or ""
                if s["dataset"] == "OpenStreetMap" and r.startswith("w"):
                    ids.add(int(r[1:].split("@")[0]))
    return ids

def work(a):
    lo, hi, header_end = a
    t = time.time()
    tmp = RAW / f"shard_{lo}.osm.pbf"

    def get(o):
        for i in range(6):
            try:
                return rng(o, min(o + CHUNK, hi) - 1)
            except Exception:
                time.sleep(2 ** i)
        raise RuntimeError(f"range {o} failed")

    with open(tmp, "wb") as f, ThreadPoolExecutor(3) as ex:
        f.write(rng(0, header_end - 1))
        for part in ex.map(get, range(lo, hi, CHUNK)):
            f.write(part)
    t1 = time.time()
    fp = osmium.FileProcessor(str(tmp), osmium.osm.WAY).with_filter(osmium.filter.IdFilter(IDS))
    out = [(w.id, w.version, w.timestamp.strftime("%Y-%m-%d"), {t.k: t.v for t in w.tags},
            [n.ref for n in w.nodes]) for w in fp]
    tmp.unlink()
    print(f"shard {lo}: {len(out)} ways {t1-t:.0f}s get {time.time()-t1:.0f}s parse", flush=True)
    return out

if __name__ == "__main__":
    idx = json.loads((RAW / "planet_index.json").read_text())
    IDS = wanted()
    print(len(IDS), "ways wanted", flush=True)
    a, b = idx["way_start"], idx["rel_start"]
    cuts = [a] + [block_at(a + (b - a) * i // SHARDS)[0] for i in range(1, SHARDS)] + [b]
    jobs = [(cuts[i], cuts[i + 1], idx["header_end"]) for i in range(SHARDS)]
    with Pool(WORKERS) as p, open(RAW / "osm_ways.jsonl", "w") as f:
        n = 0
        for out in p.imap_unordered(work, jobs):
            for w in out:
                f.write(json.dumps(w, ensure_ascii=False) + "\n"); n += 1
    print("done", n, flush=True)
