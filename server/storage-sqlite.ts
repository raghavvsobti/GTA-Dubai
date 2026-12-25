import { DatabaseSync } from 'node:sqlite';
import { SqlStorage, type Db, type Engine } from '#storage-sql';

const SCHEMA = `
CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, role TEXT NOT NULL CHECK (role IN ('player','editor','admin')), hash TEXT NOT NULL, created TEXT NOT NULL) STRICT;
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created TEXT NOT NULL, expires TEXT NOT NULL) STRICT;
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE saves (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, rev INTEGER NOT NULL, updated TEXT NOT NULL, profile TEXT NOT NULL) STRICT;
CREATE TABLE map_reports (id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE CASCADE, at TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','confirmed','resolved','rejected')),
  kind TEXT NOT NULL, note TEXT NOT NULL, lon REAL NOT NULL, lat REAL NOT NULL, src TEXT, map_version TEXT NOT NULL, reply TEXT NOT NULL DEFAULT '') STRICT;
CREATE INDEX map_reports_state ON map_reports(state, at);
CREATE INDEX map_reports_user ON map_reports(user_id);
CREATE TABLE overrides (id TEXT PRIMARY KEY, state TEXT NOT NULL CHECK (state IN ('draft','approved','rejected','published')), rev INTEGER NOT NULL, author_id TEXT, created TEXT NOT NULL, updated TEXT NOT NULL,
  body TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0) STRICT;
CREATE INDEX overrides_state ON overrides(state);
CREATE TABLE audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor_id TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL, before TEXT, after TEXT, reason TEXT NOT NULL) STRICT;
CREATE INDEX audit_entity ON audit(entity, entity_id);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT, 'audit is append-only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT, 'audit is append-only'); END;
CREATE TABLE correction_releases (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor_id TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('baseline','publish','rollback')), reason TEXT NOT NULL,
  restores INTEGER REFERENCES correction_releases(id), corrections TEXT NOT NULL) STRICT;
CREATE TABLE map_releases (version TEXT NOT NULL, hash TEXT NOT NULL, seen TEXT NOT NULL, manifest TEXT NOT NULL, PRIMARY KEY (version, hash)) STRICT;
CREATE TABLE missions (id TEXT PRIMARY KEY, rev INTEGER NOT NULL, updated TEXT NOT NULL, body TEXT NOT NULL) STRICT;
CREATE TABLE rules_versions (seq INTEGER PRIMARY KEY AUTOINCREMENT, version TEXT NOT NULL UNIQUE, at TEXT NOT NULL, actor_id TEXT NOT NULL, reason TEXT NOT NULL, body TEXT NOT NULL) STRICT;
CREATE TRIGGER rules_no_update BEFORE UPDATE ON rules_versions BEGIN SELECT RAISE(ABORT, 'rules versions are append-only'); END;
CREATE TRIGGER rules_no_delete BEFORE DELETE ON rules_versions BEGIN SELECT RAISE(ABORT, 'rules versions are append-only'); END;
CREATE TABLE metrics (day TEXT NOT NULL, tier TEXT NOT NULL, renderer TEXT NOT NULL, fps_p50 REAL NOT NULL, fps_p5 REAL NOT NULL, tile_load_ms REAL NOT NULL) STRICT;
CREATE INDEX metrics_day ON metrics(day);
`;

/** Changes after the first version, in order. PRAGMA user_version counts them. */
const STEPS = [SCHEMA, `
ALTER TABLE users ADD COLUMN recovery TEXT;
ALTER TABLE sessions ADD COLUMN id TEXT NOT NULL DEFAULT '';
ALTER TABLE sessions ADD COLUMN device TEXT NOT NULL DEFAULT '';
UPDATE sessions SET id = lower(hex(randomblob(16)));
CREATE UNIQUE INDEX sessions_id ON sessions(id);
CREATE TABLE limits (key TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL) STRICT;
`];

/** One connection. Calls wait for a running transaction, so nothing slips into it. */
function engine(path: string): Engine {
  const db = new DatabaseSync(path); let tail: Promise<unknown> = Promise.resolve();
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA secure_delete = ON;');
  const turn = <T>(f: () => T | Promise<T>): Promise<T> => { const r = tail.then(f); tail = r.catch(() => {}); return r; };
  const raw: Db = { all: async (sql, ...p) => db.prepare(sql).all(...p as never[]), run: async (sql, ...p) => Number(db.prepare(sql).run(...p as never[]).changes) };
  const version = () => (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
  if (version() > STEPS.length) { const v = version(); db.close(); throw new Error(`Database version ${v} is newer than this server.`); }
  if (version() < STEPS.length) {
    db.exec('BEGIN IMMEDIATE'); // Another process can migrate at the same time, so the version is read again inside.
    try { for (let v = version(); v < STEPS.length; v++) db.exec(STEPS[v]); db.exec(`PRAGMA user_version = ${STEPS.length}`); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); db.close(); throw e; }
  }
  return {
    all: (sql, ...p) => turn(() => raw.all(sql, ...p)), run: (sql, ...p) => turn(() => raw.run(sql, ...p)),
    tx: f => turn(async () => { db.exec('BEGIN IMMEDIATE'); try { const r = await f(raw); db.exec('COMMIT'); return r; } catch (e) { if (db.isTransaction) db.exec('ROLLBACK'); throw e; } }),
    close: () => turn(() => db.close()),
  };
}
export class SqliteStorage extends SqlStorage { constructor(path: string) { super(engine(path)); } }
