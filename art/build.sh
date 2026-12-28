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
# Bodies made of panels (pipeline/blender/cars_<id>.py, needs numpy, scipy and shapely). Their traffic levels go into traffic_cars and traffic_close, so export those in the same run.
ready=" gclass lc300 patrol fortuner yukon f150 hilux tucson sportage pajero jetour lx600 x5 rangerover camry taxi_camry corolla civic sunny mustang p911 sclass modely mini school_car " # bodies that are in the game; the other cars_<id>.py join this list group by group
panels=(); for id in "${cars[@]}"; do [[ "$ready" != *" $id "* ]] || panels+=("$id"); done
[ ! -f "$work/raw/traffic_cars.json" ] || [ ! -f "$work/raw/traffic_close.json" ] || panels+=(police_lc defence_pickup police_camry) # only in traffic
[ ! -f "$work/raw/police.json" ] || panels+=(police_fast) # the fast patrol car, in a file of its own
if [ ${#panels[@]} -gt 0 ]; then
  "$python" -B pipeline/blender/cars_make.py "$work/raw" "${panels[@]}"
  { [ ! -f "$work/raw/traffic_cars.json" ] || [ ! -f "$work/raw/traffic_close.json" ]; } && [ ! -f "$work/raw/police.json" ] || { node art/bodies.mjs "$work/raw" "${panels[@]}"; "$python" -B pipeline/blender/transit_people.py --cars "$work/raw"; } # levels, then people in the driver seats
fi
[ ${#cars[@]} -eq 0 ] || node art/bake.mjs "$work/raw" "$work/glb" "${cars[@]}"
if [ ${#people[@]} -gt 0 ]; then
  "$python" -c 'import bpy' 2>/dev/null || { echo "BLENDER_PYTHON ($python) cannot import bpy. See art/README.md." >&2; exit 1; }
  "$python" art/blender/finish.py "$work/raw" "$work/glb" "${people[@]}" | grep '^\[finish\]'
fi
node art/compress.mjs "$work/glb" public/assets/models "$@"
