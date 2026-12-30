# Map data sources

Checked 24 December 2026. See [MAP_LICENSING.md](MAP_LICENSING.md) for the licence details and for how we checked each claim.

## What we use

| Data | Source | Version | Licence | Used for |
| --- | --- | --- | --- | --- |
| Roads, buildings, land, water | [Overture Maps](https://docs.overturemaps.org/) | 2026-12-16.0 | ODbL | Road shapes, connections, speed, levels, building shapes |
| Race tracks | OpenStreetMap planet file, `highway=raceway` | planet-261221 | ODbL | Dubai Autodrome circuit, its layouts and pit lane |
| Lane and turn tags | [OpenStreetMap](https://www.openstreetmap.org/copyright) planet file | planet-261221 | ODbL | Lane counts, turn lanes, roundabouts, tolls |
| Lane checks | [KartaView](https://kartaview.org/) dashcam pictures | 2020 to 2023 | CC BY-SA 4.0 | Lane counts by eye, sign texts. No picture ships |
| Road works | [RTA news](https://www.rta.ae/) | Checked 25 December 2026 | Facts with a link to the page | New lanes and exits |
| Petrol stations | Overture places of the kind `gas_station` and buildings of the class `roof` | 2026-12-16.0 | Places: CDLA Permissive 2.0, Apache 2.0 or CC0, by source. Buildings: ODbL | Canopies beside main roads. `pipeline/16_fuel.py` writes `data/roadside/fuel.json`, without names or brands |
| Shops and names of houses | Overture places and `names` of Overture buildings | 2026-12-16.0 | Places: CDLA Permissive 2.0, Apache 2.0 or CC0, by source. Buildings: ODbL | Names on boards, in English and Arabic as they stand in the data. `pipeline/17_shops.py` writes `public/world/shops/` and `public/world/shops.json.gz` |
| Photos of the sky | [Poly Haven](https://polyhaven.com), six skies of the "puresky" set, listed in `public/assets/sky/LICENSE.txt` | 30 December 2026 | CC0 1.0 | Sky, and the light it gives. Authors not confirmed, so only Poly Haven is named |
| Ground height | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Not versioned | Credit per source | Terrain |

The version values come from `pipeline/config.py`.

## Why this mix

- Overture gives clean road segments with stable links, but its [segment schema](https://github.com/OvertureMaps/schema/blob/main/schema/transportation/segment.yaml) has no lane field.
- Overture records the OpenStreetMap way behind each road. The pipeline uses that ID to read the missing tags.
- AWS Terrain Tiles need no account and allow storage.
- Overture leaves out race tracks. `pipeline/02b_fetch_raceways.py` reads them from the planet file.
- Dashcam pictures show what the tags miss. `data/reference/lane_survey.csv` lists every counted picture, `data/reference/drive_notes.csv` lists signs, arrows and hatched areas, and `data/reference/drives.csv` names the contributors.

## Known limits

| Limit | Effect | What to do |
| --- | --- | --- |
| Lane tags are not complete | The game must guess some lane counts. | Mark guessed lanes in the tiles. Do not score lane rules on them. |
| Speed limits can be old | Dubai changed five roads on 1 November 2026. It will change 20 roads on 1 March 2027. | Official limits are in [SPEED_LIMITS.md](SPEED_LIMITS.md). Add the new limits after RTA publishes them. |
| The dashcam pictures end in October 2023 | Newer map edits win over them. | Open differences are in [MAP_VALIDATION.md](MAP_VALIDATION.md). Look for newer drives. |
| No race track width in the source | The widths of the circuit and the pit lane are estimates and carry the mark for it. | Replace them after a survey. |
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

## Shops: what the data holds and what it does not

`pipeline/17_shops.py` reads 121,814 places of the emirate and its surroundings. These steps leave rows out: outside the map, no trade with a front on the street, confidence under 0.5 (0.45 for a known chain), closed, a person, a home business, an advert, an office or an address on an upper floor, an address in another district, and a point that four or more places share. The same shop twice within 60 m becomes one, also when one row is English and the other Arabic. People mark a mall or a landmark in many wrong places: Overture has about 70 rows with the name Dubai Mall. The place on our own map counts, 207 rows with such a name elsewhere are left out. The step prints the count of each reason.

- A shop goes to the nearest wall that looks at a street and has room, in the order of the points along the wall. It never crosses a street. A place farther than 25 m from its point carries a mark in the data.
- Bars, shops for alcohol, tobacco and vapes, and massage places are left out on purpose.
- Shops inside a mall stay in the search. They have no board on the street.
- Overture lists only a part of the shops. In Al Karama 11 % of the fronts at a street carry a real name, in Deira 8 %, in Al Barsha 1 9 %, in Dubai Marina 23 %, in JLT 17 %. Shops that say in their address that they are in a mall get no board on a street, the search finds them. All other fronts keep made up signs.
- A point in Overture can be old or some metres off. Nobody checked the shops on the street.
