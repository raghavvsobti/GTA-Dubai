#!/usr/bin/env bash
# Rebuild the gardens, lakes, desert and Hatta: Blender, packing and Draco, then data/sights/nature.json and the places of the plants. No downloads.
#   BLENDER_PY=<python with bpy> bash pipeline/blender/sights_nature.sh [ids...]     KEEP=<folder> keeps the raw files, so a few ids are enough next time
set -euo pipefail
cd "$(dirname "$0")/../.."; PY="${BLENDER_PY:-python3}"; T="${KEEP:-$(mktemp -d)}"; [ -n "${KEEP:-}" ] || trap 'rm -rf "$T"' EXIT; mkdir -p "$T/raw"; rm -rf "$T/out" "$T/new"; mkdir -p "$T/out" "$T/new"; touch "$T/start"
"$PY" pipeline/blender/sights_nature.py "$T/raw" "$@" | grep '^\[nature'
find "$T/raw" -name 'landmarks_*.glb' -newer "$T/start" -exec cp {} "$T/new/" \;
# compress.mjs also writes a manifest. The one in public/ belongs to the cars, so pack in the temporary folder and copy only the models.
node art/compress.mjs "$T/new" "$T/out"; cp "$T"/out/landmarks_*.glb public/assets/models/; "$PY" pipeline/blender/sights_nature_rows.py "$T/raw/sizes.json"
