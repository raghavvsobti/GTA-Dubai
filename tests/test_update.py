"""Release tooling on a small copy of the live map: compare, refuse a broken map, publish, roll back. Run: python tests/test_update.py"""
import gzip, json, shutil, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "pipeline")); import update as u
src = u.LIVE; T = Path(tempfile.mkdtemp()); u.LIVE, u.STAGE, u.OLD = T / "app" / "world", T / "stage", T / "old"
m = json.loads((src / "manifest.json").read_text()); keep = m["tiles"][::60]
for d in (u.LIVE, u.STAGE):
    (d / "t").mkdir(parents=True); [shutil.copy(src / f, d / f) for f in ("graph.bin.gz", "names.json.gz", "places.json.gz", "coverage.json.gz", "far.json.gz", "far.webp", "skyline.json.gz")]; [shutil.copy(src / "t" / f"{t}.json.gz", d / "t") for t in keep]
    (d / "manifest.json").write_text(json.dumps({**m, "tiles": keep, "map_version": "A" if d == u.LIVE else "B"}))
r = u.diff(); assert r["added_km"] == r["removed_km"] == r["tiles_changed"] == 0
# one tile changes, and one road gets a new speed limit
p = u.STAGE / "t" / f"{keep[0]}.json.gz"; j = u.read(p); j["h"][0] += 1; p.write_bytes(gzip.compress(json.dumps(j).encode())); z = bytearray(gzip.decompress((u.STAGE / "graph.bin.gz").read_bytes())); n = int.from_bytes(z[:4], "little"); o = json.loads(z[4:4 + n])["arrays"]["speed"][1]; z[4 + n + o + 7] = 33; (u.STAGE / "graph.bin.gz").write_bytes(gzip.compress(bytes(z), 1))
r = u.diff(); assert r["tiles_changed"] == 1 and r["changes"].get("speed limit") == 1, r
u.publish(); assert u.version(u.LIVE) == "B" and (u.OLD / "A").exists(); u.rollback("A"); assert u.version(u.LIVE) == "A" and (u.OLD / "B").exists() and not u.diff(u.OLD / "A", u.LIVE)["tiles_changed"]
(u.STAGE / "t" / f"{keep[1]}.json.gz").unlink()
try: u.publish(); raise AssertionError("a map with a missing tile was published")
except SystemExit: pass
assert u.version(u.LIVE) == "A"; shutil.rmtree(T); print("update tooling: PASS")
