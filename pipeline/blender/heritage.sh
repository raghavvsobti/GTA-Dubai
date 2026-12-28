#!/usr/bin/env bash
# Rebuild the relief of the old quarters: coral stone, screens, windows, doors, shutter, lantern and goods. No downloads, no photos.
#   BLENDER_PY=<python with bpy, scipy and pillow> BASISU=<basisu> bash pipeline/blender/heritage.sh [cells...]
# Names of cells render only those, the rest comes from TMP_ART. All of them take about 30 minutes on three cores.
set -euo pipefail
cd "$(dirname "$0")/../.."; PY="${BLENDER_PY:-python3}"; T="${TMP_ART:-$(mktemp -d)}"; [ -n "${TMP_ART:-}" ] || trap 'rm -rf "$T"' EXIT; O=public/assets/textures; mkdir -p "$T/cells" "$T/pack"
[ "${1:-}" = pack ] || "$PY" pipeline/blender/heritage_parts.py "$T/cells" "$@" | grep '^\['
for n in ${SIZES:-512 1024}; do mkdir -p "$O/$n"; rm -f "$T"/pack/*; "$PY" pipeline/blender/heritage_parts.py --pack "$T/cells" "$T/pack" "$n"
  "$BASISU" -ktx2 -mipmap -linear -ktx2_zstandard_level 18 -uastc -uastc_level "${LEVEL:-2}" -uastc_rdo_l "${RDO:-1.5}" -tex_type 2darray "$T"/pack/*.png -output_file "$O/$n/heritage.ktx2" > "$T/log" || { cat "$T/log"; exit 1; }
  ls -l "$O/$n/heritage.ktx2" | awk '{print $5, $9}'
done
