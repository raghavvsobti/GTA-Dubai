#!/usr/bin/env bash
# Full map build. Usage: PY=/path/to/python ./build_all.sh [from_step]
set -euo pipefail
cd "$(dirname "$0")"; PY=${PY:-python3}; FROM=${1:-1}
run() { [ "$1" -lt "$FROM" ] || { echo "== $2"; $PY "${@:2}"; }; }
run 1 01_fetch_overture.py
run 1 pbf_index.py
run 2 02_fetch_osm_tags.py
run 2 02b_fetch_raceways.py scan
run 2 02b_fetch_raceways.py locate
run 3 03_fetch_dem.py
run 4 04_build_network.py
run 4 04b_align_lanes.py
run 4 04c_bridge_heights.py
run 4 04d_raceways.py
run 4 04e_clear_crossings.py
run 4 13_rail.py
run 5 05_build_tiles.py
run 6 06_build_index.py
run 6 12_sights.py
run 6 17_shops.py
run 7 07_build_far.py
