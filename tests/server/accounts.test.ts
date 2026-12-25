import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cleanRecovery, deviceName, newRecovery } from '../../server/auth';
import { bench, PASS, profile, type Bench } from './helpers';

const NEXT = 'another good 77';
let b: Bench;
beforeAll(async () => { b = await bench({ trustProxy: true }); });
afterAll(() => b.stop());
let ip = 0;
/** Every call comes from a new address, so only the limits under test count. */
const call = async (method: string, path: string, body?: unknown, token = '', from = `10.1.${++ip >> 8}.${ip & 255}`, agent = 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36') => {
  const r = await fetch(`${b.base}/api/v1/${path}`, { method, headers: { 'Content-Type': 'application/json', 'User-Agent': agent, 'X-Forwarded-For': from, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) }), t = await r.text();
  return { status: r.status, body: t ? JSON.parse(t) : null };
};
const join = async (username: string) => (await call('POST', 'auth/register', { username, password: PASS })).body as { token: string; recovery: string };
const login = (username: string, password = PASS) => call('POST', 'auth/login', { username, password });
const alive = async (t: string) => (await call('GET', 'account', undefined, t)).status === 200;

describe('recovery code', () => {
  it('has 100 bits, survives sloppy typing and is stored hashed', async () => {
    const s = new Set(Array.from({ length: 200 }, newRecovery)); expect(s.size).toBe(200); for (const c of s) expect(c).toMatch(/^([0-9A-HJKMNP-TV-Z]{5}-){3}[0-9A-HJKMNP-TV-Z]{5}$/);
    expect(cleanRecovery(' ab0il-ooooo ')).toBe('AB01100000'); expect(cleanRecovery(7)).toBe('');
    const { recovery } = await join('noor'), raw = await b.dump(); expect(raw).toContain('noor'); expect(raw).not.toContain(recovery); expect(raw).not.toContain(cleanRecovery(recovery));
  });
  it('sets a new password, ends every session and gives a new code', async () => {
    const a = await join('amal'), other = (await login('amal')).body.token, r = await call('POST', 'auth/recover', { username: 'AMAL', code: a.recovery.toLowerCase().replaceAll('-', ' '), password: NEXT });
    expect(r.status).toBe(200); expect(r.body.user.name).toBe('amal'); expect(r.body.recovery).toMatch(/-/); expect(r.body.recovery).not.toBe(a.recovery);
    expect(await alive(r.body.token)).toBe(true); expect(await alive(a.token)).toBe(false); expect(await alive(other)).toBe(false);
    expect((await login('amal')).status).toBe(401); expect((await login('amal', NEXT)).status).toBe(200);
    expect((await call('POST', 'auth/recover', { username: 'amal', code: a.recovery, password: PASS })).status).toBe(401);
    expect((await call('POST', 'auth/recover', { username: 'amal', code: r.body.recovery, password: 'short' })).status).toBe(400);
  });
  it('works once, also when two requests race', async () => {
    const { recovery } = await join('racer1'), s = await Promise.all([NEXT, 'third password 9'].map(password => call('POST', 'auth/recover', { username: 'racer1', code: recovery, password })));
    expect(s.map(r => r.status).sort()).toEqual([200, 401]);
  });
  it('gives the same answer for a wrong code and an unknown name', async () => {
    await join('huda'); const x = await call('POST', 'auth/recover', { username: 'huda', code: newRecovery(), password: NEXT }), y = await call('POST', 'auth/recover', { username: 'nobody1', code: newRecovery(), password: NEXT }), z = await call('POST', 'auth/recover', { username: 'huda', password: NEXT });
    expect(x.status).toBe(401); expect(y).toEqual(x); expect(z).toEqual(x);
  });
  it('limits tries per address and per name', async () => {
    const { recovery } = await join('salem'); const go = (username: string, from?: string, code = newRecovery()) => call('POST', 'auth/recover', { username, code, password: NEXT }, '', from);
    for (let i = 0; i < 10; i++) expect((await go('salem')).status).toBe(401); expect((await go('salem', undefined, recovery)).status).toBe(429);
    for (let i = 0; i < 10; i++) expect((await go(`ghost${i}`, '10.9.9.9')).status).toBe(401); expect((await go('ghost99', '10.9.9.9')).status).toBe(429);
    b.clock.t += 16 * 60e3; expect((await go('salem', undefined, recovery)).status).toBe(200);
  });
  it('is replaced on request, with the password', async () => {
    const a = await join('maha'); expect((await call('POST', 'account/recovery', { password: 'wrong password 1' }, a.token)).status).toBe(401);
    const n = (await call('POST', 'account/recovery', { password: PASS }, a.token)).body.recovery; expect((await call('POST', 'auth/recover', { username: 'maha', code: a.recovery, password: NEXT })).status).toBe(401);
    expect((await call('POST', 'auth/recover', { username: 'maha', code: n, password: NEXT })).status).toBe(200);
  });
});

describe('password and sessions', () => {
  it('changes the password with the old one and ends the other sessions', async () => {
    const a = await join('rashid'), other = (await login('rashid')).body.token;
    expect((await call('POST', 'account/password', { password: 'wrong password 1', next: NEXT }, a.token)).status).toBe(401); expect((await call('POST', 'account/password', { password: PASS, next: 'rashid rashid' }, a.token)).status).toBe(400); expect(await alive(other)).toBe(true);
    expect((await call('POST', 'account/password', { password: PASS, next: NEXT }, a.token)).status).toBe(204); expect(await alive(a.token)).toBe(true); expect(await alive(other)).toBe(false); expect((await login('rashid')).status).toBe(401); expect((await login('rashid', NEXT)).status).toBe(200);
  });
  it('lists sessions without secrets, ends one or all others', async () => {
    const a = await join('dana'), one = (await login('dana')).body.token, two = (await login('dana')).body.token, stranger = await join('omar1');
    const l = (await call('GET', 'account/sessions', undefined, one)).body.sessions as any[]; expect(l).toHaveLength(3); expect(l.filter(s => s.current)).toHaveLength(1); expect(l[0].device).toBe('Chrome, Windows'); expect(Object.keys(l[0]).sort()).toEqual(['created', 'current', 'device', 'expires', 'id']);
    const mine = l.find(s => s.current), rest = l.filter(s => !s.current); expect((await call('DELETE', `account/sessions/${mine.id}`, {}, stranger.token)).status).toBe(404); expect(await alive(one)).toBe(true);
    expect((await call('DELETE', `account/sessions/${rest[0].id}`, {}, one)).status).toBe(204); expect([await alive(a.token), await alive(two)].filter(Boolean)).toHaveLength(1);
    expect((await call('DELETE', 'account/sessions', {}, one)).body).toEqual({ ended: 1 }); expect(await alive(one)).toBe(true); expect([await alive(a.token), await alive(two)]).toEqual([false, false]);
    expect((await call('GET', 'account/export', undefined, one)).body.sessions[0].device).toBe('Chrome, Windows');
  });
  it('keeps at most 20 sessions per account', async () => {
    const a = await join('many'); for (let i = 0; i < 22; i++) { b.clock.t += 1000; await login('many'); } const last = (await login('many')).body.token;
    expect((await call('GET', 'account/sessions', undefined, last)).body.sessions).toHaveLength(20); expect(await alive(a.token)).toBe(false);
  });
  it('names a device without version or model', () => {
    expect(deviceName('Mozilla/5.0 (Linux; Android 16; SM-S931B) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36')).toBe('Chrome, Android'); expect(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) Version/26.1 Mobile Safari/604.1')).toBe('Safari, iPhone'); expect(deviceName('<script>')).toBe(''); expect(deviceName(undefined)).toBe('');
  });
});

describe('storage', () => {
  it('keeps the story in the save and refuses a broken one', async () => {
    const { token } = await join('story1'), story = { v: 1, beat: 'b3', licence: 'none', done: { b1: '2026-12-01', b2: '2026-12-02' } };
    expect((await call('PUT', 'save', { rev: 0, profile: { ...profile(), story: { beat: 7 } } }, token)).status).toBe(400);
    expect((await call('PUT', 'save', { rev: 0, profile: { ...profile(), story } }, token)).status).toBe(200); expect((await call('GET', 'save', undefined, token)).body.profile.story).toEqual(story);
  });
  it('counts tries in one place and stores no address', async () => {
    const s = b.app.storage, t = b.clock.t; expect(await Promise.all([1, 2, 3, 4, 5].map(() => s.take('k', 3, 60000, t))).then(l => l.filter(n => n === 0).length)).toBe(3);
    expect(await s.take('k', 3, 60000, t + 30000)).toBe(30); expect(await s.take('k', 3, 60000, t + 60001)).toBe(0); await s.clearLimit('k');
    await call('POST', 'auth/login', { username: 'whoever', password: 'x' }, '', '203.0.113.77'); const raw = JSON.stringify(await b.sql('SELECT * FROM limits')); expect(raw).not.toContain('203.0.113.77'); expect(raw).not.toContain('whoever');
    b.clock.t += 25 * 3600e3; await s.prune(new Date(b.clock.t).toISOString(), '2000-01-01'); expect(await b.sql('SELECT * FROM limits')).toHaveLength(0);
  });
  it('answers clearly when the server has no files', async () => {
    const q = await bench({ files: false });
    try {
      const t = await q.user('admin1', 'admin'); for (const [m, p] of [['POST', 'publish'], ['POST', 'rollback'], ['PUT', 'rules']]) { const r = await q.call(m, `/api/v1/${p}`, { reason: 'try it here' }, t); expect(r.status, p).toBe(501); expect(r.body.error.code).toBe('needs_files'); }
      expect((await q.call('GET', '/')).status).toBe(404); expect((await q.call('GET', '/world/manifest.json')).status).toBe(404); expect((await q.call('GET', '/api/v1/rules')).body.rules.length).toBeGreaterThan(10); expect((await q.call('GET', '/api/v1/releases', undefined, t)).body).toMatchObject({ files: false, map: [], rebuild: [] });
    } finally { await q.stop(); }
  });
});
