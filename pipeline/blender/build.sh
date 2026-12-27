#!/usr/bin/env bash
# Rebuild plants and street furniture: Blender renders the leaves and shapes, basisu and Draco pack them. No downloads, no photos.
#   BLENDER_PY=<python with bpy, scipy and pillow> BASISU=<basisu> bash pipeline/blender/build.sh [leaves] [plants] [street] [roofs] [roadside] [pack]
# Without arguments all steps run. TMP_ART keeps the intermediate files, so one step can run alone later.
set -euo pipefail
cd "$(dirname "$0")/../.."; PY="${BLENDER_PY:-python3}"; T="${TMP_ART:-$(mktemp -d)}"; [ -n "${TMP_ART:-}" ] || trap 'rm -rf "$T"' EXIT
STEPS="${*:-leaves plants street roofs roadside pack}"; O=public/assets/plants; mkdir -p "$T/raw" "$T/out" "$O"
has() { [[ " $STEPS " == *" $1 "* ]]; }
if has leaves; then "$PY" pipeline/blender/leaves.py "$T" | grep '^\[' ; fi
if has plants; then "$PY" pipeline/blender/plants.py "$T" | grep '^\[' ; fi
if has street; then "$PY" pipeline/blender/street.py "$T" | grep '^\[' ; fi
if has roofs; then "$PY" pipeline/blender/roofs.py "$T" | grep '^\[' ; fi
if has roadside; then "$PY" pipeline/blender/roadside.py "$T" | grep '^\[' ; fi
if has pack; then
  # Colour with alpha as ETC1S at the highest quality. Normal, light and occlusion need half the size.
  "$BASISU" -ktx2 -mipmap -mip_clamp -ktx2_zstandard_level 18 -q 255 -max_endpoints 12000 -max_selectors 12000 "$T/leaf_color.png" -output_file "$O/leaf_color.ktx2" > "$T/log"
  "$BASISU" -ktx2 -mipmap -mip_clamp -ktx2_zstandard_level 18 -q 255 -max_endpoints 8000 -max_selectors 8000 "$T/tree_color.png" -output_file "$O/tree_color.ktx2" > "$T/log"
  "$BASISU" -ktx2 -mipmap -mip_clamp -ktx2_zstandard_level 18 -linear -uastc -uastc_level 2 -uastc_rdo_l 1.5 -resample 1024 1024 "$T/leaf_data.png" -output_file "$O/leaf_data.ktx2" > "$T/log"
  "$BASISU" -ktx2 -mipmap -mip_clamp -ktx2_zstandard_level 18 -linear -uastc -uastc_level 2 -uastc_rdo_l 1.5 -resample 1024 512 "$T/tree_data.png" -output_file "$O/tree_data.ktx2" > "$T/log"
  # compress.mjs also writes a manifest. The one in public/ belongs to the cars, so pack in the temporary folder.
  node art/compress.mjs "$T/raw" "$T/out"; cp "$T/out/plants.glb" "$T/out/street.glb" "$T/out/roofs.glb" "$O/"; mkdir -p public/assets/roadside; cp "$T/out/roadside.glb" public/assets/roadside/; ls -l "$O"
fi
