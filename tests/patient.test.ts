import { expect, test } from 'vitest';
import { patient } from '../src/core/patient';

/** A clock that runs only while somebody waits, and a server that answers from a list. */
function world(answers: (number | [number, string])[]) {
  let t = 0; const asked: [number, string][] = [];
  const real = (async (q: RequestInfo | URL) => { asked.push([t, String(q)]); const a = answers.shift() ?? 200, [s, after] = Array.isArray(a) ? a : [a, '']; return new Response(s === 200 ? 'ok' : 'no', { status: s, headers: after ? { 'retry-after': after } : {} }); }) as typeof fetch;
  return { f: patient(real, { now: () => t, sleep: async ms => { t += ms; } }), asked, time: () => t };
}
test('a refused map file comes after the pause the server asks for', async () => {
  const w = world([[403, '30'], 200]), r = await w.f('./world/t/1_2.json.gz'); expect(r.status).toBe(200); expect(w.asked.map(q => q[0])).toEqual([0, 30000]);
});
test('while one file waits, no other file presses on', async () => {
  const w = world([[429, '5'], 200, 200]); await w.f('/assets/a.ktx2'); const t = w.time(); await w.f('/assets/b.ktx2'); expect(t).toBe(5000); expect(w.asked).toHaveLength(3); expect(w.asked.slice(1).every(q => q[0] >= 5000)).toBe(true);
});
test('it gives up after three more tries and hands the answer on', async () => {
  const w = world([503, 503, 503, 503, 503]), r = await w.f('/world/graph.bin.gz'); expect(r.status).toBe(503); expect(await r.text()).toBe('no'); expect(w.asked).toHaveLength(4); expect(w.time()).toBe(800 + 2500 + 6000);
});
test('a missing file and the account server get their answer at once', async () => {
  const w = world([404, 403, 403]); expect((await w.f('/world/none.gz')).status).toBe(404); expect((await w.f('/api/v1/save')).status).toBe(403); expect((await w.f('/assets/x', { method: 'POST' })).status).toBe(403); expect(w.time()).toBe(0);
});
test('a stopped request stops waiting', async () => {
  const w = world([[403, '30'], 200]), s = new AbortController(); const p = w.f('/assets/a.glb', { signal: s.signal }); s.abort(); await expect(p).rejects.toThrow(); expect(w.asked).toHaveLength(1);
});
