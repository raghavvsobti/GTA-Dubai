/** The whole server suite again, on PostgreSQL. DD_TEST_POSTGRES=postgres://... uses a real server, else PGlite runs inside the test. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgresStorage } from '../../server/storage-postgres';
import { emptyPostgres } from './helpers';

process.env.DD_TEST_DB = 'postgres';
await import('./auth.test'); await import('./accounts.test'); await import('./content.test'); await import('./sync.test');

describe('postgres', () => {
  let pg: Awaited<ReturnType<typeof emptyPostgres>>; beforeAll(async () => { pg = await emptyPostgres(); }); afterAll(() => pg.drop());
  it('creates the tables once when instances start together', async () => {
    const all = await Promise.all(Array.from({ length: 5 }, async () => PostgresStorage.open(await pg.open()))), at = new Date().toISOString();
    expect(await all[0].createUser({ id: 'u1', name: 'one', role: 'player', created: at }, 'h')).toBe(true); expect((await all[4].findLogin('one'))?.user.id).toBe('u1');
    const n = await Promise.all(all.flatMap(s => [1, 2, 3].map(() => s.take('shared', 10, 60000, Date.now())))); expect(n.filter(x => x === 0)).toHaveLength(10);
    const w = await Promise.all(all.map((s, i) => s.putSave('u1', 0, { i }, at))); expect(w.filter(r => r.ok)).toHaveLength(1); for (const r of w) expect((r.save!.profile as any).i).toBe(w.findIndex(q => q.ok));
    await Promise.all(all.map(s => s.close()));
  });
  it('refuses a database from a newer server', async () => {
    const s = await pg.open(); await s.use(c => c.query('UPDATE dd_schema SET version = 99')); await expect(PostgresStorage.open(await pg.open())).rejects.toThrow(/newer/); await s.close();
  });
});
