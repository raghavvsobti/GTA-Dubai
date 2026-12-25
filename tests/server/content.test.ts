import { mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mergeProfiles } from '../../server/merge';
import { rebuildCommands } from '../../server/rebuild';
import { toLonLat, toWorld } from '../../server/geo';
import { bench, profile, speedFix, type Bench } from './helpers';

let b: Bench, admin: string, editor: string, player: string;
beforeAll(async () => { b = await bench(); admin = await b.user('admin1', 'admin'); editor = await b.user('editor1', 'editor'); player = await b.user('player1'); });
afterAll(() => b.stop());
const api = (m: string, p: string, body?: unknown, t = admin) => b.call(m, `/api/v1/${p}`, body, t);

describe('saves', () => {
  it('detects a conflict, and the merged save goes through', async () => {
    const base = profile({ money: 1000 }); expect((await api('GET', 'save', undefined, player)).body).toEqual({ rev: 0, updated: null, profile: null });
    expect((await api('PUT', 'save', { rev: 0, profile: base }, player)).body.rev).toBe(1);
    const phone = profile({ money: 1200, xp: 150, updated: '2026-12-11T00:00:00Z' }), laptop = profile({ money: 900, xp: 120, updated: '2026-12-12T00:00:00Z' });
    expect((await api('PUT', 'save', { rev: 1, profile: phone }, player)).body.rev).toBe(2);
    const c = await api('PUT', 'save', { rev: 1, profile: laptop }, player); expect(c.status).toBe(409); expect(c.body.error).toMatchObject({ code: 'conflict', save: { rev: 2, profile: { money: 1200, rev: 2 } } });
    expect((await api('PUT', 'save', { rev: 0, profile: laptop }, player)).status).toBe(409);
    const m = mergeProfiles(base, c.body.error.save.profile, laptop); expect((await api('PUT', 'save', { rev: 2, profile: m }, player)).body.rev).toBe(3);
    expect((await api('GET', 'save', undefined, player)).body).toMatchObject({ rev: 3, profile: { money: 1100, xp: 150, rev: 3 } });
  });
  it('lets one of several parallel writers win', async () => {
    const t = await b.user('racer'), s = await Promise.all(Array.from({ length: 8 }, (_, i) => api('PUT', 'save', { rev: 0, profile: profile({ xp: i }) }, t)));
    expect(s.filter(r => r.status === 200)).toHaveLength(1); expect(s.filter(r => r.status === 409)).toHaveLength(7);
  });
  it('rejects bad shapes', async () => { for (const p of [null, [], {}, { ...profile(), money: -1 }, { ...profile(), cars: {} }]) expect((await api('PUT', 'save', { rev: 0, profile: p }, player)).status).toBe(400); });
});

describe('body limits', () => {
  it('accepts a profile near 512 KB and refuses a larger one', async () => {
    const t = await b.user('big'), room = 512 * 1024 - JSON.stringify(profile({ name: '' })).length - 40;
    const p = (n: number) => profile({ name: '', discovered: ['x'.repeat(n)] }); expect((await api('PUT', 'save', { rev: 0, profile: p(room) }, t)).status).toBe(200);
    const r = await api('PUT', 'save', { rev: 1, profile: p(room + 5000) }, t); expect(r.status).toBe(413); expect(r.body.error.code).toBe('too_large');
  });
  it('stops a body without a length header', async () => {
    const body = new ReadableStream({ start(c) { for (let i = 0; i < 20; i++) c.enqueue(new Uint8Array(8192).fill(32)); c.close(); } });
    const r = await fetch(`${b.base}/api/v1/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, duplex: 'half' } as any); expect(r.status).toBe(413);
  });
  it('refuses other content types, broken JSON and deep nesting', async () => {
    const send = (body: string, type = 'application/json') => fetch(`${b.base}/api/v1/auth/login`, { method: 'POST', headers: { 'Content-Type': type }, body });
    expect((await send('{}', 'text/plain')).status).toBe(415); expect((await send('{')).status).toBe(400); expect((await send('[]')).status).toBe(400); expect((await send(`{"a":${'['.repeat(5000)}${']'.repeat(5000)}}`)).status).toBe(400);
  });
  it('hides internal errors', async () => {
    const real = b.app.storage.getSave, log = console.error; b.app.storage.getSave = async () => { throw new Error('SQL secret at /srv/x.ts:1'); }; console.error = () => {};
    try { const r = await api('GET', 'save', undefined, player); expect(r.status).toBe(500); expect(JSON.stringify(r.body)).not.toMatch(/SQL|srv|stack/); } finally { b.app.storage.getSave = real; console.error = log; }
  });
});

describe('static files', () => {
  it('serves .gz map files as data with an ETag', async () => {
    const r = await fetch(`${b.base}/world/t/0_0.json.gz`), raw = new Uint8Array(await r.arrayBuffer());
    expect(r.headers.get('content-encoding')).toBeNull(); expect(r.headers.get('content-type')).toBe('application/octet-stream'); expect(raw[0]).toBe(0x1f); expect(raw[1]).toBe(0x8b);
    const tag = r.headers.get('etag')!; expect(tag).toBeTruthy(); expect((await fetch(`${b.base}/world/t/0_0.json.gz`, { headers: { 'If-None-Match': tag } })).status).toBe(304);
    expect((await fetch(`${b.base}/world/t/0_0.json.gz`, { headers: { Range: 'bytes=0-1' } })).status).toBe(200); expect((await fetch(`${b.base}/world/t/0_0.json.gz?v=1`)).headers.get('cache-control')).toContain('immutable');
  });
  it('serves the game and the admin page', async () => { expect((await b.call('GET', '/')).body).toContain('game'); expect((await b.call('GET', '/admin')).body).toContain('admin'); expect((await b.call('GET', '/admin/')).headers.get('content-security-policy')).toContain("script-src 'self'"); });
  it('never leaves the public folders', async () => {
    symlinkSync(join(b.dir, 'secret.txt'), join(b.dir, 'dist/link.txt'));
    const raw = (path: string) => new Promise<string>(done => { let s = ''; const c = connect(Number(new URL(b.base).port), '127.0.0.1', () => c.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`)); c.on('data', d => { s += d; }); c.on('close', () => done(s)); });
    for (const p of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/world/../../secret.txt', '/world/%2e%2e%2fsecret.txt', '/world/t/..%5c..%5csecret.txt', '/.env', '/link.txt', '//etc/passwd', '/%00', '/%', '/world/..;/secret.txt', `/${b.dir}/secret.txt`]) {
      const r = await raw(p); expect(r, p).toMatch(/^HTTP\/1\.1 404/); expect(r, p).not.toContain('\r\n\r\nsecret');
    }
  });
});

describe('corrections', () => {
  it('goes from draft to published to rolled back, with a full audit trail', async () => {
    const today = new Date(b.clock.t).toISOString().slice(0, 10);
    const o = (await api('POST', 'overrides', { correction: speedFix() }, editor)).body; expect(o).toMatchObject({ state: 'draft', rev: 1, body: { op: 'edge.set', author: 'editor1', date: today } });
    expect((await api('POST', 'publish', { reason: 'too early' })).body.error.code).toBe('nothing_to_do');
    expect((await api('PATCH', `overrides/${o.id}`, { rev: 1, state: 'approved', reason: 'looks right' }, editor)).status).toBe(403);
    const e = await api('PUT', `overrides/${o.id}`, { rev: 1, correction: speedFix({ set: { speed: 90 } }), reason: 'better photo' }, editor); expect(e.body).toMatchObject({ rev: 2, body: { id: o.id, author: 'editor1', set: { speed: 90 } } });
    expect((await api('PATCH', `overrides/${o.id}`, { rev: 1, state: 'approved', reason: 'stale click' })).body.error.code).toBe('stale');
    expect((await api('PATCH', `overrides/${o.id}`, { rev: 2, state: 'published', reason: 'skip a step' })).body.error.code).toBe('state');
    expect((await api('PATCH', `overrides/${o.id}`, { rev: 2, state: 'approved' })).status).toBe(400);
    expect((await api('PATCH', `overrides/${o.id}`, { rev: 2, state: 'approved', reason: 'checked photo' })).body.state).toBe('approved'); expect(b.corrections()).toEqual([]);

    b.clock.t = Math.max(b.clock.t, Date.now()) + 1000;
    const p = await api('POST', 'publish', { reason: 'first batch' }); expect(p.status).toBe(201); expect(p.body.release).toMatchObject({ kind: 'publish', count: 1, by: 'admin1' });
    expect(p.body.rebuild).toEqual(['cd pipeline', 'python3 04_build_network.py', 'python3 04b_align_lanes.py', 'python3 05_build_tiles.py -3,-3,3,3', 'python3 05_build_tiles.py --resume', 'python3 06_build_index.py']);
    expect(b.corrections()).toEqual([{ id: o.id, ...speedFix({ set: { speed: 90 } }), author: 'editor1', date: today }]); expect(readdirSync(join(b.dir, 'overrides'))).toEqual(['corrections.json']);
    expect((await api('PUT', `overrides/${o.id}`, { rev: 4, correction: speedFix(), reason: 'edit live' }, editor)).body.error.code).toBe('state'); expect((await api('DELETE', `overrides/${o.id}`, { rev: 4, reason: 'delete live' })).body.error.code).toBe('state');

    const two = (await api('POST', 'overrides', { correction: { ...speedFix(), op: 'edge.close', set: undefined } }, editor)).body; await api('PATCH', `overrides/${two.id}`, { rev: 1, state: 'approved', reason: 'road is shut' });
    const p2 = (await api('POST', 'publish', { reason: 'second batch' })).body.release; expect(b.corrections()).toHaveLength(2);
    const back = await api('POST', 'rollback', { release: p.body.release.id, reason: 'closure was wrong' }); expect(back.body.release).toMatchObject({ kind: 'rollback', restores: p.body.release.id, count: 1 });
    expect(b.corrections().map(c => c.id)).toEqual([o.id]); expect((await api('GET', `overrides/${two.id}`)).body.override.state).toBe('draft'); expect((await api('POST', 'publish', { reason: 'nothing new' })).status).toBe(409);
    expect((await api('POST', 'rollback', { release: p2.id, reason: 'closure was right' })).body.release.count).toBe(2); expect((await api('GET', `overrides/${two.id}`)).body.override.state).toBe('published');
    expect((await api('POST', 'rollback', { release: 1, reason: 'back to the start' })).body.release.count).toBe(0); expect(b.corrections()).toEqual([]);

    const h = (await api('GET', `overrides/${o.id}`)).body.history; expect(h.map((r: any) => r.action).reverse()).toEqual(['override.create', 'override.edit', 'override.approved', 'override.published', 'override.rolled_back']);
    expect(h[3]).toMatchObject({ actor: 'editor1', reason: 'better photo', before: { body: { set: { speed: 80 } } }, after: { body: { set: { speed: 90 } } } });
    const r = (await api('GET', 'releases')).body; expect(r.corrections.map((q: any) => q.kind)).toEqual(['rollback', 'rollback', 'rollback', 'publish', 'publish', 'baseline']); expect(r.map[0]).toMatchObject({ version: '2026.12.24', current: true, tiles: 1, known: ['Test map'] });
  });
  it('hands approved landmarks and signs to the map build', async () => {
    const q = await bench(); q.clock.t = Math.max(q.clock.t, Date.now()) + 1000; // the map file is older than the corrections
    try {
      const t = await q.user('admin1', 'admin'), go = (m: string, p: string, body?: unknown) => q.call(m, `/api/v1/${p}`, body, t), base = { near: [55.3, 25.245], reason: 'missing on the map', evidence: 'Site visit' };
      const landmark = { op: 'landmark', ...base, landmark: { action: 'place', name: 'Clock Tower', name_ar: 'برج الساعة', rot: 20, size: [12, 12], height: 24 } }, sign = { op: 'sign', ...base, src: 'w5@1', to_src: 'w6', sign: { action: 'place', kind: 'direction', heading: 90, value: 'Al Karama; E11' } }, draft = { op: 'sign', ...base, sign: { action: 'place', kind: 'stop', heading: 90 } };
      for (const c of [landmark, sign]) { const o = (await go('POST', 'overrides', { correction: c })).body; expect((await go('PATCH', `overrides/${o.id}`, { rev: 1, state: 'approved', reason: 'checked on site' })).status).toBe(200); }
      expect((await go('POST', 'overrides', { correction: draft })).status).toBe(201);
      const r = (await go('POST', 'publish', { reason: 'landmark and sign' })).body; expect(r.release.count).toBe(2); expect(r.rebuild).toEqual(['cd pipeline', 'python3 04_build_network.py', 'python3 04b_align_lanes.py', 'python3 05_build_tiles.py -1,-1,1,1', 'python3 05_build_tiles.py --resume', 'python3 06_build_index.py']);
      const file = q.corrections(); expect(file).toHaveLength(2); expect(file.find(c => c.op === 'landmark')).toMatchObject(landmark); expect(file.find(c => c.op === 'sign')).toMatchObject(sign);
      for (const c of [{ ...sign, to_src: undefined }, { ...sign, to_src: 'a way!' }, { ...sign, sign: { ...sign.sign, value: undefined } }, { ...draft, to_src: 'w6' }, { ...draft, src: '?' }]) expect((await go('POST', 'overrides', { correction: c })).status, JSON.stringify(c)).toBe(400);
    } finally { await q.stop(); }
  });
  it('cannot change the audit table', async () => {
    const { DatabaseSync } = await import('node:sqlite'), d = new DatabaseSync(b.cfg.db);
    expect(() => d.exec(`UPDATE audit SET reason = 'x'`)).toThrow(/append-only/); expect(() => d.exec('DELETE FROM audit')).toThrow(/append-only/); d.close();
  });
  it('keeps hand-written corrections and reports hand edits', async () => {
    const q = await bench();
    try {
      const t = await q.user('admin1', 'admin'), hand = { id: 'hand-1', ...speedFix(), author: 'ali', date: '2026-12-01' }, put = (l: unknown) => writeFileSync(q.cfg.corrections, JSON.stringify(l)), go = (m: string, p: string, body?: unknown) => q.call(m, `/api/v1/${p}`, body, t);
      put([hand]); const o = (await go('POST', 'overrides', { correction: speedFix() })).body; await go('PATCH', `overrides/${o.id}`, { rev: 1, state: 'approved', reason: 'checked photo' });
      expect((await go('POST', 'publish', { reason: 'first batch' })).body.release.count).toBe(2); expect(q.corrections().map(c => c.id).sort()).toEqual([o.id, 'hand-1'].sort());
      put([{ ...hand, set: { speed: 20 } }, o.body]); expect((await go('GET', 'releases')).body.fileDrift).toBe(true); expect((await go('POST', 'publish', { reason: 'second batch' })).body.error.code).toBe('file_drift');
      expect((await go('POST', 'publish', { reason: 'second batch', acceptDrift: true })).status).toBe(201); expect(q.corrections().find(c => c.id === 'hand-1').set.speed).toBe(80);
      writeFileSync(q.cfg.corrections, '{ broken'); expect((await go('POST', 'publish', { reason: 'third batch' })).body.error.code).toBe('corrections_file'); expect(readFileSync(q.cfg.corrections, 'utf8')).toBe('{ broken');
      put([o.body]); await go('PATCH', 'overrides/hand-1', { rev: 1, state: 'rejected', reason: 'sign was removed' }); await go('POST', 'publish', { reason: 'withdraw it', acceptDrift: true }); expect(q.corrections().map(c => c.id)).toEqual([o.id]);
    } finally { await q.stop(); }
  });
  it('changes nothing when the file cannot be written', async () => {
    const q = await bench(), log = console.error; console.error = () => {};
    try {
      const t = await q.user('admin1', 'admin'), go = (m: string, p: string, body?: unknown) => q.call(m, `/api/v1/${p}`, body, t), o = (await go('POST', 'overrides', { correction: speedFix() })).body; await go('PATCH', `overrides/${o.id}`, { rev: 1, state: 'approved', reason: 'checked photo' });
      rmSync(q.cfg.corrections); mkdirSync(`${q.cfg.corrections}.${process.pid}.tmp`); expect((await go('POST', 'publish', { reason: 'first batch' })).status).toBe(500);
      const r = (await go('GET', 'releases')).body; expect(r.corrections).toHaveLength(1); expect(r.pending.approved).toBe(1);
    } finally { console.error = log; await q.stop(); }
  });
  it('validates every operation', async () => {
    const bad = (c: unknown) => api('POST', 'overrides', { correction: c }, editor).then(r => { expect(r.status, JSON.stringify(c)).toBe(400); return r.body.error.details.join(' '); });
    await bad(null); await bad({ op: 'drop' }); await bad(speedFix({ near: [2, 48] })); await bad(speedFix({ set: {} })); await bad(speedFix({ set: { speed: 500 } })); await bad(speedFix({ set: { lanes: [0, 2] } })); await bad(speedFix({ id: 'mine' })); await bad(speedFix({ evidence: '' }));
    expect(await bad(speedFix({ evidence: 'Measured on Google Maps' }))).toContain('MAP_LICENSING'); expect(await bad(speedFix({ set: { lanes: [3, 0], turn_lanes: 'left|through' } }))).toContain('3 lanes'); expect(await bad(speedFix({ set: { turn_lanes: 'up' } }))).toContain('unknown arrow');
    const road = (r: object = {}, o: object = {}) => speedFix({ src: undefined, near: undefined, road: { name: 'Al Rebat Street', ref: 'D83', box: [55.35, 25.21, 55.41, 25.24], before: '2026-11-01', was: 100, ...r }, ...o });
    expect((await api('POST', 'overrides', { correction: road() }, editor)).status).toBe(201);
    for (const c of [road({ box: [55.41, 25.21, 55.35, 25.24] }), road({ box: undefined }), road({ name: '' }), road({ before: 'November' }), road({ before: undefined }), road({ was: 1 }), road({ all: true }), road({}, { src: 'w5' }), road({}, { set: { lanes: [2, 0] } }), road({}, { op: 'edge.close', set: undefined })]) await bad(c);
    for (const c of [speedFix({ op: 'ban.add', set: undefined, to_src: 'w5@1' }), { op: 'landmark', near: [55.27, 25.19], landmark: { action: 'place', name: 'Clock Tower', height: 20 }, reason: 'missing', evidence: 'Site visit' }, { op: 'sign', near: [55.27, 25.19], sign: { action: 'place', kind: 'speed_limit', value: '60', heading: 90 }, reason: 'missing', evidence: 'Site visit' }, speedFix({ near: undefined, all: true })])
      expect((await api('POST', 'overrides', { correction: c }, editor)).status, JSON.stringify(c)).toBe(201);
  });
});

describe('reports, missions, rules and metrics', () => {
  it('handles a map report', async () => {
    const ok = { kind: 'wrong_lanes', note: 'Four lanes here', lon: 55.27, lat: 25.19, src: 'w1@2', mapVersion: '2026.12.24' };
    const { id } = (await b.call('POST', '/api/v1/map-reports', ok)).body; expect((await api('GET', 'map-reports?state=open')).body.reports).toMatchObject([{ id, note: 'Four lanes here' }]);
    for (const x of [{ lon: 0 }, { note: 'x'.repeat(501) }, { kind: 'A B' }, { mapVersion: undefined }]) expect((await b.call('POST', '/api/v1/map-reports', { ...ok, ...x })).status).toBe(400);
    expect((await api('PATCH', `map-reports/${id}`, { state: 'resolved', reason: 'fixed it' })).body.state).toBe('resolved'); expect((await api('GET', 'audit?entity=report')).body.entries[0]).toMatchObject({ action: 'report.update', entityId: id });
  });
  it('versions missions and rules', async () => {
    const m = { id: 'karama-1', title: 'Karama loop', mode: 'mission', kind: 'journey', from: { name: 'A', x: 0, y: 0, kind: 'road' }, to: { name: 'B', x: 100, y: 5, kind: 'road' }, brief: 'Drive the loop.', objectives: ['Arrive'], hazards: [], reward: 100, level: 1 };
    expect((await api('PUT', 'missions/karama-1', { rev: 0, mission: m, reason: 'new mission' }, editor)).body.rev).toBe(1); expect((await api('PUT', 'missions/karama-1', { rev: 0, mission: m, reason: 'again new' }, editor)).body.error.code).toBe('exists');
    expect((await api('PUT', 'missions/karama-1', { rev: 1, mission: { ...m, mode: 'fly' }, reason: 'bad mode' }, editor)).status).toBe(400); expect((await b.call('GET', '/api/v1/missions')).body.missions).toHaveLength(1);
    expect((await api('DELETE', 'missions/karama-1', { rev: 1, reason: 'not needed' }, editor)).status).toBe(204);

    const old = (await b.call('GET', '/api/v1/rules')).body; expect(old.rules.length).toBeGreaterThan(10);
    expect((await api('PUT', 'rules', { rules: old, reason: 'same version' })).body.error.code).toBe('version');
    const from = old.version, to = from.replace(/\d+$/, (n: string) => String(+n + 1)), next = { ...old, version: to }; next.rules = structuredClone(old.rules); next.rules[0].severity = 'awful'; const r = await api('PUT', 'rules', { rules: next, reason: 'bad severity' }); expect(r.status).toBe(400); expect(r.body.error.details.join()).toContain('severity');
    next.rules[0].severity = 'minor'; expect((await api('PUT', 'rules', { rules: next, reason: 'softer severity' })).body.version).toBe(to);
    expect((await b.call('GET', '/api/v1/rules')).body.version).toBe(to); expect((await b.call('GET', `/api/v1/rules/versions/${from}`)).body).toEqual(old); expect((await api('GET', 'rules/versions')).body.versions.map((v: any) => v.version)).toEqual([to, from]);
  });
  it('takes performance samples only with consent and without ids', async () => {
    const s = { optIn: true, fpsP50: 60, fpsP5: 40, tier: 'high', renderer: 'GPU '.repeat(100), tileLoadMs: 120 };
    expect((await b.call('POST', '/api/v1/metrics', s)).status).toBe(204); expect((await b.call('POST', '/api/v1/metrics', { ...s, fpsP5: 20 })).status).toBe(204);
    expect((await b.call('POST', '/api/v1/metrics', { ...s, optIn: false })).status).toBe(400); expect((await b.call('POST', '/api/v1/metrics', { ...s, userId: 'x' })).status).toBe(400);
    const g = (await api('GET', 'metrics')).body; expect(g.all).toMatchObject({ samples: 2, fpsP50: 60, fpsP5: 30, under30: .5 }); expect(g.renderers[0].renderer.length).toBeLessThanOrEqual(120);
  });
});

describe('geography', () => {
  it('matches the projection of the build', () => {
    // Values from pyproj with the PROJ string in pipeline/config.py.
    for (const [x, y, lon, lat] of [[0, 0, 55.3, 25.245], [-2604.7, -5294, 55.2741567388, 25.1972076889], [-18446, -12676, 55.1170826272, 25.1304576791], [30000, -40000, 55.5968966101, 24.8836086865]]) {
      const [a, c] = toLonLat(x, y); expect(a).toBeCloseTo(lon, 8); expect(c).toBeCloseTo(lat, 8); const [p, q] = toWorld(lon, lat); expect(p).toBeCloseTo(x, 2); expect(q).toBeCloseTo(y, 2);
    }
  });
  it('builds only what changed', () => {
    const c = (o: object) => ({ id: 'a', author: '', date: '', ...speedFix(), ...o }) as any;
    expect(rebuildCommands([c({})], [c({})])).toEqual([]); expect(rebuildCommands([], [c({ all: true })])).toContain('python3 05_build_tiles.py');
    // A closure changes the routing graph only. The other kinds also change the tiles around their point.
    expect(rebuildCommands([], [c({ op: 'edge.close', set: undefined })])).toEqual(['cd pipeline', 'python3 04_build_network.py', 'python3 04b_align_lanes.py', 'python3 06_build_index.py']);
    for (const op of ['ban.add', 'landmark', 'sign']) { const r = rebuildCommands([], [c({ op, set: undefined })]); expect(r, op).toContain('python3 05_build_tiles.py -1,-1,1,1'); expect(r.indexOf('python3 04b_align_lanes.py'), op).toBe(2); expect(rebuildCommands([c({ op, set: undefined })], []), op).toEqual(r); }
  });
});
