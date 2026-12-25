"""Ground colour from Sentinel-2: one small albedo image per map tile, and the horizon image.

  python 08_satellite.py mosaic   read the scenes (range requests only) into the cache at 10 m
  python 08_satellite.py tiles    write public/world/sat/<tx>_<ty>.webp
  python 08_satellite.py far      write public/world/far.webp, after 07_build_far.py

Pixels hold surface reflectance, sRGB encoded, so the game can use them as ground albedo.
Contains modified Copernicus Sentinel data 2026.
"""
import importlib, json, os, pickle, sys, time
os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR"); os.environ.setdefault("GDAL_HTTP_MERGE_CONSECUTIVE_RANGES", "YES"); os.environ.setdefault("GDAL_HTTP_MULTIPLEX", "NO"); os.environ.setdefault("GDAL_HTTP_MAX_RETRY", "4"); os.environ.setdefault("GDAL_CACHEMAX", "512"); os.environ.setdefault("CPL_VSIL_CURL_ALLOWED_EXTENSIONS", ".tif")
for k in ("SSL_CERT_FILE", "REQUESTS_CA_BUNDLE"):
    if os.environ.get(k): os.environ.setdefault("CURL_CA_BUNDLE", os.environ[k])
import numpy as np, pyarrow.parquet as pq, rasterio, rasterio.warp, shapely
from PIL import Image
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from rasterio.windows import Window
from scipy import ndimage as ndi
from config import BUILD, CACHE, PROJ, RAW, ROOT, TILE
from geo import load_region, to_local
FAR = importlib.import_module("07_build_far"); X0, Y0, X1, Y1 = FAR.X0, FAR.Y0, FAR.X1, FAR.Y1
RES = 10; W, H = (X1 - X0) // RES, (Y1 - Y0) // RES; T = from_origin(X0, Y1, RES, RES); S2 = CACHE / "s2"; S2.mkdir(exist_ok=True); SAT = ROOT / "public" / "world" / "sat"; PX = 128
B = "/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/40/R/"
# Clearest scenes of October and November 2026, first choice first. Cloud cover is 0.00 to 0.55 percent.
SCENES = ["CN/2026/11/S2B_40RCN_20261108_0_L2A", "DN/2026/11/S2B_40RDN_20261108_0_L2A", "CP/2026/10/S2B_40RCP_20261019_0_L2A", "DP/2026/10/S2B_40RDP_20261009_0_L2A", "BN/2026/11/S2B_40RBN_20261108_0_L2A", "BP/2026/11/S2B_40RBP_20261101_0_L2A", "BN/2026/11/S2A_40RBN_20261108_1_L2A", "CP/2026/11/S2A_40RCP_20261115_0_L2A", "DP/2026/11/S2A_40RDP_20261115_1_L2A", "CN/2026/10/S2B_40RCN_20261019_0_L2A", "DN/2026/10/S2B_40RDN_20261009_0_L2A"]

def mosaic():
    out = np.lib.format.open_memmap(S2 / "rgb.npy", "w+", np.uint16, (H, W, 3)); done = np.zeros((H, W), bool); t0 = time.time()
    with rasterio.Env(GDAL_NUM_THREADS="2"):
        for strict, s in [(True, s) for s in SCENES] + [(False, s) for s in SCENES[:6]]:
            u = f"{B}{s}/"; v = lambda f, r: WarpedVRT(rasterio.open(u + f), crs=PROJ, transform=T, width=W, height=H, resampling=r, nodata=0, warp_mem_limit=256)
            with v("SCL.tif", Resampling.nearest) as scl:
                f = rasterio.open(u + "SCL.tif"); l, bo, r, t = rasterio.warp.transform_bounds(f.crs, PROJ, *f.bounds)
                c0, c1 = max(0, int((l - X0) / RES)), min(W, int((r - X0) / RES) + 1); r0, r1 = max(0, int((Y1 - t) / RES)), min(H, int((Y1 - bo) / RES) + 1)
                if c0 >= c1 or r0 >= r1: continue
                # 3 shadow, 8 9 10 cloud. The last pass fills what no scene shows clear: on cloudless days those flags are bright roofs and dark water.
                m = np.zeros((H, W), bool); q = scl.read(1, window=Window(c0, r0, c1 - c0, r1 - r0)); bad = ndi.binary_dilation(np.isin(q, (3, 8, 9, 10)), iterations=6)
                m[r0:r1, c0:c1] = (q > 0) & ~bad if strict else q > 0; m &= ~done
            if m.sum() < 200: print(s, "adds nothing", flush=True); continue
            yy = np.flatnonzero(m.any(1)); xx = np.flatnonzero(m.any(0)); r0, r1, c0, c1 = yy[0], yy[-1] + 1, xx[0], xx[-1] + 1
            for k, f in enumerate(("B04.tif", "B03.tif", "B02.tif")):
                with v(f, Resampling.bilinear) as d:
                    for y in range(r0, r1, 1000):
                        n = min(1000, r1 - y); mm = m[y:y + n, c0:c1]
                        if not mm.any(): continue
                        a = d.read(1, window=Window(c0, y, c1 - c0, n)); o = out[y:y + n, c0:c1, k]; o[mm] = a[mm]
            done |= m; print(s, round(m.mean() * 100, 1), "% of the frame", round(time.time() - t0), "s", flush=True)
    out.flush(); np.save(S2 / "ok.npy", done); print("covered", round(done.mean() * 100, 2), "%")

def enc(x):
    x = np.clip(x, 0, 1); return (np.where(x < .0031308, 12.92 * x, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055) * 255 + .5).astype("uint8")

def masks():
    """True where a pixel shows a roof, a road or water, not open ground."""
    from rasterio.features import rasterize
    f = S2 / "mask.npy"
    if f.exists(): return np.load(f)
    g = to_local(shapely.from_wkb(pq.read_table(RAW / "building.parquet", columns=["geometry"])["geometry"].to_numpy(zero_copy_only=False))); g = g[shapely.area(g) > 40]
    m = rasterize(((q, 1) for q in g), (H, W), transform=T, all_touched=False, dtype="uint8"); del g
    net = pickle.load(open(BUILD / "net.pkl", "rb")); wid = [18, 14, 11, 9, 7, 4, 4, 4, 0, 0]
    r = [shapely.LineString(e["P"]).buffer(wid[e["c"]], quad_segs=2) for e in net["E"] if wid[e["c"]] and len(e["P"]) > 1]; del net
    m |= rasterize(((q, 1) for q in r), (H, W), transform=T, dtype="uint8"); del r
    w = to_local(shapely.from_wkb(pq.read_table(RAW / "water.parquet", columns=["geometry"])["geometry"].to_numpy(zero_copy_only=False))); w = w[(shapely.get_dimensions(w) == 2)]
    m |= rasterize(((q, 1) for q in w), (H, W), transform=T, all_touched=True, dtype="uint8"); m = m.astype(bool); np.save(f, m); return m

def ground():
    """Open-ground colour everywhere: roofs, roads, water and tower shadows are filled from the ground around them."""
    raw = np.load(S2 / "rgb.npy", mmap_mode="r"); mk = masks(); out = np.lib.format.open_memmap(S2 / "ground.npy", "w+", np.float32, (H, W, 3)); P = 90; G = lambda a, s: ndi.gaussian_filter(a, s, mode="nearest", truncate=3)
    for y in range(0, H, 850):
        a, b = max(0, y - P), min(H, y + 850 + P); c = raw[a:b].astype(np.float32) * 1e-4; ok = (c.min(2) > 0) & ~mk[a:b]; c = np.minimum(c, .62)
        lum = c @ np.array([.3, .59, .11], np.float32); sea = lum < .045; w = (ok & ~sea).astype(np.float32); avg = G(lum * w, 12) / (G(w, 12) + 1e-4)
        w *= np.clip((lum / (avg + 1e-3) - .45) / .3, .02, 1)  # tower shadows count little
        res = None
        for s in (45, 14, 5, 1.6):
            q = G(w, s); v = np.stack([G(c[..., k] * w, s) for k in range(3)], 2) / (q[..., None] + 1e-5); t = np.clip((q - .03) / .25, 0, 1)[..., None]
            if res is None: res = np.where(q[..., None] > 1e-3, v, np.array([.34, .265, .19], np.float32))
            else: res = res * (1 - t) + v * t
        t = np.clip(G(w, 1.0) * 1.4 - .5, 0, 1)[..., None] * w[..., None]; res = res * (1 - .65 * t) + c * .65 * t
        den = np.clip(G(mk[a:b].astype(np.float32), 9) * 1.6, 0, 1)[..., None]; res = res * (1 + .45 * den)  # mixed pixels between buildings hold shade; lift them to sunlit ground
        out[y:min(H, y + 850)] = res[y - a:y - a + min(850, H - y)]; print("ground", y, flush=True)
    out.flush()

def tile_list():
    f = ROOT / "public" / "world" / "manifest.json"
    if f.exists(): return [tuple(map(int, k.split("_"))) for k in json.loads(f.read_text())["tiles"]]
    r = load_region(); shapely.prepare(r); a = [int(v // TILE) for v in r.bounds]
    return [(i, j) for i in range(a[0], a[2] + 1) for j in range(a[1], a[3] + 1) if r.intersects(shapely.box(i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE))]

def tiles():
    if not (S2 / "ground.npy").exists(): ground()
    g = np.load(S2 / "ground.npy", mmap_mode="r"); SAT.mkdir(parents=True, exist_ok=True); L = tile_list(); tot = 0; big = 0; keep = {f"{i}_{j}.webp" for i, j in L}
    for f in SAT.glob("*.webp"):
        if f.name not in keep: f.unlink()
    for i, j in L:
        # Texel centres sit on the tile edges, so neighbours share a border and no seam shows.
        x = (i * TILE - X0) / RES - .5 + np.linspace(0, TILE / RES, PX); y = (Y1 - (j + 1) * TILE) / RES - .5 + np.linspace(0, TILE / RES, PX)
        c0, r0 = int(x[0]) - 2, int(y[0]) - 2; w = np.asarray(g[max(0, r0):r0 + 106, max(0, c0):c0 + 106]); yy, xx = np.meshgrid(y - max(0, r0), x - max(0, c0), indexing="ij")
        im = np.stack([ndi.map_coordinates(w[..., k], (yy, xx), order=1, mode="nearest") for k in range(3)], 2); f = SAT / f"{i}_{j}.webp"
        for q in (92, 84, 72, 55):
            Image.fromarray(enc(im)).save(f, quality=q, method=6); n = f.stat().st_size
            if n < 5000: break
        tot += n; big = max(big, n)
    print(len(L), "tiles", tot // 1024, "KB, largest", big, "bytes")

def far():
    raw = np.load(S2 / "rgb.npy", mmap_mode="r"); k = FAR.PX // RES; h, w = H // k, W // k; out = np.zeros((h, w, 3), np.float32); cov = np.zeros((h, w), np.float32)
    for y in range(0, h, 100):
        n = min(100, h - y); c = raw[y * k:(y + n) * k].astype(np.float32).reshape(n, k, w, k, 3) * 1e-4; o = (c.min(4) > 0).astype(np.float32); s = o.sum((1, 3)); out[y:y + n] = (c * o[..., None]).sum((1, 3)) / np.maximum(s, 1)[..., None]; cov[y:y + n] = s
    out[cov < 1] = (.022, .045, .055)  # open sea beyond the scenes
    # Each scene has its own sun glint, so open sea far from land goes to one colour. Shoals near the shore stay as measured.
    lab, _ = ndi.label(ndi.binary_opening(out[..., 0] < .045, iterations=2)); sea = lab == np.bincount(lab[:h // 2, :w // 4].ravel())[1:].argmax() + 1
    hole, _ = ndi.label(~sea, np.ones((3, 3))); sea |= (np.bincount(hole.ravel()) < 150)[hole]  # ships and their wakes
    d = ndi.distance_transform_edt(sea); t = np.clip((d - 8) / 70, 0, 1); t = (t * t * (3 - 2 * t))[..., None]; out = out * (1 - t) + np.array((.021, .042, .052), np.float32) * t
    p = ROOT / "public" / "world" / "far.webp"; Image.fromarray(enc(out)).save(p, quality=78, method=6); print("far", w, h, p.stat().st_size // 1024, "KB")

if __name__ == "__main__":
    {"mosaic": mosaic, "ground": ground, "tiles": tiles, "far": far}[sys.argv[1]]()
