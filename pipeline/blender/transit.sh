#!/bin/bash
# Builds stations, trains and vehicles with Blender and packs them for the game. usage: transit.sh <workDir> [python]
set -e; cd "$(dirname "$0")/../.."; W=${1:?work dir}; PY=${2:-python3}; B=pipeline/blender; mkdir -p "$W"/{st,tr,rd,all,out}
$PY $B/transit_letters.py; $PY $B/transit_stations.py "$W/st"; $PY $B/transit_trains.py "$W/tr"
left=$($PY -c "import sys;sys.path.insert(0,'$B');import transit_road as r;print(*r.ALL)"); while [ -n "$left" ]; do left=$($PY $B/transit_road.py "$W/rd" $left | tee /dev/stderr | sed -n 's/^\[road\] left //p' | tr '\n' ' '); done
cp "$W"/st/*.glb "$W"/tr/*.glb "$W/all"; node $B/transit_join.mjs "$W/rd" "$W/all/traffic_heavy.glb"; node art/compress.mjs "$W/all" "$W/out"; cp "$W"/out/*.glb public/assets/models/
