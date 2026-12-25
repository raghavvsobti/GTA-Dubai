"""What the satellite sees of the city itself: measured roof colour and measured greenery, per map tile.

  python 11_satellite_city.py nir     read the near-infrared band into the cache at 10 m
  python 11_satellite_city.py tiles   write public/world/city/<tx>_<ty>.webp

Each file is 128 by 256 pixels. The top half is the unmasked surface colour, sRGB. The bottom half is the share of
living plants from 0 to 255, from the vegetation index (B08 - B04) / (B08 + B04). Texels line up with public/world/sat.
Every map tile has a file, so the game never asks for a missing one. Contains modified Copernicus Sentinel data 2026.
"""
import importlib, sys, time
import numpy as np, rasterio, rasterio.warp
from PIL import Image
from rasterio.enums import Resampling
from rasterio.vrt import WarpedVRT
from rasterio.windows import Window
from scipy import ndimage as ndi
from config import PROJ, ROOT, TILE
S = importlib.import_module("08_satellite"); W, H, T, S2, RES, X0, Y1, PX = S.W, S.H, S.T, S.S2, S.RES, S.X0, S.Y1, S.PX
OUT = ROOT / "public" / "world" / "city"

def nir():
    out = np.lib.format.open_memmap(S2 / "ndvi.npy", "w+", np.int8, (H, W)); out[:] = -128; t0 = time.time()
    with rasterio.Env(GDAL_NUM_THREADS="2"):
        for s in S.SCENES:
            u = f"{S.B}{s}/"; v = lambda f, r: WarpedVRT(rasterio.open(u + f), crs=PROJ, transform=T, width=W, height=H, resampling=r, nodata=0, warp_mem_limit=256)
            f = rasterio.open(u + "SCL.tif"); l, bo, r, t = rasterio.warp.transform_bounds(f.crs, PROJ, *f.bounds)
            c0, c1 = max(0, int((l - X0) / RES)), min(W, int((r - X0) / RES) + 1); r0, r1 = max(0, int((Y1 - t) / RES)), min(H, int((Y1 - bo) / RES) + 1)
            if c0 >= c1 or r0 >= r1 or not (out[r0:r1, c0:c1] == -128).any(): continue
            with v("B08.tif", Resampling.bilinear) as a, v("B04.tif", Resampling.bilinear) as b, v("SCL.tif", Resampling.nearest) as scl:
                for y in range(r0, r1, 1000):
                    n = min(1000, r1 - y); o = out[y:y + n, c0:c1]
                    if not (o == -128).any(): continue
                    w = Window(c0, y, c1 - c0, n); p, q, k = a.read(1, window=w).astype("f4"), b.read(1, window=w).astype("f4"), scl.read(1, window=w)
                    m = (o == -128) & (p > 0) & (q > 0) & ~np.isin(k, (8, 9, 10)); o[m] = np.clip((p - q) / (p + q + 1) * 100, -100, 100)[m]
            print(s, "done", round((np.asarray(out[::4, ::4]) > -128).mean() * 100, 1), "% covered", round(time.time() - t0), "s", flush=True)
    out.flush()

def tiles():
    raw, nd = np.load(S2 / "rgb.npy", mmap_mode="r"), np.load(S2 / "ndvi.npy", mmap_mode="r"); OUT.mkdir(parents=True, exist_ok=True); L = S.tile_list(); keep = set(); tot = 0; green = 0.
    for i, j in L:
        x = (i * TILE - X0) / RES - .5 + np.linspace(0, TILE / RES, PX); y = (Y1 - (j + 1) * TILE) / RES - .5 + np.linspace(0, TILE / RES, PX)
        c0, r0 = max(0, int(x[0]) - 2), max(0, int(y[0]) - 2); s = np.s_[r0:r0 + 106, c0:c0 + 106]; yy, xx = np.meshgrid(y - r0, x - c0, indexing="ij")
        # Bare Dubai sand and asphalt stay under .12. Watered lawn and tree crowns pass .5.
        v = np.clip((np.maximum(nd[s], 0) / 100. - .13) / .37, 0, 1); veg = ndi.map_coordinates(v, (yy, xx), order=1, mode="nearest"); green += veg.mean()
        c = raw[s].astype("f4") * 1e-4; im = S.enc(np.stack([ndi.map_coordinates(c[..., k], (yy, xx), order=1, mode="nearest") for k in range(3)], 2))
        f = OUT / f"{i}_{j}.webp"; keep.add(f.name); Image.fromarray(np.concatenate([im, np.repeat((veg * 255).astype("uint8")[..., None], 3, 2)])).save(f, quality=70, method=6); tot += f.stat().st_size
    for f in OUT.glob("*.webp"):
        if f.name not in keep: f.unlink()
    print(len(keep), "of", len(L), "tiles", tot // 1024, "KB, green", round(green, 1), "square km")

if __name__ == "__main__": {"nir": nir, "tiles": tiles}[sys.argv[1]]()
