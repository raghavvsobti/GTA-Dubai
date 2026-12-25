# The 99 places

## Data

| File | Written by | Holds |
|---|---|---|
| `data/sights/list.json` | hand | the 99 numbers and names, filters, districts, names of buildings (`buildings`), translations of the sentence (`look`), camera positions for pictures (`views`) |
| `data/sights/<group>.json` | the model groups | `landmarks` (models) and `sights` (one row per place: three names, position, state, sources) |
| `public/world/sights.json` | `pipeline/12_sights.py` | the merged rows with the end point of the drive |
| `public/world/places.json.gz` | `pipeline/06_build_index.py`, then `12_sights.py` | the search index. Column 8 holds the Hindi name |
| `public/assets/sights/001.webp` to `099.webp` | `tools/sightPhotos.mjs` | the pictures of the list |

Run `python pipeline/12_sights.py` after every change in `data/sights` and after `06_build_index.py`. It prints missing places and failed checks. `--strict` ends with exit code 1 while one is left, `--check` writes nothing.

The end point lies on a public road above ground that connects both ways, at least 12 m from a junction. The script prefers streets to highways, bridges and roundabouts.

## State of a place

`status` is `open`, `closed`, `moved` or `unverified`. The date on the screen is the latest full date in `status_src`. Without a date the screen says so. An unverified state shows as "Not verified".

## When a place counts as seen

Only while you drive yourself, and after the first 150 m of a drive. One of these is enough:

1. **Stop.** The car stands for 3 seconds within 250 m of the place. Side streets, car parks and the edge of a main road count. The lanes of a main road and highways do not.
2. **Pass.** The place is ahead of you, in range and in clear view for 2.5 seconds, and you drive between 8 km/h and the limit (3 km/h of tolerance). The range is 150 m for a small house and up to 800 m for a tall tower. Buildings in between hide it, except when you pass within 40 m. Above the limit the time starts again.
3. **Arrive.** A drive with guidance to the place ends there.

Speed brings no reward. The numbers are in `RULE` in `src/game/sights.ts`.

## Profile

A seen place is an entry `sight:<number>` in `profile.discovered`. The server and the client already merge that list as a union, so visits from two devices add up. Rewards for groups are in `profile.achievements`, with the English name as key. No new field exists.

## Rewards and tours

`AWARDS` and `TOURS` in `src/game/sightsText.ts` hold the texts in English, Arabic and Hindi. A tour becomes a mission at start, once all its places have a row. The guide speaks one line at each stop.

## Pictures

```
NODE_PATH=$(npm root -g) node tools/sightPhotos.mjs --new
```

`--only 1,5,10-20` picks places, `--rows` is only for models that are not in the built map yet, `--big <folder>` keeps large PNG files. The camera looks for a road with a clear view. Set `views` in `list.json` when its choice is poor: `cam` is x, y and metres above the ground, `at` is the point the camera looks at, `hour` is the time of day (16 when absent). `--cams <file>` with `--big <folder>` takes free views for a close check.

## Tests

`npx vitest run tests/sights.test.ts`. The first test lists the places without a row. It stays red until every group has finished.
