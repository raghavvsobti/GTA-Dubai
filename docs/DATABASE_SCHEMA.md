# Database schema

The server uses SQLite through `node:sqlite`. The file is `server/data/drive-dubai.db`. Git ignores that folder.

The tables are defined in `server/storage-sqlite.ts`. The API uses only the `Storage` interface in `server/storage.ts`. `server/schema.postgres.sql` holds the same tables for PostgreSQL with PostGIS. No code uses that file yet. The tables were created once on PostgreSQL 16 with plain points in place of the PostGIS columns. The PostGIS columns are not tested.

## Tables

| Table | Holds | Notes |
| --- | --- | --- |
| users | id, name, role, password hash, created | id is random. role is player, editor or admin |
| sessions | token hash, user, created, expires | The token itself is never stored |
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

Session tokens are 32 random bytes. The table holds their SHA-256 hash.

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

The database runs in WAL mode. Do not copy only the `.db` file while the server runs. Use `sqlite3 drive-dubai.db ".backup copy.db"`, or stop the server first.

## Versions

`PRAGMA user_version` holds the schema version. It is 1 now. The server refuses to start on a version it does not know.

## Moving to PostgreSQL

1. Write a class that implements `Storage`. Each method is one transaction.
2. Pass it as the second argument of `createApp`.
3. Keep `overrides.body` and `correction_releases.corrections` as `json`, not `jsonb`. Publish compares text in key order.
4. The rate limiter lives in memory. Move it to a shared store if you run more than one server process.
