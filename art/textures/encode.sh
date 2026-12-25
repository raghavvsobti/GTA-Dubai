#!/usr/bin/env bash
# Masters to KTX2. Usage: encode.sh MASTERS OUT BASISU "SIZES" [set ...]
# BASISU is the Basis Universal command line tool, for example from the npm package @gpu-tex-enc/basis (Apache 2.0).
set -euo pipefail
M=$1; O=$2; B=$3; SIZES=$4; shift 4; SETS=${*:-asphalt asphalt_new concrete plaster pavers kerb sand grass metal glass water sea}
CLOSE=" asphalt asphalt_new concrete plaster pavers sand grass water sea " # Surfaces seen from under two metres, and waves, get 4096 px.
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; run() { "$B" -ktx2 -mipmap -ktx2_zstandard_level 18 "$@" > "$T/log" || { cat "$T/log"; exit 1; }; }
for n in $SIZES; do for s in $SETS; do
  [ $n = 4096 ] && [[ $CLOSE != *" $s "* ]] && continue
  d=$O/$n; mkdir -p "$d"; R=(-resample $n $n); [ $n = 4096 ] && R=()
  # Colour is ETC1S. The packed normal map is UASTC up to 2048. At 4096 a texel is 1 mm, so ETC1S is enough and four times smaller.
  [ $s = water ] || [ $s = sea ] || run -q 192 -max_endpoints 6000 -max_selectors 6000 ${R[@]+"${R[@]}"} -no_alpha "$M/${s}_albedo.png" -output_file "$d/${s}_albedo.ktx2"
  if [ $n = 4096 ]; then run -linear -q 255 -max_endpoints 12000 -max_selectors 12000 "$M/${s}_nra.png" -output_file "$d/${s}_nra.ktx2"
  else run -linear -uastc -uastc_level 2 "${R[@]}" "$M/${s}_nra.png" -output_file "$d/${s}_nra.ktx2"; fi
  echo "$n $s $(du -k "$d/${s}_nra.ktx2" | cut -f1) KB"
done; done
