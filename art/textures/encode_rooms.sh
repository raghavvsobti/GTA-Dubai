#!/usr/bin/env bash
# Masters of make_rooms.py to KTX2 for the rooms. Usage: encode_rooms.sh MASTERS public/assets/rooms BASISU set[:largest] ...
# ETC1S at all sizes: a texel is half a millimetre or less, and one room may download 12 MB on the upper tiers.
set -euo pipefail
M=$1; O=$2; B=$3; shift 3; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
run() { "$B" -ktx2 -mipmap -no_multithreading -ktx2_zstandard_level 18 "$@" > "$T/log" || { cat "$T/log"; exit 1; }; }
for a in "$@"; do s=${a%%:*}; top=${a##*:}; [ "$top" = "$a" ] && top=4096
  for n in 1024 2048 4096; do [ $n -gt $top ] && continue; mkdir -p "$O/$n"; R=(-resample $n $n); q=150; [ $n = 1024 ] && q=110; [ $n = 4096 ] && q=${Q4:-128}
    run -q $q ${R[@]+"${R[@]}"} -no_alpha "$M/${s}_albedo.png" -output_file "$O/$n/${s}_albedo.ktx2"; run -linear -q $((q + 30)) ${R[@]+"${R[@]}"} "$M/${s}_nra.png" -output_file "$O/$n/${s}_nra.ktx2"
    echo "$n $s $(($(stat -c %s "$O/$n/${s}_albedo.ktx2") / 1024)) + $(($(stat -c %s "$O/$n/${s}_nra.ktx2") / 1024)) KB"
  done; done
