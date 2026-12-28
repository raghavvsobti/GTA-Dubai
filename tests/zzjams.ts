import { expect, test } from 'vitest';
import { Traffic, type PlayerState } from '../src/core/traffic';
import { boxHit } from '../src/core/vehicle';
import { World } from '../src/core/world';
import { tapers } from '../src/core/tapers';
import { loadGraph, loadTile } from './util';

/** Five minutes of full traffic round one place, seed by seed, with and without people. Nobody waits two minutes, nobody goes through another car, and nobody vanishes in view. */
export function jams(x: number, y: number) {
  test.each(Array.from({ length: 18 }, (_, i) => [13 + i, 110]))('seed %i, %i people', async (seed, people) => {
    const g = await loadGraph(), joints = tapers(g), w = new World(); for (let i = Math.floor((x - 900) / 1000); i <= Math.floor((x + 900) / 1000); i++) for (let j = Math.floor((y - 900) / 1000); j <= Math.floor((y + 900) / 1000); j++) await loadTile(`${i}_${j}`, joints).then(t => w.add(t)).catch(() => {});
    const s = g.snap(x, y)!, e = w.edges.get(s.edge)!, q = w.at(e, s.dir, s.s, 0), p = { pos: { ...w.lanePos(e, s.dir, s.s, 0, 0), lat: 99, lane: -1 }, x: q.x, y: q.y, z: q.z + 40, v: 0, h: q.h, len: 4.8, wid: 1.85, ind: 0 } as unknown as PlayerState;
    const tr = new Traffic(w, seed), wait = new Map<number, string>(), deep = new Map<string, string>(), gone: string[] = [], close = (a: { x: number; y: number }) => Math.hypot(a.x - p.x, a.y - p.y) < 170; tr.max = 160; tr.people = people; tr.density = 'normal'; tr.step(1 / 30, p, true); let was = new Map<number, { x: number; y: number }>();
    for (let i = 0; i < 9000; i++) {
      tr.step(1 / 30, p); if (i % 10) continue; const A = tr.agents, now = new Map(A.map(a => [a.id, { x: a.x, y: a.y }])); for (const [id, at] of was) if (!now.has(id) && close(at)) gone.push(`${id} vanished`); was = now;
      for (let a = 0; a < A.length; a++) {
        const u = A[a]; if (u.wait > 120) wait.set(u.id, `${u.kind} ${u.id} waits ${u.wait.toFixed(0)} s at ${u.x.toFixed(0)}, ${u.y.toFixed(0)}`);
        for (let b = a + 1; b < A.length; b++) { const v = A[b]; if (u.tow === v || v.tow === u || Math.abs(u.x - v.x) + Math.abs(u.y - v.y) > 20 || Math.abs(u.z - v.z) > 2) continue; const o = boxHit(u.x, u.y, u.h, u.len, u.wid, v.x, v.y, v.h, v.len, v.wid); if (o && o.d > .6) deep.set(`${u.id} ${v.id}`, `${u.kind} ${u.id} and ${v.kind} ${v.id} at ${u.x.toFixed(0)}, ${u.y.toFixed(0)}`); }
      }
    }
    (await import('node:fs')).appendFileSync('/tmp/claude-0/s/514142983670/scratchpad/andr/scan_new.txt', `seed ${seed} waiting ${wait.size} deep ${deep.size} ${[...deep.values()].slice(0, 2).join(' | ')} gone ${gone.length} first ${[...wait.values()][0] ?? ''}\n`);
    expect([...wait.values()]).toEqual([]); expect([...deep.values()]).toEqual([]); expect(gone).toEqual([]);
  }, 180000);
}
