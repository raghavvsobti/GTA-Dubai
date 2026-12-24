# Manual corrections

Each JSON file here is a list of reviewed corrections. The pipeline applies them after import, so they survive every map update. The admin tool writes the same format.

| Field | Meaning |
|---|---|
| id | Unique id, never reused |
| op | `edge.set`, `edge.close` or `ban.add` |
| src | Source way id, for example `w123456@7`. The version suffix is ignored |
| near | `[lon, lat]`. Picks the edge of that way closest to this point |
| all | `true` applies the change to every edge of the way |
| set | Fields to change: `lanes: [forward, back]`, `speed`, `lane_width`, `turn_lanes`, `turn_lanes_back` |
| to_src, to_near | For `ban.add`: the way the turn leads into |
| author, date, reason, evidence | Review trail. All four are required |

A correction whose way no longer exists goes into `stale_overrides` in the build report. The pipeline never drops one without a record.
