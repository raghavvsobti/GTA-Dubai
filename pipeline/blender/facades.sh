#!/usr/bin/env bash
# Rebuild the pictures of the facades: rooms behind glass and relief of windows and shop fronts. No downloads, no photos.
#   BLENDER_PY=<python with bpy, scipy and pillow> BASISU=<basisu> bash pipeline/blender/facades.sh [rooms] [parts] [pack]
# Without arguments all steps run. TMP_ART keeps the pictures between the steps. The rooms take about 40 minutes on four cores. SIZES picks the sizes to pack.
set -euo pipefail
cd "$(dirname "$0")/../.."; PY="${BLENDER_PY:-python3}"; T="${TMP_ART:-$(mktemp -d)}"; [ -n "${TMP_ART:-}" ] || trap 'rm -rf "$T"' EXIT
STEPS="${*:-rooms parts pack}"; O=public/assets/textures; has() { [[ " $STEPS " == *" $1 "* ]]; }
if has rooms; then SAMPLES="${SAMPLES:-24}" "$PY" pipeline/blender/shop_rooms.py "$T/R" | grep '^\['; fi
if has parts; then "$PY" pipeline/blender/facade_parts.py "$T/p" | grep '^\['; fi
if has pack; then
  "$PY" pipeline/blender/facade_pack.py "$T/R" "$T/p" "$T/pack"
  # The parts carry normals and heights, so UASTC keeps their four channels apart. The rooms are seen through glass: ETC1S is a third of the size.
  for n in ${SIZES:-1024 2048 4096}; do mkdir -p "$O/$n"; R=(-resample "$n" "$n"); [ "$n" = 4096 ] && R=()
    for k in rooms parts; do [ "$n$k" = 1024parts ] && continue; F=(-q 255 -max_endpoints 16000 -max_selectors 16000); [ $k = parts ] && F=(-uastc -uastc_level "${LEVEL:-2}" -uastc_rdo_l "${RDO:-1.5}")
      "$BASISU" -ktx2 -mipmap -mip_clamp -linear -ktx2_zstandard_level 18 "${F[@]}" ${R[@]+"${R[@]}"} -tex_type 2darray "$T/pack/${k}_0.png" "$T/pack/${k}_1.png" -output_file "$O/$n/facade_$k.ktx2" > "$T/log" || { cat "$T/log"; exit 1; }
      ls -l "$O/$n/facade_$k.ktx2" | awk '{print $5, $9}'
    done
  done
fi
