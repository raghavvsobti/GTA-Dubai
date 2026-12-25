"""Build a smoothed bare-earth height field for the emirate.

Source: AWS Terrain Tiles (Terrarium encoding). In towns the source includes
building heights, so a grey opening plus a wide blur removes them. In the Hajar
mountains around Hatta the relief is real, so we keep most of the detail."""
import io
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests, pyproj
from PIL import Image
from scipy import ndimage as nd
from config import BBOX, BUILD, PROJ
import math

Z = 12
STEP = 25.0

def deg2num(lon, lat):
    n = 2 ** Z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n

def main():
    x0, y0 = deg2num(BBOX[0], BBOX[3]); x1, y1 = deg2num(BBOX[2], BBOX[1])
    x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
    mosaic = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)

    def get(t):
        x, y = t
        r = requests.get(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png", timeout=60)
        r.raise_for_status()
        a = np.asarray(Image.open(io.BytesIO(r.content)).convert("RGB")).astype(np.float32)
        return x, y, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

    with ThreadPoolExecutor(12) as ex:
        for x, y, h in ex.map(get, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]):
            mosaic[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = h

    # Local metric grid. Rows run south to north.
    gx = np.arange(-66000, 93001, STEP); gy = np.arange(-70000, 15001, STEP)
    inv = pyproj.Transformer.from_crs(PROJ, 4326, always_xy=True)
    out = np.zeros((len(gy), len(gx)), np.float32)
    for r in range(0, len(gy), 200):
        X, Y = np.meshgrid(gx, gy[r:r + 200])
        lon, lat = inv.transform(X, Y)
        px = ((lon + 180) / 360 * 2 ** Z - x0) * 256 - .5
        py = ((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * 2 ** Z - y0) * 256 - .5
        out[r:r + 200] = nd.map_coordinates(mosaic, [py, px], order=1, mode="nearest")
    raw = np.clip(out, -2, 1500)
    opened = nd.grey_opening(nd.gaussian_filter(raw, 1.0), size=(13, 13))
    town = nd.gaussian_filter(opened, 10)
    hills = nd.gaussian_filter(raw, 1.2)
    # Mean slope over 1.5 km separates mountains from building noise.
    gyy, gxx = np.gradient(nd.gaussian_filter(raw, 12), STEP)
    w = np.clip((np.hypot(gxx, gyy) - 0.03) / 0.05, 0, 1)
    w = nd.gaussian_filter(w, 12)
    dune = nd.gaussian_filter(raw, 5)
    inland = np.clip((nd.gaussian_filter(raw, 60) - 45) / 40, 0, 1)
    base = town * (1 - inland) + dune * inland
    h = np.maximum(base * (1 - w) + hills * w, 2.0)
    np.savez_compressed(BUILD / "dem.npz", h=h.astype(np.float32), x0=gx[0], y0=gy[0], step=STEP)
    print("dem", h.shape, h.min(), h.max(), "mountain cells", int((w > .5).sum()))

if __name__ == "__main__":
    main()
