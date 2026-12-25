"""Shared configuration for the Drive Dubai geographic pipeline."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Raw downloads are large. They live outside git; override with DD_CACHE.
CACHE = Path(os.environ.get("DD_CACHE", ROOT.parent / "gta-cache"))
RAW = CACHE / "raw"
BUILD = CACHE / "build"
for d in (RAW, BUILD):
    d.mkdir(parents=True, exist_ok=True)

OVERTURE_RELEASE = os.environ.get("DD_OVERTURE", "2026-12-16.0")
PLANET_FILE = os.environ.get("DD_PLANET", "planet-261221")
PLANET_URL = (
    "https://osm-planet-us-west-2.s3.dualstack.us-west-2.amazonaws.com/"
    f"planet/pbf/20{PLANET_FILE[7:9]}/{PLANET_FILE}.osm.pbf"
)
# Search box. The real extent comes from the emirate boundary polygon.
BBOX = (54.70, 24.55, 56.30, 25.42)
# World origin: Al Karama. Projection is transverse Mercator with k=1, so
# scale error stays under 0.01 % within 80 km of the central meridian.
ORIGIN_LON, ORIGIN_LAT = 55.3000, 25.2450
PROJ = (
    f"+proj=tmerc +lat_0={ORIGIN_LAT} +lon_0={ORIGIN_LON} +k=1 +x_0=0 +y_0=0 "
    "+ellps=WGS84 +units=m +no_defs"
)
TILE = 1000.0  # metres
# The map ends here, metres. Horizon and satellite pictures cover the same box.
BOX = (-66000, -70000, 93000, 15000)
def in_box(tx, ty): return BOX[0] <= tx * TILE < BOX[2] and BOX[1] <= ty * TILE < BOX[3]
# Where a build writes. update.py points this at a staging folder.
WORLD = Path(os.environ.get("DD_WORLD", ROOT / "public" / "world"))
