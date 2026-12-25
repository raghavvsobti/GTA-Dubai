"""Ground beyond the loaded map tiles: colour, water and shape, made from the same sources as the tiles, so nothing changes when a tile takes over.

  python 14_far.py          write public/assets/far/colour.webp and shape.bin.gz (needs the height grid, water.parquet and the Sentinel-2 cache of 08_satellite.py)

colour.webp   RGB: open ground, sRGB, 50 m a pixel. Alpha: 255 on land down to 128 on water, so the shader draws a sharp shore from it.
shape.bin.gz  uint16 columns, rows, then per 1 km cell one byte with its level (cell side in 1, 2, 4 or 8 parts) and one byte with the depth in metres it sinks under loaded tiles,
              then the vertices of all cells row by row: all heights (int16, half metres), all east slopes, all north slopes (int8, 1/48).
Contains modified Copernicus Sentinel data 2026 and Copernicus DEM.
"""
import gzip, sys
import numpy as np, pyarrow.parquet as pq, shapely
from PIL import Image
from scipy import ndimage as ndi
from config import BOX, CACHE, RAW, ROOT
from geo import Terrain, load_region, to_local
X0, Y0, X1, Y1 = BOX; S2 = CACHE / "s2"; OUT = ROOT / "public" / "assets" / "far"; PX, RES = 50, 10

def enc(x):
    x = np.clip(x, 0, 1); return (np.where(x < .0031308, 12.92 * x, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055) * 255 + .5).astype("uint8")

def colour():
    from rasterio.features import rasterize
    from rasterio.transform import from_origin
    W, H = (X1 - X0) // RES, (Y1 - Y0) // RES; k = PX // RES; h, w = H // k, W // k; T = from_origin(X0, Y1, RES, RES)
    g = np.load(S2 / "ground.npy", mmap_mode="r"); raw = np.load(S2 / "rgb.npy", mmap_mode="r"); q = to_local(shapely.from_wkb(pq.read_table(RAW / "water.parquet", columns=["geometry"])["geometry"].to_numpy(zero_copy_only=False))); q = q[(shapely.get_dimensions(q) == 2) & (shapely.area(q) > 400)]
    wet = rasterize(((p, 1) for p in q), (H, W), transform=T, dtype="uint8").reshape(h, k, w, k).mean((1, 3), dtype=np.float32); mk = np.load(S2 / "mask.npy", mmap_mode="r"); C = np.zeros((h, w, 3), np.float32); R = np.zeros_like(C); B = np.zeros((h, w), np.float32)
    for y in range(0, h, 100):
        s = slice(y * k, min(H, (y + 100) * k)); n = (s.stop - s.start) // k; C[y:y + n] = np.asarray(g[s]).reshape(n, k, w, k, 3).mean((1, 3)); R[y:y + n] = (raw[s].astype(np.float32) * 1e-4).reshape(n, k, w, k, 3).mean((1, 3)); B[y:y + n] = np.asarray(mk[s]).reshape(n, k, w, k).mean((1, 3), dtype=np.float32)
    # Towns far away show roofs and shade as well as ground. The scenes end in the open sea: dark there without a map outline is water too.
    b = np.clip(ndi.gaussian_filter(np.clip(B - wet, 0, 1), 2) * 2, 0, 1)[..., None] * .5 * (R.min(2) > 0)[..., None]; C = C * (1 - b) + R * b
    none = R.max(2) == 0; lab, _ = ndi.label(wet > .5); sea = lab == np.bincount(lab[lab > 0]).argmax(); wet[none & (ndi.distance_transform_edt(~sea) < 400)] = 1
    dry = wet < .02; i = ndi.distance_transform_edt(~dry, return_distances=False, return_indices=True); C = C[i[0], i[1]]
    a = Image.fromarray(np.dstack([enc(C), (255 - 127 * np.clip(wet, 0, 1) + .5).astype("uint8")])); f = OUT / "colour.webp"; a.save(f, quality=74, alpha_quality=90, method=6); print("colour", a.size, f.stat().st_size // 1024, "KB, water", round(float(wet.mean()) * 100, 1), "%")

def shape(sub=8):
    t = Terrain(); st = int(1000 / sub / t.s); nx, ny = (X1 - X0) // 1000, (Y1 - Y0) // 1000; h = t.h.astype(np.float32); z = h[::st, ::st][:ny * sub + 1, :nx * sub + 1]
    gy, gx = np.gradient(ndi.gaussian_filter(h, 2), t.s); gx, gy = (a[::st, ::st][:ny * sub + 1, :nx * sub + 1] for a in (gx, gy))
    r = load_region(); near = np.zeros((ny, nx), bool); shapely.prepare(r); near[:] = [[r.intersects(shapely.box(X0 + i * 1000, Y0 + j * 1000, X0 + i * 1000 + 1000, Y0 + j * 1000 + 1000)) for i in range(nx)] for j in range(ny)]; dist = ndi.distance_transform_edt(~near)
    full = lambda a, n: ndi.map_coordinates(a, np.meshgrid(np.linspace(0, n, sub + 1), np.linspace(0, n, sub + 1), indexing="ij"), order=1); L = np.zeros((ny, nx), int); E = np.zeros((ny, nx, 4))
    for j in range(ny):
        for i in range(nx):
            c = z[j * sub:(j + 1) * sub + 1, i * sub:(i + 1) * sub + 1]; d = h[j * 40:j * 40 + 41, i * 40:i * 40 + 41]; tol = 6 + 5 * dist[j, i]
            for l in range(4): n = 1 << l; E[j, i, l] = np.abs(ndi.zoom(c[::sub // n, ::sub // n], 41 / (n + 1), order=1, grid_mode=False, mode="nearest")[:41, :41] - d[:41, :41]).max() if d.shape == (41, 41) else 0
            ok = np.flatnonzero(E[j, i] < tol); L[j, i] = ok[0] if len(ok) else 3
    H, U, V = [], [], []; tri = 0; lv = lambda j, i: L[j, i] if 0 <= j < ny and 0 <= i < nx else 3
    for j in range(ny):
        for i in range(nx):
            n = 1 << L[j, i]; s = sub // n; pick = lambda a: a[j * sub:(j + 1) * sub + 1:s, i * sub:(i + 1) * sub + 1:s].copy(); c = [pick(a) for a in (z, gx, gy)]; tri += 2 * n * n
            for a in c:  # the finer side of a border follows the coarser one, so no crack opens
                for m, e in ((lv(j - 1, i), a[0]), (lv(j + 1, i), a[-1]), (lv(j, i - 1), a[:, 0]), (lv(j, i + 1), a[:, -1])):
                    if m < L[j, i]: q = n >> m; e[:] = np.interp(np.arange(n + 1), np.arange(0, n + 1, q), e[::q])
            for o, a in zip((H, U, V), c): o.append(a.ravel())
    H, U, V = (np.concatenate(a) for a in (H, U, V)); sink = np.clip(3 + np.take_along_axis(E, L[..., None], 2)[..., 0], 4, 40).round().astype("uint8"); q = lambda a: np.clip(np.round(a * 48), -127, 127).astype("int8").tobytes()
    b = np.array([nx, ny], "<u2").tobytes() + L.astype("uint8").tobytes() + sink.tobytes() + np.round(H * 2).astype("<i2").tobytes() + q(U) + q(V); f = OUT / "shape.bin.gz"; f.write_bytes(gzip.compress(b, 9, mtime=0)); print("shape", nx, ny, "cells of level", np.bincount(L.ravel()), "vertices", len(H), "triangles", tri, f.stat().st_size // 1024, "KB, sink in the city", np.percentile(sink[near], [50, 90, 99]))

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for f in ([globals()[a] for a in sys.argv[1:]] or [colour, shape]): f()
