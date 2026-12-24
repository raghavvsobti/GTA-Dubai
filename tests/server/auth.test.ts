import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bench, PASS, profile, speedFix, type Bench } from './helpers';

let b: Bench;
beforeAll(async () => { b = await bench({ cors: ['https://game.example'] }); });
afterAll(() => b.stop());
const login = (username: string, password = PASS) => b.call('POST', '/api/v1/auth/login', { username, password });

describe('accounts', () => {
  it('registers, signs in, signs out', async () => {
    const r = await b.call('POST', '/api/v1/auth/register', { username: 'Layla', password: PASS });
    expect(r.status).toBe(201); expect(r.body.user).toEqual({ name: 'layla', role: 'player' }); expect(r.body.token).toMatch(/^[\w-]{43}$/);
    const t = (await login('LAYLA')).body.token; expect((await b.call('GET', '/api/v1/account', undefined, t)).body.name).toBe('layla');
    expect((await b.call('POST', '/api/v1/auth/logout', undefined, t)).status).toBe(204); expect((await b.call('GET', '/api/v1/account', undefined, t)).status).toBe(401);
  });
  it('rejects weak passwords, bad names and taken names', async () => {
    for (const [username, password] of [['omar', 'short'], ['omar', 'omar omar 12345'], ['a b', PASS], [7, PASS]]) expect((await b.call('POST', '/api/v1/auth/register', { username, password })).status).toBe(400);
    expect((await b.call('POST', '/api/v1/auth/register', { username: 'layla', password: PASS })).status).toBe(409);
  });
  it('gives the same answer for a wrong password and an unknown name', async () => {
    const x = await login('layla', 'wrong password 1'), y = await login('nobody', 'wrong password 1');
    expect(x.status).toBe(401); expect(y.status).toBe(401); expect(x.body).toEqual(y.body);
  });
  it('stores no password and no token in clear text', async () => {
    const t = await b.user('mona'), { readFileSync, existsSync } = await import('node:fs');
    const raw = [b.cfg.db, `${b.cfg.db}-wal`].filter(f => existsSync(f)).map(f => readFileSync(f, 'latin1')).join('');
    expect(raw).toContain('mona'); expect(raw).not.toContain(PASS); expect(raw).not.toContain(t);
  });
  it('ends a session when it expires', async () => {
    const t = await b.user('hind'); b.clock.t += 31 * 864e5; expect((await b.call('GET', '/api/v1/save', undefined, t)).status).toBe(401);
  });
  it('exports and deletes everything', async () => {
    const t = await b.user('sara');
    await b.call('PUT', '/api/v1/save', { rev: 0, profile: profile() }, t);
    await b.call('POST', '/api/v1/map-reports', { kind: 'lanes', note: 'mine', lon: 55.3, lat: 25.2, mapVersion: '1' }, t);
    const e = await b.call('GET', '/api/v1/account/export', undefined, t);
    expect(e.body).toMatchObject({ account: { name: 'sara' }, save: { rev: 1 }, reports: [{ note: 'mine' }] }); expect(JSON.stringify(e.body)).not.toContain('scrypt');
    expect((await b.call('DELETE', '/api/v1/account', { password: 'wrong password 1' }, t)).status).toBe(401);
    expect((await b.call('DELETE', '/api/v1/account', { password: PASS }, t)).status).toBe(204);
    expect((await b.call('GET', '/api/v1/account', undefined, t)).status).toBe(401); expect((await login('sara')).status).toBe(401);
    expect((await b.app.storage.listReports(null, 100)).some(r => r.note === 'mine')).toBe(false);
  });
  it('keeps the last admin', async () => { const t = await b.user('boss', 'admin'); expect((await b.call('DELETE', '/api/v1/account', { password: PASS }, t)).body.error.code).toBe('last_admin'); });
});

describe('rate limits', () => {
  it('blocks a username after ten failures, even with the right password', async () => {
    const q = await bench({ trustProxy: true });
    try {
      await q.user('target'); await q.user('other');
      const from = (ip: string, username: string, password: string) => fetch(`${q.base}/api/v1/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `6.6.6.6, ${ip}` }, body: JSON.stringify({ username, password }) });
      const s = await Promise.all(Array.from({ length: 12 }, (_, i) => from(`10.0.0.${i}`, 'target', 'wrong password 1'))); expect(s.filter(r => r.status === 401)).toHaveLength(10); expect(s.filter(r => r.status === 429)).toHaveLength(2);
      const r = await from('10.0.1.1', 'target', PASS); expect(r.status).toBe(429); expect(Number(r.headers.get('retry-after'))).toBeGreaterThan(0);
      expect((await from('10.0.1.1', 'other', PASS)).status).toBe(200);
      q.clock.t += 16 * 60e3; expect((await from('10.0.1.1', 'target', PASS)).status).toBe(200);
      for (let i = 0; i < 30; i++) await from('10.9.9.9', `user${i}`, 'wrong password 1'); expect((await from('10.9.9.9', 'other', PASS)).status).toBe(429);
    } finally { await q.stop(); }
  });
  it('limits anonymous map reports', async () => {
    const q = await bench();
    try {
      const send = () => q.call('POST', '/api/v1/map-reports', { kind: 'lanes', note: 'x', lon: 55.3, lat: 25.2, mapVersion: '1' });
      for (let i = 0; i < 10; i++) expect((await send()).status).toBe(201); expect((await send()).status).toBe(429);
    } finally { await q.stop(); }
  });
});

describe('permissions', () => {
  const routes: [string, string, 'editor' | 'admin'][] = [
    ['GET', 'overrides', 'editor'], ['POST', 'overrides', 'editor'], ['GET', 'overrides/x', 'editor'], ['PUT', 'overrides/x', 'editor'], ['DELETE', 'overrides/x', 'editor'], ['PATCH', 'overrides/x', 'admin'], ['POST', 'publish', 'admin'], ['POST', 'rollback', 'admin'],
    ['GET', 'map-reports', 'admin'], ['PATCH', 'map-reports/x', 'admin'], ['GET', 'releases', 'editor'], ['PUT', 'missions/x', 'editor'], ['DELETE', 'missions/x', 'editor'], ['PUT', 'rules', 'admin'], ['GET', 'rules/versions', 'editor'], ['GET', 'metrics', 'admin'], ['GET', 'audit', 'admin'],
  ];
  it('keeps players and strangers out of staff endpoints', async () => {
    const q = await bench();
    try {
      const player = await q.user('player1'), editor = await q.user('editor1', 'editor');
      for (const [m, p, need] of routes) {
        const body = m === 'GET' ? undefined : speedFix();
        expect((await q.call(m, `/api/v1/${p}`, body)).status, `${m} ${p} stranger`).toBe(401); expect((await q.call(m, `/api/v1/${p}`, body, player)).status, `${m} ${p} player`).toBe(403);
        const e = (await q.call(m, `/api/v1/${p}`, body, editor)).status; need === 'admin' ? expect(e, `${m} ${p} editor`).toBe(403) : expect(e, `${m} ${p} editor`).not.toBe(403);
      }
      await q.app.storage.setRole('editor1', 'player'); expect((await q.call('GET', '/api/v1/overrides', undefined, editor)).status).toBe(401);
    } finally { await q.stop(); }
  });
});

describe('cors', () => {
  it('answers only listed origins', async () => {
    const ask = (o: string) => fetch(`${b.base}/api/v1/save`, { method: 'OPTIONS', headers: { Origin: o } });
    expect((await ask('https://game.example')).headers.get('access-control-allow-origin')).toBe('https://game.example'); expect((await ask('https://evil.example')).headers.get('access-control-allow-origin')).toBeNull();
  });
});
