# Map data sources

Checked 24 December 2026. See [MAP_LICENSING.md](MAP_LICENSING.md) for the licence details and for how we checked each claim.

## What we use

| Data | Source | Version | Licence | Used for |
| --- | --- | --- | --- | --- |
| Roads, buildings, land, water | [Overture Maps](https://docs.overturemaps.org/) | 2026-12-16.0 | ODbL | Road shapes, connections, speed, levels, building shapes |
| Lane and turn tags | [OpenStreetMap](https://www.openstreetmap.org/copyright) planet file | planet-261221 | ODbL | Lane counts, turn lanes, roundabouts, tolls |
| Ground height | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Not versioned | Credit per source | Terrain |

The version values come from `pipeline/config.py`.

## Why this mix

- Overture gives clean road segments with stable links, but its [segment schema](https://github.com/OvertureMaps/schema/blob/main/schema/transportation/segment.yaml) has no lane field.
- Overture records the OpenStreetMap way behind each road. The pipeline uses that ID to read the missing tags.
- AWS Terrain Tiles need no account and allow storage.

## Known limits

| Limit | Effect | What to do |
| --- | --- | --- |
| Lane tags are not complete | The game must guess some lane counts. | Mark guessed lanes in the tiles. Do not score lane rules on them. |
| Speed limits can be old | Dubai changed five roads on 1 November 2026. It will change 20 roads on 1 March 2027. | Official limits are in [SPEED_LIMITS.md](SPEED_LIMITS.md). Add the new limits after RTA publishes them. |
| Ground height is about 30 metres per sample | It does not show bridges, tunnels or ramps. | Use road level data for these. |
| Higher zooms add no detail | [Zoom 15 land data is a stretched copy](https://github.com/tilezen/joerd/blob/master/docs/data-sources.md) of about zoom 12. | Do not download above the zoom you need. |
| Few buildings have a known height | Not measured yet. | Count real and guessed heights in the build report. |

## Sources compared

| Source | Can we ship a 3D world from it | Offline files | Lane data | Updates | Use |
| --- | --- | --- | --- | --- | --- |
| OpenStreetMap | Yes, under ODbL | Yes | Tags, uneven | Continuous edits | Yes |
| Overture Maps | Yes, under ODbL | Yes | No lane field | Monthly | Yes |
| AWS Terrain Tiles | Yes, with credits | Yes | Not relevant | Rare | Yes |
| Copernicus GLO-30 | Likely. Read the licence first. | Likely | Not relevant | None planned | Backup |
| Sentinel-2 | Yes, with credit | Yes | Too coarse | Not checked | Optional ground colour |
| Microsoft footprints | Yes, CDLA Permissive 2.0 | Yes | Not relevant | Several times a year | Through Overture |
| Google Open Buildings | Yes, CC BY 4.0 | Yes | Not relevant | Not checked | Through Overture |
| Google Maps Platform | No | No | Not checked | Not checked | No |
| Waze | No permission found | No permission found | Not checked | Not checked | No |
| Mapbox | Not confirmed | Only from its servers | Not checked | Not checked | No |
| HERE | Not confirmed | Inside its SDK | Not checked | Not checked | No |
| TomTom | No | Inside its SDK, on request | Not checked | Not checked | No |
| Dubai Pulse and RTA | Licence not stated | Not confirmed | Not checked | Not checked | Not yet |
| Makani | Limited commercial use | Not confirmed | Not relevant | Not checked | No |

## Software we could use

| Software | Licence | Role |
| --- | --- | --- |
| MapLibre GL JS | BSD style | A 2D map screen, if we want one |
| Valhalla | MIT | Offline check of our own routes |
| GraphHopper | Apache 2.0 | Same |
| OpenRouteService | GPL 3.0 | Same, but with source duties |

## Before each data update

1. Change the Overture release and planet file in `pipeline/config.py`.
2. Check the [Overture attribution file](https://github.com/OvertureMaps/docs/blob/main/docs/_generated_attribution.mdx) for new sources.
3. Update the credits text.
4. Publish the new derived database with the release.
