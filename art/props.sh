#!/usr/bin/env bash
# Rebuild street props and landmarks: Blender scripts, then packing and Draco. No downloads.
#   bash art/props.sh              everything
#   bash art/props.sh props        only the props
#   bash art/props.sh cayan ...    only these landmarks (the ones in pipeline/blender/sights_icons.py)
# BLENDER_PY is a Python that can import bpy (pip install bpy). Without it the script tries art/.venv, then python3. TMP_ART keeps the intermediate files.
set -euo pipefail
cd "$(dirname "$0")/.."
PY="${BLENDER_PY:-}"
if [ -z "$PY" ]; then for p in art/.venv/bin/python python3; do if "$p" -c 'import bpy' >/dev/null 2>&1; then PY="$p"; break; fi; done; fi
[ -n "$PY" ] || { echo "Set BLENDER_PY to a Python with the bpy module." >&2; exit 1; }
T="${TMP_ART:-$(mktemp -d)}"; mkdir -p "$T/raw" "$T/out"; [ -n "${TMP_ART:-}" ] || trap 'rm -rf "$T"' EXIT
rm -f "$T"/raw/*.glb "$T"/out/*.glb
want=("$@"); lm=(); props=0
if [ ${#want[@]} -eq 0 ]; then props=1; else for w in "${want[@]}"; do if [ "$w" = props ]; then props=1; else lm+=("$w"); fi; done; fi
if [ $props = 1 ]; then "$PY" art/blender/props.py "$T/raw" | grep '^\[' ; fi
if [ ${#want[@]} -eq 0 ] || [ ${#lm[@]} -gt 0 ]; then "$PY" pipeline/blender/sights_icons.py "$T/raw" ${lm[@]+"${lm[@]}"} | grep '^\['; fi
# compress.mjs also writes a manifest. The one in public/ belongs to the cars, so pack in the temporary folder and copy only the models.
node art/compress.mjs "$T/raw" "$T/out"
mkdir -p public/assets/models; cp "$T"/out/*.glb public/assets/models/
