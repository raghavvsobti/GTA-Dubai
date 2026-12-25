"""Projection, boundary and terrain helpers shared by pipeline steps."""
import numpy as np, pyarrow.parquet as pq, pyproj, shapely
from config import RAW, BUILD, PROJ, TILE

_tr = pyproj.Transformer.from_crs(4326, PROJ, always_xy=True)

def to_local(g):
    def f(c):
        x, y = _tr.transform(c[:, 0], c[:, 1]); return np.c_[x, y]
    return shapely.transform(g, f)

def load_boundary():
    t = pq.read_table(RAW / "division_area.parquet", filters=[("region", "=", "AE-DU"), ("subtype", "=", "region"), ("is_land", "=", True)])
    return shapely.make_valid(to_local(shapely.from_wkb(t["geometry"][0].as_py())))

def load_region():
    """Emirate plus the transit corridor to the Hatta exclave, written by step 04."""
    return shapely.from_wkb((BUILD / "region.wkb").read_bytes())

class Terrain:
    def __init__(self):
        z = np.load(BUILD / "dem.npz"); self.h = z["h"]; self.x0 = float(z["x0"]); self.y0 = float(z["y0"]); self.s = float(z["step"])
    def grid(self, tx, ty, m=0):
        n = int(TILE / self.s); i = int((tx * TILE - self.x0) / self.s) - m; j = int((ty * TILE - self.y0) / self.s) - m; w = n + 1 + 2 * m
        I = np.clip(np.arange(i, i + w), 0, self.h.shape[1] - 1); J = np.clip(np.arange(j, j + w), 0, self.h.shape[0] - 1)
        return self.h[np.ix_(J, I)]

def enc_heights(H):
    """Decimetre heights: row starts are coded against the row above, the rest against the left neighbour."""
    d = np.round(H * 10).astype(int); r = np.hstack([d[:, :1], np.diff(d, axis=1)]); r[1:, 0] = np.diff(d[:, 0])
    return r.ravel().tolist()
