import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Profile } from '../../src/game/api';
import { createApp, type App } from '../../server/app';
import { loadConfig, type Config } from '../../server/config';
import { openStorage } from '../../server/open';
import type { Storage } from '../../server/storage';
import { pgSource, PostgresStorage, type Client, type Source } from '../../server/storage-postgres';

export const PASS = 'correct horse 42';
export interface Reply { status: number; body: any; headers: Headers }
export interface Bench { app: App; cfg: Config; base: string; dir: string; clock: { t: number }; call(method: string, path: string, body?: unknown, token?: string): Promise<Reply>; user(name: string, role?: 'player' | 'editor' | 'admin'): Promise<string>; corrections(): any[]; /** runs SQL past the storage class */ sql(q: string): Promise<any[]>; /** everything the database holds, as text */ dump(): Promise<string>; stop(): Promise<void> }

/** Which database a test file runs on: SQLite, or PostgreSQL through postgres.test.ts. With DD_TEST_POSTGRES that is a real server, else PGlite. */
export const onPostgres = () => process.env.DD_TEST_DB === 'postgres';
const URL_ = process.env.DD_TEST_POSTGRES; let schemas = 0;
/** PostgreSQL inside this process. It has one connection, so users of it queue. */
export async function pglite(): Promise<Source> {
  const { PGlite } = await import('@electric-sql/pglite'), db = await PGlite.create(); let tail: Promise<unknown> = Promise.resolve();
  return { use: f => { const r = tail.then(() => f(db as unknown as Client)); tail = r.catch(() => {}); return r; }, close: async () => { await tail; await db.close(); } };
}
export async function emptyPostgres(): Promise<{ open(): Promise<Source>; drop(): Promise<void> }> {
  if (!URL_) { const s = await pglite(); return { open: async () => ({ ...s, close: async () => {} }), drop: () => s.close() }; }
  const name = `t_${process.pid}_${++schemas}_${Math.random().toString(36).slice(2, 8)}`, root = await pgSource(URL_, 1); await root.use(c => c.exec(`CREATE SCHEMA ${name}`));
  return { open: () => pgSource(URL_, 4, { options: `-c search_path=${name}` }), drop: async () => { await root.use(c => c.exec(`DROP SCHEMA ${name} CASCADE`)); await root.close(); } };
}

/** A real server on a free port with its own folder and clock. */
export async function bench(change: Partial<Config> = {}): Promise<Bench> {
  const dir = mkdtempSync(join(tmpdir(), 'dd-test-')), clock = { t: Date.now() };
  for (const d of ['dist/admin', 'dist/assets', 'world/t', 'overrides']) mkdirSync(join(dir, d), { recursive: true });
  writeFileSync(join(dir, 'dist/index.html'), '<!doctype html>game'); writeFileSync(join(dir, 'dist/admin/index.html'), '<!doctype html>admin');
  writeFileSync(join(dir, 'secret.txt'), 'secret'); writeFileSync(join(dir, 'dist/.env'), 'secret');
  writeFileSync(join(dir, 'world/t/0_0.json.gz'), gzipSync('{"t":[0,0]}'));
  writeFileSync(join(dir, 'world/manifest.json'), JSON.stringify({ map_version: '2026.12.24', imported: '2026-12-24', sources: [{ name: 'OSM', version: '1', licence: 'ODbL' }], validation: 'automated', coverage: { km: 10 }, tiles: ['0_0'], bytes: 9, known: ['Test map'] }));
  writeFileSync(join(dir, 'overrides/corrections.json'), '[]\n');
  const cfg: Config = { ...loadConfig({}), port: 0, db: join(dir, 'data/test.db'), dist: join(dir, 'dist'), world: join(dir, 'world'), corrections: join(dir, 'overrides/corrections.json'), log: false, cost: { N: 1024, r: 8, p: 1 }, now: () => clock.t, ...change };
  const pg = onPostgres() ? await emptyPostgres() : null, side = pg && await pg.open(), storage: Storage = pg ? await PostgresStorage.open(await pg.open()) : await openStorage(cfg);
  const app = await createApp(cfg, storage), base = `http://127.0.0.1:${await app.listen()}`;
  const sql = async (q: string) => {
    if (side) return side.use(async c => (await c.query(q)).rows as any[]);
    const { DatabaseSync } = await import('node:sqlite'), d = new DatabaseSync(cfg.db); try { return d.prepare(q).all() as any[]; } finally { d.close(); }
  };
  const call: Bench['call'] = async (method, path, body, token) => {
    const r = await fetch(base + path, { method, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: any = t; try { b = JSON.parse(t); } catch { /* not JSON */ }
    return { status: r.status, body: b, headers: r.headers };
  };
  return {
    app, cfg, base, dir, clock, call,
    async user(name, role = 'player') {
      const r = await call('POST', '/api/v1/auth/register', { username: name, password: PASS }); if (r.status !== 201) throw new Error(JSON.stringify(r.body));
      if (role === 'player') return r.body.token;
      await app.storage.setRole(name, role); return (await call('POST', '/api/v1/auth/login', { username: name, password: PASS })).body.token;
    },
    sql, dump: async () => {
      if (!pg) return [cfg.db, `${cfg.db}-wal`].filter(f => existsSync(f)).map(f => readFileSync(f, 'latin1')).join('');
      const tables = ['users', 'sessions', 'limits', 'saves', 'audit', 'map_reports']; return JSON.stringify(await Promise.all(tables.map(t => sql(`SELECT * FROM ${t}`))));
    },
    corrections: () => JSON.parse(readFileSync(cfg.corrections, 'utf8')),
    async stop() { await app.close(); await side?.close(); await pg?.drop(); rmSync(dir, { recursive: true, force: true }); },
  };
}

export const profile = (p: Partial<Profile> = {}): Profile => ({
  id: 'p1', name: 'Test', created: '2026-12-01T00:00:00Z', updated: '2026-12-10T00:00:00Z', rev: 0, xp: 100, level: 2, money: 1000, cars: [{ spec: 'compact', colour: '#fff', odometer: 10, damage: 0 }], activeCar: 0, properties: [], home: null,
  commutes: [], saved: [], recent: [], history: [], achievements: {}, skills: { lane: 50 } as Profile['skills'], districts: {}, roads: {}, streak: { days: 1, last: '2026-12-10' }, missionsDone: {}, distance: 5, discovered: [], lastRentDay: '2026-12-10', ...p,
});
export const speedFix = (o: Record<string, unknown> = {}) => ({ op: 'edge.set', src: 'w123456@7', near: [55.3, 25.245], set: { speed: 80 }, reason: 'The sign shows 80', evidence: 'Own photo taken 20 December 2026', ...o });
