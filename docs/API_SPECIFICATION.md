# API specification

Base path: `/api/v1`. The server code is in `server/`. It needs Node 22, and the package `pg` when it uses PostgreSQL. The same code runs as one serverless function, see `DEPLOYMENT.md`.

## Run it

```
DD_ADMIN_PASSWORD='a long password' node server/admin-cli.ts create-admin <user>
node server/main.ts
```

Give a user another role with `node server/admin-cli.ts set-role <user> <player|editor|admin>`. This closes the user's open sessions.

The admin page is at `/admin/` once the web build includes `admin/index.html`. For development run the server and then:

```
npx vite -c admin/vite.config.ts --port 5293
```

Open `http://localhost:5293/admin/`.

### Settings

| Variable | Default | Meaning |
| --- | --- | --- |
| DD_HOST | 127.0.0.1 | Address to listen on |
| DD_PORT | 8787 | Port |
| DATABASE_URL | empty | PostgreSQL address. Empty means the SQLite file |
| DD_DB | server/data/drive-dubai.db | SQLite file |
| DD_DIST | dist | Built web files |
| DD_WORLD | public/world, or dist/world | Map files served at /world |
| DD_CORRECTIONS | data/overrides/corrections.json | File that publish writes |
| DD_CORS_ORIGINS | empty | Allowed origins, separated by commas |
| DD_TRUST_PROXY | 0 | Set to 1 behind one reverse proxy. The server then reads the last address in X-Forwarded-For |
| DD_CSP | built in | Content-Security-Policy for pages |
| DD_SECRET | DATABASE_URL, or random at each start | Mixed into the keys of the rate limits, so the database shows no addresses |
| DD_LOG | 1 | Set to 0 to stop the request log. The log holds no addresses and no query strings |

The server speaks plain HTTP. Put a reverse proxy with HTTPS in front of it before you open it to a network.

## Rules for every call

- Send bodies as `application/json`. The default limit is 32 KB.
- Send the session token as `Authorization: Bearer <token>`. The API uses no cookies.
- Times are ISO 8601 in UTC. Positions are WGS84 `lon` and `lat`.
- `rev` is the revision you last read. A wrong `rev` gives 409 with code `stale`.
- Staff changes need a `reason` of 5 to 1000 characters. It goes into the audit log.
- An empty success gives 204.

Errors look like this:

```json
{ "error": { "code": "invalid", "message": "First problem.", "details": ["First problem.", "Second problem."] } }
```

| Status | Meaning |
| --- | --- |
| 400 | The input is not valid |
| 401 | No session, an expired session or a failed login |
| 403 | The role is too low |
| 404 | Not found |
| 409 | Conflict. Read `code` |
| 413 | The body is too large |
| 415 | The body is not JSON |
| 429 | Too many calls. `Retry-After` gives the seconds to wait |
| 500 | Server fault. The body holds only an id that also appears in the server log |
| 501 | `needs_files`: this call needs a server with its own disk |
| 503 | `database`: the database does not answer. `setup`: a serverless host without DATABASE_URL |

Roles are `player`, `editor` and `admin`. Each role can do what the role before it can do.

## Accounts

| Call | Role | Body | Answer |
| --- | --- | --- | --- |
| POST /auth/register | none | username, password | 201 token, expires, user, recovery |
| POST /auth/login | none | username, password | token, expires, user |
| POST /auth/recover | none | username, code, password | token, expires, user, recovery. Ends all other sessions |
| POST /auth/logout | player | none | 204 |
| GET /account | player | | name, role, created |
| GET /account/export | player | | account, save, reports, sessions |
| POST /account/password | player | password, next | 204. Ends all other sessions |
| POST /account/recovery | player | password | recovery |
| GET /account/sessions | player | | sessions: id, device, created, expires, current |
| DELETE /account/sessions/:id | player | `{}` | 204 |
| DELETE /account/sessions | player | `{}` | ended. All sessions but this one |
| DELETE /account | player | password | 204 |

- A username has 3 to 24 letters, digits, `-` or `_`. Case does not matter.
- A password has at least 10 characters.
- A player session lasts 30 days. A staff session lasts 12 hours.
- Login allows 30 tries per address and 10 failures per username in 15 minutes.
- Register allows 10 tries per address in an hour.
- Delete removes the account, its save, its sessions and its reports. The last admin cannot delete the account.
- `recovery` is the recovery code. The server shows it once and stores its hash. Recover allows 10 tries per address and 10 per username in 15 minutes.
- There is no email address, so the recovery code is the only way back after a lost password.
- Error codes: `login_failed`, `recover_failed`, `name_unavailable`, `sign_in` for a missing or expired session, `rate_limited` with `retryAfter` in seconds.
- `ACCOUNTS.md` tells what is stored and for how long.

## Cloud save

`GET /save` returns `{ rev, updated, profile }`. A new account gets `rev: 0` and `profile: null`.

`PUT /save` takes `{ rev, profile }`. The profile limit is 512 KB. The answer is `{ rev, updated }`. The limit is 120 writes per hour.

If the server has another revision, the answer is 409 with code `conflict`. The server copy is in `error.save`.

How a client should sync:

1. Keep the last profile that both sides agreed on. This is the base. Store its `rev`.
2. Send the local profile with that `rev`.
3. On 200, the profile you sent becomes the base with the new `rev`.
4. On 409, call `mergeProfiles(base, error.save.profile, local)` from `server/merge.ts`. Send the result with `error.save.rev`.
5. If no answer arrives, the write still possibly worked. Keep a mark of each profile you sent. When `error.save.profile` of the next 409 equals one of them, make it the base and do not merge. Skipping this step counts money twice.

`src/game/sync.ts` does all of this.

What the merge does:

| Field | Rule |
| --- | --- |
| money | Base plus both changes, never below 0. Without a base, the newest profile wins |
| xp, level, distance, streak days, familiarity, mission and commute scores | Highest value |
| achievements | All of them, with the earliest date |
| properties, commutes, saved places, discovered | All of them |
| cars | All of them. Cars that both sides had before stay single |
| history | All trips by id, newest 200 |
| story | The finished steps of both, with the earliest date. The waiting step follows from them |
| unknown lists of ids and records of dates | All of them, so a later version of the game loses nothing |
| other fields | The profile with the newest `updated` wins |

A commute or saved place that was deleted on one device returns if the other device still has it.

## Map reports

`POST /map-reports` needs no account. If a token is present, the report belongs to that account.

| Field | Rule |
| --- | --- |
| kind | Lower case word, up to 32 characters |
| note | Optional, up to 500 characters |
| lon, lat | Inside the UAE |
| src | Optional source id of the road, for example `w123456@7` |
| mapVersion | `map_version` from the manifest |

The answer is 201 with `id`. The limit is 10 in 10 minutes and 50 a day per address.

The game works in world metres. `toLonLat(x, y)` in `server/geo.ts` converts them. The file has no imports, so the client can use it.

| Call | Role | Notes |
| --- | --- | --- |
| GET /map-reports?state=open&limit=200 | admin | state is open, confirmed, resolved or rejected |
| PATCH /map-reports/:id | admin | state or reply, and reason |

## Corrections

A correction uses the format in `data/overrides/README.md`. The server adds `id`, `author` and `date`. Send the rest in `correction`.

| Call | Role | Body |
| --- | --- | --- |
| GET /overrides?state=draft | editor | |
| GET /overrides/:id | editor | Answer: override and history |
| POST /overrides | editor | correction |
| PUT /overrides/:id | editor | rev, correction, reason |
| PATCH /overrides/:id | admin | rev, state, reason |
| DELETE /overrides/:id | editor | rev, reason. Editors can delete only their own |
| POST /publish | admin | reason, acceptDrift |
| POST /rollback | admin | release, reason |

States move like this:

| From | To |
| --- | --- |
| draft | approved, rejected |
| approved | draft, rejected, published by a publish |
| rejected | draft |
| published | rejected. The file keeps it until the next publish |

An edit always returns the correction to draft. A published correction cannot be edited or deleted. Withdraw it first.

### Operations

| op | Fields | Read by the map build |
| --- | --- | --- |
| edge.set | src, near or all, set, optional estimate: true for a lane count from a source nobody has read | Yes |
| edge.close | src, near or all | Yes |
| ban.add | src, near, to_src, to_near | Yes |
| landmark | near, landmark | Yes |
| sign | near, sign, optional src, to_src for a direction sign | Yes |

The game shows landmarks and all sign kinds. `data/overrides/README.md` describes the effect of each kind.

`landmark` holds `action` (place or remove), `name`, `name_ar`, `rot` in degrees, `size` as `[length, width]` in metres and `height` in metres.

`sign` holds `action` (place or remove), `kind`, `heading` and `value`. `heading` is the side the sign faces, a compass bearing where 0 is north. `kind` is speed_limit, stop, give_way, no_entry, no_u_turn, no_parking, direction, lane_use, toll, parking, warning or other.

The server rejects evidence that names Google Maps, Waze, HERE, TomTom or Mapbox. See `docs/MAP_LICENSING.md`. This check reads the text only. A reviewer must still judge the evidence.

### Publish and rollback

Publish writes all approved and published corrections to `corrections.json`. It writes a temporary file and then renames it, so a reader never sees half a file. If the write fails, the database does not change.

- Corrections that someone added to the file by hand are imported first. A publish does not drop them.
- If someone changed a known correction in the file by hand, publish answers 409 with code `file_drift`. Send `acceptDrift: true` to replace the hand edit.
- Rollback restores the exact list of an older release and makes a new release. Corrections that are not in that list return to draft.
- Release 1 is the state before the first publish.

Both calls return `rebuild`, a list of commands. A publish does not change the map. An editor must run these commands:

```
cd pipeline
python3 04_build_network.py
python3 05_build_tiles.py <x0>,<y0>,<x1>,<y1>
python3 05_build_tiles.py --resume
python3 06_build_index.py
```

The window covers the changed tiles and one tile around them. The `--resume` run restores the tile list for the manifest. Closures and turn bans need only the first and last step.

## Releases

`GET /releases` needs the editor role. It returns:

- `map`: map builds from `manifest.json` that this server has seen, newest first. Each has version, sources, dates, validation, coverage, known issues, tiles and bytes.
- `corrections`: correction releases with kind, reason, author and count.
- `pending`: approved and withdrawn corrections that wait for a publish.
- `fileDrift` and `fileError`: problems with `corrections.json`.
- `rebuild`: commands to run. The list is empty when the build is newer than the last change.

## Missions

| Call | Role | Body |
| --- | --- | --- |
| GET /missions | none | |
| GET /missions/:id | editor | Answer includes history |
| PUT /missions/:id | editor | rev, mission, reason. Use rev 0 for a new one |
| DELETE /missions/:id | editor | rev, reason |

A mission has the `Mission` shape from `src/game/api.ts`. The list holds only missions made on this server.

## Driving rules

| Call | Role | Notes |
| --- | --- | --- |
| GET /rules | none | Newest version |
| GET /rules/versions | editor | List |
| GET /rules/versions/:version | none | One version |
| PUT /rules | admin | rules, reason. Limit 2 MB |

The server runs `scripts/validate-rules.mjs` on every new version. The version must be higher than the last one. Old versions never change. At start the server imports `data/rules/uae-dubai.v1.json` if it does not know that version. A new version does not change files in `data/rules`.

## Performance samples

`POST /metrics` needs no account. Send it only after the player agrees.

| Field | Rule |
| --- | --- |
| optIn | Must be true |
| fpsP50, fpsP5 | 0 to 1000 |
| tier | low, medium, high or ultra |
| renderer | Text. The server keeps 120 characters |
| tileLoadMs | 0 to 600000 |
| mapVersion | Optional. The server does not store it |

Any other field gives 400. The server stores the day, not the time. It stores no address and no id. Samples are deleted after 90 days.

`GET /metrics?days=30` needs the admin role. It returns medians for all samples, by tier and by graphics chip.

## Audit log

`GET /audit?entity=&id=&before=&limit=` needs the admin role. `entity` is override, release, report, mission, rules or user. Pass the last `id` as `before` to load older entries.

## Files

- `/` serves the web build. `/admin/` serves the admin page. `/world/` serves the map files.
- `.gz` map files have the type `application/octet-stream` and no Content-Encoding header. The client inflates them.
- Every file has an ETag. The server does not answer range requests.
- The browser must check a map file again on each use, unless the address has `?v=`. With `?v=` the browser keeps it for a year. Change `v` with every build. Two builds on one day share a `map_version`, so add the ETag of `manifest.json`.
- Names that start with a dot, and links that leave the folder, give 404.

`GET /health` returns `{ "ok": true }`.
