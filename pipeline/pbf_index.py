"""Locate the way section of an OSM planet PBF with HTTP range requests.

Blocks are ordered nodes, ways, relations. A bisection over block type finds
the byte offsets, so only the way section (about a third) is downloaded."""
import json, os, re, struct, threading, zlib
import requests
from config import PLANET_URL, RAW, PLANET_FILE

_local = threading.local()

def session():
    # One session per thread and per process. TLS state must not cross a fork.
    if getattr(_local, "pid", None) != os.getpid():
        _local.s, _local.pid = requests.Session(), os.getpid()
    return _local.s

def rng(a, b):
    r = session().get(PLANET_URL, headers={"Range": f"bytes={a}-{b}"}, timeout=120)
    r.raise_for_status()
    return r.content

def varint(b, i):
    v = s = 0
    while True:
        c = b[i]; i += 1
        v |= (c & 127) << s; s += 7
        if c < 128:
            return v, i

def fields(b):
    i = 0
    while i < len(b):
        k, i = varint(b, i)
        f, w = k >> 3, k & 7
        if w == 0:
            v, i = varint(b, i)
        elif w == 2:
            n, i = varint(b, i); v = b[i:i+n]; i += n
        elif w == 5:
            v = b[i:i+4]; i += 4
        else:
            v = b[i:i+8]; i += 8
        yield f, v

def block_data(off, span=300_000):
    """First block starting at or after off: (start, end, unpacked bytes)."""
    buf = rng(off, off + span)
    for m in re.finditer(rb"\x0a\x07OSMData\x18", buf):
        p = m.start() - 4
        if p < 0:
            continue
        hl = struct.unpack(">I", buf[p:p+4])[0]
        if hl > 40:
            continue
        size = dict(fields(buf[p+4:p+4+hl]))[3]
        start = off + p
        body = p + 4 + hl
        data = buf[body:body+size] if body + size <= len(buf) else rng(off+body, off+body+size-1)
        d = dict(fields(data))
        return start, off + body + size, zlib.decompress(d[3]) if 3 in d else d[1]
    return block_data(off + span - 100, span * 4)

def block_at(off):
    """First block starting at or after off: (start, end, kind)."""
    a, b, raw = block_data(off)
    kind = next(fields(next(v for f, v in fields(raw) if f == 2)))[0]
    return a, b, {1: "node", 2: "node", 3: "way", 4: "rel"}[kind]

def find(kinds, lo, hi):
    """Offset of the first block whose type is in kinds."""
    best = None
    while hi - lo > 200_000:
        mid = (lo + hi) // 2
        s, e, k = block_at(mid)
        if k in kinds:
            hi, best = mid, s
        else:
            lo = e
    while True:
        s, e, k = block_at(lo)
        if k in kinds:
            return s
        lo = e

if __name__ == "__main__":
    size = int(session().head(PLANET_URL, timeout=60).headers["Content-Length"])
    w = find({"way", "rel"}, 1000, size)
    r = find({"rel"}, w, size)
    h = rng(0, 200_000)
    hl = struct.unpack(">I", h[:4])[0]
    hs = 4 + hl + dict(fields(h[4:4+hl]))[3]
    out = {"file": PLANET_FILE, "size": size, "header_end": hs, "way_start": w, "rel_start": r}
    (RAW / "planet_index.json").write_text(json.dumps(out))
    print(out, (r - w) / 1e9, "GB of ways")
