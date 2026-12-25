#!/usr/bin/env bash
# Rebuild the people: the cast of the story (cast_high.glb, cast_medium.glb, cast_low.glb and the pictures in cast/) and the walkers in the streets (people.glb). Everything is made in code.
#   BLENDER_PY=<python with bpy, scipy and pillow> BASISU=<basisu> bash pipeline/blender/people.sh [steps]
# steps: head skin strands groom arm shoes sim wear weave hats pack crowd files (all when none is given, more than an hour). After "sim", "wear", "groom" and "hats" the name of one piece rebuilds only that piece.
set -euo pipefail
cd "$(dirname "$0")/../.."; T=${TMPDIR:-/tmp}/people; mkdir -p "$T"; O=public/assets/models; S=${*:-head skin strands groom arm shoes sim wear weave hats pack crowd files}
PYTHONHASHSEED=0 "$BLENDER_PY" pipeline/blender/people.py "$T" $S
if [[ " $S " == *" files "* ]]; then
  cp pipeline/blender/people_pack.mjs ./.people_pack.mjs; trap 'rm -f .people_pack.mjs' EXIT  # node looks for packages beside the script
  node .people_pack.mjs cast "$T" $O "$BASISU" src/render/castFiles.json; node .people_pack.mjs crowd "$T" $O/people.glb
  "$BLENDER_PY" pipeline/blender/people.py "$T" note $O
fi
