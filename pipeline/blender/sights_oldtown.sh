#!/usr/bin/env bash
# Rebuild the models of old Dubai: Blender, then packing and Draco. No downloads.
#   BLENDER_PY=<python with bpy> bash pipeline/blender/sights_oldtown.sh [ids...]
set -euo pipefail
cd "$(dirname "$0")/../.."; PY="${BLENDER_PY:-python3}"; T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT; mkdir -p "$T/raw" "$T/out"
"$PY" pipeline/blender/sights_oldtown.py "$T/raw" "$@" | grep '^\['
# compress.mjs also writes a manifest. The one in public/ belongs to the cars, so pack in the temporary folder and copy only the models.
node art/compress.mjs "$T/raw" "$T/out"; cp "$T"/out/landmarks_*.glb public/assets/models/
