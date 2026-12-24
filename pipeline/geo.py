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

class Terrain:
    def __init__(self):
        z = np.load(BUILD / "dem.npz"); self.h = z["h"]; self.x0 = float(z["x0"]); self.y0 = float(z["y0"]); self.s = float(z["step"])
    def grid(self, tx, ty):
        n = int(TILE / self.s); i = int((tx * TILE - self.x0) / self.s); j = int((ty * TILE - self.y0) / self.s)
        return self.h[j:j + n + 1, i:i + n + 1]
