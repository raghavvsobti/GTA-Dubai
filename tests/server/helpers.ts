import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Profile } from '../../src/game/api';
import { createApp, type App } from '../../server/app';
import { loadConfig, type Config } from '../../server/config';

export const PASS = 'correct horse 42';
export interface Reply { status: number; body: any; headers: Headers }
export interface Bench { app: App; cfg: Config; base: string; dir: string; clock: { t: number }; call(method: string, path: string, body?: unknown, token?: string): Promise<Reply>; user(name: string, role?: 'player' | 'editor' | 'admin'): Promise<string>; corrections(): any[]; stop(): Promise<void> }

/** A real server on a free port with its own folder and clock. */
export async function bench(change: Partial<Config> = {}): Promise<Bench> {
  const dir = mkdtempSync(join(tmpdir(), 'dd-test-')), clock = { t: Date.parse('2026-12-24T10:00:00Z') };
  for (const d of ['dist/admin', 'dist/assets', 'world/t', 'overrides']) mkdirSync(join(dir, d), { recursive: true });
  writeFileSync(join(dir, 'dist/index.html'), '<!doctype html>game'); writeFileSync(join(dir, 'dist/admin/index.html'), '<!doctype html>admin');
  writeFileSync(join(dir, 'secret.txt'), 'secret'); writeFileSync(join(dir, 'dist/.env'), 'secret');
  writeFileSync(join(dir, 'world/t/0_0.json.gz'), gzipSync('{"t":[0,0]}'));
  writeFileSync(join(dir, 'world/manifest.json'), JSON.stringify({ map_version: '2026.12.24', imported: '2026-12-24', sources: [{ name: 'OSM', version: '1', licence: 'ODbL' }], validation: 'automated', coverage: { km: 10 }, tiles: ['0_0'], bytes: 9, known: ['Test map'] }));
  writeFileSync(join(dir, 'overrides/corrections.json'), '[]\n');
  const cfg: Config = { ...loadConfig({}), port: 0, db: join(dir, 'data/test.db'), dist: join(dir, 'dist'), world: join(dir, 'world'), corrections: join(dir, 'overrides/corrections.json'), log: false, cost: { N: 1024, r: 8, p: 1 }, now: () => clock.t, ...change };
  const app = await createApp(cfg), base = `http://127.0.0.1:${await app.listen()}`;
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
    corrections: () => JSON.parse(readFileSync(cfg.corrections, 'utf8')),
    async stop() { await app.close(); rmSync(dir, { recursive: true, force: true }); },
  };
}

export const profile = (p: Partial<Profile> = {}): Profile => ({
  id: 'p1', name: 'Test', created: '2026-12-01T00:00:00Z', updated: '2026-12-10T00:00:00Z', rev: 0, xp: 100, level: 2, money: 1000, cars: [{ spec: 'compact', colour: '#fff', odometer: 10, damage: 0 }], activeCar: 0, properties: [], home: null,
  commutes: [], saved: [], recent: [], history: [], achievements: {}, skills: { lane: 50 } as Profile['skills'], districts: {}, roads: {}, streak: { days: 1, last: '2026-12-10' }, missionsDone: {}, distance: 5, discovered: [], lastRentDay: '2026-12-10', ...p,
});
export const speedFix = (o: Record<string, unknown> = {}) => ({ op: 'edge.set', src: 'w123456@7', near: [55.3, 25.245], set: { speed: 80 }, reason: 'The sign shows 80', evidence: 'Own photo taken 20 December 2026', ...o });
