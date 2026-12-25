#!/usr/bin/env bash
# Rebuild the places along the Creek: Blender, then packing and Draco.   BLENDER_PY=<python with bpy> bash pipeline/blender/sights_creekside.sh [ids...]
set -euo pipefail
cd "$(dirname "$0")/../.."; PY="${BLENDER_PY:-python3}"; T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT; mkdir -p "$T/raw" "$T/out"
"$PY" pipeline/blender/sights_creekside.py "$T/raw" "$@" | grep '^\[' ; node art/compress.mjs "$T/raw" "$T/out"; cp "$T"/out/landmarks_*.glb public/assets/models/
