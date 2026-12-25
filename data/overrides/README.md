# Manual corrections

Each JSON file here is a list of reviewed corrections. The pipeline applies them after import, so they survive every map update. The admin tool writes the same format.

| Field | Meaning |
|---|---|
| id | Unique id, never reused |
| op | `edge.set`, `edge.close`, `ban.add`, `landmark` or `sign` |
| src | Source way id, for example `w123456@7`. The version suffix is ignored |
| near | `[lon, lat]`. Picks the edge of that way closest to this point |
| all | `true` applies the change to every edge of the way |
| set | Fields to change: `lanes: [forward, back]`, `speed`, `lane_width`, `turn_lanes`, `turn_lanes_back` |
| to_src, to_near | For `ban.add`: the way the turn leads into. For a direction sign: `to_src` is the way the sign points to |
| landmark | See below |
| sign | See below |
| author, date, reason, evidence | Review trail. All four are required |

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
| all others | Stored in the tile with position, direction and text. The admin map shows them. The game does not draw them yet |

A `speed_limit` sign does not change the limit of the road. One sign does not say where the limit ends. Use `edge.set` for that.

## When the target is gone

A correction whose way, fork, sign or landmark no longer exists goes into `stale_overrides.json` in the build folder, with the reason. The manifest and `docs/MAP_VALIDATION.md` list it too. The pipeline never drops one without a record.
