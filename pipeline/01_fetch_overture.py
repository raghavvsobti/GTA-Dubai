"""Download the Overture layers that intersect the Dubai search box."""
import os, sys, time
from concurrent.futures import ThreadPoolExecutor
import pyarrow.fs as fs, pyarrow.dataset as ds, pyarrow.parquet as pq, pyarrow.compute as pc
from config import RAW, BBOX, OVERTURE_RELEASE

LAYERS = {
    "segment": "transportation/type=segment",
    "connector": "transportation/type=connector",
    "building": "buildings/type=building",
    "building_part": "buildings/type=building_part",
    "division_area": "divisions/type=division_area",
    "division": "divisions/type=division",
    "infrastructure": "base/type=infrastructure",
    "land_use": "base/type=land_use",
    "land": "base/type=land",
    "land_cover": "base/type=land_cover",
    "water": "base/type=water",
    "place": "places/type=place",
}

def fetch(name):
    out = RAW / f"{name}.parquet"
    if out.exists():
        return f"{name}: cached"
    t = time.time()
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2",
                         proxy_options=os.environ.get("HTTPS_PROXY"))
    d = ds.dataset(f"overturemaps-us-west-2/release/{OVERTURE_RELEASE}/theme={LAYERS[name]}/",
                   filesystem=s3, format="parquet")
    x0, y0, x1, y1 = BBOX
    f = ((pc.field("bbox", "xmin") < x1) & (pc.field("bbox", "xmax") > x0) &
         (pc.field("bbox", "ymin") < y1) & (pc.field("bbox", "ymax") > y0))
    tb = d.to_table(filter=f)
    pq.write_table(tb, out, compression="zstd")
    return f"{name}: {tb.num_rows} rows, {out.stat().st_size/1e6:.1f} MB, {time.time()-t:.0f}s"

if __name__ == "__main__":
    names = sys.argv[1:] or list(LAYERS)
    with ThreadPoolExecutor(6) as ex:
        for r in ex.map(fetch, names):
            print(r, flush=True)
