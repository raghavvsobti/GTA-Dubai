#!/usr/bin/env bash
# Rebuild the landmarks of landmarks_city.py: Blender, then packing and Draco. No downloads. The first ten have sights_icons.sh.
#   BLENDER_PY=<python with bpy> bash pipeline/blender/landmarks_city.sh [ids...]
set -euo pipefail
cd "$(dirname "$0")/../.."; PY="${BLENDER_PY:-python3}"; T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT; mkdir -p "$T/raw" "$T/out"
"$PY" pipeline/blender/landmarks_city.py "$T/raw" "$@" | grep '^\['
# compress.mjs also writes a manifest. The one in public/ belongs to the cars, so pack in the temporary folder and copy only the models.
node art/compress.mjs "$T/raw" "$T/out"; cp "$T"/out/landmarks_*.glb public/assets/models/
