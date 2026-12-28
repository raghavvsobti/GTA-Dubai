import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { Navigator } from '../src/core/guidance';
import type { Dir } from '../src/core/types';
import { Ways } from '../src/core/ways';
import { World } from '../src/core/world';
import { P } from '../src/game/content';
import { CHANGE, wayAhead } from '../src/game/wayAhead';
import { loadGraph, loadTile } from './util';

/** The arrows on the road, from every lane, every 60 m of real routes. */
describe('the arrows on the road', () => {
  const have = new Set<string>(JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).tiles);
  for (const [name, a, b] of [['Karama to Burj Khalifa', P.karama, P.burj], ['Burj Khalifa to Karama', P.burj, P.karama], ['Business Bay to Marina', P.bay, P.marina], ['Mankhool to the airport', P.mankhool, P.dxb1], ['Mall of the Emirates to the Palm', P.moe, P.palm]] as const) test(name, async () => {
    const g = await loadGraph(), r = g.route(g.snap(a.x, a.y)!, g.snap(b.x, b.y)!)!, w = new World(), ways = new Ways(w), nav = new Navigator(g, r); let lines = 0, points = 0; const off: string[] = [], gap: string[] = [], bend: string[] = [], wrong: string[] = []; let base = -r.startS;
    for (let k = 0; k < r.arcs.length; k++) {
      const arc = r.arcs[k], len = g.arcLen(arc), mid = base + len / 2; base += len; if (k && Math.floor(mid / 60) === Math.floor((mid - len) / 60) && len < 60) continue;
      let e = w.edges.get(arc >> 1); if (!e) { for (const t of tilesNear(g, arc)) if (have.has(t) && !w.tiles.has(t)) w.add(await loadTile(t)); e = w.edges.get(arc >> 1); } if (!e) continue; for (const t of around(e.x[0], e.y[0])) if (have.has(t) && !w.tiles.has(t)) w.add(await loadTile(t));
      const dir = (arc & 1 ? -1 : 1) as Dir, n = Math.max(1, dir === 1 ? e.lf : e.lb), s = Math.max(0, Math.min(len - 1, k ? len / 2 : r.startS + 5)); nav.update(.1, arc, s, 0, 12); const N = nav.now;
      for (let lane = 0; lane < n; lane++) {
        const good = N.dist < 220 ? N.goodNow : null, l = wayAhead(w, ways, r.arcs, k, { edge: e, dir, s, lane, z: w.at(e, dir, s, 0).z }, N.progress, good, Math.min(190, N.remaining)); if (l.x.length < 3) continue; lines++;
        for (let i = 0; i < l.x.length; i++) {
          points++; const tag = `${name} arc ${k} lane ${lane} +${(l.s[i] - N.progress).toFixed(0)} at ${l.x[i].toFixed(0)},${l.y[i].toFixed(0)}`, f = w.surface(l.x[i], l.y[i], l.z[i]); if (!f.paved) off.push(`${tag} ${f.edgeDist.toFixed(1)}`);
          if (i) { const d = Math.hypot(l.x[i] - l.x[i - 1], l.y[i] - l.y[i - 1]); if (d > 8 || d < .3) gap.push(`${tag} ${d.toFixed(1)}`); if (Math.abs(l.z[i] - l.z[i - 1]) > 1.2) gap.push(`${tag} height ${(l.z[i] - l.z[i - 1]).toFixed(1)}`); }
          if (i > 1) { const p = Math.atan2(l.y[i] - l.y[i - 1], l.x[i] - l.x[i - 1]) - Math.atan2(l.y[i - 1] - l.y[i - 2], l.x[i - 1] - l.x[i - 2]), t = Math.abs(Math.atan2(Math.sin(p), Math.cos(p))); if (t > 1) bend.push(`${tag} ${(t * 57.3).toFixed(0)} deg`); }
        }
        const over = good ? Math.min(...good.map((ok, j) => ok ? Math.abs(j - lane) : 99)) : 0, room = 16 + CHANGE * over; /* behind the lane change the arrows lie in a lane that leads on */ if (good && over > 0 && over < 99 && len - s > room + 8) { let i = l.s.findIndex(v => v - N.progress > room); if (i < 0) i = l.s.length - 1; const j = Math.max(1, i), m = w.locate(l.x[i], l.y[i], l.z[i], Math.atan2(l.y[j] - l.y[j - 1], l.x[j] - l.x[j - 1]), e.id); if (m && m.edge === e && m.lane >= 0 && good[m.lane] === false) wrong.push(`${name} arc ${k} lane ${lane} ends in ${m.lane}`); }
      }
    }
    writeFileSync(`test-results/way-${name.replace(/ /g, '-')}.txt`, JSON.stringify({ lines, points, off: off.length, gap: gap.length, bend: bend.length, wrong: wrong.length }) + '\n' + [...off.slice(0, 25), '--', ...gap.slice(0, 25), '--', ...bend.slice(0, 25), '--', ...wrong.slice(0, 15)].join('\n'));
    expect(lines).toBeGreaterThan(60); expect(off.length / points).toBeLessThan(.004); expect(gap).toEqual([]); expect(bend).toEqual([]); expect(wrong).toEqual([]);
  }, 200000);
});
const around = (x: number, y: number) => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => `${Math.floor(x / 1000) + i}_${Math.floor(y / 1000) + j}`));
function tilesNear(g: Awaited<ReturnType<typeof loadGraph>>, arc: number) { const l = g.poly(arc); return around(l[0], l[1]); }
