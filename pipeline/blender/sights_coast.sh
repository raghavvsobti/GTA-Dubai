#!/usr/bin/env bash
# Rebuild the coast group: Blender, then packing and Draco. No downloads. Run sights_coast_plan.py first when a row or an outline changed.
#   BLENDER_PY=<python with bpy> bash pipeline/blender/sights_coast.sh [ids...]
set -euo pipefail
cd "$(dirname "$0")/../.."; PY="${BLENDER_PY:-python3}"; T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT; mkdir -p "$T/raw" "$T/out"
"$PY" pipeline/blender/sights_coast.py "$T/raw" "$@" | grep '^\['
node art/compress.mjs "$T/raw" "$T/out"; cp "$T"/out/landmarks_*.glb public/assets/models/ # compress.mjs also writes a manifest, the one in public/ belongs to the cars
