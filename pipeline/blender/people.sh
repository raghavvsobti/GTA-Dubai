#!/usr/bin/env bash
# Rebuild the people of the story from the avatars of Microsoft Rocketbox (MIT, https://github.com/microsoft/Microsoft-Rocketbox).
#   ROCKETBOX=<clone> BLENDER_PY=<python with bpy, scipy and pillow> BASISU=<basisu> bash pipeline/blender/people.sh [steps] [names]
# steps: rig tiles heads bodies pictures pack clips (all when none is given, about two hours). Names of avatars, like Male_Adult_02, rebuild only those. The list of avatars is people_cast.json.
set -euo pipefail
cd "$(dirname "$0")/../.."; T=${TMPDIR:-/tmp}/people; mkdir -p "$T"; O=public/assets/models; S=${*:-rig tiles heads bodies pictures pack clips}
"$BLENDER_PY" pipeline/blender/people_make.py "$T" "$ROCKETBOX" $S
if [[ " $S " == *" pack "* ]]; then
  cp pipeline/blender/people_pack.mjs ./.people_pack.mjs; trap 'rm -f .people_pack.mjs' EXIT  # node looks for packages beside the script
  node .people_pack.mjs cast "$T" $O "$BASISU" src/render/castFiles.json; cp "$ROCKETBOX/LICENSE.md" $O/cast/LICENSE.txt
fi
if [[ " $S " == *" clips "* ]]; then "$BLENDER_PY" pipeline/blender/outings_anim.py $O/outings_clips.bin "$ROCKETBOX"; fi
