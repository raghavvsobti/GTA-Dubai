import { expect, test } from 'vitest'; import { readFileSync, readdirSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { decodeTile } from '../src/core/tile'; import { EF } from '../src/core/types';

test('a stop or give-way point binds one direction, and the tagged one where the map has a tag', () => {
  let two = 0, tagged = 0;
  for (const f of readdirSync('public/world/t')) {
    const j = JSON.parse(gunzipSync(readFileSync('public/world/t/' + f)).toString()); if (!j.st.length) continue; const t = decodeTile(j), byId = new Map(t.edges.map(e => [e.id, e]));
    t.stops.forEach((s, i) => { const e = byId.get(s.edge); if (!e) return; expect(s.dir === 1 ? e.lf : e.lb, `edge ${e.id}`).toBeGreaterThan(0); if (e.flags & EF.ONEWAY) { expect(s.dir).toBe(1); return; } two++; const d = j.st[i][3]; if (d) { tagged++; expect(s.dir).toBe(d === 'backward' ? -1 : 1); } });
  }
  expect(two).toBeGreaterThan(20); expect(tagged).toBeGreaterThan(0);
});
