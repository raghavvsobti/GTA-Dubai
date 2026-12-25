/** PostgreSQL through `pg`: plain TCP, so it works with Neon, Supabase and a database on your own machine. The pool stays small,
 *  because many serverless instances share one database. Use the pooled address of your provider: nothing here needs a session of its own. */
import { HttpError } from '#http';
import { SqlStorage, type Db, type Engine, type Row } from '#storage-sql';

/** Times are ISO text, as in SQLite, so both databases sort and compare them alike. json, not jsonb: publish compares text in key order. */
const T = 'TEXT COLLATE "C" NOT NULL';
/** Never change a step that a database has run. Add a new one. */
const STEPS = [`
CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE CHECK (name ~ '^[a-z0-9][a-z0-9_-]{2,23}$'), role TEXT NOT NULL CHECK (role IN ('player','editor','admin')), hash TEXT NOT NULL, recovery TEXT, created ${T});
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, device TEXT NOT NULL DEFAULT '', created ${T}, expires ${T});
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX sessions_expires ON sessions(expires);
CREATE TABLE limits (key TEXT PRIMARY KEY, n INTEGER NOT NULL, until BIGINT NOT NULL);
CREATE INDEX limits_until ON limits(until);
CREATE TABLE saves (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, rev INTEGER NOT NULL CHECK (rev > 0), updated ${T}, profile JSON NOT NULL);
CREATE TABLE map_reports (id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE CASCADE, at ${T}, state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','confirmed','resolved','rejected')),
  kind TEXT NOT NULL, note TEXT NOT NULL, lon DOUBLE PRECISION NOT NULL, lat DOUBLE PRECISION NOT NULL, src TEXT, map_version TEXT NOT NULL, reply TEXT NOT NULL DEFAULT '');
CREATE INDEX map_reports_state ON map_reports(state, at);
CREATE INDEX map_reports_user ON map_reports(user_id);
CREATE TABLE overrides (id TEXT COLLATE "C" PRIMARY KEY, state TEXT NOT NULL CHECK (state IN ('draft','approved','rejected','published')), rev INTEGER NOT NULL, author_id TEXT, created ${T}, updated ${T}, body JSON NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
CREATE INDEX overrides_state ON overrides(state);
CREATE TABLE audit (id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at ${T}, actor_id TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL, before JSON, after JSON, reason TEXT NOT NULL);
CREATE INDEX audit_entity ON audit(entity, entity_id);
CREATE TABLE correction_releases (id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at ${T}, actor_id TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('baseline','publish','rollback')), reason TEXT NOT NULL,
  restores INTEGER REFERENCES correction_releases(id), corrections JSON NOT NULL);
CREATE TABLE map_releases (rowid INTEGER GENERATED ALWAYS AS IDENTITY, version TEXT NOT NULL, hash TEXT NOT NULL, seen ${T}, manifest JSON NOT NULL, PRIMARY KEY (version, hash));
CREATE TABLE missions (id TEXT COLLATE "C" PRIMARY KEY, rev INTEGER NOT NULL, updated ${T}, body JSON NOT NULL);
CREATE TABLE rules_versions (seq INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY, version TEXT NOT NULL UNIQUE, at ${T}, actor_id TEXT NOT NULL, reason TEXT NOT NULL, body JSON NOT NULL);
CREATE TABLE metrics (day ${T}, tier TEXT NOT NULL, renderer TEXT NOT NULL, fps_p50 DOUBLE PRECISION NOT NULL, fps_p5 DOUBLE PRECISION NOT NULL, tile_load_ms DOUBLE PRECISION NOT NULL);
CREATE INDEX metrics_day ON metrics(day);
CREATE FUNCTION refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME; END $$;
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON audit FOR EACH STATEMENT EXECUTE FUNCTION refuse_change();
CREATE TRIGGER rules_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON rules_versions FOR EACH STATEMENT EXECUTE FUNCTION refuse_change();
`];
/** Any fixed number. Transactions of all instances queue on it, as writers do in SQLite. */
const LOCK = 7311042;

/** The part of a driver this file needs. use hands out a connection that nobody else has. */
export interface Client { query(sql: string, p?: unknown[]): Promise<{ rows: unknown[]; rowCount?: number | null; affectedRows?: number }>; exec(sql: string): Promise<unknown> }
export interface Source { use<T>(f: (c: Client) => Promise<T>): Promise<T>; close(): Promise<void> }

const texts = new Map<string, string>();
const numbered = (sql: string) => { let s = texts.get(sql); if (!s) { let n = 0; s = sql.replace(/\?/g, () => `$${++n}`); texts.set(sql, s); } return s; };
const on = (c: Client): Db => ({
  all: async (sql, ...p) => (await c.query(numbered(sql), p)).rows as Row[],
  run: async (sql, ...p) => { const r = await c.query(numbered(sql), p); return r.affectedRows ?? r.rowCount ?? 0; },
});
async function locked<T>(c: Client, f: () => Promise<T>): Promise<T> {
  await c.exec('BEGIN');
  try { await c.query(`SELECT pg_advisory_xact_lock(${LOCK})`); const r = await f(); await c.exec('COMMIT'); return r; } catch (e) { await c.exec('ROLLBACK').catch(() => {}); throw e; }
}
const engine = (s: Source): Engine => ({
  all: (sql, ...p) => s.use(c => on(c).all(sql, ...p)), run: (sql, ...p) => s.use(c => on(c).run(sql, ...p)),
  tx: f => s.use(c => locked(c, () => f(on(c)))), close: () => s.close(),
});

/** Brings the tables up to date. Instances that start together wait for the first one. */
async function migrate(c: Client) {
  // A table scan sees what the first instance committed. to_regclass can answer from a stale cache.
  const version = async () => { const r = (await c.query(`SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_tables WHERE schemaname = current_schema() AND tablename = 'dd_schema') AS known`)).rows[0] as Row; return r.known ? ((await c.query('SELECT version FROM dd_schema')).rows[0] as Row | undefined)?.version ?? 0 : 0; };
  const check = (v: number) => { if (v > STEPS.length) throw new Error(`Database version ${v} is newer than this server.`); return v; };
  if (check(await version()) === STEPS.length) return;
  await locked(c, async () => {
    const v = check(await version()); if (v === STEPS.length) return;
    await c.exec('CREATE TABLE IF NOT EXISTS dd_schema (one BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (one), version INTEGER NOT NULL)');
    for (const s of STEPS.slice(v)) await c.exec(s);
    await c.query('INSERT INTO dd_schema (version) VALUES ($1) ON CONFLICT (one) DO UPDATE SET version = excluded.version', [STEPS.length]);
  });
}

export class PostgresStorage extends SqlStorage {
  private constructor(s: Source) { super(engine(s)); }
  static async open(s: Source): Promise<PostgresStorage> { try { await s.use(migrate); } catch (e) { await s.close().catch(() => {}); throw e; } return new PostgresStorage(s); }
}

const down = (e: unknown) => { const { code = '', message = '' } = e as { code?: string; message?: string }; return /^(08|57P|53)|^E[A-Z]+$/.test(code) || /timeout|terminated|connection/i.test(message); };

const lost = (e: unknown) => { console.error('The database did not answer:', (e as { code?: string }).code ?? (e as Error).message); return new HttpError(503, 'database', 'The database does not answer. Try again in a moment.'); };

/** max = connections of this process. */
export async function pgSource(url: string, max = 4, more: { options?: string } = {}): Promise<Source> {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000, query_timeout: 15000, keepAlive: true, ...more }), used = new WeakMap<object, number>();
  // A serverless host freezes the process between requests. Connections that died meanwhile report it here.
  pool.on('error', () => {});
  const take = async (): Promise<import('pg').PoolClient> => {
    for (let k = 0; ; k++) {
      const c = await pool.connect(), t = used.get(c); if (t === undefined || Date.now() - t < 5000) return c;
      try { await c.query('SELECT 1'); return c; } catch (e) { c.release(true); if (k > max) throw e; }
    }
  };
  return {
    async use(f) {
      let c: import('pg').PoolClient; try { c = await take(); } catch (e) { throw lost(e); }
      let broken = false;
      try { return await f({ query: (q, p) => c.query(q, p), exec: q => c.query(q) }); } catch (e) { broken = down(e); throw broken ? lost(e) : e; } finally { used.set(c, Date.now()); c.release(broken); }
    },
    close: () => pool.end(),
  };
}
