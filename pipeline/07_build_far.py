"""Distant ground: one small colour image and a 1 km height grid for the horizon."""
import gzip, json, pickle
import numpy as np, pyarrow.parquet as pq, shapely
from PIL import Image, ImageDraw, ImageFilter
from config import RAW, BUILD, ROOT
from geo import Terrain, to_local

X0, Y0, X1, Y1, PX = -66000, -70000, 93000, 15000, 50
W, H = (X1 - X0) // PX, (Y1 - Y0) // PX
def main():
    im = Image.new("RGB", (W, H), "#cfae7c"); d = ImageDraw.Draw(im)
    def poly(g, c):
        for p in shapely.get_parts(shapely.make_valid(g)):
            if p.geom_type != "Polygon" or p.area < 6000: continue
            f = lambda r: [((x - X0) / PX, H - (y - Y0) / PX) for x, y in shapely.get_coordinates(r)]
            d.polygon(f(p.exterior), fill=c)
    ter = Terrain(); h = ter.h; sl = np.hypot(*np.gradient(h, 25)); sl = np.asarray(Image.fromarray((np.clip(sl * 3, 0, 1) * 255).astype("uint8")).resize((W, H)))[::-1]
    im = Image.composite(Image.new("RGB", (W, H), "#8a7763"), im, Image.fromarray(sl)); d = ImageDraw.Draw(im)
    b = pq.read_table(RAW / "building.parquet", columns=["bbox"])["bbox"].combine_chunks()
    lon = (b.field("xmin").to_numpy() + b.field("xmax").to_numpy()) / 2; lat = (b.field("ymin").to_numpy() + b.field("ymax").to_numpy()) / 2
    xy = shapely.get_coordinates(to_local(shapely.points(lon, lat))); g, _, _ = np.histogram2d(xy[:, 1], xy[:, 0], bins=(H, W), range=((Y0, Y1), (X0, X1)))
    m = Image.fromarray((np.clip(g[::-1] * 70, 0, 255)).astype("uint8")).filter(ImageFilter.GaussianBlur(1.6)); im = Image.composite(Image.new("RGB", (W, H), "#b3a999"), im, m); d = ImageDraw.Draw(im)
    for layer, cl, c in (("land_use", ["park", "golf_course", "grass", "farmland", "orchard"], "#75864c"), ("land_use", ["industrial"], "#a59a88")):
        t = pq.read_table(RAW / f"{layer}.parquet", columns=["geometry"], filters=[("class", "in", cl)])
        for q in to_local(shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False))): poly(q, c)
    net = pickle.load(open(BUILD / "net.pkl", "rb"))
    for e in net["E"]:
        if e["c"] <= 3: d.line([((x - X0) / PX, H - (y - Y0) / PX) for x, y in e["P"]], fill="#6c6a68", width=1)
    t = pq.read_table(RAW / "water.parquet", columns=["geometry"]); q = to_local(shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False)))
    for x in q[shapely.get_dimensions(q) == 2]: poly(x, "#2d6873")
    im.filter(ImageFilter.GaussianBlur(.5)).save(ROOT / "public" / "world" / "far.webp", quality=82)
    k = 40; z = np.round(h[::k, ::k]).astype(int)
    (ROOT / "public" / "world" / "far.json.gz").write_bytes(gzip.compress(json.dumps(dict(x0=X0, y0=Y0, w=X1 - X0, h=Y1 - Y0, step=k * 25, cols=z.shape[1], rows=z.shape[0], z=z.ravel().tolist()), separators=(",", ":")).encode(), 9, mtime=0))
    print("far", W, H, (ROOT / "public" / "world" / "far.webp").stat().st_size // 1024, "KB")
if __name__ == "__main__": main()
