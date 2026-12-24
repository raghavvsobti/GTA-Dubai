# Map pipeline

`bash pipeline/build_all.sh` builds the world. `python pipeline/update.py` releases it.

| Step | Output |
|---|---|
| `01_fetch_overture.py` | Overture roads, buildings, land use, places and districts in the search box |
| `02_fetch_osm_tags.py` | Lane counts, turn lanes, toll and roundabout tags from the OSM planet file. Reads only the blocks it needs |
| `03_fetch_dem.py` | Bare earth height field from AWS Terrain Tiles |
| `04_build_network.py` | The drivable network: nodes, edges, lanes, limits, signals, signs, turn bans |
| `04b_align_lanes.py` | Ramps start at the outer lane and stay level with it until they are clear of it |
| `05_build_tiles.py` | 4,896 tiles of 1 km |
| `06_build_index.py` | Routing graph, names, places, districts, Salik gates, manifest |
| `07_build_far.py`, `08_satellite.py` | Horizon ground and Sentinel-2 ground colour |
| `09_reference_photos.py` | The photo catalogue. No photo ships |

## Trust per value

Each edge has confidence bits. Bit 1: the lane count is an estimate. Bit 2: the speed limit is an estimate. The game shows "Est." beside such a limit and "Estimated lanes" in guidance. The rule monitor halves the penalty when it had to rely on an estimate.

## Corrections that survive an update

A person fixes the map with a correction, not by editing a tile. The admin tool exports approved corrections. The pipeline applies them after each fresh import, by stable source id. Gap: corrections of type `landmark` and `sign` are stored, and the pipeline ignores them for now.

## Release

```
python pipeline/update.py check      is there newer source data?
python pipeline/update.py build      build into a staging folder
python pipeline/update.py diff       what changed: new, closed, limits, lanes, one-way, tiles
python pipeline/update.py validate   10 automated checks
python pipeline/update.py publish    runs validate first, keeps the old map
python pipeline/update.py rollback   puts an old map back
python pipeline/update.py report     writes MAP_VALIDATION.md
```

`publish` refuses a map that fails a check, and a map that lost more than 2 % of its connected length. `tests/test_update.py` proves compare, refusal, publish and rollback.

## Results of the 2026.12.24 build

216,697 nodes, 285,163 edges, 24,387 km of road, 97 % of it connected both ways, 90 MB of map files. Both sources were the newest on that day.
