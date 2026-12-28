import { describe, expect, it } from 'vitest';
import raw from '../data/roadside/szr.json';
import { Side } from '../src/core/roadside';
import { edging, kmAt, kmOf, stretch, yellow } from '../src/core/szr';
import { buildTile } from '../src/render/mesh';
import { loadWorld } from './util';

describe('Sheikh Zayed Road beside its lanes', async () => {
  const w = await loadWorld(['-3_-3', '-3_-4', '-2_-3', '-2_-2', '-4_-5', '-5_-6']), main = [...w.edges.values()].filter(e => stretch(e));
  it('has rows in order, each with a picture, and none over another', () => {
    for (const dir of ['S', 'N']) { const l = raw.right.filter(r => r[0] === dir); expect(l.length).toBeGreaterThan(10); l.forEach((r, i) => { expect(r[1]).toBeLessThan(r[2] as number); if (i) expect(r[1]).toBeGreaterThanOrEqual(l[i - 1][2] as number); expect(r[5]).toBeGreaterThan(1e6); expect(r[6]).toBeGreaterThan(2015); }); }
  });
  it('knows both carriageways and counts kilometres from the Trade Centre', () => { expect(main.length).toBeGreaterThan(20); for (const d of ['S', 'N'] as const) expect(main.some(e => stretch(e)!.dir === d)).toBe(true); for (const e of main) { const q = stretch(e)!; expect(Math.sign(q.b - q.a)).toBe(q.dir === 'S' ? 1 : -1); } expect(kmAt(-1142, -1880).off).toBeLessThan(300); });
  it('has no rail where the pictures show a kerb, and concrete where they show a wall', () => {
    let kerb = 0, wall = 0; for (const e of main) { const q = stretch(e)!; for (const r of w.side.of(e).rows) if (r.side === 1 && r.kind !== Side.BEHIND && r.kind !== Side.TUBE) for (let i = 3; i < r.p.length - 3; i += 3) { const p = w.project(e, r.p[i], r.p[i + 1]), g = edging(q.dir, kmOf(e, q, p.s)); if (Math.abs(p.o) > .3 || !g) continue; if (g.kind === 'kerb') { const k = kmOf(e, q, p.s); expect(edging(q.dir, k + .006)?.kind === 'kerb' && edging(q.dir, k - .006)?.kind === 'kerb').toBe(false); kerb++; } if (g.kind === 'wall' && r.kind === Side.CONCRETE) wall++; } }
    expect(kerb).toBeLessThan(8); expect(wall).toBeGreaterThan(20);
  });
  it('draws the kerbs and the high wall in the tile, only on the best detail', () => {
    let low = 0, full = 0; for (const t of w.tiles.values()) { low += buildTile(t, 0).walk!.idx.length; full += buildTile(t, 1).walk!.idx.length; } expect(full).toBeGreaterThan(low);
  });
  it('paints yellow lines across the lanes and nothing beside them', () => { const e = main.find(e => yellow(e).length); if (!e) return; const l = w.side.of(e).bars.filter(b => b.yellow); expect(l.length).toBeGreaterThan(2); for (const b of l) expect(b.len).toBeLessThan((e.lf + e.lb) * e.lw + .1); });
});
