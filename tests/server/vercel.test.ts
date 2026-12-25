import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../../server/config';

const conf = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
let server: Server, base: string; const env = { ...process.env };
beforeEach(async () => { vi.resetModules(); delete process.env.DATABASE_URL; delete process.env.POSTGRES_URL; const { default: handler } = await import('../../server/vercel'); server = createServer((q, s) => void handler(q, s)); await new Promise<void>(ok => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/v1`; });
afterEach(async () => { process.env = { ...env }; await new Promise(ok => server.close(ok)); });

describe('serverless entry', () => {
  it('says what is missing without a database', async () => { const r = await fetch(`${base}/health`); expect(r.status).toBe(503); expect((await r.json()).error).toMatchObject({ code: 'setup', message: expect.stringContaining('DATABASE_URL') }); });
  it('hides the address of a database that does not answer', async () => {
    process.env.DATABASE_URL = 'postgres://someone:topsecret@127.0.0.1:1/x'; const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await fetch(`${base}/health`), t = await r.text(); expect(r.status).toBe(503); expect(t).toContain('"database"'); expect(t + JSON.stringify(log.mock.calls)).not.toMatch(/topsecret|someone/); log.mockRestore();
  });
  it.runIf(process.env.DD_TEST_POSTGRES)('serves accounts from a real database', async () => {
    process.env.DATABASE_URL = process.env.DD_TEST_POSTGRES; const username = `v${Date.now().toString(36)}`, send = (path: string, method: string, body?: unknown, t = '') => fetch(`${base}/${path}`, { method, headers: { 'Content-Type': 'application/json', ...(t && { Authorization: `Bearer ${t}` }) }, body: body ? JSON.stringify(body) : undefined });
    const r = await send('auth/register', 'POST', { username, password: 'correct horse 42' }); expect(r.status).toBe(201); const { token } = await r.json(); expect((await (await send('account', 'GET', undefined, token)).json()).name).toBe(username);
    expect((await (await send('rules', 'GET')).json()).rules.length).toBeGreaterThan(10); expect((await send('account', 'DELETE', { password: 'correct horse 42' }, token)).status).toBe(204);
  });
});

describe('vercel.json', () => {
  const head = (source: string) => Object.fromEntries(conf.headers.find(h => h.source === source)!.headers.map(h => [h.key, h.value]));
  it('sends the same policy as our own server', () => { expect(head('/((?!api/).*)')['Content-Security-Policy']).toBe(loadConfig({}).csp); expect(head('/(.*)')).toEqual({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY', 'Cross-Origin-Opener-Policy': 'same-origin' }); });
  it('sends map files as plain data', () => { const gz = head('/(.*)\\.gz'); expect(gz['Content-Type']).toBe('application/octet-stream'); expect(gz['Content-Encoding']).toBeUndefined(); });
});
