# Manual corrections

Each JSON file here is a list of reviewed corrections. The pipeline applies them after import, so they survive every map update. The admin tool writes the same format.

| Field | Meaning |
|---|---|
| id | Unique id, never reused |
| op | `edge.set`, `edge.close`, `ban.add`, `landmark` or `sign` |
| src | Source way id, for example `w123456@7`. The version suffix is ignored |
| near | `[lon, lat]`. Picks the edge of that way closest to this point |
| all | `true` applies the change to every edge of the way |
| road | A named road instead of one way. Only for `edge.set` with `speed`. See below |
| set | Fields to change: `lanes: [forward, back]`, `speed`, `lane_width`, `turn_lanes`, `turn_lanes_back`, `exit` (number on the sign, set on the first piece of the ramp) |
| to_src, to_near | For `ban.add`: the way the turn leads into. For a direction sign: `to_src` is the way the sign points to |
| landmark | See below |
| sign | See below |
| author, date, reason, evidence | Review trail. All four are required |
| confidence, note | Optional. For a correction that is our own conclusion. `docs/MAP_VALIDATION.md` lists it with the evidence |

## Limits for a whole road

An authority announces a limit for a road between two junctions, not for a source way. `road` says the same in one row.

| Field | Meaning |
|---|---|
| name | English name of the road in the map. Upper and lower case do not matter |
| ref | Route number, for example `D83`. Optional. It must match when it is there |
| box | `[west, south, east, north]` in degrees. A piece belongs to the section when its middle lies in the box |
| before | A date. Mapped limits change only on ways that were last edited before this date. Without it, mapped limits stay |
| was | The old limit. With it, mapped limits change only where they still have this value. It needs `before` |

- An estimated limit in the section always changes and stops being an estimate.
- Ramps and roads below secondary class never change. Frontage roads often carry the name of the main road.
- A correction of a single way beats the rule for its road.
- Use the day the limit came into force for `before`. A mapper who edits the way after that day has seen more than we have.

## Landmarks

`landmark` holds `action`, `name`, `name_ar`, `rot`, `size` and `height`. `near` is the position. `rot` is the direction of the long side in degrees, counted from east to north, as in `data/landmarks.json`.

- `place` with the name or id of a landmark in `data/landmarks.json` moves it. The 3D model moves too. Fields you leave out keep their value.
- `place` with a new name adds a search entry. A building that already stands there gets the height. An empty spot gets a plain block, if you give `size` and `height`. There is no 3D model.
- `remove` takes the 3D model and the search entries of that name away. The building from the source map shows again.

## Signs

`sign` holds `action` (`place` or `remove`), `kind`, `heading` and `value`. `heading` is the side the sign faces, as a compass bearing. A sign for northbound traffic faces 180. Add `src` when several roads pass the point. A sign on a two-way road needs `heading`.

| Kind | Effect |
|---|---|
| `direction` | The overhead board and the "toward" text of the guidance. `value` lists the names, separated by semicolons. The board belongs to the first fork within 800 m where `to_src` leaves. It replaces the board that is there |
| `stop`, `give_way` | The stop or give-way point of that road |
| all others | Stored in the tile with position, direction and text. The game and the admin map draw them on a post |

A `speed_limit` sign does not change the limit of the road. One sign does not say where the limit ends. Use `edge.set` for that.

## When the target is gone

A correction whose way, road, fork, sign or landmark no longer exists goes into `stale_overrides.json` in the build folder, with the reason. The manifest and `docs/MAP_VALIDATION.md` list it too. The pipeline never drops one without a record.
