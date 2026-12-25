#!/usr/bin/env bash
# Rebuild cars, traffic and people (landmarks and props: art/props.sh): TypeScript builders -> Blender -> Draco.
#   art/build.sh            everything
#   art/build.sh patrol     only the named files
# BLENDER_PYTHON must point at a Python that can `import bpy` (pip install bpy).
set -euo pipefail
cd "$(dirname "$0")/.."
work=node_modules/.cache/dd-models
python="${BLENDER_PYTHON:-python3}"
"$python" -c 'import bpy' 2>/dev/null || { echo "BLENDER_PYTHON ($python) cannot import bpy. See art/README.md." >&2; exit 1; }
[ $# -gt 0 ] || rm -rf "$work"
node art/export.mjs "$work/raw" "$@"
"$python" art/blender/finish.py "$work/raw" "$work/glb" "$@" | grep '^\[finish\]'
node art/compress.mjs "$work/glb" public/assets/models "$@"
