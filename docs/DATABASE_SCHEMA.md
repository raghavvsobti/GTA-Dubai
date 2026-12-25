# Database schema

The server uses one of two databases with the same tables and the same rules:

- **SQLite** through `node:sqlite`, for one server with its own disk. The file is `server/data/drive-dubai.db`. Git ignores that folder.
- **PostgreSQL** through `pg`, when `DATABASE_URL` is set. Serverless hosts need it. `pg` speaks plain TCP, so it works with Neon, Supabase and your own server. The driver of Neon works only with Neon.

`server/storage-sql.ts` holds the queries. `server/storage-sqlite.ts` and `server/storage-postgres.ts` hold the tables and the connection. The API uses only the `Storage` interface in `server/storage.ts`. All server tests run on both.

## Tables

| Table | Holds | Notes |
| --- | --- | --- |
| users | id, name, role, password hash, recovery hash, created | id is random. role is player, editor or admin |
| sessions | token hash, id, user, device, created, expires | The token itself is never stored. device is browser and system, such as "Chrome, Windows" |
| limits | key, count, end of the window | Rate limits. The key is a hash |
| saves | user, rev, updated, profile | One row per user |
| map_reports | report fields, state, reply, optional user | |
| overrides | id, state, rev, author id, body, deleted | body is the correction in the format of data/overrides |
| audit | time, actor id, action, item, before, after, reason | Triggers block updates and deletes |
| correction_releases | time, actor, kind, reason, full list of corrections | A rollback reads this list |
| map_releases | version, manifest hash, first seen, manifest without the tile list | Filled when the server reads the manifest |
| missions | id, rev, updated, body | |
| rules_versions | version, time, actor, reason, body | Triggers block updates and deletes |
| metrics | day, tier, renderer, frame rates, tile load time | No id, no address, no exact time |

## Passwords and tokens

Passwords use scrypt with N 32768, r 8, p 3 and a random salt of 16 bytes per user. The hash text contains its settings, so they can rise later without a migration.

Session tokens are 32 random bytes. The table holds their SHA-256 hash. Recovery codes have 100 random bits, and the table holds their SHA-256 hash too.

## What a deleted account leaves

Deleting a user removes the save, the sessions and the reports of that user.

Staff leave more behind. Audit rows keep the random user id, which then shows as "deleted account". Corrections keep the author name, because the review trail in `data/overrides` requires it.

## Transactions

- A save is written with one statement that checks `rev`. Two devices cannot overwrite each other.
- A change to a correction, a mission, a report or the rules writes its audit row in the same transaction.
- Publish and rollback write the file as the last step inside the transaction. If the write fails, the database rolls back.

A deleted correction stays in the table with `deleted = 1`. Its id is never used again, and an import cannot bring it back by accident.

## Cleaning and backup

The server deletes expired sessions and samples older than 90 days at start and every hour.

On a serverless host the same clean-up runs with the first call after an hour.

SQLite runs in WAL mode. Do not copy only the `.db` file while the server runs. Use `sqlite3 drive-dubai.db ".backup copy.db"`, or stop the server first.

PostgreSQL: use `pg_dump`, or the restore window of your provider.

## Versions

SQLite keeps the schema version in `PRAGMA user_version`, PostgreSQL in the table `dd_schema`. The server brings an older database up to date at start. On PostgreSQL a lock makes sure that only one instance does this. The server refuses to start on a version it does not know.

To change a table, add a step at the end of `STEPS` in both files. Never change a step that a database has run.

There is no tool that copies an SQLite database to PostgreSQL. Players take their progress along with the save file from the settings.

## PostgreSQL notes

- Transactions that read first and write later queue on one advisory lock. This matches SQLite, which has one writer.
- The code uses no session state, so pooled addresses such as PgBouncer in transaction mode work.
- Bodies are `json`, not `jsonb`. Publish compares text in key order.
