#!/usr/bin/env bash
# Rebuild cars, traffic and people (landmarks and props: art/props.sh): TypeScript builders -> bake -> Draco.
#   art/build.sh            everything
#   art/build.sh patrol     only the named files
# Vehicles are finished by bake.mjs, people by Blender: BLENDER_PYTHON must then point at a Python that can `import bpy` (pip install bpy).
set -euo pipefail
cd "$(dirname "$0")/.."
work=node_modules/.cache/dd-models
python="${BLENDER_PYTHON:-python3}"
[ $# -gt 0 ] || rm -rf "$work"
node art/export.mjs "$work/raw" "$@"
[ $# -gt 0 ] || set -- $(ls "$work/raw" | sed -n 's/\.json$//p')
cars=(); people=(); for id in "$@"; do if [ "$id" = people ]; then people+=("$id"); else cars+=("$id"); fi; done
[ ${#cars[@]} -eq 0 ] || node art/bake.mjs "$work/raw" "$work/glb" "${cars[@]}"
if [ ${#people[@]} -gt 0 ]; then
  "$python" -c 'import bpy' 2>/dev/null || { echo "BLENDER_PYTHON ($python) cannot import bpy. See art/README.md." >&2; exit 1; }
  "$python" art/blender/finish.py "$work/raw" "$work/glb" "${people[@]}" | grep '^\[finish\]'
fi
node art/compress.mjs "$work/glb" public/assets/models "$@"
